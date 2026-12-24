import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { REST, type Box, type Point, type Pose } from './geometry'
import { createGestureController } from './gestures'
import { createLiveController, type LiveControllerOptions } from './live'
import { createFrameMotion } from './motion'
import { createPager } from './pager'
import { createPinch } from './pinch'
import { createTrackpadSwipe } from './trackpad'
import { createTurn } from './turn'
import { createZoomController, type ZoomControllerOptions } from './zoom'

const PHOTO: Box = { left: 10, top: 260, width: 380, height: 280 }
const MIDDLE = { x: 200, y: 400 }

const parse = (transform: string): Pose => {
  const read = (pattern: RegExp, fallback: number) =>
    Number(pattern.exec(transform)?.[1] ?? fallback)
  return {
    x: read(/translateX?\((-?[\d.]+)px/, 0),
    y: read(/, (-?[\d.]+)px/, 0),
    scale: read(/scale\(([\d.]+)/, 1),
  }
}

function element<T extends object>(props: T = {} as T) {
  const attributes = new Map<string, string>()
  const properties = new Map<string, string>()
  const animations: ReturnType<typeof animate>[] = []
  const nameOf = (key: string | symbol) =>
    `data-${String(key).replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
  const animate = (keyframes: Record<string, string[]>, timing: KeyframeAnimationOptions) => {
    let finish!: () => void
    let fail!: (reason: Error) => void
    const finished = new Promise<void>((resolve, reject) => {
      finish = resolve
      fail = reject
    })
    finished.catch(() => undefined)
    return {
      keyframes,
      timing,
      finished,
      finish,
      cancel: vi.fn(() => fail(new Error('cancelled'))),
    }
  }
  return Object.assign(new EventTarget(), {
    attributes,
    properties,
    animations,
    seen: undefined as string | undefined,
    clip: 'none',
    dataset: new Proxy({} as Record<string, string>, {
      get: (_, key) => attributes.get(nameOf(key)),
      set: (_, key, value: string) => Boolean(attributes.set(nameOf(key), value)),
      deleteProperty: (_, key) => attributes.delete(nameOf(key)) || true,
    }),
    style: {
      transform: '',
      setProperty: (name: string, value: string) => void properties.set(name, value),
      removeProperty: (name: string) => void properties.delete(name),
      getPropertyValue: (name: string) => properties.get(name) ?? '',
    },
    closest: () => null,
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
    toggleAttribute: (name: string, on: boolean) =>
      on ? attributes.set(name, '') : attributes.delete(name),
    scrollTo: () => undefined,
    animate: (keyframes: Record<string, string[]>, timing: KeyframeAnimationOptions) => {
      const animation = animate(keyframes, timing)
      animations.push(animation)
      return animation
    },
    ...props,
  })
}
type FakeElement = ReturnType<typeof element<object>>
const transformOf = (el: FakeElement) => el.seen ?? el.style.transform

function photoFrame() {
  const frame = element({ offsetLeft: 10, offsetTop: 260, offsetWidth: 380, offsetHeight: 280 })
  return Object.assign(frame, {
    getBoundingClientRect: (): Box => {
      const { x, y, scale } = parse(transformOf(frame))
      const [width, height] = [PHOTO.width * scale, PHOTO.height * scale]
      return {
        left: PHOTO.left + PHOTO.width / 2 + x - width / 2,
        top: PHOTO.top + PHOTO.height / 2 + y - height / 2,
        width,
        height,
      }
    },
  })
}

function setup({
  zoomedTo = 1,
  index = 1,
  length = 3,
  stride = 400,
  pageZoomed = false,
  reduced = false,
  overflows = true,
} = {}) {
  if (pageZoomed) vi.stubGlobal('visualViewport', { scale: 1.5 })
  const fakeBox = element({
    clientWidth: 400,
    clientHeight: 800,
    scrollWidth: overflows ? 800 : 400,
    scrollTop: 0,
    scrollHeight: 1600,
  })
  const { attributes, properties } = fakeBox
  const box = fakeBox as unknown as HTMLDialogElement
  const frame = photoFrame()
  const images = [element(), element()].map((img) =>
    Object.assign(img, {
      src: '',
      decode: vi.fn(() => Promise.resolve()),
      getBoundingClientRect: () => ({ top: 200, height: 400 }),
    }),
  )
  const peeks = images.map((img) => element({ hidden: false, querySelector: () => img }))
  const track = element({ offsetWidth: stride, querySelectorAll: () => peeks })

  const reducedMotion = { matches: reduced } as MediaQueryList
  const motion = createFrameMotion(frame as unknown as HTMLElement, reducedMotion)
  const pager = createPager({
    box,
    track: track as unknown as HTMLElement,
    motion,
    reducedMotion,
    displayUrl: (button) => button.dataset.url ?? '',
  })
  for (const name of ['pin', 'glide'] as const) vi.spyOn(motion, name)
  for (const name of ['drag', 'settle', 'letGo'] as const) vi.spyOn(pager, name)

  const isPageZoomed = () => pageZoomed
  const getGroupState = () => ({ index, length })
  const onSwipeCommit = vi.fn<(step: -1 | 1, from: Pose, speed: Point) => void>()
  const onDismiss = vi.fn<() => void>()
  const onMultiTouch = vi.fn<() => void>()
  const onPinchStart = vi.fn<() => void>()
  const settleFit = vi.fn<() => void>()
  const expand = vi.fn<(width: number, anchor: Point) => void>()
  const suppress = vi.fn<(ms: number) => void>()
  const live = { holding: false }

  const pinch = createPinch({
    box,
    motion,
    isPageZoomed,
    getNaturalWidth: () => 2400,
    getRoom: () => ({ width: 380, height: 760 }),
    collapse: () => {
      if (attributes.delete('data-zoomed')) motion.set({ x: 380, y: -40, scale: zoomedTo })
    },
    expand,
    settleFit,
    onStart: onPinchStart,
    onDismiss,
  })
  const gestures = createGestureController({
    els: { box },
    motion,
    pager,
    pinch,
    reducedMotion,
    clickSuppressor: {
      suppress,
      guard: () => undefined,
      press: () => undefined,
      isSuppressed: () => suppress.mock.calls.length > 0,
    },
    getGroupState,
    isLiveHolding: () => live.holding,
    onMultiTouch,
    onSwipeCommit,
    onDismiss,
  })
  const trackpad = createTrackpadSwipe({
    box,
    motion,
    pager,
    reducedMotion,
    isPageZoomed,
    getGroupState,
    onSwipeCommit,
  })
  const go = vi.fn<(target: number) => void>()
  const turn = createTurn({ box, motion, pager, getGroupState, go })
  if (zoomedTo > 1) attributes.set('data-zoomed', '')

  const fire = (type: string, props: object) => {
    const event = new Event(type, { cancelable: true })
    for (const [name, value] of Object.entries({ timeStamp: Date.now(), ...props })) {
      Object.defineProperty(event, name, { value })
    }
    box.dispatchEvent(event)
    return event
  }
  const at = (points: number[][]) => points.map(([clientX, clientY]) => ({ clientX, clientY }))
  return {
    attributes,
    properties,
    frame,
    track,
    trackpad,
    peeks,
    images,
    motion,
    pager,
    pinch,
    gestures,
    live,
    onSwipeCommit,
    onDismiss,
    onMultiTouch,
    onPinchStart,
    settleFit,
    expand,
    suppress,
    go,
    turn,
    fire,
    pose: () => parse(transformOf(frame)),
    setPose: (next: Pose) => motion.set(next),
    touch: (type: string, points: number[][], changed = points, props: object = {}) => {
      vi.advanceTimersByTime(16)
      return fire(type, { touches: at(points), changedTouches: at(changed), ...props })
    },
    wheel: (deltaX: number, deltaY = 0, props: object = {}) => {
      vi.advanceTimersByTime(8)
      return fire('wheel', {
        deltaX,
        deltaY,
        deltaMode: 0,
        ctrlKey: false,
        clientX: 200,
        clientY: 400,
        ...props,
      })
    },
  }
}
type Lightbox = ReturnType<typeof setup>

const pointOnPhoto = ({ x, y, scale }: Pose, [px, py]: number[]) => [
  (px - MIDDLE.x - x) / scale,
  (py - MIDDLE.y - y) / scale,
]

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('innerWidth', 400)
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('visualViewport', null)
  vi.stubGlobal('getComputedStyle', (el: FakeElement) => ({
    transform: transformOf(el),
    clipPath: el.clip,
    borderRadius: '6px',
  }))
  vi.stubGlobal(
    'DOMMatrixReadOnly',
    class {
      a: number
      e: number
      f: number
      constructor(transform: string) {
        const { x, y, scale } = parse(transform)
        this.a = scale
        this.e = x
        this.f = y
      }
    },
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('pinching', () => {
  test('zooming in at an edge never leaves a gap that would snap back on release', () => {
    const t = setup()
    const at = (spread: number) => [
      [30, 280 - spread],
      [30, 280 + spread],
    ]
    t.touch('touchstart', at(50))
    let before = t.pose()
    for (let spread = 50; spread <= 150; spread += 1) {
      t.touch('touchmove', at(spread))
      const now = t.pose()
      const reach = (length: number, room: number) => Math.max(0, (length * now.scale - room) / 2)
      expect(Math.abs(now.x)).toBeLessThanOrEqual(reach(380, 380) + 0.01)
      expect(Math.abs(now.y)).toBeLessThanOrEqual(reach(280, 760) + 0.01)
      expect(Math.hypot(now.x - before.x, now.y - before.y)).toBeLessThan(8)
      before = now
    }
    expect(before.x).toBeGreaterThan(300)
  })

  test('a photo caught away from the middle comes in gradually, without a jump', () => {
    const t = setup()
    t.setPose({ x: -60, y: 40, scale: 1 })
    const at = (spread: number) => [
      [200 - spread, 400],
      [200 + spread, 400],
    ]
    t.touch('touchstart', at(50))
    let before = t.pose()
    for (let spread = 50; spread <= 100; spread += 0.5) {
      t.touch('touchmove', at(spread))
      const now = t.pose()
      expect(Math.hypot(now.x - before.x, now.y - before.y)).toBeLessThan(8)
      before = now
    }
    expect(before.y).toBe(0)
  })

  test('shrinking to close still follows the fingers', () => {
    const t = setup()
    t.touch('touchstart', [
      [150, 400],
      [250, 400],
    ])
    t.touch('touchmove', [
      [180, 500],
      [220, 500],
    ])
    expect(t.pose().y).toBeCloseTo(100, 0)
  })

  test('zooming out from a corner arrives centred, without a jump on the way', () => {
    const t = setup({ zoomedTo: 3 })
    t.touch('touchstart', [
      [40, 600],
      [240, 800],
    ])
    let before = t.pose()
    expect(before).toEqual({ x: 380, y: -40, scale: 3 })
    for (let spread = 100; spread >= 100 / 3; spread -= 0.5) {
      t.touch('touchmove', [
        [140 - spread, 700 - spread],
        [140 + spread, 700 + spread],
      ])
      const now = t.pose()
      expect(Math.abs(now.x - before.x)).toBeLessThan(8)
      expect(Math.abs(now.y - before.y)).toBeLessThan(8)
      before = now
    }
    expect(before.scale).toBeCloseTo(1, 1)
    expect(Math.abs(before.x)).toBeLessThan(4)
    expect(before.y).toBeCloseTo(0)
  })

  test('a second finger on a shrunk photo does not change its size', () => {
    const t = setup()
    t.setPose({ x: 0, y: 120, scale: 0.8 })
    const fingers = [
      [150, 500],
      [250, 500],
    ]
    t.touch('touchstart', fingers)
    t.touch('touchmove', fingers)
    expect(t.pose().scale).toBeCloseTo(0.8)
    expect(t.pager.letGo).toHaveBeenCalled()
    t.touch('touchend', [], fingers)
    expect(t.onDismiss).not.toHaveBeenCalled()
  })

  test('leaves the gesture to the browser while the page itself is zoomed', () => {
    const t = setup({ pageZoomed: true })
    expect(t.wheel(0, -10, { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(t.fire('gesturestart', { scale: 1 }).defaultPrevented).toBe(false)
    expect(t.attributes.has('data-pinching')).toBe(false)
  })
})

describe('ending a pinch', () => {
  const pinch = (t: Lightbox, spread: number, end = 'touchend') => {
    t.touch('touchstart', [
      [150, 400],
      [250, 400],
    ])
    const fingers = [
      [200 - 50 * spread, 420],
      [200 + 50 * spread, 420],
    ]
    const moved = t.touch('touchmove', fingers)
    t.touch(end, [], fingers)
    return moved
  }

  test('keeps the size it reached, around the fingers, up to full resolution', () => {
    const t = setup()
    expect(pinch(t, 2).defaultPrevented).toBe(true)
    expect(t.onPinchStart).toHaveBeenCalledTimes(1)
    expect(t.expand).toHaveBeenCalledExactlyOnceWith(760, { x: 200, y: 420 }, undefined)
    expect(t.suppress).toHaveBeenCalled()
    expect(t.attributes.has('data-pinching')).toBe(false)
    const far = setup()
    pinch(far, 20)
    expect(far.expand.mock.calls[0][0]).toBeCloseTo(2400)
  })

  test('settles to fit when barely zoomed', () => {
    const t = setup()
    pinch(t, 1.03)
    expect(t.motion.glide).toHaveBeenCalledExactlyOnceWith(REST, expect.anything())
    expect(t.settleFit).toHaveBeenCalledTimes(1)
    expect(t.expand).not.toHaveBeenCalled()
  })

  test('closes only when fingers shrink a fitted photo far enough', () => {
    const closes = (t: Lightbox, spread: number, end?: string) => {
      pinch(t, spread, end)
      return t.onDismiss.mock.calls.length
    }
    expect(closes(setup(), 0.6)).toBe(1)
    expect(closes(setup(), 0.8)).toBe(0)
    expect(closes(setup(), 0.6, 'touchcancel')).toBe(0)
    expect(closes(setup({ zoomedTo: 2 }), 0.2)).toBe(0)
  })

  test('two fingers resting on a zoomed photo leave it under them', () => {
    const t = setup({ zoomedTo: 3 })
    const fingers = [
      [100, 300],
      [200, 500],
    ]
    t.touch('touchstart', fingers)
    t.touch('touchend', [], fingers)
    expect(t.expand).toHaveBeenCalledExactlyOnceWith(1140, { x: 150, y: 400 }, undefined)
  })

  test('lifting one finger pans on, and putting it back does not jump', () => {
    const t = setup()
    t.touch('touchstart', [
      [150, 400],
      [250, 400],
    ])
    t.touch('touchmove', [
      [100, 400],
      [300, 400],
    ])
    t.touch('touchend', [[300, 400]], [[100, 400]])
    expect(t.attributes.has('data-pinching')).toBe(true)
    t.touch('touchmove', [[330, 420]])
    expect(t.pose()).toEqual({ x: 30, y: 0, scale: 2 })
    const again = [
      [330, 420],
      [130, 420],
    ]
    t.touch('touchstart', again)
    t.touch('touchmove', again)
    expect(t.pose()).toEqual({ x: 30, y: 0, scale: 2 })
    expect(t.onPinchStart).toHaveBeenCalledTimes(1)
  })

  test('takes over from a pull and leaves nothing of it behind', () => {
    const t = setup()
    t.touch('touchstart', [[200, 400]])
    t.touch('touchmove', [[200, 420]])
    t.touch('touchmove', [[200, 500]])
    const fingers = [
      [200, 500],
      [300, 500],
    ]
    expect(t.touch('touchstart', fingers).defaultPrevented).toBe(true)
    expect(t.onMultiTouch).toHaveBeenCalled()
    expect(t.properties.has('--pull')).toBe(false)
    expect(t.attributes.has('data-pulling')).toBe(false)
    t.touch('touchmove', [
      [100, 500],
      [400, 500],
    ])
    t.touch('touchcancel', [])
    expect(t.expand).toHaveBeenCalledTimes(1)
    expect(t.motion.glide).not.toHaveBeenCalled()
  })
})

describe('pinching on a trackpad', () => {
  const pinchWheel = (t: Lightbox, deltaY: number, props: object = {}) =>
    t.wheel(0, deltaY, { ctrlKey: true, ...props })
  const gesture = (t: Lightbox, type: string, scale: number) =>
    t.fire(type, { scale, clientX: 200, clientY: 400 })

  test('ends once the wheel has been quiet, not between two steps', () => {
    const t = setup()
    expect(pinchWheel(t, -20).defaultPrevented).toBe(true)
    vi.advanceTimersByTime(100)
    pinchWheel(t, -20)
    vi.advanceTimersByTime(100)
    expect(t.attributes.has('data-pinching')).toBe(true)
    expect(t.expand).not.toHaveBeenCalled()
    vi.advanceTimersByTime(50)
    expect(t.attributes.has('data-pinching')).toBe(false)
    expect(t.expand).toHaveBeenCalledTimes(1)
  })

  test('zooms around the pointer, also after it moved', () => {
    const t = setup({ zoomedTo: 3 })
    pinchWheel(t, -30)
    const pointer = [300, 500]
    const under = pointOnPhoto(t.pose(), pointer)
    pinchWheel(t, -30, { clientX: 300, clientY: 500 })
    const now = pointOnPhoto(t.pose(), pointer)
    expect(now[0]).toBeCloseTo(under[0], 1)
    expect(now[1]).toBeCloseTo(under[1], 1)
  })

  test('never closes, and stops shrinking at some point', () => {
    const t = setup()
    for (let i = 0; i < 40; i++) pinchWheel(t, 30)
    expect(t.pose().scale).toBeGreaterThan(0.5)
    vi.advanceTimersByTime(200)
    expect(t.onDismiss).not.toHaveBeenCalled()
    expect(t.motion.glide).toHaveBeenCalledWith(REST, expect.anything())
    const small = setup()
    small.setPose({ x: 0, y: 0, scale: 0.6 })
    pinchWheel(small, 1)
    expect(small.pose().scale).toBeCloseTo(0.6)
  })

  test('Safari gestures zoom, and never close', () => {
    const t = setup()
    expect(gesture(t, 'gesturestart', 1).defaultPrevented).toBe(true)
    gesture(t, 'gesturechange', 2)
    expect(t.pose().scale).toBe(2)
    gesture(t, 'gestureend', 2)
    expect(t.expand).toHaveBeenCalledExactlyOnceWith(760, MIDDLE, undefined)
    const shrunk = setup()
    gesture(shrunk, 'gesturestart', 1)
    gesture(shrunk, 'gesturechange', 0.5)
    gesture(shrunk, 'gestureend', 0.5)
    expect(shrunk.motion.glide).toHaveBeenCalledWith(REST, expect.anything())
    expect(shrunk.onDismiss).not.toHaveBeenCalled()
  })

  test('gesture and wheel events that come with a touch pinch do not disturb it', () => {
    const t = setup()
    gesture(t, 'gesturestart', 1)
    gesture(t, 'gestureend', 1)
    t.touch('touchstart', [
      [150, 400],
      [250, 400],
    ])
    gesture(t, 'gesturestart', 1)
    t.touch('touchmove', [
      [100, 400],
      [300, 400],
    ])
    gesture(t, 'gesturechange', 5)
    pinchWheel(t, -30)
    t.wheel(30)
    gesture(t, 'gestureend', 5)
    expect(t.pose()).toEqual({ x: 0, y: 0, scale: 2 })
    expect(t.attributes.has('data-pinching')).toBe(true)
    expect(t.pager.drag).not.toHaveBeenCalled()
  })

  test('a pinch stopped by closing or by the next photo stays stopped', () => {
    const t = setup()
    gesture(t, 'gesturestart', 1)
    gesture(t, 'gesturechange', 1.5)
    t.pinch.cancel()
    const left = t.pose()
    gesture(t, 'gesturechange', 3)
    gesture(t, 'gestureend', 3)
    expect(t.pose()).toEqual(left)
    expect(t.expand).not.toHaveBeenCalled()
    pinchWheel(t, -30)
    t.pinch.cancel()
    t.touch('touchstart', [
      [150, 400],
      [250, 400],
    ])
    const held = t.pose()
    pinchWheel(t, -30)
    vi.advanceTimersByTime(200)
    expect(t.pose()).toEqual(held)
    expect(t.attributes.has('data-pinching')).toBe(true)
    expect(t.expand).not.toHaveBeenCalled()
  })

  test('a closing photo cannot be pinched', () => {
    const t = setup()
    t.attributes.set('data-closing', '')
    expect(pinchWheel(t, -30).defaultPrevented).toBe(true)
    gesture(t, 'gesturestart', 1)
    t.touch('touchstart', [
      [150, 400],
      [250, 400],
    ])
    expect(t.onPinchStart).not.toHaveBeenCalled()
  })
})

describe('tapping the backdrop', () => {
  const press = { isPrimary: true, button: 0, clientX: 5, clientY: 300 }
  const tap = (down: object = {}, up: object = down, between?: (t: Lightbox) => void) => {
    const t = setup()
    t.fire('pointerdown', { ...press, ...down })
    between?.(t)
    t.fire('pointerup', { ...press, ...up })
    return t.onDismiss.mock.calls.length
  }

  test('closes, even with a slightly unsteady finger', () => {
    expect(tap()).toBe(1)
    expect(tap({}, { clientX: 10, clientY: 304 })).toBe(1)
  })

  test.each<[string, object, object?, ((t: Lightbox) => void)?]>([
    ['a drag', {}, { clientY: 315 }],
    ['the right button', { button: 2 }],
    ['a second pointer', { isPrimary: false }],
    ['the photo', { target: element() }],
    ['a press that ends on the photo', {}, { target: element() }],
    ['the scrollbar', { clientX: 405 }],
    ['a cancelled press', {}, {}, (t) => t.fire('pointercancel', press)],
    ['the click after a gesture', {}, {}, (t) => t.suppress(400)],
    [
      'a pinch',
      {},
      {},
      (t) =>
        t.touch('touchstart', [
          [5, 300],
          [90, 300],
        ]),
    ],
  ])('%s does not close', (_, down, up, between) => {
    expect(tap(down, up, between)).toBe(0)
  })
})

describe('dragging with one finger', () => {
  test('pulling from the backdrop and pushing back does not close', () => {
    const t = setup()
    const press = { isPrimary: true, button: 0, clientX: 5, clientY: 300 }
    const own = (type: string) => t.fire(type, press)
    own('pointerdown')
    t.touch('touchstart', [[5, 300]])
    t.touch('touchmove', [[5, 320]])
    t.touch('touchmove', [[5, 450]])
    expect(Number(t.properties.get('--pull'))).toBeGreaterThan(0)
    t.touch('touchmove', [[5, 302]])
    own('pointerup')
    t.touch('touchend', [], [[5, 302]])
    expect(t.onDismiss).not.toHaveBeenCalled()
    expect(t.properties.has('--pull')).toBe(false)
  })

  test('leaves a closing photo alone', () => {
    const t = setup()
    t.touch('touchstart', [[200, 400]])
    t.touch('touchmove', [[200, 420]])
    t.touch('touchmove', [[200, 480]])
    t.attributes.set('data-closing', '')
    const closing = t.pose()
    expect(t.touch('touchmove', [[200, 500]]).defaultPrevented).toBe(true)
    t.touch('touchend', [], [[200, 500]])
    expect(t.pose()).toEqual(closing)
    expect(t.motion.glide).not.toHaveBeenCalled()
  })

  const drag = (t: Lightbox, points: number[][], props: object = {}) => {
    const [start, ...rest] = points
    t.touch('touchstart', [start], [start], props)
    return rest.map((point) => t.touch('touchmove', [point], [point], props))
  }

  test('a pull catches a moving photo and keeps it under the finger', () => {
    const t = setup()
    t.setPose({ x: 30, y: 60, scale: 0.9 })
    const moves = drag(t, [
      [150, 350],
      [150, 360],
    ])
    expect(t.pose()).toEqual({ x: 30, y: 60, scale: 0.9 })
    expect(t.attributes.has('data-pulling')).toBe(true)
    const under = pointOnPhoto(t.pose(), [150, 360])
    moves.push(t.touch('touchmove', [[190, 460]]))
    const now = pointOnPhoto(t.pose(), [190, 460])
    expect(now[0]).toBeCloseTo(under[0], 1)
    expect(now[1]).toBeCloseTo(under[1], 1)
    expect(moves.every((event) => event.defaultPrevented)).toBe(true)
  })

  test('a long pull closes, and a short one returns with the speed of the finger', () => {
    const long = setup()
    drag(long, [
      [200, 400],
      [200, 410],
      [200, 530],
    ])
    long.touch('touchend', [], [[200, 530]])
    expect(long.onDismiss).toHaveBeenCalledTimes(1)
    expect(long.attributes.has('data-pulling')).toBe(false)
    expect(long.suppress).toHaveBeenCalled()

    const letBack = (rise: number) => {
      const t = setup()
      drag(t, [
        [200, 400],
        [200, 410],
        [200, 490],
      ])
      vi.advanceTimersByTime(150)
      t.touch('touchmove', [[200, 490]])
      t.touch('touchend', [], [[200, 490 - rise]])
      expect(t.onDismiss).not.toHaveBeenCalled()
      expect(t.pager.settle).not.toHaveBeenCalled()
      const [to, options] = vi.mocked(t.motion.glide).mock.calls[0]
      expect(to).toBe(REST)
      expect(options!.from!.y).toBeGreaterThan(50)
      return options!.easing
    }
    expect(letBack(0)).not.toBe(letBack(30))
  })

  test('a flick turns the page from where it is, but not after a stop', () => {
    const points = [
      [300, 400],
      [290, 400],
      [240, 400],
      [190, 400],
    ]
    const flick = setup()
    drag(flick, points)
    flick.touch('touchend', [], [[190, 400]])
    const [step, from, speed] = flick.onSwipeCommit.mock.calls[0]
    expect(step).toBe(1)
    expect(from).toEqual({ x: -100, y: 0, scale: 1 })
    expect(speed.x).toBeLessThan(-1)
    expect(flick.suppress).toHaveBeenCalled()
    const stopped = setup()
    drag(stopped, points)
    vi.advanceTimersByTime(150)
    stopped.touch('touchend', [], [[190, 400]])
    expect(stopped.onSwipeCommit).not.toHaveBeenCalled()
    expect(stopped.pager.settle).toHaveBeenCalledTimes(1)
  })

  test('the first photo gives a little towards the missing side only', () => {
    const first = setup({ index: 0 })
    drag(first, [
      [100, 400],
      [110, 400],
      [350, 400],
    ])
    expect(first.pose().x).toBeGreaterThan(0)
    expect(first.pose().x).toBeLessThan(130)
    first.touch('touchend', [], [[350, 400]])
    expect(first.onSwipeCommit).not.toHaveBeenCalled()
    first.setPose(REST)
    drag(first, [
      [350, 400],
      [340, 400],
      [140, 400],
    ])
    expect(first.pose().x).toBe(-200)
  })

  test.each([10, 390])('a swipe from the screen edge at %s is left to the browser', (x) => {
    const t = setup()
    const inwards = x < 200 ? 1 : -1
    drag(t, [
      [x, 400],
      [x + 10 * inwards, 400],
      [x + 300 * inwards, 400],
    ])
    t.touch('touchend', [], [[x + 300 * inwards, 400]])
    expect(t.pager.drag).not.toHaveBeenCalled()
    expect(t.onSwipeCommit).not.toHaveBeenCalled()
  })

  test('a drag that starts on a button moves nothing, not even the page behind', () => {
    const target = { closest: () => element() }
    for (const end of [
      [200, 700],
      [50, 400],
    ]) {
      const t = setup()
      const moves = drag(t, [[200, 400], [(200 * 9 + end[0]) / 10, (400 * 9 + end[1]) / 10], end], {
        target,
      })
      t.touch('touchend', [], [end], { target })
      expect(moves.every((event) => event.defaultPrevented)).toBe(true)
      expect(t.pose()).toEqual(REST)
      expect(t.attributes.has('data-pulling')).toBe(false)
      expect(t.onDismiss).not.toHaveBeenCalled()
      expect(t.onSwipeCommit).not.toHaveBeenCalled()
    }
  })

  test('a zoomed photo scrolls natively, except past its top or bottom', () => {
    const prevented = (end: number[]) => {
      const t = setup({ zoomedTo: 2 })
      const moves = drag(t, [[200, 400], [(200 * 9 + end[0]) / 10, (400 * 9 + end[1]) / 10], end])
      t.touch('touchend', [], [end])
      expect(t.pose()).toEqual(REST)
      expect(t.onDismiss).not.toHaveBeenCalled()
      expect(t.onSwipeCommit).not.toHaveBeenCalled()
      return moves.map((event) => event.defaultPrevented)
    }
    expect(prevented([200, 700])).toEqual([true, true])
    expect(prevented([200, 100])).toEqual([false, false])
    expect(prevented([350, 420])).toEqual([false, false])
  })

  test('a zoomed photo with no width to scroll turns the page sideways', () => {
    const t = setup({ zoomedTo: 2, overflows: false })
    drag(t, [
      [300, 400],
      [280, 402],
      [100, 404],
    ])
    expect(t.pose().x).toBeLessThan(0)
    t.touch('touchend', [], [[90, 404]])
    expect(t.onSwipeCommit.mock.calls[0][0]).toBe(1)
    const reading = setup({ zoomedTo: 2, overflows: false })
    drag(reading, [
      [300, 400],
      [288, 392],
      [100, 270],
    ])
    reading.touch('touchend', [], [[100, 270]])
    expect(reading.onSwipeCommit).not.toHaveBeenCalled()
    expect(reading.pose()).toEqual(REST)
  })

  test('a held Live Photo stays still, and so does the finger that was on it', () => {
    const t = setup()
    t.live.holding = true
    drag(t, [
      [200, 400],
      [200, 420],
      [200, 600],
    ])
    expect(t.pose()).toEqual(REST)
    t.live.holding = false
    t.gestures.clear()
    t.touch('touchmove', [[200, 620]])
    t.touch('touchmove', [[200, 700]])
    expect(t.pose()).toEqual(REST)
  })

  test('a cancelled touch lets the photo back without closing', () => {
    const t = setup()
    drag(t, [
      [200, 400],
      [200, 410],
      [200, 600],
    ])
    t.touch('touchcancel', [])
    expect(t.onDismiss).not.toHaveBeenCalled()
    expect(t.properties.has('--pull')).toBe(false)
    expect(t.attributes.has('data-pulling')).toBe(false)
    expect(vi.mocked(t.motion.glide).mock.calls[0][0]).toBe(REST)
  })

  test('under reduced motion the photo stays, but pulling and swiping still work', () => {
    const pull = setup({ reduced: true })
    drag(pull, [
      [200, 400],
      [200, 410],
      [200, 600],
    ])
    expect(pull.pose()).toEqual(REST)
    expect(Number(pull.properties.get('--pull'))).toBeGreaterThan(0)
    pull.touch('touchend', [], [[200, 600]])
    expect(pull.onDismiss).toHaveBeenCalledTimes(1)
    const swipe = setup({ reduced: true })
    drag(swipe, [
      [350, 400],
      [340, 400],
      [80, 400],
    ])
    expect(swipe.pose()).toEqual(REST)
    vi.advanceTimersByTime(150)
    swipe.touch('touchend', [], [[80, 400]])
    expect(swipe.onSwipeCommit).toHaveBeenCalledTimes(1)
  })

  test('is left to the browser while the page itself is zoomed', () => {
    const t = setup({ pageZoomed: true })
    const moves = drag(t, [
      [200, 400],
      [200, 420],
      [200, 600],
    ])
    expect(moves.some((event) => event.defaultPrevented)).toBe(false)
    expect(t.pose()).toEqual(REST)
  })

  test('past half a page goes on, and the last photo pulls back', () => {
    const swipe = (t: ReturnType<typeof setup>) => {
      t.touch('touchstart', [[350, MIDDLE.y]])
      t.touch('touchmove', [[340, MIDDLE.y]])
      t.touch('touchmove', [[80, MIDDLE.y]])
      t.touch('touchend', [], [[80, MIDDLE.y]])
    }
    const middle = setup()
    swipe(middle)
    expect(middle.onSwipeCommit.mock.calls[0][0]).toBe(1)
    const last = setup({ index: 2 })
    swipe(last)
    expect(last.onSwipeCommit).not.toHaveBeenCalled()
    expect(last.pager.settle).toHaveBeenCalled()
  })
})

describe('pinching right after a short trackpad swipe', () => {
  test('is not pulled back by what is left of the swipe', () => {
    const t = setup()
    t.wheel(20)
    t.wheel(0, -20, { ctrlKey: true })
    for (let i = 0; i < 20; i++) t.wheel(0, -5, { ctrlKey: true })
    expect(t.attributes.has('data-pinching')).toBe(true)
    expect(t.pager.settle).not.toHaveBeenCalled()
    expect(t.pager.letGo).toHaveBeenCalled()
  })
})

describe('swiping on a trackpad', () => {
  const stream = (t: ReturnType<typeof setup>, sizes: number[]) => sizes.map((x) => t.wheel(x))

  test('one swipe turns one page, however long its momentum', () => {
    const t = setup()
    const events = stream(t, [10, 30, 50, 60, 55, 50, 44, 38, 30, 24, 18, 12, 8, 5, 3, 1])
    expect(t.onSwipeCommit).toHaveBeenCalledTimes(1)
    expect(t.onSwipeCommit.mock.calls[0][0]).toBe(1)
    expect(events.every((event) => event.defaultPrevented)).toBe(true)
  })

  test('a second push during the momentum turns again', () => {
    const t = setup()
    stream(t, [30, 60, 60, 40, 20, 10, 6, 20, 50, 70])
    expect(t.onSwipeCommit).toHaveBeenCalledTimes(2)
  })

  test('springs back at the end of the set and after a short push', () => {
    const end = setup({ index: 2 })
    stream(end, [20, 60, 70, 60, 40, 30, 20, 10])
    expect(end.onSwipeCommit).not.toHaveBeenCalled()
    expect(end.pager.settle).toHaveBeenCalledTimes(1)
    const short = setup()
    stream(short, [4, 6, 6])
    vi.advanceTimersByTime(200)
    expect(short.pager.settle).toHaveBeenCalledTimes(1)
  })

  test('turns after 160px or a quarter page, with the speed of the push', () => {
    const wide = setup({ stride: 1200 })
    stream(wide, [80, 79])
    expect(wide.onSwipeCommit).not.toHaveBeenCalled()
    stream(wide, [80])
    expect(wide.onSwipeCommit).toHaveBeenCalledTimes(1)
    const narrow = setup()
    stream(narrow, [200])
    const from = { x: -200, y: 0, scale: 1 }
    expect(narrow.onSwipeCommit).toHaveBeenCalledExactlyOnceWith(1, from, { x: -4, y: 0 })
    vi.advanceTimersByTime(500)
    expect(narrow.pager.settle).not.toHaveBeenCalled()
  })

  test('uneven momentum is not a new push', () => {
    const t = setup()
    stream(t, [30, 60, 60, 40, 44, 30, 36, 20, 24, 10, 6, 9, 3, 7, 2, 5])
    expect(t.onSwipeCommit).toHaveBeenCalledTimes(1)
    expect(t.pager.drag).toHaveBeenCalledTimes(3)
  })

  test('after a pause even a gentle push drags again, from where the photo is', () => {
    const t = setup()
    stream(t, [60, 70])
    vi.advanceTimersByTime(130)
    t.setPose({ x: 90, y: 0, scale: 1 })
    stream(t, [12, 7])
    expect(t.pose().x).toBe(71)
    expect(t.pager.settle).not.toHaveBeenCalled()
  })

  test('waits for the fingers to pause before letting back', () => {
    const t = setup()
    stream(t, [8])
    vi.advanceTimersByTime(100)
    stream(t, [3])
    vi.advanceTimersByTime(100)
    expect(t.pager.settle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(30)
    expect(vi.mocked(t.pager.settle).mock.calls[0][0].x).toBe(-11)
  })

  test('the first photo gives a little and does not turn back', () => {
    const t = setup({ index: 0 })
    stream(t, [-60, -70, -60])
    expect(t.pose().x).toBeGreaterThan(0)
    expect(t.pose().x).toBeLessThan(100)
    expect(t.onSwipeCommit).not.toHaveBeenCalled()
  })

  test('counts mouse wheel lines as more than pixels', () => {
    const t = setup()
    t.wheel(3, 0, { deltaMode: 1 })
    expect(t.pose().x).toBe(-48)
  })

  test('turns without dragging under reduced motion', () => {
    const t = setup({ reduced: true })
    stream(t, [60, 60])
    expect(t.pager.drag).not.toHaveBeenCalled()
    expect(t.onSwipeCommit).toHaveBeenCalledTimes(1)
  })

  test('a scroll that drifts sideways is not a swipe, but a swipe that drifts is', () => {
    const scroll = setup()
    scroll.wheel(2, 40)
    stream(scroll, [10, 10])
    expect(scroll.pager.drag).not.toHaveBeenCalled()
    const swipe = setup()
    swipe.wheel(20)
    expect(swipe.wheel(12, 20).defaultPrevented).toBe(true)
  })

  test('leaves pinches and a zoomed page alone', () => {
    const pinch = setup()
    pinch.wheel(60, 0, { ctrlKey: true })
    expect(pinch.pager.drag).not.toHaveBeenCalled()
    const zoomedPage = setup({ pageZoomed: true })
    expect(zoomedPage.wheel(60).defaultPrevented).toBe(false)
    expect(zoomedPage.pager.drag).not.toHaveBeenCalled()
  })

  test('ignores vertical scrolling, zoomed photos and closing ones', () => {
    const t = setup()
    expect(t.wheel(2, 40).defaultPrevented).toBe(false)
    t.attributes.set('data-zoomed', '')
    expect(t.wheel(60).defaultPrevented).toBe(false)
    t.attributes.delete('data-zoomed')
    t.attributes.set('data-closing', '')
    stream(t, [60, 60, 60, 60])
    expect(t.pager.drag).not.toHaveBeenCalled()
  })

  test('turns the page of a zoomed photo that has no width to scroll, and still scrolls it', () => {
    const t = setup({ zoomedTo: 2, overflows: false })
    expect(t.wheel(0, 40).defaultPrevented).toBe(false)
    vi.advanceTimersByTime(200)
    stream(t, [40, 60, 60])
    expect(t.onSwipeCommit.mock.calls[0][0]).toBe(1)
  })

  test('a short push does not pull back a photo that was zoomed meanwhile', () => {
    const t = setup()
    t.wheel(8)
    t.attributes.set('data-zoomed', '')
    vi.advanceTimersByTime(500)
    expect(t.pager.settle).not.toHaveBeenCalled()
    expect(t.pager.letGo).toHaveBeenCalled()
  })

  test('a swipe stopped by closing or by the next photo does not come back', () => {
    const t = setup()
    t.wheel(8)
    t.trackpad.cancel()
    vi.advanceTimersByTime(500)
    expect(t.pager.settle).not.toHaveBeenCalled()
  })
})

describe('turning by button', () => {
  const click = (detail: number) => ({ detail }) as MouseEvent

  test('a click past either end, or while closing, leaves a running slide alone', () => {
    const last = setup({ index: 2 })
    last.turn.byButton(1)(click(1))
    const first = setup({ index: 0 })
    first.turn.byButton(-1)(click(1))
    const closing = setup()
    closing.attributes.set('data-closing', '')
    closing.turn.byButton(1)(click(1))
    for (const t of [last, first, closing]) {
      expect(t.motion.pin).not.toHaveBeenCalled()
      expect(t.go).not.toHaveBeenCalled()
    }
  })

  test('slides in from the next page for a pointer, and switches at once for a key', () => {
    const t = setup()
    t.turn.byButton(1)(click(1))
    expect(t.go).toHaveBeenCalledWith(2)
    expect(vi.mocked(t.pager.settle).mock.calls[0][0].x).toBe(400)
    const byKey = setup()
    byKey.turn.byButton(1)(click(0))
    expect(byKey.go).toHaveBeenCalledWith(2)
    expect(byKey.pager.settle).not.toHaveBeenCalled()
  })
  test('a zoomed photo is switched, not slid', () => {
    const t = setup({ zoomedTo: 2 })
    t.turn.byButton(1)(click(1))
    expect(t.go).toHaveBeenCalledWith(2)
    expect(t.pager.settle).not.toHaveBeenCalled()
  })

  test('a slide caught on its way goes on from there', () => {
    const t = setup()
    t.setPose({ x: 50, y: 0, scale: 1 })
    t.turn.byButton(1)(click(1))
    expect(vi.mocked(t.pager.settle).mock.calls[0][0].x).toBe(450)
  })
})

describe('landing a swipe', () => {
  test.each(['a swipe', 'a button'])('showing the next photo does not stop %s', (by) => {
    const t = setup()
    t.go.mockImplementation(() => {
      t.pager.reset()
      t.motion.clear()
    })
    if (by === 'a swipe') t.turn.bySwipe(1, { x: -150, y: 0, scale: 1 }, { x: -1, y: 0 })
    else t.turn.byButton(1)({ detail: 1 } as MouseEvent)
    for (const { animations } of [t.track, t.frame]) {
      expect(animations).toHaveLength(1)
      expect(animations[0].cancel).not.toHaveBeenCalled()
    }
    expect(t.attributes.has('data-swiping')).toBe(true)
  })

  test('the next photo comes in one page behind the finger, faster after a flick', () => {
    const land = (speed: number) => {
      const t = setup()
      t.turn.bySwipe(1, { x: -150, y: 0, scale: 1 }, { x: speed, y: 0 })
      expect(t.go).toHaveBeenCalledExactlyOnceWith(2)
      const [from, timing] = vi.mocked(t.pager.settle).mock.calls[0]
      expect(from.x).toBe(250)
      return timing!.duration
    }
    expect(land(-2)).toBeLessThan(land(0))
  })

  test('does nothing past the last photo or while closing', () => {
    const last = setup({ index: 2 })
    const closing = setup()
    closing.attributes.set('data-closing', '')
    for (const t of [last, closing]) {
      t.turn.bySwipe(1, REST, { x: -1, y: 0 })
      expect(t.go).not.toHaveBeenCalled()
      expect(t.pager.settle).not.toHaveBeenCalled()
    }
  })
})

describe('moving the photo and its neighbours together', () => {
  const TIMING = { duration: 300, easing: 'linear' }
  const from = { x: 120, y: 0, scale: 1 }
  const settled = () => vi.advanceTimersByTimeAsync(0)

  test('a drag moves both, and settling plays both from there to rest', async () => {
    const t = setup()
    t.pager.drag(from)
    expect(t.pose().x).toBe(120)
    expect(parse(t.track.style.transform).x).toBe(120)
    expect(t.attributes.has('data-swiping')).toBe(true)
    t.pager.settle(from, TIMING)
    const [slide] = t.track.animations
    const [glide] = t.frame.animations
    expect(slide.keyframes.transform.map((x) => parse(x).x)).toEqual([120, 0])
    expect(glide.keyframes.transform.map((x) => parse(x).x)).toEqual([120, 0])
    expect(slide.timing).toEqual(TIMING)
    expect(glide.timing).toEqual(TIMING)
    expect(t.attributes.has('data-swiping')).toBe(true)
    slide.finish()
    await settled()
    expect(t.track.style.transform).toBe('')
    expect(t.attributes.has('data-swiping')).toBe(false)
  })

  test('a drag during the slide stops it for good', async () => {
    const t = setup()
    t.pager.settle(from, TIMING)
    t.pager.drag({ x: 70, y: 0, scale: 1 })
    await settled()
    expect(t.track.animations[0].cancel).toHaveBeenCalled()
    expect(t.frame.animations[0].cancel).toHaveBeenCalled()
    expect(parse(t.track.style.transform).x).toBe(70)
    expect(t.attributes.has('data-swiping')).toBe(true)
  })

  test('a new slide stops the one before and starts from its own place', () => {
    const t = setup()
    t.pager.settle(from, TIMING)
    t.pager.settle({ x: 300, y: 0, scale: 1 }, TIMING)
    expect(t.track.animations[0].cancel).toHaveBeenCalled()
    expect(t.track.animations[1].cancel).not.toHaveBeenCalled()
    expect(parse(t.frame.animations[1].keyframes.transform[0]).x).toBe(300)
  })

  test('letting go of a drag slides the neighbours away, once', () => {
    const t = setup()
    t.pager.letGo()
    expect(t.track.animations).toHaveLength(0)
    t.pager.drag(from)
    t.pager.letGo()
    t.pager.letGo()
    expect(t.track.animations).toHaveLength(1)
    expect(parse(t.track.animations[0].keyframes.transform[0]).x).toBe(120)
  })

  test('jumps to rest under reduced motion or with nothing to play', () => {
    for (const [t, timing] of [
      [setup({ reduced: true }), TIMING],
      [setup(), undefined],
    ] as const) {
      t.pager.drag({ x: 0.4, y: 0, scale: 1 })
      t.pager.settle({ x: 0.4, y: 0, scale: 1 }, timing)
      expect(t.track.animations).toHaveLength(0)
      expect(t.track.style.transform).toBe('')
      expect(t.attributes.has('data-swiping')).toBe(false)
    }
  })

  test('shows the photo before on one side and the one after on the other', () => {
    const t = setup()
    const button = (url: string) => {
      const el = element()
      Object.assign(el.dataset, { url, width: '4', height: '3' })
      return el as unknown as HTMLButtonElement
    }
    const before = button('/a.webp')
    t.pager.fill(before, button('/b.webp'))
    expect(t.images.map((img) => img.src)).toEqual(['/a.webp', '/b.webp'])
    before.dataset.url = '/a-sharp.webp'
    t.pager.refresh()
    expect(t.images[0].src).toBe('/a-sharp.webp')
    t.images[1].setAttribute('src', '/b.webp')
    t.pager.fill(button('/c.webp'), button(''))
    expect(t.images[1].hasAttribute('src')).toBe(false)
    t.pager.fill(undefined, button('/d.webp'))
    expect(t.peeks.map((peek) => peek.hidden)).toEqual([true, false])
    expect(['--w', '--h'].map((name) => t.images[0].style.getPropertyValue(name))).toEqual([
      '4',
      '3',
    ])
  })
})

describe('moving the photo', () => {
  const SEEN = { x: 40, y: 30, scale: 0.8 }
  const seen = 'translate(40px, 30px) scale(0.8)'
  const THUMB: Box = { left: 20, top: 600, width: 95, height: 70 }

  test('catching an animation holds the photo where it is seen', () => {
    const t = setup()
    t.motion.glide(REST, { from: { x: 90, y: 0, scale: 1 } })
    t.frame.seen = seen
    expect(t.motion.pin()).toEqual(SEEN)
    expect(t.frame.animations[0].cancel).toHaveBeenCalled()
    t.frame.seen = undefined
    expect(t.pose()).toEqual(SEEN)
  })

  test('knows its place in the layout whatever transform is on it', () => {
    const t = setup()
    t.setPose(SEEN)
    const box = t.motion.layout()
    for (const side of ['left', 'top', 'width', 'height'] as const) {
      expect(box[side]).toBeCloseTo(PHOTO[side])
    }
    const over = t.motion.poseOver(t.frame.getBoundingClientRect())
    for (const key of ['x', 'y', 'scale'] as const) expect(over[key]).toBeCloseTo(SEEN[key])
  })

  test('glides from where it is seen and ends without a transform', () => {
    const t = setup()
    t.setPose(SEEN)
    t.motion.glide(REST)
    expect(t.frame.animations[0].keyframes.transform.map(parse)).toEqual([SEEN, REST])
    expect(t.frame.style.transform).toBe('')
    const reduced = setup({ reduced: true })
    reduced.setPose(SEEN)
    reduced.motion.glide(REST)
    expect(reduced.frame.animations).toHaveLength(0)
    expect(reduced.frame.style.transform).toBe('')
  })

  test('a gesture that catches an opening photo lets its crop finish', () => {
    const t = setup()
    t.motion.morphFrom(THUMB, 6, false, 300)
    const [open, openCrop] = t.frame.animations
    t.motion.pin()
    expect(open.cancel).toHaveBeenCalled()
    expect(openCrop.cancel).not.toHaveBeenCalled()
  })

  test('closing finishes even when the animation never reports its end', async () => {
    const t = setup()
    const done = vi.fn<() => void>()
    void t.motion.morphTo(THUMB, 6, false, 300).then(done)
    await vi.advanceTimersByTimeAsync(300)
    expect(done).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(done).toHaveBeenCalledTimes(1)
  })

  test('closing while opening goes on from the shown place and crop, and stays there', async () => {
    const t = setup()
    t.motion.morphFrom(THUMB, 6, false, 300)
    const [open, openCrop] = t.frame.animations
    expect(parse(open.keyframes.transform[0])).toEqual({ x: -132.5, y: 235, scale: 0.25 })
    t.frame.seen = seen
    t.frame.clip = 'inset(5% round 4px)'
    const closed = t.motion.morphTo(THUMB, 6, false, 300)
    expect(open.cancel).toHaveBeenCalled()
    expect(openCrop.cancel).toHaveBeenCalled()
    const [close, closeCrop] = t.frame.animations.slice(2)
    expect(parse(close.keyframes.transform[0])).toEqual(SEEN)
    expect(parse(close.keyframes.transform[1]).scale).toBe(0.25)
    expect(closeCrop.keyframes.clipPath[0]).toBe('inset(5% round 4px)')
    expect([close.timing.fill, closeCrop.timing.fill]).toEqual(['forwards', 'forwards'])
    close.finish()
    await closed
    t.motion.clear()
    expect(close.cancel).toHaveBeenCalled()
    expect(closeCrop.cancel).toHaveBeenCalled()
  })
})

describe('buttons and keys during a pinch or while closing', () => {
  const busy = ['data-closing', 'data-pinching']

  const zoomable = () => {
    const t = setup()
    const zoomBtn = element({ hidden: false })
    const onBeforeZoomIn = vi.fn<() => void>()
    const box = Object.assign(element(), { attributes: t.attributes })
    Object.assign(box, { open: true, clientWidth: 400, clientHeight: 800 })
    box.hasAttribute = (name) => t.attributes.has(name)
    const zoom = createZoomController({
      els: { box, frame: t.frame, zoomBtn, closeBtn: element() },
      root: element(),
      motion: t.motion,
      announce: () => undefined,
      clickSuppressor: { suppress: t.suppress, isSuppressed: () => false },
      getDimensions: () => ({ naturalW: 2400, naturalH: 1768 }),
      onBeforeZoomIn,
      onZoomedIn: () => undefined,
    } as unknown as ZoomControllerOptions)
    return { attributes: t.attributes, zoom, zoomBtn, onBeforeZoomIn }
  }

  test('do not zoom', () => {
    const idle = zoomable()
    idle.zoom.setZoom(true)
    expect(idle.onBeforeZoomIn).toHaveBeenCalledTimes(1)
    for (const state of busy) {
      const { attributes, zoom, onBeforeZoomIn } = zoomable()
      attributes.set(state, '')
      zoom.setZoom(true)
      expect(onBeforeZoomIn).not.toHaveBeenCalled()
    }
  })

  test('the zoom button waits for a pinch to end before it changes', () => {
    const { attributes, zoom, zoomBtn } = zoomable()
    const pressed = () => zoomBtn.getAttribute('aria-pressed')
    zoom.expand(760, MIDDLE)
    expect(pressed()).toBe('true')
    zoom.collapse()
    attributes.set('data-pinching', '')
    zoom.sync()
    expect(pressed()).toBe('true')
    attributes.delete('data-pinching')
    zoom.sync()
    expect(pressed()).toBe('false')
  })

  const playable = () => {
    vi.stubGlobal('window', new EventTarget())
    const [box, frame, liveBtn] = [element({ open: true }), element(), element()]
    const video = element({
      paused: true,
      readyState: 0,
      play: vi.fn(() => Promise.resolve()),
      requestVideoFrameCallback: () => 1,
      cancelVideoFrameCallback: () => undefined,
    })
    const onBeforeHoldStart = vi.fn<() => void>()
    const live = createLiveController({
      els: { box, frame, video, liveBtn, closeBtn: element() },
      reducedMotion: Object.assign(new EventTarget(), { matches: false }),
      announce: () => undefined,
      clickSuppressor: { suppress: () => undefined, isSuppressed: () => false },
      onBeforeHoldStart,
      exitZoom: () => undefined,
    } as unknown as LiveControllerOptions)
    live.setSource('/live.mp4', 4, 3)
    const hold = () => {
      const down = { isPrimary: true, button: 0, pointerId: 1, clientX: 0, clientY: 0 }
      frame.dispatchEvent(Object.assign(new Event('pointerdown'), down))
    }
    return { attributes: box.attributes, video, live, hold, onBeforeHoldStart }
  }

  test('do not play a Live Photo', () => {
    const idle = playable()
    idle.live.toggle()
    expect(idle.video).toHaveProperty('play.mock.calls.length', 1)
    for (const state of busy) {
      const { attributes, video, live } = playable()
      attributes.set(state, '')
      live.toggle()
      live.triggerAutoPreview(() => true)
      expect(video).toHaveProperty('play.mock.calls.length', 0)
    }
  })

  test('a hold does not take a closing photo back', () => {
    const idle = playable()
    idle.hold()
    vi.advanceTimersByTime(300)
    expect(idle.onBeforeHoldStart).toHaveBeenCalledTimes(1)
    const closing = playable()
    closing.hold()
    closing.attributes.set('data-closing', '')
    vi.advanceTimersByTime(300)
    closing.hold()
    vi.advanceTimersByTime(300)
    expect(closing.onBeforeHoldStart).not.toHaveBeenCalled()
  })
})

describe('letting go of a pinch below full size', () => {
  const pinchIn = (t: ReturnType<typeof setup>, steps: number[]) => {
    const fingers = (spread: number) => [
      [200 - spread, 400],
      [200 + spread, 400],
    ]
    t.touch('touchstart', fingers(steps[0]))
    for (const spread of steps) {
      vi.advanceTimersByTime(16)
      t.touch('touchmove', fingers(spread))
    }
    return () => t.touch('touchend', [], fingers(steps[steps.length - 1]))
  }
  const curve = (t: ReturnType<typeof setup>) => {
    const { easing } = vi.mocked(t.motion.glide).mock.calls[0][1]!
    return easing!
      .match(/linear\((.*)\)/)![1]
      .split(', ')
      .map(Number)
  }

  test('bounces a little past full size, and keeps the speed of the fingers', () => {
    const held = setup({ zoomedTo: 1.5 })
    const release = pinchIn(held, [100, 80, 60, 50, 45])
    vi.advanceTimersByTime(300)
    release()
    const calm = curve(held)
    expect(Math.max(...calm)).toBeGreaterThan(1.005)
    expect(Math.max(...calm)).toBeLessThan(1.1)
    const moving = setup({ zoomedTo: 1.5 })
    pinchIn(moving, [100, 80, 60, 50, 45])()
    expect(curve(moving)[1]).toBeLessThan(calm[1])
  })

  test('returns as soon as the first finger lifts, but goes on panning a larger photo', () => {
    const small = setup({ zoomedTo: 1.5 })
    pinchIn(small, [100, 80, 60, 45])
    small.touch('touchend', [[155, 400]], [[245, 400]])
    expect(small.motion.glide).toHaveBeenCalledTimes(1)
    small.touch('touchmove', [[100, 300]])
    small.touch('touchend', [], [[100, 300]])
    expect(small.motion.glide).toHaveBeenCalledTimes(1)
    const large = setup({ zoomedTo: 3 })
    pinchIn(large, [100, 90])
    large.touch('touchend', [[110, 400]], [[290, 400]])
    expect(large.expand).not.toHaveBeenCalled()
    large.touch('touchend', [], [[110, 400]])
    expect(large.expand).toHaveBeenCalledTimes(1)
  })

  test('a trackpad keeps giving instead of hitting a wall, then returns promptly', () => {
    const t = setup()
    const sizes = Array.from({ length: 16 }, () => {
      t.wheel(0, 12, { ctrlKey: true, clientY: 400 })
      return t.pose().scale
    })
    sizes.forEach((size, i) => i > 0 && expect(size).toBeLessThan(sizes[i - 1]))
    vi.advanceTimersByTime(80)
    expect(t.motion.glide).toHaveBeenCalledTimes(1)
  })
})
