import { REST, type Pose } from './geometry'
import { EASE, type FrameMotion } from './motion'
import type { Timing } from './spring'

export interface PagerOptions {
  box: HTMLDialogElement
  track: HTMLElement
  motion: FrameMotion
  reducedMotion: MediaQueryList
  displayUrl: (button: HTMLButtonElement) => string
}

export const PAGE_SLIDE: Timing = { duration: 300, easing: EASE }

const shift = (x: number) => `translateX(${x.toFixed(2)}px)`

export function createPager({ box, track, motion, reducedMotion, displayUrl }: PagerOptions) {
  const [prev, next] = track.querySelectorAll<HTMLElement>('.lightbox-peek')
  let anim: Animation | undefined
  let swiping = false
  let shown: [HTMLButtonElement | undefined, HTMLButtonElement | undefined] = [undefined, undefined]

  const show = (peek: HTMLElement, button: HTMLButtonElement | undefined) => {
    peek.hidden = !button
    if (!button) return
    const img = peek.querySelector('img')!
    img.style.setProperty('--w', button.dataset.width!)
    img.style.setProperty('--h', button.dataset.height!)
    const url = displayUrl(button)
    if (img.getAttribute('src') === url) return
    if (!url) {
      img.removeAttribute('src')
      return
    }
    img.src = url
    void img.decode().catch(() => undefined)
  }

  const setSwiping = (on: boolean) => {
    swiping = on
    box.toggleAttribute('data-swiping', on)
  }

  const refresh = () => {
    show(prev, shown[0])
    show(next, shown[1])
  }

  const reset = () => {
    anim?.cancel()
    anim = undefined
    track.style.transform = ''
    setSwiping(false)
  }

  const drag = (pose: Pose) => {
    anim?.cancel()
    anim = undefined
    setSwiping(true)
    track.style.transform = shift(pose.x)
    motion.set(pose)
  }

  const slideTrack = (x: number, timing: Timing | undefined) => {
    reset()
    if (reducedMotion.matches || !timing) return
    setSwiping(true)
    const slide = track.animate({ transform: [shift(x), shift(0)] }, timing)
    anim = slide
    slide.finished.then(reset, () => undefined)
  }

  const settle = (from: Pose, timing: Timing | undefined) => {
    slideTrack(from.x, timing)
    motion.glide(REST, { from, ...timing })
  }

  const letGo = () => {
    if (anim || !swiping) return
    slideTrack(new DOMMatrixReadOnly(getComputedStyle(track).transform).e, PAGE_SLIDE)
  }

  return {
    fill(before: HTMLButtonElement | undefined, after: HTMLButtonElement | undefined) {
      shown = [before, after]
      refresh()
    },
    refresh,
    reset,
    drag,
    settle,
    letGo,
    isBetween: (y: number) => {
      if (!swiping) return false
      const photos = [motion.layout()]
      for (const peek of [prev, next]) {
        if (!peek.hidden) photos.push(peek.querySelector('img')!.getBoundingClientRect())
      }
      return photos.some(({ top, height }) => y >= top && y <= top + height)
    },
    stride: () => track.offsetWidth,
  }
}

export type Pager = ReturnType<typeof createPager>
