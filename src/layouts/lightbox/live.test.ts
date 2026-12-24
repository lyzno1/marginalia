import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { createLiveController, type LiveControllerOptions } from './live'

function element<T extends object>(props: T) {
  const attributes = new Map<string, string>()
  return Object.assign(new EventTarget(), {
    attributes,
    dataset: {} as Record<string, string>,
    hidden: false,
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
    toggleAttribute: (name: string, on: boolean) =>
      on ? attributes.set(name, '') : attributes.delete(name),
    ...props,
  })
}

function setup({ reduced = false, blockSound = false } = {}) {
  const box = element({ open: true })
  const [frame, liveBtn] = [element({}), element({})]
  let onFrame: (() => void) | undefined
  const video = element({
    paused: true,
    muted: false,
    readyState: 0,
    play: vi.fn(() => {
      if (blockSound && !video.muted) return Promise.reject(new Error('NotAllowedError'))
      video.paused = false
      return Promise.resolve()
    }),
    pause: () => void (video.paused = true),
    requestVideoFrameCallback: (callback: () => void) => {
      onFrame = callback
      return 1
    },
    cancelVideoFrameCallback: () => void (onFrame = undefined),
  })
  const suppress = vi.fn<(ms: number) => void>()
  const announce = vi.fn<(message: string) => void>()
  const exitZoom = vi.fn<() => void>(() => void box.attributes.delete('data-zoomed'))
  const live = createLiveController({
    els: { box, frame, video, liveBtn, closeBtn: element({}) },
    reducedMotion: Object.assign(new EventTarget(), { matches: reduced }),
    announce,
    clickSuppressor: { suppress, isSuppressed: () => false },
    onBeforeHoldStart: () => undefined,
    exitZoom,
  } as unknown as LiveControllerOptions)
  live.setSource('/live.mp4', 4, 3)
  const pointer = (target: EventTarget, type: string, clientX = 0) =>
    target.dispatchEvent(
      Object.assign(new Event(type), {
        isPrimary: true,
        button: 0,
        pointerId: 1,
        clientX,
        clientY: 0,
      }),
    )
  return {
    box,
    frame,
    video,
    liveBtn,
    live,
    suppress,
    announce,
    exitZoom,
    press: () => pointer(frame, 'pointerdown'),
    slide: (x: number) => pointer(window, 'pointermove', x),
    lift: () => pointer(window, 'pointerup'),
    showFrame: () => onFrame?.(),
    visible: () => 'livePlaying' in frame.dataset,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('document', { activeElement: null })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('holding a Live Photo', () => {
  test('plays with sound until the finger lifts, and that lift is not a tap', () => {
    const t = setup()
    t.press()
    vi.advanceTimersByTime(300)
    expect(t.video).toMatchObject({ paused: false, muted: false })
    expect(t.live.isHolding()).toBe(true)
    t.showFrame()
    t.lift()
    expect(t.video.paused).toBe(true)
    expect(t.visible()).toBe(false)
    expect(t.suppress).toHaveBeenCalled()
  })

  test('a finger that moves first is a swipe, one that drifts later still holds', () => {
    const swipe = setup()
    swipe.press()
    swipe.slide(20)
    vi.advanceTimersByTime(300)
    expect(swipe.video.play).not.toHaveBeenCalled()
    const drift = setup()
    drift.press()
    vi.advanceTimersByTime(300)
    drift.slide(40)
    expect(drift.video.paused).toBe(false)
  })
})

describe('playing a Live Photo', () => {
  test('shows the video only once it has a frame, and the photo again at the end', () => {
    const t = setup()
    t.live.toggle()
    expect(t.visible()).toBe(false)
    t.showFrame()
    expect(t.visible()).toBe(true)
    t.video.dispatchEvent(new Event('ended'))
    expect(t.visible()).toBe(false)
    expect(t.liveBtn.getAttribute('aria-pressed')).toBe('false')
  })

  test('plays muted where the browser refuses sound', async () => {
    const t = setup({ blockSound: true })
    t.live.toggle()
    await vi.advanceTimersByTimeAsync(0)
    expect(t.video).toMatchObject({ paused: false, muted: true })
  })

  test('previews by itself, muted, but not under reduced motion', () => {
    const t = setup()
    t.live.triggerAutoPreview(() => true)
    expect(t.video).toMatchObject({ paused: false, muted: true })
    const reduced = setup({ reduced: true })
    reduced.live.triggerAutoPreview(() => true)
    expect(reduced.video.play).not.toHaveBeenCalled()
  })

  test('says it plays only when it does, not during a pinch', () => {
    const t = setup()
    t.box.attributes.set('data-pinching', '')
    t.live.toggle(true)
    expect(t.announce).not.toHaveBeenCalled()
    t.box.attributes.delete('data-pinching')
    t.live.toggle(true)
    expect(t.announce).toHaveBeenCalledExactlyOnceWith('正在播放实况')
  })

  test('the LIVE button leaves the zoom and plays', () => {
    const t = setup()
    t.box.attributes.set('data-zoomed', '')
    t.liveBtn.dispatchEvent(new Event('click'))
    expect(t.exitZoom).toHaveBeenCalledTimes(1)
    expect(t.video.paused).toBe(false)
  })
})
