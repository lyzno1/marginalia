import { isPageZoomed, scrollsFilm, type ClickSuppressor } from './dom'
import {
  pullPose,
  pullProgress,
  REST,
  shouldDismiss,
  swipeOffset,
  swipeStep,
  type Point,
  type Pose,
} from './geometry'
import { canElementScrollY, canScrollX, classifyTouchAxis, type TouchAxis } from './helpers'
import type { FrameMotion } from './motion'
import type { Pager } from './pager'
import type { Pinch } from './pinch'
import { releaseTiming, RETURN } from './spring'
import type { LightboxState } from './state'

const SPEED_WINDOW_MS = 80

interface Drag {
  start: Point
  axis: TouchAxis
  zoomed: boolean
  onControl: boolean
  canSwipe: boolean
  blockScroll: boolean
  from: Pose
  centre: Point
  viewportH: number
  samples: { t: number; x: number; y: number }[]
}

export interface GestureOptions {
  box: HTMLDialogElement
  state: LightboxState
  motion: FrameMotion
  pager: Pager
  pinch: Pinch
  reducedMotion: MediaQueryList
  clickSuppressor: ClickSuppressor
  getGroupState: () => { index: number; length: number }
  onSwipeCommit: (step: -1 | 1, from: Pose, speed: Point) => void
  onDismiss: () => void
}

export function bindGestures({
  box,
  state,
  motion,
  pager,
  pinch,
  reducedMotion,
  clickSuppressor,
  getGroupState,
  onSwipeCommit,
  onDismiss,
}: GestureOptions) {
  let drag: Drag | undefined
  let backdropDown: Point | undefined

  const clearPull = () => {
    box.removeAttribute('data-pulling')
    box.style.removeProperty('--pull')
  }

  const takeDrag = () => {
    const done = drag
    drag = undefined
    state.end('drag')
    return done && done.axis !== 'pending' && !done.zoomed && !done.onControl ? done : undefined
  }

  const swipePose = ({ from }: Drag, dx: number): Pose => {
    const { index, length } = getGroupState()
    const ends = { first: index === 0, last: index === length - 1 }
    return { ...from, x: swipeOffset(from.x, dx, pager.stride(), ends) }
  }

  const release = ({ axis }: Drag, speed: Point = { x: 0, y: 0 }) => {
    clearPull()
    const from = motion.pin()
    const timing = releaseTiming(from, speed, RETURN)
    if (axis === 'horizontal') pager.settle(from, timing)
    else motion.glide(REST, { from, ...timing })
  }

  const pair = (touches: TouchList): [Point, number] => {
    const [a, b] = [touches[0], touches[1] ?? touches[0]]
    return [
      { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 },
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
    ]
  }

  const speedOf = ({ samples }: Drag): Point => {
    const last = samples[samples.length - 1]
    const first = samples.find((sample) => last.t - sample.t <= SPEED_WINDOW_MS) ?? last
    const elapsed = Math.max(1, last.t - first.t)
    return { x: (last.x - first.x) / elapsed, y: (last.y - first.y) / elapsed }
  }

  const onBackdrop = (event: PointerEvent) =>
    event.isPrimary &&
    event.button === 0 &&
    event.target === box &&
    event.clientX < box.clientWidth &&
    event.clientY < box.clientHeight

  box.addEventListener('pointerdown', (event) => {
    backdropDown =
      onBackdrop(event) && !pager.isBetween(event.clientY)
        ? { x: event.clientX, y: event.clientY }
        : undefined
  })
  box.addEventListener('pointerup', (event) => {
    const start = backdropDown
    backdropDown = undefined
    if (
      start &&
      !state.isActive('pinch') &&
      !clickSuppressor.isSuppressed() &&
      onBackdrop(event) &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 8
    ) {
      onDismiss()
    }
  })
  box.addEventListener('pointercancel', () => {
    backdropDown = undefined
  })

  box.addEventListener(
    'touchstart',
    (event) => {
      if (!state.isOpen() || isPageZoomed()) return
      if (event.touches.length > 1) {
        if (event.cancelable) event.preventDefault()
        pinch.begin(...pair(event.touches), 'touch')
        return
      }
      if (scrollsFilm(event.target)) return
      const { clientX: x, clientY: y } = event.touches[0]
      const zoomed = state.isZoomed()
      drag = {
        start: { x, y },
        axis: 'pending',
        zoomed,
        onControl: Boolean((event.target as Element | null)?.closest('button')),
        canSwipe: x >= 24 && x <= innerWidth - 24,
        blockScroll: false,
        from: REST,
        centre: { x: 0, y: 0 },
        viewportH: innerHeight,
        samples: [{ t: event.timeStamp, x, y }],
      }
    },
    { passive: false },
  )

  box.addEventListener(
    'touchmove',
    (event) => {
      if (state.isActive('pinch')) {
        if (event.cancelable) event.preventDefault()
        pinch.move(...pair(event.touches))
        return
      }
      if (!state.isOpen()) {
        if (event.cancelable) event.preventDefault()
        return
      }
      if (!drag || event.touches.length !== 1 || state.isActive('hold')) return
      const now = { x: event.touches[0].clientX, y: event.touches[0].clientY }
      const dx = now.x - drag.start.x
      const dy = now.y - drag.start.y
      drag.samples.push({ t: event.timeStamp, ...now })
      if (drag.samples.length > 12) drag.samples.shift()

      if (drag.axis === 'pending') {
        const axis = classifyTouchAxis(dx, dy)
        if (axis === 'pending') return
        drag.axis = axis
        backdropDown = undefined
        const across = Math.abs(dx) > 2 * Math.abs(dy)
        if (drag.zoomed && across && !canScrollX(box)) drag.zoomed = false
        if (drag.zoomed) {
          drag.blockScroll =
            axis === 'vertical' &&
            !canElementScrollY(box.scrollTop, box.scrollHeight, box.clientHeight, dy)
        } else if (!drag.onControl) {
          state.begin('drag')
          drag.start = now
          drag.from = motion.pin()
          const own = motion.layout()
          drag.centre = { x: own.left + own.width / 2, y: own.top + own.height / 2 }
          if (axis === 'vertical') box.setAttribute('data-pulling', '')
        }
        if (event.cancelable && (!drag.zoomed || drag.blockScroll)) event.preventDefault()
        return
      }
      if (drag.zoomed) {
        if (drag.blockScroll && event.cancelable) event.preventDefault()
        return
      }
      if (event.cancelable) event.preventDefault()
      if (drag.onControl) return
      if (drag.axis === 'vertical') {
        box.style.setProperty('--pull', pullProgress(dy, drag.viewportH).toFixed(3))
        if (!reducedMotion.matches) {
          motion.set(pullPose(drag.centre, drag.from, drag.start, now, drag.viewportH))
        }
      } else if (drag.canSwipe && !reducedMotion.matches) {
        pager.drag(swipePose(drag, dx))
      }
    },
    { passive: false },
  )

  box.addEventListener(
    'touchcancel',
    () => {
      if (state.isActive('pinch')) pinch.end(false)
      const done = takeDrag()
      if (done) release(done)
    },
    { passive: true },
  )

  box.addEventListener(
    'touchend',
    (event) => {
      if (state.isActive('pinch')) {
        clickSuppressor.suppress(400)
        if (event.touches.length > 0 && !pinch.isBelowFit()) {
          pinch.begin(...pair(event.touches), 'touch')
        } else pinch.end(true)
        return
      }
      const done = takeDrag()
      if (!done) return
      clickSuppressor.suppress(400)
      const { clientX, clientY } = event.changedTouches[0]
      done.samples.push({ t: event.timeStamp, x: clientX, y: clientY })
      const speed = speedOf(done)
      if (done.axis === 'vertical') {
        if (!shouldDismiss(clientY - done.start.y, speed.y)) {
          release(done, speed)
          return
        }
        box.removeAttribute('data-pulling')
        onDismiss()
        return
      }
      const dx = clientX - done.start.x
      const { index, length } = getGroupState()
      const from = reducedMotion.matches ? { ...REST, x: dx } : swipePose(done, dx)
      const step = done.canSwipe ? swipeStep(from.x, dx, speed.x, pager.stride()) : 0
      const target = index + step
      if (step !== 0 && target >= 0 && target < length) onSwipeCommit(step, from, speed)
      else release(done, speed)
    },
    { passive: true },
  )

  state.onCancel('drag', (by) => {
    drag = undefined
    backdropDown = undefined
    box.removeAttribute('data-pulling')
    if (by !== 'close') box.style.removeProperty('--pull')
  })
}
