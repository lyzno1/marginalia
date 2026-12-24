import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { initLightbox } from './controller'
import { FakeElement, FakeImage } from './fake-dom'

const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}

const createPage = () =>
  Object.assign(new EventTarget(), {
    documentElement: Object.assign(new FakeElement(), { clientWidth: 400 }),
    body: new FakeElement(),
    hidden: false,
    createElement: () => new FakeElement(),
    activeElement: undefined as FakeElement | undefined,
    box: undefined as FakeElement | undefined,
    querySelector: (selector: string) => (selector === '#lightbox' ? page.box : null),
  })
let page: ReturnType<typeof createPage>

interface Photo {
  width?: number
  height?: number
  live?: string
}

function setup(photos: Photo[] = [{}, {}, {}], { start = true, reduced = false } = {}) {
  const el = () => new FakeElement()
  const box = el() as FakeElement & { opener?: FakeElement }
  const [track, frame, video, liveBtn, zoomBtn, closeBtn] = [el(), el(), el(), el(), el(), el()]
  const [nav, film, status] = [el(), el(), el()]
  let picks: FakeElement[] = []
  Object.assign(film, { replaceChildren: (...all: FakeElement[]) => (picks = all) })
  const [thumb, big] = [new FakeImage(), new FakeImage()]
  const peeks = [el(), el()]
  for (const peek of peeks) peek.children.img = new FakeImage()
  track.children['.lightbox-peek'] = peeks
  frame.children = { '.lightbox-thumb': thumb, '.lightbox-img': big, '.lightbox-video': video }
  box.children = {
    '.lightbox-track': track,
    '.lightbox-frame': frame,
    '.lightbox-live': liveBtn,
    '.lightbox-zoom': zoomBtn,
    '.lightbox-close': closeBtn,
    '.lightbox-nav': nav,
    '.lightbox-film': film,
    '.sr': status,
  }
  const gallery = el()
  const buttons = photos.map(({ width = 2400, height = 1800, live }, i) => {
    const button = el()
    const img = new FakeImage()
    img.src = `/p${i}/w480.webp`
    Object.assign(img, { complete: true, naturalWidth: 480 })
    button.children.img = img
    button.parent = gallery
    Object.assign(button.dataset, { key: `p${i}`, full: `/p${i}/full.webp` })
    Object.assign(button.dataset, { width: String(width), height: String(height) })
    if (live) button.dataset.live = live
    return button
  })
  gallery.children['button[commandfor="lightbox"]'] = buttons
  page.box = box
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: reduced }))
  if (start) initLightbox()

  const send = (target: EventTarget, type: string, props: object = {}) => {
    const event = new Event(type, { cancelable: true })
    for (const [name, value] of Object.entries(props)) Object.defineProperty(event, name, { value })
    target.dispatchEvent(event)
    return event
  }
  const openWith = (button: FakeElement, rest = 400) => {
    send(box, 'command', { command: 'show-modal', source: button })
    box.showModal()
    vi.advanceTimersByTime(rest)
  }
  return {
    box,
    frame,
    big,
    video,
    zoomBtn,
    status,
    buttons,
    send,
    openWith,
    pick: (index: number, detail: number) => send(picks[index], 'click', { detail }),
    clickPhoto: (clientX = 200, clientY = 400) =>
      send(box, 'click', { target: big, clientX, clientY, detail: 1 }),
    key: (key: string) => send(page, 'keydown', { key, target: box }),
    tapBackdrop: (clientY = 5) => {
      const at = { target: box, isPrimary: true, button: 0, clientX: 5, clientY }
      send(box, 'pointerdown', at)
      send(box, 'pointerup', at)
    },
    endClose: async () => {
      for (const { finish } of frame.animations) finish()
      await flush()
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  page = createPage()
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('navigator', { userAgent: '', platform: '', maxTouchPoints: 0 })
  vi.stubGlobal('innerWidth', 400)
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('devicePixelRatio', 3)
  vi.stubGlobal('visualViewport', null)
  vi.stubGlobal('Image', FakeImage)
  vi.stubGlobal('CSS', { supports: () => true })
  vi.stubGlobal('HTMLButtonElement', { prototype: { commandForElement: null } })
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 16))
  vi.stubGlobal('getComputedStyle', (el: FakeElement) => ({
    transform: el.style.transform,
    clipPath: 'none',
    borderRadius: '6px',
    borderTopLeftRadius: '6px',
    fontSize: '16px',
    paddingLeft: '10px',
    paddingRight: '10px',
    paddingTop: '10px',
    paddingBottom: '10px',
  }))
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      a = 1
      e = 0
      f = 0
    },
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('clicking the photo', () => {
  test('the second click on a thumbnail does nothing to the photo it opened', () => {
    for (const photo of [{}, { width: 200, height: 150 }]) {
      const t = setup([photo])
      if (photo.width) Object.assign(t.frame, { offsetWidth: 200, offsetHeight: 150 })
      t.openWith(t.buttons[0], 200)
      t.send(t.box, 'pointerdown', { isPrimary: true, target: t.big })
      t.clickPhoto()
      expect(t.box.hasAttribute('data-zoomed')).toBe(false)
      expect(t.box.hasAttribute('data-closing')).toBe(false)
    }
  })

  test('a tap right after a swipe counts, the click of the swipe itself does not', () => {
    const t = setup()
    t.openWith(t.buttons[1])
    const touch = (type: string, x: number) => {
      const at = [{ clientX: x, clientY: 400 }]
      const touches = type === 'touchend' ? [] : at
      t.send(t.box, type, { touches, changedTouches: at, timeStamp: performance.now() })
      vi.advanceTimersByTime(60)
    }
    touch('touchstart', 200)
    touch('touchmove', 190)
    touch('touchmove', 180)
    touch('touchend', 180)
    t.clickPhoto()
    expect(t.box.hasAttribute('data-zoomed')).toBe(false)
    t.send(t.box, 'pointerdown', { isPrimary: true, target: t.big })
    t.clickPhoto()
    expect(t.box.hasAttribute('data-zoomed')).toBe(true)
  })

  test('a double click zooms in and stays, and a later click zooms out', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    t.clickPhoto()
    vi.advanceTimersByTime(180)
    t.clickPhoto()
    expect(t.box.hasAttribute('data-zoomed')).toBe(true)
    vi.advanceTimersByTime(400)
    t.clickPhoto()
    vi.advanceTimersByTime(180)
    t.clickPhoto()
    expect(t.box.hasAttribute('data-zoomed')).toBe(false)
  })

  test('the second click of a double click does not close from beside the photo', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    t.clickPhoto()
    vi.advanceTimersByTime(400)
    t.clickPhoto()
    vi.advanceTimersByTime(180)
    t.tapBackdrop()
    expect(t.box.hasAttribute('data-closing')).toBe(false)
  })

  test('does nothing during a pinch', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    t.box.focus.mockClear()
    t.send(t.box, 'wheel', { ctrlKey: true, deltaY: -20, deltaMode: 0, clientX: 200, clientY: 400 })
    t.clickPhoto()
    expect(t.box.hasAttribute('data-pinching')).toBe(true)
    expect(t.box.hasAttribute('data-closing')).toBe(false)
    expect(t.box.focus).not.toHaveBeenCalled()
  })

  test('a mouse drag on a photo that is not zoomed is not a click', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    const mouse = { pointerType: 'mouse', button: 0, pointerId: 1, clientY: 400 }
    t.send(t.frame, 'pointerdown', { ...mouse, clientX: 100 })
    t.send(t.frame, 'pointermove', { ...mouse, clientX: 340 })
    t.send(t.frame, 'pointerup', { ...mouse, clientX: 340 })
    t.clickPhoto(340)
    expect(t.box.hasAttribute('data-zoomed')).toBe(false)
  })
})

describe('tapping between two photos', () => {
  test('does not close while they slide, but above them or at rest it does', () => {
    const closes = (y: number, sliding: boolean) => {
      const t = setup()
      t.openWith(t.buttons[0])
      if (sliding) t.pick(1, 1)
      t.tapBackdrop(y)
      return t.box.hasAttribute('data-closing')
    }
    expect(closes(400, true)).toBe(false)
    expect(closes(5, true)).toBe(true)
    expect(closes(400, false)).toBe(true)
  })
})

describe('loading the large photo', () => {
  test('a failure is shown, and opening again asks for the photo again', async () => {
    const t = setup([{}])
    t.openWith(t.buttons[0])
    const url = t.big.src
    t.big.settle[url].fail()
    await flush()
    expect(t.box.hasAttribute('data-failed')).toBe(true)
    expect(t.status.textContent).toBe('大图加载失败')
    expect(t.big.src).toBe('')
    t.key('Escape')
    t.send(t.box, 'cancel')
    await t.endClose()
    t.openWith(t.buttons[0])
    expect(t.box.hasAttribute('data-failed')).toBe(false)
    expect(t.big.requests).toEqual([url, url])
    t.big.settle[url].ok()
    await flush()
    expect(t.box.hasAttribute('data-loading')).toBe(false)
  })
})

describe('opening', () => {
  test('grows the photo out of its thumbnail, unless motion is reduced', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    expect(t.frame.animations).toHaveLength(2)
    expect(t.buttons[0].hasAttribute('data-lifted')).toBe(true)
    const reduced = setup([{}], { reduced: true })
    reduced.openWith(reduced.buttons[0])
    expect(reduced.frame.animations).toHaveLength(0)
  })

  test('asks for the photos beside it only once this one is ready, and not to save data', async () => {
    const asked = async (saveData: boolean) => {
      vi.stubGlobal('navigator', { userAgent: '', platform: '', connection: { saveData } })
      const images: FakeImage[] = []
      vi.stubGlobal('Image', function () {
        const img = new FakeImage()
        images.push(img)
        return img
      })
      const t = setup()
      t.openWith(t.buttons[1])
      expect(images).toHaveLength(0)
      t.big.settle[t.big.src].ok()
      await flush()
      return images.map((img) => img.src.split('/').at(-2))
    }
    expect(await asked(false)).toEqual(['p2', 'p0'])
    expect(await asked(true)).toEqual([])
  })
})

describe('closing', () => {
  test('a second Esc leaves the photo flying home', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    expect(t.key('Escape').defaultPrevented).toBe(false)
    t.send(t.box, 'cancel')
    expect(t.key('Escape').defaultPrevented).toBe(true)
    const back = new Event('cancel')
    t.box.dispatchEvent(back)
    expect(t.box.hasAttribute('data-morph')).toBe(true)
  })

  test('by a back gesture does not count as the keyboard', async () => {
    const t = setup()
    t.openWith(t.buttons[0])
    t.pick(1, 0)
    t.send(t.box, 'cancel')
    await t.endClose()
    expect(t.buttons[1].focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  test('during a pull lets the backdrop fade instead of cutting it', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    t.box.setAttribute('data-pulling', '')
    t.send(t.box, 'cancel')
    expect(t.box.hasAttribute('data-pulling')).toBe(false)
  })

  test('waits for its own fade only, not for a photo still sliding', async () => {
    vi.stubGlobal('CSS', { supports: () => false })
    const t = setup([{}], { reduced: true })
    const sliding = { finished: new Promise(() => undefined) }
    vi.spyOn(t.box, 'getAnimations').mockImplementation((options) =>
      options?.subtree ? [sliding] : [],
    )
    t.openWith(t.buttons[0])
    t.send(t.box, 'cancel')
    await flush()
    expect(t.box.open).toBe(false)
  })

  test('gives back focus, scrolling and the video, once', async () => {
    const t = setup([{}, { live: '/live.mp4' }])
    t.openWith(t.buttons[0])
    expect(page.documentElement.style.overflow).toBe('hidden')
    t.key('ArrowRight')
    t.key('l')
    expect(t.video.dataset.src).toBe('/live.mp4')
    t.key('Escape')
    t.send(t.box, 'cancel')
    t.send(t.box, 'cancel')
    const { length } = t.frame.animations
    t.send(t.box, 'cancel')
    expect(t.frame.animations).toHaveLength(length)
    await t.endClose()
    expect(t.box.close).toHaveBeenCalledTimes(1)
    expect(t.buttons[1].focus).toHaveBeenCalledWith({ preventScroll: true, focusVisible: true })
    expect(page.documentElement.style.overflow).toBe('')
    expect(t.video.dataset.src).toBeUndefined()
    expect(t.video.load).toHaveBeenCalledTimes(1)
    expect(t.box.hasAttribute('data-closing')).toBe(false)
  })

  test('keeps the photo it is closing', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    t.send(t.box, 'cancel')
    t.pick(1, 1)
    t.pick(1, 0)
    t.key('ArrowRight')
    expect(t.box.getAttribute('aria-label')).toBe('大图，第 1 张，共 3 张')
  })
})

describe('one thing at a time', () => {
  const hold = (t: ReturnType<typeof setup>) => {
    const mouse = { isPrimary: true, button: 0, pointerId: 1, pointerType: 'mouse' }
    const at = { ...mouse, clientX: 200, clientY: 400 }
    t.send(t.box, 'pointerdown', { ...at, target: t.big })
    t.send(t.frame, 'pointerdown', at)
    return {
      move: (clientX: number) => t.send(t.frame, 'pointermove', { ...at, clientX }),
      lift: () => {
        t.send(t.frame, 'pointerup', at)
        t.send(window, 'pointerup', at)
        t.clickPhoto()
      },
    }
  }
  const pinchTouch = (t: ReturnType<typeof setup>) => {
    const touches = [150, 250].map((clientX) => ({ clientX, clientY: 400 }))
    t.send(t.box, 'touchstart', { touches, changedTouches: touches })
  }
  const wheel = (t: ReturnType<typeof setup>, props: object) =>
    t.send(t.box, 'wheel', {
      deltaX: 0,
      deltaY: 0,
      deltaMode: 0,
      ctrlKey: false,
      clientX: 200,
      clientY: 400,
      timeStamp: performance.now(),
      ...props,
    })

  test('zooming with a key ends the mouse drag, and its release is not a click', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    const mouse = hold(t)
    mouse.move(180)
    t.key('z')
    const { scrollLeft, scrollTop } = t.box
    mouse.move(120)
    expect([t.box.scrollLeft, t.box.scrollTop]).toEqual([scrollLeft, scrollTop])
    vi.advanceTimersByTime(1000)
    mouse.lift()
    expect(t.box.hasAttribute('data-zoomed')).toBe(true)
  })

  test('stopping a held Live Photo with a key does not make its release a click', () => {
    for (const key of ['l', 'ArrowRight']) {
      const t = setup([{ live: '/a.mp4' }, {}])
      t.openWith(t.buttons[0])
      const mouse = hold(t)
      vi.advanceTimersByTime(300)
      expect(t.video.play).toHaveBeenCalled()
      t.key(key)
      vi.advanceTimersByTime(1000)
      mouse.lift()
      expect(t.box.hasAttribute('data-zoomed')).toBe(false)
      expect(t.box.hasAttribute('data-closing')).toBe(false)
    }
  })

  test('a trackpad swipe does not turn away from a held Live Photo', () => {
    const t = setup([{ live: '/a.mp4' }, {}])
    t.openWith(t.buttons[0])
    hold(t)
    vi.advanceTimersByTime(300)
    expect(wheel(t, { deltaX: 200 }).defaultPrevented).toBe(true)
    expect(t.box.getAttribute('aria-label')).toBe('大图，第 1 张，共 2 张')
  })

  test('two fingers take over a trackpad pinch without being let go by it', () => {
    const t = setup()
    t.openWith(t.buttons[0])
    wheel(t, { deltaY: -20, ctrlKey: true })
    pinchTouch(t)
    vi.advanceTimersByTime(500)
    expect(t.box.hasAttribute('data-pinching')).toBe(true)
  })

  test('a photo that is fading out cannot be touched', () => {
    const t = setup([{}], { reduced: true })
    const fading = { finished: new Promise(() => undefined) }
    t.openWith(t.buttons[0])
    vi.spyOn(t.box, 'getAnimations').mockImplementation(() => [fading])
    t.send(t.box, 'cancel')
    expect(t.box.open).toBe(false)
    pinchTouch(t)
    expect(t.box.hasAttribute('data-pinching')).toBe(false)
  })

  test('a closing that was cut short does not close the photo opened after it', async () => {
    vi.stubGlobal('CSS', { supports: () => false })
    const t = setup([{}], { reduced: true })
    let endFirst!: () => void
    const first = { finished: new Promise<void>((resolve) => (endFirst = resolve)) }
    const second = { finished: new Promise(() => undefined) }
    const fades = vi.spyOn(t.box, 'getAnimations').mockImplementation(() => [first])
    t.openWith(t.buttons[0])
    t.send(t.box, 'cancel')
    t.box.close()
    t.openWith(t.buttons[0])
    fades.mockImplementation(() => [second])
    t.send(t.box, 'cancel')
    endFirst()
    await flush()
    expect(t.box.open).toBe(true)
  })
})

describe('a strip more than four times as tall as wide', () => {
  test('opens at reading size from its top, wherever it is clicked later', () => {
    const t = setup([{ width: 1080, height: 16000 }])
    Object.assign(t.frame, { offsetWidth: 45, offsetHeight: 667 })
    t.openWith(t.buttons[0])
    expect(t.box.hasAttribute('data-zoomed')).toBe(true)
    expect(t.box.scrollTop).toBe(0)
    t.clickPhoto()
    expect(t.box.hasAttribute('data-zoomed')).toBe(false)
    vi.advanceTimersByTime(400)
    t.clickPhoto(200, 700)
    expect(t.box.hasAttribute('data-zoomed')).toBe(true)
    expect(t.box.scrollTop).toBe(0)
  })

  test('loads the full copy, not one that fits forty pixels', () => {
    const t = setup([{ width: 1080, height: 16000 }])
    t.openWith(t.buttons[0])
    expect(t.big.src).toBe('/p0/full.webp')
  })

  test('an ordinary tall screenshot opens whole', () => {
    const t = setup([{ width: 1206, height: 2600 }])
    t.openWith(t.buttons[0])
    expect(t.box.hasAttribute('data-zoomed')).toBe(false)
  })
})

describe('a dialog opened before the script was ready', () => {
  test('shows the photo that was clicked', () => {
    const t = setup([{}, {}], { start: false })
    t.box.opener = t.buttons[1]
    t.box.showModal()
    initLightbox()
    expect(t.box.getAttribute('aria-label')).toBe('大图，第 2 张，共 2 张')
    expect(t.big.src).toContain('p1')
    expect(page.documentElement.style.overflow).toBe('hidden')
  })

  test('closes when nobody knows which one that was', () => {
    const t = setup([{}], { start: false })
    t.box.showModal()
    initLightbox()
    expect(t.box.open).toBe(false)
  })
})
