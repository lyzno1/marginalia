import type { ClickSuppressor, LightboxElements } from './dom'
import { canElementScrollY, classifyTouchAxis, dampedSwipeOffset, type TouchAxis } from './helpers'

interface TouchGesture {
  x: number
  y: number
  t: number
  axis: TouchAxis
  blockScroll: boolean
  canSwipe: boolean
  dx: number
}

export interface GestureControllerOptions {
  els: Pick<LightboxElements, 'box' | 'frame'>
  reducedMotion: MediaQueryList
  clickSuppressor: ClickSuppressor
  getGroupState: () => { index: number; length: number }
  isLiveHolding: () => boolean
  onMultiTouchCancelLive: () => void
  onSwipeCommit: (target: number) => void
  onBackdropClose: () => void
}

export interface GestureController {
  resetSwipeVisual: (animate: boolean) => void
  clearTouchGesture: () => void
}

export function createGestureController({
  els,
  reducedMotion,
  clickSuppressor,
  getGroupState,
  isLiveHolding,
  onMultiTouchCancelLive,
  onSwipeCommit,
  onBackdropClose,
}: GestureControllerOptions): GestureController {
  const { box, frame } = els

  let swipeAnim: Animation | undefined
  let touchGesture: TouchGesture | undefined
  let backdropDown: { x: number; y: number } | undefined

  const resetSwipeVisual = (animate: boolean) => {
    swipeAnim?.cancel()
    swipeAnim = undefined
    const current = frame.style.transform
    if (!current) return
    if (animate && !reducedMotion.matches) {
      const anim = frame.animate([{ transform: current }, { transform: 'none' }], {
        duration: 180,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      })
      swipeAnim = anim
      frame.style.transform = ''
      void anim.finished.then(
        () => {
          if (swipeAnim === anim) swipeAnim = undefined
        },
        () => {
          if (swipeAnim === anim) swipeAnim = undefined
        },
      )
    } else {
      frame.style.transform = ''
    }
  }

  const clearTouchGesture = () => {
    touchGesture = undefined
  }

  const onBackdrop = (event: PointerEvent) =>
    event.isPrimary &&
    event.button === 0 &&
    event.target === box &&
    event.clientX < box.clientWidth &&
    event.clientY < box.clientHeight

  box.addEventListener('pointerdown', (event) => {
    backdropDown = onBackdrop(event) ? { x: event.clientX, y: event.clientY } : undefined
  })
  box.addEventListener('pointerup', (event) => {
    const start = backdropDown
    backdropDown = undefined
    if (
      start &&
      onBackdrop(event) &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 8
    ) {
      onBackdropClose()
    }
  })
  box.addEventListener('pointercancel', () => {
    backdropDown = undefined
  })

  box.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length > 1) {
        onMultiTouchCancelLive()
        if (touchGesture?.axis === 'horizontal') resetSwipeVisual(true)
        touchGesture = undefined
        return
      }
      if (event.touches.length !== 1) return
      resetSwipeVisual(false)
      const touch = event.touches[0]
      const { length } = getGroupState()
      const zoomed = box.hasAttribute('data-zoomed')
      const onControl = Boolean((event.target as Element | null)?.closest('button'))
      const canSwipe =
        length > 1 &&
        !onControl &&
        !zoomed &&
        !box.hasAttribute('data-closing') &&
        (visualViewport?.scale ?? 1) <= 1.01 &&
        touch.clientX >= 24 &&
        touch.clientX <= innerWidth - 24
      touchGesture = {
        x: touch.clientX,
        y: touch.clientY,
        t: performance.now(),
        axis: 'pending',
        blockScroll: false,
        canSwipe,
        dx: 0,
      }
    },
    { passive: true },
  )

  box.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) {
        if (touchGesture?.axis === 'horizontal') resetSwipeVisual(true)
        touchGesture = undefined
        onMultiTouchCancelLive()
        return
      }
      if (!touchGesture || event.touches.length !== 1 || isLiveHolding()) return
      const touch = event.touches[0]
      const dx = touch.clientX - touchGesture.x
      const dy = touch.clientY - touchGesture.y
      if (touchGesture.axis === 'pending') {
        const axis = classifyTouchAxis(dx, dy, 6)
        if (axis === 'pending') return
        touchGesture.axis = axis
        if (axis === 'vertical') {
          const zoomed = box.hasAttribute('data-zoomed')
          const pinchZoomed = (visualViewport?.scale ?? 1) > 1.01
          touchGesture.blockScroll =
            !pinchZoomed &&
            (!zoomed || !canElementScrollY(box.scrollTop, box.scrollHeight, box.clientHeight, dy))
        }
      }
      if (touchGesture.axis === 'vertical') {
        if (touchGesture.blockScroll && event.cancelable) event.preventDefault()
      } else if (touchGesture.axis === 'horizontal' && touchGesture.canSwipe) {
        if (event.cancelable) event.preventDefault()
        touchGesture.dx = dx
        if (!reducedMotion.matches) {
          const { index, length } = getGroupState()
          const atBoundary = (dx > 0 && index === 0) || (dx < 0 && index === length - 1)
          frame.style.transform = `translateX(${dampedSwipeOffset(dx, atBoundary)}px)`
        }
      }
    },
    { passive: false },
  )

  box.addEventListener(
    'touchcancel',
    () => {
      const g = touchGesture
      touchGesture = undefined
      if (g?.axis === 'horizontal' && g.canSwipe) resetSwipeVisual(true)
    },
    { passive: true },
  )

  box.addEventListener(
    'touchend',
    (event) => {
      const g = touchGesture
      touchGesture = undefined
      if (!g || g.axis !== 'horizontal' || !g.canSwipe || event.changedTouches.length !== 1) return
      const touch = event.changedTouches[0]
      const dx = touch.clientX - g.x
      const dy = touch.clientY - g.y
      const elapsed = Math.max(1, performance.now() - g.t)
      const velocity = Math.abs(dx) / elapsed
      const { index, length } = getGroupState()
      const target = dx < 0 ? index + 1 : index - 1
      const horizontal = Math.abs(dx) > Math.abs(dy) * 1.2
      const commit =
        target >= 0 &&
        target < length &&
        horizontal &&
        (Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && velocity >= 0.4))
      if (commit) {
        clickSuppressor.suppress(400)
        resetSwipeVisual(false)
        onSwipeCommit(target)
      } else {
        resetSwipeVisual(true)
      }
    },
    { passive: true },
  )

  return {
    resetSwipeVisual,
    clearTouchGesture,
  }
}
