import { MEDIA_TALL_RATIO } from '../../media'
import { measureFitBounds, type ClickSuppressor, type LightboxElements } from './dom'
import { maxPinchScale, REST, type Point } from './geometry'
import { computeZoomState, fitFrameWidth, STRIP_RATIO } from './helpers'
import type { FrameMotion } from './motion'
import type { Timing } from './spring'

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
  motion: FrameMotion
  announce: (message: string) => void
  clickSuppressor: ClickSuppressor
  getDimensions: () => { naturalW: number; naturalH: number }
  onBeforeZoomIn: () => void
  onZoomedIn: () => void
}

export function createZoomController({
  els,
  root,
  motion,
  announce,
  clickSuppressor,
  getDimensions,
  onBeforeZoomIn,
  onZoomedIn,
}: ZoomControllerOptions) {
  const { box, frame, zoomBtn, closeBtn } = els

  let zoomWidth = 0
  let canZoom = false
  let pan: PanState | undefined

  const isStrip = () => {
    const { naturalW, naturalH } = getDimensions()
    return naturalH / naturalW > STRIP_RATIO
  }

  const isZoomed = () => box.hasAttribute('data-zoomed')

  const leaveZoom = () => {
    box.removeAttribute('data-zoomed')
    box.scrollTo(0, 0)
  }

  const reset = () => {
    motion.reset()
    leaveZoom()
  }

  const collapse = () => {
    if (!isZoomed()) return
    const seen = frame.getBoundingClientRect()
    reset()
    motion.set(motion.poseOver(seen))
  }

  const resetForRender = () => {
    motion.clear()
    leaveZoom()
    zoomBtn.setAttribute('aria-pressed', 'false')
    canZoom = false
    if (!box.open) zoomBtn.hidden = true
    box.removeAttribute('data-tall')
  }

  const sync = () => {
    const { naturalW, naturalH } = getDimensions()
    if (!box.open || !naturalW || !naturalH || box.hasAttribute('data-pinching')) return
    const zoomed = isZoomed()
    const { availW, maxTallW, maxW, maxH } = measureFitBounds(box, root)
    const fitW = zoomed ? fitFrameWidth(naturalW, naturalH, maxW, maxH) : frame.offsetWidth
    if (!fitW) return
    const state = computeZoomState(naturalW, naturalH, fitW, availW, maxTallW, MEDIA_TALL_RATIO)
    box.toggleAttribute('data-tall', state.tall)
    zoomWidth = state.zoomWidth
    canZoom = state.canZoom
    if (zoomed && box.dataset.zoomed === 'free') {
      const width = Math.min(
        Number(frame.style.getPropertyValue('--zoom-w')),
        fitW * maxPinchScale(naturalW, fitW),
      )
      if (width > fitW) {
        frame.style.setProperty('--zoom-w', String(width))
        return
      }
      reset()
    } else if (zoomed && canZoom) {
      frame.style.setProperty('--zoom-w', String(zoomWidth))
      return
    } else if (zoomed) reset()
    if (!canZoom && document.activeElement === zoomBtn) closeBtn.focus({ preventScroll: true })
    zoomBtn.hidden = !canZoom
    zoomBtn.setAttribute('aria-pressed', 'false')
  }

  const enterZoom = (
    width: number,
    mode: '' | 'free',
    scroll: (seen: DOMRect) => void,
    timing?: Timing,
  ) => {
    const seen = frame.getBoundingClientRect()
    motion.reset()
    frame.style.setProperty('--zoom-w', String(width))
    box.dataset.zoomed = mode
    zoomBtn.hidden = false
    zoomBtn.setAttribute('aria-pressed', 'true')
    scroll(seen)
    motion.glide(REST, { from: motion.poseOver(seen), ...timing })
    onZoomedIn()
  }

  const scrollToAnchor = (seen: DOMRect, anchor: Point) => {
    const rx = (anchor.x - seen.left) / seen.width
    const ry = (anchor.y - seen.top) / seen.height
    box.scrollTo(
      frame.offsetLeft + rx * frame.offsetWidth - anchor.x,
      frame.offsetTop + ry * frame.offsetHeight - anchor.y,
    )
  }

  const expand = (width: number, anchor: Point, timing?: Timing) =>
    enterZoom(width, 'free', (seen) => scrollToAnchor(seen, anchor), timing)

  const setZoom = (on: boolean, anchor?: Point, shouldAnnounce = false) => {
    if (box.hasAttribute('data-closing') || box.hasAttribute('data-pinching')) return
    if (on === isZoomed()) return
    if (!on) {
      collapse()
      sync()
      if (shouldAnnounce) announce('已还原')
      motion.glide(REST)
      return
    }
    sync()
    if (!canZoom) return
    onBeforeZoomIn()
    const { naturalW, naturalH } = getDimensions()
    enterZoom(zoomWidth, '', (seen) => {
      if (isStrip() || (!anchor && naturalH / naturalW > MEDIA_TALL_RATIO)) {
        box.scrollTo(Math.max(0, (box.scrollWidth - box.clientWidth) / 2), 0)
      } else {
        scrollToAnchor(
          seen,
          anchor ?? { x: seen.left + seen.width / 2, y: seen.top + seen.height / 2 },
        )
      }
    })
    if (shouldAnnounce) announce('已放大')
  }

  zoomBtn.addEventListener('click', () => setZoom(!isZoomed()))

  frame.addEventListener('dragstart', (event) => event.preventDefault())
  frame.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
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
    isZoomed,
    sync,
    resetForRender,
    collapse,
    expand,
    setZoom,
    openStrip: () => {
      if (isStrip()) setZoom(true)
    },
  }
}
