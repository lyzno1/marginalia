import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { createMediaLoader, type MediaLoaderOptions } from './media'

interface FakeImage {
  src: string
  currentSrc: string
  complete: boolean
  naturalWidth: number
  hidden: boolean
  succeed: () => Promise<void>
  fail: () => Promise<void>
}

const settle = () => vi.advanceTimersByTimeAsync(0)

function image(src = ''): FakeImage & { decode: () => Promise<void> } {
  let pending: { resolve: () => void; reject: (reason: Error) => void }[] = []
  const img = {
    src,
    currentSrc: src,
    complete: Boolean(src),
    naturalWidth: src ? 720 : 0,
    alt: '',
    hidden: true,
    removeAttribute: () => void (img.src = ''),
    decode: () => new Promise<void>((resolve, reject) => pending.push({ resolve, reject })),
    succeed: () => {
      Object.assign(img, { complete: true, naturalWidth: 1080, currentSrc: img.src })
      pending.forEach(({ resolve }) => resolve())
      pending = []
      return settle().then(() => undefined)
    },
    fail: () => {
      pending.forEach(({ reject }) => reject(new Error('decode')))
      pending = []
      return settle().then(() => undefined)
    },
  }
  return img
}

const URL_OF = (key: string, file: string) => `https://media.yyh.moe/${key}/${file}.webp`

function photo(key: string, decoded = true) {
  const img = image(decoded ? `/thumb/${key}` : '')
  const dataset = { key, full: URL_OF(key, 'full'), width: '2400', height: '1600' }
  return { dataset, querySelector: () => img } as unknown as HTMLButtonElement
}

function setup() {
  const attributes = new Set<string>()
  const box = {
    open: true,
    clientWidth: 400,
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute: (name: string) => void attributes.add(name),
    removeAttribute: (name: string) => void attributes.delete(name),
  }
  const [big, thumb] = [image(), image()]
  const announce = vi.fn<(message: string) => void>()
  const onReady = vi.fn<(id: number) => void>()
  const onPreload = vi.fn<() => void>()
  const els = { box, big, thumb, frame: { style: { setProperty: () => undefined } } }
  const media = createMediaLoader({
    els: els as unknown as MediaLoaderOptions['els'],
    root: {} as HTMLElement,
    announce,
    onReady,
    onPreload,
  })
  return { attributes, big, thumb, announce, onReady, onPreload, media }
}

let requested: FakeImage[] = []

beforeEach(() => {
  vi.useFakeTimers()
  requested = []
  vi.stubGlobal('innerWidth', 400)
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('visualViewport', null)
  vi.stubGlobal('navigator', {})
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal('getComputedStyle', () => ({ fontSize: '16px' }))
  vi.stubGlobal('Image', function () {
    const img = image()
    requested.push(img)
    return img
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('showing a photo', () => {
  test('keeps the thumbnail until the large copy is decoded, then fades it away', async () => {
    const t = setup()
    t.media.load(photo('a'), false)
    expect(t.attributes.has('data-loading')).toBe(true)
    expect(t.thumb).toMatchObject({ src: '/thumb/a', hidden: false })
    await t.big.succeed()
    expect(t.attributes.has('data-loading')).toBe(false)
    expect(t.thumb.hidden).toBe(false)
    vi.advanceTimersByTime(300)
    expect(t.thumb.hidden).toBe(true)
    expect(t.onReady).toHaveBeenCalledTimes(1)
  })

  test('a photo left before it loaded neither fails nor reveals the next one', async () => {
    for (const end of ['succeed', 'fail'] as const) {
      const t = setup()
      const stale: (() => Promise<void>)[] = []
      t.media.load(photo('a'), false)
      stale.push(t.big[end])
      const next = image()
      Object.assign(t.big, { decode: next.decode })
      t.media.load(photo('b'), true)
      await stale[0]()
      expect(t.attributes.has('data-loading')).toBe(true)
      expect(t.announce).not.toHaveBeenCalled()
      expect(t.onReady).not.toHaveBeenCalled()
    }
  })

  test('says so when the photo cannot load, and keeps the thumbnail', async () => {
    const t = setup()
    t.media.load(photo('a'), false)
    await t.big.fail()
    vi.advanceTimersByTime(300)
    expect(t.announce).toHaveBeenCalledExactlyOnceWith('大图加载失败')
    expect(t.thumb.hidden).toBe(false)
  })

  test('zooming in recovers a photo whose fitted copy failed', async () => {
    const t = setup()
    t.media.load(photo('a'), false)
    await t.big.fail()
    expect(t.attributes.has('data-failed')).toBe(true)
    t.media.upgradeToFull()
    await requested[0].succeed()
    expect(t.big.src).toBe(URL_OF('a', 'full'))
    expect(t.attributes.has('data-failed')).toBe(false)
    expect(t.attributes.has('data-loading')).toBe(false)
  })

  test('a smaller copy that arrives late does not replace the full one', async () => {
    vi.stubGlobal('devicePixelRatio', 1)
    const t = setup()
    const a = photo('a')
    t.media.load(a, false)
    await t.big.succeed()
    expect(t.big.src).toBe(URL_OF('a', 'w360'))
    vi.stubGlobal('devicePixelRatio', 2)
    t.media.upgradeForResize(a)
    t.media.upgradeToFull()
    const [larger, full] = requested
    expect([larger.src, full.src]).toEqual([URL_OF('a', 'w720'), URL_OF('a', 'full')])
    await full.succeed()
    expect(t.big.src).toBe(URL_OF('a', 'full'))
    await larger.succeed()
    expect(t.big.src).toBe(URL_OF('a', 'full'))
  })
})

describe('the photo beside it', () => {
  test('shows only what is decoded: nothing, the thumbnail, then the sharp copy', async () => {
    const t = setup()
    expect(t.media.displayUrl(photo('c', false))).toBe('')
    const b = photo('b')
    t.media.preload(b)
    expect(t.media.displayUrl(b)).toBe('/thumb/b')
    await requested[0].succeed()
    expect(t.onPreload).toHaveBeenCalledTimes(1)
    expect(t.media.displayUrl(b)).toBe(URL_OF('b', 'w720'))
  })
})
