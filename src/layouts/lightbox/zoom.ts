import { MEDIA_TALL_RATIO } from '../../media'
import { measureFitBounds, type ClickSuppressor, type LightboxElements } from './dom'
import { computeZoomState, fitFrameWidth } from './helpers'

interface PanState {
  id: number
  x: number
  y: number
  left: number
  top: number
  moved: boolean
}

export interface ZoomControllerOptions {
  els: Pick<LightboxElements, 'box' | 'frame' | 'zoomBtn' | 'closeBtn'>
  root: HTMLElement
  reducedMotion: MediaQueryList
  announce: (message: string) => void
  clickSuppressor: ClickSuppressor
  getDimensions: () => { naturalW: number; naturalH: number }
  onBeforeZoomIn: () => void
  onZoomedIn: () => void
}

export function createZoomController({
  els,
  root,
  reducedMotion,
  announce,
  clickSuppressor,
  getDimensions,
  onBeforeZoomIn,
  onZoomedIn,
}: ZoomControllerOptions) {
  const { box, frame, zoomBtn, closeBtn } = els

  let zoomWidth = 0
  let canZoom = false
  let zoomAnim: Animation | undefined
  let pan: PanState | undefined

  const cancelAnimation = () => {
    zoomAnim?.cancel()
    zoomAnim = undefined
  }

  const flip = (first: DOMRect) => {
    if (reducedMotion.matches) return
    zoomAnim?.cancel()
    const last = frame.getBoundingClientRect()
    if (!first.width || !last.width) return
    const dx = first.left - last.left
    const dy = first.top - last.top
    const sx = first.width / last.width
    const sy = first.height / last.height
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01) return
    zoomAnim = frame.animate(
      [
        { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
        { transformOrigin: '0 0', transform: 'none' },
      ],
      { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  }

  const reset = () => {
    cancelAnimation()
    box.removeAttribute('data-zoomed')
    box.scrollTo(0, 0)
    zoomBtn.setAttribute('aria-pressed', 'false')
  }

  const resetForRender = () => {
    reset()
    canZoom = false
    if (!box.open) zoomBtn.hidden = true
    box.removeAttribute('data-tall')
  }

  const sync = () => {
    const { naturalW, naturalH } = getDimensions()
    if (!box.open || !naturalW || !naturalH) return
    const zoomed = box.hasAttribute('data-zoomed')
    const { availW, maxTallW, maxW, maxH } = measureFitBounds(box, root)
    const fitW = zoomed ? fitFrameWidth(naturalW, naturalH, maxW, maxH) : frame.offsetWidth
    if (!fitW) return
    const state = computeZoomState(naturalW, naturalH, fitW, availW, maxTallW, MEDIA_TALL_RATIO)
    box.toggleAttribute('data-tall', state.tall)
    zoomWidth = state.zoomWidth
    canZoom = state.canZoom
    if (zoomed) {
      if (!canZoom) {
        reset()
        if (document.activeElement === zoomBtn) closeBtn.focus({ preventScroll: true })
        zoomBtn.hidden = true
      } else {
        frame.style.setProperty('--zoom-w', String(zoomWidth))
      }
      return
    }
    if (!canZoom && document.activeElement === zoomBtn) closeBtn.focus({ preventScroll: true })
    zoomBtn.hidden = !canZoom
  }

  const setZoom = (on: boolean, anchor?: { x: number; y: number }, shouldAnnounce = false) => {
    if (box.hasAttribute('data-closing')) return
    const zoomed = box.hasAttribute('data-zoomed')
    if (on === zoomed) return
    if (on) {
      sync()
      if (!canZoom) return
      onBeforeZoomIn()
      const { naturalW, naturalH } = getDimensions()
      const first = frame.getBoundingClientRect()
      const ax = anchor ? anchor.x : first.left + first.width / 2
      const ay = anchor ? anchor.y : first.top + first.height / 2
      const rx = first.width > 0 ? Math.min(1, Math.max(0, (ax - first.left) / first.width)) : 0.5
      const ry = first.height > 0 ? Math.min(1, Math.max(0, (ay - first.top) / first.height)) : 0.5
      frame.style.setProperty('--zoom-w', String(zoomWidth))
      box.setAttribute('data-zoomed', '')
      zoomBtn.setAttribute('aria-pressed', 'true')
      if (shouldAnnounce) announce('已放大')
      if (!anchor && naturalH / naturalW > MEDIA_TALL_RATIO) {
        box.scrollTo(Math.max(0, (box.scrollWidth - box.clientWidth) / 2), 0)
      } else {
        const left = frame.offsetLeft + rx * frame.offsetWidth - ax
        const top = frame.offsetTop + ry * frame.offsetHeight - ay
        box.scrollTo(Math.max(0, left), Math.max(0, top))
      }
      flip(first)
      onZoomedIn()
    } else {
      const first = frame.getBoundingClientRect()
      reset()
      sync()
      if (shouldAnnounce) announce('已还原')
      flip(first)
    }
  }

  zoomBtn.addEventListener('click', () => setZoom(!box.hasAttribute('data-zoomed')))

  frame.addEventListener('dragstart', (event) => event.preventDefault())
  frame.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !box.hasAttribute('data-zoomed'))
      return
    pan = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: box.scrollLeft,
      top: box.scrollTop,
      moved: false,
    }
    frame.setPointerCapture(event.pointerId)
  })
  frame.addEventListener('pointermove', (event) => {
    if (!pan || event.pointerId !== pan.id) return
    const dx = event.clientX - pan.x
    const dy = event.clientY - pan.y
    if (!pan.moved && Math.hypot(dx, dy) > 5) {
      pan.moved = true
    }
    if (pan.moved) {
      box.scrollTo(pan.left - dx, pan.top - dy)
    }
  })
  const endPan = (event: PointerEvent) => {
    if (!pan || event.pointerId !== pan.id) return
    if (pan.moved) clickSuppressor.suppress(400)
    pan = undefined
  }
  frame.addEventListener('pointerup', endPan)
  frame.addEventListener('pointercancel', endPan)

  return {
    canZoom: () => canZoom,
    isZoomed: () => box.hasAttribute('data-zoomed'),
    sync,
    reset,
    resetForRender,
    setZoom,
    cancelAnimation,
  }
}
