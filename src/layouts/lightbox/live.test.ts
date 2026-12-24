import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { fake } from './fake-dom'
import { createLiveController, type LiveControllerOptions } from './live'
import { createLightboxState } from './state'

function setup({ reduced = false, blockSound = false } = {}) {
  const box = fake({ open: true })
  const state = createLightboxState(box as unknown as HTMLDialogElement)
  const [frame, liveBtn] = [fake(), fake()]
  let onFrame: (() => void) | undefined
  const video = fake({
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
  const exitZoom = vi.fn<() => void>(() => state.setZoom('fit'))
  const live = createLiveController({
    els: { box, frame, video, liveBtn, closeBtn: fake() },
    state,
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
    state,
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
    visible: () => frame.hasAttribute('data-live-playing'),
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
    expect(t.state.isActive('hold')).toBe(true)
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
    const unsteady = setup()
    unsteady.press()
    unsteady.slide(7)
    unsteady.state.begin('drag')
    vi.advanceTimersByTime(300)
    expect(unsteady.state.isActive('hold')).toBe(true)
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
    t.state.begin('pinch')
    t.live.toggle(true)
    expect(t.announce).not.toHaveBeenCalled()
    t.state.end('pinch')
    t.live.toggle(true)
    expect(t.announce).toHaveBeenCalledExactlyOnceWith('正在播放实况')
  })

  test('the LIVE button leaves the zoom and plays', () => {
    const t = setup()
    t.state.setZoom('preset')
    t.liveBtn.dispatchEvent(new Event('click'))
    expect(t.exitZoom).toHaveBeenCalledTimes(1)
    expect(t.video.paused).toBe(false)
  })
})
