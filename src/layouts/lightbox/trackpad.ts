import { scrollsFilm } from './dom'
import { REST, swipeOffset, type Point, type Pose } from './geometry'
import { canScrollX } from './helpers'
import type { FrameMotion } from './motion'
import type { Pager } from './pager'
import { releaseTiming, RETURN, RETURN_QUIET_MS } from './spring'
import type { LightboxState } from './state'

const QUIET_MS = 120
const TURN_PX = 160
const TURN_SHARE = 0.25
const STRONG_PX = 10
const LINE_PX = 16
const END_GIVE_PX = 120
const END_PUSH_PX = 4
const END_FADED = 0.85

export interface TrackpadOptions {
  box: HTMLDialogElement
  state: LightboxState
  motion: FrameMotion
  pager: Pager
  reducedMotion: MediaQueryList
  isPageZoomed: () => boolean
  getGroupState: () => { index: number; length: number }
  onSwipeCommit: (step: -1 | 1, from: Pose, speed: Point) => void
}

export function bindTrackpadSwipe({
  box,
  state,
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
  let peak = 0
  let falling = 0
  let speed = 0
  let lastSize = 0
  let lastTime = -Infinity
  let quiet: ReturnType<typeof setTimeout> | undefined

  const spend = () => {
    clearTimeout(quiet)
    phase = 'spent'
    state.end('trackpad')
  }

  const letBack = (x: number) => {
    spend()
    pager.settle(shown, releaseTiming(shown, { x, y: 0 }, RETURN))
  }

  box.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || isPageZoomed()) return
      if (scrollsFilm(event.target)) return
      if (state.isZoomed() && canScrollX(box)) return
      const unit = event.deltaMode === 0 ? 1 : LINE_PX
      const dx = event.deltaX * unit
      const size = Math.abs(dx)
      const sideways = size > Math.abs(event.deltaY * unit)
      if (sideways || phase === 'swiping') event.preventDefault()
      if (!state.isOpen() || !state.isFreeFor('trackpad')) return

      const gap = event.timeStamp - lastTime
      const pushedAgain = size > STRONG_PX && size > lastSize * 1.5
      falling = size < lastSize ? falling + 1 : size > lastSize ? 0 : falling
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
        state.begin('trackpad')
        from = motion.pin()
        shown = from
        dragged = 0
        peak = 0
        falling = 0
        speed = 0
      }

      dragged -= dx
      peak = Math.max(peak, size)
      const { index, length } = getGroupState()
      const stride = pager.stride()
      const elapsed = Math.min(50, Math.max(8, gap))
      const ends = { first: index === 0, last: index === length - 1 }
      if (!reducedMotion.matches) {
        const { x } = shown
        shown = { ...from, x: swipeOffset(from.x, dragged, END_GIVE_PX, ends) }
        speed = (speed + (shown.x - x) / elapsed) / 2
        pager.drag(shown)
      }
      const step = dragged < 0 ? 1 : -1
      const canTurn = step === 1 ? !ends.last : !ends.first
      if (canTurn && Math.abs(dragged) >= Math.min(TURN_PX, stride * TURN_SHARE)) {
        spend()
        onSwipeCommit(step, shown, { x: -dx / elapsed, y: 0 })
        return
      }
      if (!canTurn && peak > END_PUSH_PX && falling > 1 && size < peak * END_FADED) {
        letBack(speed)
        return
      }
      if (peak > STRONG_PX && size < peak * 0.5) {
        letBack(speed)
        return
      }
      clearTimeout(quiet)
      quiet = setTimeout(() => letBack(0), canTurn ? QUIET_MS : RETURN_QUIET_MS)
    },
    { passive: false },
  )

  state.onCancel('trackpad', spend)
}
