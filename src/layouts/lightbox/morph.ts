import type { Box } from './geometry'
import { isImageReady } from './helpers'

export function canMorph(
  button: HTMLElement | undefined,
  reducedMotion: MediaQueryList,
): button is HTMLElement {
  if (!button?.isConnected || reducedMotion.matches) return false
  if (!isImageReady(button.querySelector('img'))) return false
  const { top, bottom, left, right } = button.getBoundingClientRect()
  return bottom > 0 && right > 0 && top < innerHeight && left < innerWidth
}

export function thumbBox(button: HTMLElement): [box: Box, radius: number, alignTop: boolean] {
  const rect = button.getBoundingClientRect()
  const radius = parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0
  return [
    {
      left: rect.left + button.clientLeft,
      top: rect.top + button.clientTop,
      width: button.clientWidth,
      height: button.clientHeight,
    },
    Math.max(0, radius - button.clientLeft),
    button.hasAttribute('data-tall'),
  ]
}

export function createLift() {
  let lifted: HTMLElement | undefined
  const clear = () => {
    lifted?.removeAttribute('data-lifted')
    lifted = undefined
  }
  const set = (button: HTMLElement) => {
    clear()
    lifted = button
    button.setAttribute('data-lifted', '')
  }
  return {
    clear,
    set,
    move: (button: HTMLElement) => {
      if (lifted) set(button)
    },
  }
}

export type Lift = ReturnType<typeof createLift>
