import type { Point, Pose } from './geometry'
import type { FrameMotion } from './motion'
import { PAGE_SLIDE, type Pager } from './pager'
import { releaseTiming, type Spring, type Timing } from './spring'
import type { LightboxState } from './state'

const PAGE_SPRING: Spring = { duration: 420, bounce: 0 }

export type Step = -1 | 1

export interface TurnOptions {
  state: LightboxState
  motion: FrameMotion
  pager: Pager
  getGroupState: () => { index: number; length: number }
  go: (target: number) => void
}

export function createTurn({ state, motion, pager, getGroupState, go }: TurnOptions) {
  const canTurn = (step: Step) => {
    const { index, length } = getGroupState()
    return state.isOpen() && index + step >= 0 && index + step < length
  }

  const slide = (step: Step, from: Pose, timing: (from: Pose) => Timing | undefined) => {
    const start = { ...from, x: from.x + step * pager.stride() }
    go(getGroupState().index + step)
    pager.settle(start, timing(start))
  }

  return {
    bySwipe: (step: Step, from: Pose, speed: Point) => {
      if (canTurn(step)) slide(step, from, (start) => releaseTiming(start, speed, PAGE_SPRING))
    },
    byButton: (step: Step) => (event: MouseEvent) => {
      if (!canTurn(step)) return
      if (event.detail === 0 || state.isZoomed()) go(getGroupState().index + step)
      else slide(step, motion.pin(), () => PAGE_SLIDE)
    },
  }
}
