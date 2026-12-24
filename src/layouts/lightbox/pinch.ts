import {
  easeIntoView,
  keepInView,
  maxPinchScale,
  REST,
  RESIST_CLOSING,
  RESIST_UNDER,
  resistScale,
  scaleAround,
  unresistScale,
  wheelZoomFactor,
  type Point,
  type Pose,
  type Size,
} from './geometry'
import type { FrameMotion } from './motion'
import { RETURN_QUIET_MS, sizeTiming, type Timing } from './spring'
import type { LightboxState } from './state'

const SETTLE_TO_FIT = 1.05
const DISMISS_BELOW = 0.7
const WHEEL_END_MS = 140
const WHEEL_FLOOR = 0.1
const SPEED_WINDOW_MS = 80

type Source = 'touch' | 'wheel' | 'gesture'
type GestureEvent = UIEvent & { scale: number; clientX: number; clientY: number }

export interface PinchOptions {
  box: HTMLDialogElement
  state: LightboxState
  motion: FrameMotion
  isPageZoomed: () => boolean
  getNaturalWidth: () => number
  getRoom: () => Size
  collapse: () => void
  expand: (width: number, anchor: Point, timing: Timing | undefined) => void
  settleFit: () => void
  onStart: () => void
  onDismiss: () => void
}

export function createPinch({
  box,
  state,
  motion,
  isPageZoomed,
  getNaturalWidth,
  getRoom,
  collapse,
  expand,
  settleFit,
  onStart,
  onDismiss,
}: PinchOptions) {
  let source: Source | undefined
  let wheelEnd: ReturnType<typeof setTimeout> | undefined
  let fromFit = false
  let under = RESIST_UNDER
  let samples: { t: number; scale: number }[] = []
  let raw = 1
  let began = 1
  let last: Point = { x: 0, y: 0 }
  let base: {
    pose: Pose
    raw: number
    point: Point
    spread: number
    centre: Point
    max: number
    photo: Size
    room: Size
  }

  const rebase = (point: Point, spread: number) => {
    const pose = motion.pin()
    const own = motion.layout()
    const max = maxPinchScale(getNaturalWidth(), own.width)
    raw = unresistScale(pose.scale, max, under)
    base = {
      pose,
      raw,
      point,
      spread,
      centre: { x: own.left + own.width / 2, y: own.top + own.height / 2 },
      max,
      photo: own,
      room: getRoom(),
    }
    last = point
  }

  const speed = () => {
    const now = performance.now()
    const recent = samples.filter(({ t }) => now - t <= SPEED_WINDOW_MS)
    if (recent.length < 2) return 0
    const first = recent[0]
    const latest = recent[recent.length - 1]
    return (latest.scale - first.scale) / Math.max(1, now - first.t)
  }

  const begin = (point: Point, spread: number, by: Source) => {
    if (source === by) {
      rebase(point, spread)
      return
    }
    clearTimeout(wheelEnd)
    if (!source) {
      state.begin('pinch')
      onStart()
      fromFit = !state.isZoomed()
      collapse()
    }
    source = by
    under = fromFit && by === 'touch' ? RESIST_CLOSING : RESIST_UNDER
    samples = []
    rebase(point, spread)
    began = raw
  }

  const move = (point: Point, spread: number) => {
    raw = base.raw * (spread / base.spread)
    last = point
    const scale = resistScale(raw, base.max, under)
    samples.push({ t: performance.now(), scale })
    if (samples.length > 12) samples.shift()
    const pose = scaleAround(base.centre, base.pose, base.point, point, scale)
    const hold = fromFit ? easeIntoView : keepInView
    motion.set(hold(pose, base.pose, base.photo, base.room))
  }

  const stop = () => {
    source = undefined
    clearTimeout(wheelEnd)
  }
  state.onCancel('pinch', stop)

  const end = (canDismiss: boolean) => {
    if (!source) return
    stop()
    state.end('pinch')
    const pinchedIn = raw < DISMISS_BELOW && raw < began * 0.95
    if (canDismiss && fromFit && pinchedIn) onDismiss()
    else {
      const from = motion.pin()
      if (raw < SETTLE_TO_FIT) {
        motion.glide(REST, { from, ...sizeTiming(from, base.photo.width, speed()) })
        settleFit()
      } else {
        const scale = Math.min(raw, base.max)
        const over = { x: 0, y: 0, scale: from.scale / scale }
        const width = base.photo.width * scale
        expand(width, last, sizeTiming(over, width, speed() / scale))
      }
    }
  }

  box.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey || isPageZoomed()) return
      event.preventDefault()
      if (!state.isOpen() || (source && source !== 'wheel')) return
      const point = { x: event.clientX, y: event.clientY }
      if (!source || point.x !== last.x || point.y !== last.y) begin(point, 1, 'wheel')
      const floor = Math.min(WHEEL_FLOOR, raw)
      move(point, Math.max(floor, raw * wheelZoomFactor(event.deltaY, event.deltaMode)) / base.raw)
      clearTimeout(wheelEnd)
      const springsBack = raw < 1 || raw > base.max
      wheelEnd = setTimeout(() => end(false), springsBack ? RETURN_QUIET_MS : WHEEL_END_MS)
    },
    { passive: false },
  )

  const onGesture = (type: string, handle: (event: GestureEvent) => void) =>
    box.addEventListener(type, (event) => {
      if (isPageZoomed()) return
      event.preventDefault()
      handle(event as GestureEvent)
    })
  onGesture('gesturestart', (event) => {
    if (source || !state.isOpen()) return
    begin({ x: event.clientX, y: event.clientY }, 1, 'gesture')
  })
  onGesture('gesturechange', (event) => {
    if (source === 'gesture') move({ x: event.clientX, y: event.clientY }, event.scale)
  })
  onGesture('gestureend', () => {
    if (source === 'gesture') end(false)
  })

  return { begin, move, end, isBelowFit: () => raw < 1 }
}

export type Pinch = ReturnType<typeof createPinch>
