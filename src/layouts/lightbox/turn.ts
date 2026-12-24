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
  current: () => HTMLButtonElement
  go: (target: number) => void
}

export function createTurn({ state, motion, pager, getGroupState, current, go }: TurnOptions) {
  const canShow = (target: number) => {
    const { index, length } = getGroupState()
    return state.isOpen() && target !== index && target >= 0 && target < length
  }

  const slide = (target: number, from: Pose, timing: (from: Pose) => Timing | undefined) => {
    const step: Step = target > getGroupState().index ? 1 : -1
    const leaving = { button: current(), step }
    const start = { ...from, x: from.x + step * pager.stride() }
    go(target)
    pager.settle(start, timing(start), leaving)
  }

  const toPicked = (target: number, { detail }: MouseEvent) => {
    if (!canShow(target)) return
    if (detail === 0 || state.isZoomed()) go(target)
    else slide(target, motion.pin(), () => PAGE_SLIDE)
  }

  return {
    toPicked,
    bySwipe: (step: Step, from: Pose, speed: Point) => {
      const target = getGroupState().index + step
      if (canShow(target)) {
        slide(target, from, (start) => releaseTiming(start, speed, PAGE_SPRING))
      }
    },
  }
}
