import { REST, swipeOffset, type Point, type Pose } from './geometry'
import { canScrollX } from './helpers'
import type { FrameMotion } from './motion'
import type { Pager } from './pager'
import { releaseTiming, RETURN } from './spring'

const QUIET_MS = 120
const TURN_PX = 160
const TURN_SHARE = 0.25
const STRONG_PX = 10
const LINE_PX = 16

export interface TrackpadOptions {
  box: HTMLDialogElement
  motion: FrameMotion
  pager: Pager
  reducedMotion: MediaQueryList
  isPageZoomed: () => boolean
  getGroupState: () => { index: number; length: number }
  onSwipeCommit: (step: -1 | 1, from: Pose, speed: Point) => void
}

export function createTrackpadSwipe({
  box,
  motion,
  pager,
  reducedMotion,
  isPageZoomed,
  getGroupState,
  onSwipeCommit,
}: TrackpadOptions) {
  let phase: 'idle' | 'swiping' | 'spent' = 'idle'
  let from: Pose = REST
  let shown: Pose = REST
  let dragged = 0
  let zoomed = false
  let peak = 0
  let lastSize = 0
  let lastTime = -Infinity
  let quiet: ReturnType<typeof setTimeout> | undefined

  const spend = () => {
    clearTimeout(quiet)
    phase = 'spent'
  }

  const letBack = () => {
    spend()
    if (box.hasAttribute('data-pinching') || box.hasAttribute('data-zoomed') !== zoomed) {
      pager.letGo()
      return
    }
    pager.settle(shown, releaseTiming(shown, { x: 0, y: 0 }, RETURN))
  }

  box.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || isPageZoomed()) return
      if (box.hasAttribute('data-zoomed') && canScrollX(box)) return
      const unit = event.deltaMode === 0 ? 1 : LINE_PX
      const dx = event.deltaX * unit
      const size = Math.abs(dx)
      const sideways = size > Math.abs(event.deltaY * unit)
      if (sideways || phase === 'swiping') event.preventDefault()
      if (box.hasAttribute('data-closing') || box.hasAttribute('data-pinching')) return

      const gap = event.timeStamp - lastTime
      const pushedAgain = size > STRONG_PX && size > lastSize * 1.5
      lastTime = event.timeStamp
      lastSize = size
      if (phase === 'spent' && (gap > QUIET_MS || pushedAgain)) phase = 'idle'
      if (phase === 'spent') return
      if (phase === 'idle') {
        if (!sideways) {
          phase = 'spent'
          return
        }
        phase = 'swiping'
        zoomed = box.hasAttribute('data-zoomed')
        from = motion.pin()
        shown = from
        dragged = 0
        peak = 0
      }

      dragged -= dx
      peak = Math.max(peak, size)
      const { index, length } = getGroupState()
      const stride = pager.stride()
      const ends = { first: index === 0, last: index === length - 1 }
      if (!reducedMotion.matches) {
        shown = { ...from, x: swipeOffset(from.x, dragged, stride, ends) }
        pager.drag(shown)
      }
      const step = dragged < 0 ? 1 : -1
      const canTurn = step === 1 ? !ends.last : !ends.first
      if (canTurn && Math.abs(dragged) >= Math.min(TURN_PX, stride * TURN_SHARE)) {
        spend()
        onSwipeCommit(step, shown, { x: -dx / Math.min(50, Math.max(8, gap)), y: 0 })
        return
      }
      if (peak > STRONG_PX && size < peak * 0.5) {
        letBack()
        return
      }
      clearTimeout(quiet)
      quiet = setTimeout(letBack, QUIET_MS)
    },
    { passive: false },
  )

  return { cancel: spend }
}
