import { coverPose, REST, type Box, type Morph, type Pose } from './geometry'
import type { Timing } from './spring'

export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

const css = ({ x, y, scale }: Pose) =>
  `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(4)})`

const clipCss = ({ inset, radius }: Morph) =>
  `inset(${inset.map((side) => `${(side * 100).toFixed(3)}%`).join(' ')} round ${radius.toFixed(2)}px)`

export function createFrameMotion(frame: HTMLElement, reducedMotion: MediaQueryList) {
  let anim: Animation | undefined
  let clipAnim: Animation | undefined

  const current = (): Pose => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(frame).transform)
    return { x: matrix.e, y: matrix.f, scale: matrix.a }
  }

  const stop = () => {
    anim?.cancel()
    anim = undefined
  }

  const stopClip = () => {
    clipAnim?.cancel()
    clipAnim = undefined
  }

  const set = (pose: Pose) => {
    stop()
    frame.style.transform = pose === REST ? '' : css(pose)
  }

  const clear = () => {
    set(REST)
    stopClip()
  }

  const pin = (): Pose => {
    const pose = current()
    set(pose)
    return pose
  }

  const layout = (): Box => {
    const rect = frame.getBoundingClientRect()
    const { x, y, scale } = current()
    const width = rect.width / scale
    const height = rect.height / scale
    return {
      left: rect.left + rect.width / 2 - x - width / 2,
      top: rect.top + rect.height / 2 - y - height / 2,
      width,
      height,
    }
  }

  const poseOver = (rect: Box): Pose => {
    const own = layout()
    return {
      x: rect.left + rect.width / 2 - own.left - own.width / 2,
      y: rect.top + rect.height / 2 - own.top - own.height / 2,
      scale: rect.width / own.width,
    }
  }

  const glide = (
    to: Pose,
    { from = current(), duration = 260, easing = EASE }: Partial<Timing> & { from?: Pose } = {},
  ) => {
    set(to)
    if (reducedMotion.matches) return
    anim = frame.animate({ transform: [css(from), css(to)] }, { duration, easing })
  }

  const restClip = () => `inset(0% 0% 0% 0% round ${getComputedStyle(frame).borderRadius})`

  const morphFrom = (thumb: Box, radius: number, alignTop: boolean, duration: number) => {
    const morph = coverPose(layout(), thumb, radius, alignTop)
    clear()
    const timing = { duration, easing: EASE }
    anim = frame.animate({ transform: [css(morph.pose), css(REST)] }, timing)
    clipAnim = frame.animate({ clipPath: [clipCss(morph), restClip()] }, timing)
  }

  const morphTo = async (thumb: Box, radius: number, alignTop: boolean, duration: number) => {
    const from = current()
    const { clipPath } = getComputedStyle(frame)
    const morph = coverPose(layout(), thumb, radius, alignTop)
    stop()
    stopClip()
    const timing: KeyframeAnimationOptions = { duration, easing: EASE, fill: 'forwards' }
    anim = frame.animate({ transform: [css(from), css(morph.pose)] }, timing)
    clipAnim = frame.animate(
      { clipPath: [clipPath === 'none' ? restClip() : clipPath, clipCss(morph)] },
      timing,
    )
    await Promise.race([
      anim.finished.catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ])
  }

  return { set, pin, layout, poseOver, glide, morphFrom, morphTo, reset: () => set(REST), clear }
}

export type FrameMotion = ReturnType<typeof createFrameMotion>
