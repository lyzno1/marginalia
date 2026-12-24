import type { CloseModality, LightboxElements } from './dom'
import { canScrollX } from './helpers'
import type { LightboxState } from './state'

const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
])

export interface KeyboardOptions {
  els: Pick<LightboxElements, 'box' | 'closeBtn'>
  state: LightboxState
  canZoom: () => boolean
  hasLive: () => boolean
  getGroupState: () => { index: number; length: number }
  setCloseModality: (modality: CloseModality) => void
  setZoom: (on: boolean, anchor?: { x: number; y: number }, shouldAnnounce?: boolean) => void
  toggleLive: (shouldAnnounce?: boolean) => void
  go: (target: number) => void
}

export function bindLightboxKeyboard({
  els,
  state,
  canZoom,
  hasLive,
  getGroupState,
  setCloseModality,
  setZoom,
  toggleLive,
  go,
}: KeyboardOptions) {
  const { box, closeBtn } = els

  document.addEventListener('keydown', (event) => {
    if (state.isClosing() && event.key === 'Escape') event.preventDefault()
    if (!state.isOpen()) return
    if (event.key === 'Escape') {
      setCloseModality('keyboard')
      return
    }
    if ((event.key === 'Enter' || event.key === ' ') && event.target === closeBtn) {
      setCloseModality('keyboard')
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const zoomed = state.isZoomed()
    if ((event.key === 'z' || event.key === 'Z') && (zoomed || canZoom())) {
      event.preventDefault()
      setZoom(!zoomed, undefined, true)
      return
    }
    if ((event.key === 'l' || event.key === 'L') && hasLive()) {
      event.preventDefault()
      toggleLive(true)
      return
    }
    if ((event.key === '+' || event.key === '=') && canZoom() && !zoomed) {
      event.preventDefault()
      setZoom(true, undefined, true)
      return
    }
    if ((event.key === '-' || event.key === '0') && zoomed) {
      event.preventDefault()
      setZoom(false, undefined, true)
      return
    }
    if (event.key === ' ' && (event.target === box || event.target === document.body)) {
      event.preventDefault()
      if (zoomed) box.scrollBy({ top: (event.shiftKey ? -0.85 : 0.85) * box.clientHeight })
      return
    }
    if (!SCROLL_KEYS.has(event.key)) return
    event.preventDefault()
    const { index, length } = getGroupState()
    if (zoomed) {
      const step = 80
      const page = box.clientHeight * 0.85
      if (event.key === 'ArrowDown') box.scrollBy({ top: step })
      else if (event.key === 'ArrowUp') box.scrollBy({ top: -step })
      else if (event.key === 'PageDown') box.scrollBy({ top: page })
      else if (event.key === 'PageUp') box.scrollBy({ top: -page })
      else if (event.key === 'Home') box.scrollTo({ top: 0 })
      else if (event.key === 'End') box.scrollTo({ top: box.scrollHeight })
      else if (event.key === 'ArrowLeft') {
        if (canScrollX(box)) box.scrollBy({ left: -step })
        else go(index - 1)
      } else if (event.key === 'ArrowRight') {
        if (canScrollX(box)) box.scrollBy({ left: step })
        else go(index + 1)
      }
      return
    }
    if (length <= 1) return
    if (event.key === 'ArrowLeft') go(index - 1)
    else if (event.key === 'ArrowRight') go(index + 1)
    else if (event.key === 'Home') go(0)
    else if (event.key === 'End') go(length - 1)
  })
}
