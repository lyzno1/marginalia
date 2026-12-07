import {
  createAnnouncer,
  createClickSuppressor,
  createScrollLock,
  fadesOut,
  queryLightboxElements,
  type CloseModality,
  type Command,
} from './dom'
import { createFeedLiveController } from './feed-live'
import { createGestureController, type GestureController } from './gestures'
import { bindLightboxKeyboard } from './keyboard'
import { createLiveController } from './live'
import { createMediaLoader } from './media'
import { createZoomController } from './zoom'

export function initLightbox() {
  const els = queryLightboxElements()
  if (!els) return

  const { box, frame, big, closeBtn, nav, prev, next, count, status } = els
  const root = document.documentElement
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const announce = createAnnouncer(status)
  const scrollLock = createScrollLock(root)
  const clickSuppressor = createClickSuppressor()

  let group: HTMLButtonElement[] = []
  let index = 0
  let openedBy: HTMLButtonElement | undefined
  let closeModality: CloseModality | undefined
  let gestures: GestureController

  const feedLive = createFeedLiveController({ isLightboxOpen: () => box.open })

  const media = createMediaLoader({
    els,
    root,
    announce,
    onReady: (id) => live.triggerAutoPreview(() => media.isCurrent(id)),
  })

  const live = createLiveController({
    els,
    reducedMotion,
    announce,
    clickSuppressor,
    onBeforeHoldStart: () => {
      gestures.clearTouchGesture()
      gestures.resetSwipeVisual(false)
    },
    exitZoom: () => zoom.setZoom(false),
  })

  const zoom = createZoomController({
    els,
    root,
    reducedMotion,
    announce,
    clickSuppressor,
    getDimensions: () => media.getDimensions(),
    onBeforeZoomIn: () => {
      live.cancelHold()
      live.stop()
      gestures.resetSwipeVisual(false)
    },
    onZoomedIn: () => media.upgradeToFull(),
  })

  const render = (shouldAnnounce: boolean) => {
    live.cancelHold()
    live.stop(true)
    gestures.resetSwipeVisual(false)
    media.clearThumbHide()
    zoom.resetForRender()

    const source = group[index]
    const { width, height, live: liveUrl } = source.dataset
    live.setSource(liveUrl || undefined, Number(width), Number(height))

    const { alt } = media.load(source)

    const multi = group.length > 1
    nav.hidden = !multi
    box.toggleAttribute('data-multi', multi)
    if (multi) {
      const pos = `第 ${index + 1} 张，共 ${group.length} 张`
      count.textContent = `${index + 1} / ${group.length}`
      prev.setAttribute('aria-disabled', String(index === 0))
      next.setAttribute('aria-disabled', String(index === group.length - 1))
      box.setAttribute('aria-label', `大图，${pos}`)
      if (shouldAnnounce) announce(alt ? `${pos}，${alt}` : pos)
      media.preload(group[index + 1])
      media.preload(group[index - 1])
    } else {
      box.setAttribute('aria-label', '大图')
      announce('')
    }

    if (box.open) zoom.sync()
    else requestAnimationFrame(() => zoom.sync())
  }

  const show = (source: HTMLButtonElement) => {
    feedLive.stop(false)
    box.removeAttribute('data-closing')
    scrollLock.lock()
    openedBy = source
    closeModality = undefined
    const gallery = source.closest('.gallery')
    group = gallery
      ? [...gallery.querySelectorAll<HTMLButtonElement>('button[commandfor="lightbox"]')]
      : [source]
    index = Math.max(0, group.indexOf(source))
    announce('')
    render(false)
  }

  const go = (target: number) => {
    if (box.hasAttribute('data-closing')) return
    if (target < 0 || target >= group.length || target === index) return
    live.stop()
    index = target
    render(true)
  }

  const close = async (modality?: CloseModality) => {
    if (!box.open || box.hasAttribute('data-closing')) return
    if (modality) closeModality = modality
    live.cancelHold()
    live.pause()
    gestures.resetSwipeVisual(false)
    zoom.cancelAnimation()
    if (!fadesOut()) {
      box.setAttribute('data-closing', '')
      const fades = box.getAnimations({ subtree: true })
      if (fades.length > 0) {
        await Promise.race([
          Promise.allSettled(fades.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 2000)),
        ])
      }
      if (!box.hasAttribute('data-closing')) return
      box.removeAttribute('data-closing')
    }
    box.close()
  }

  gestures = createGestureController({
    els,
    reducedMotion,
    clickSuppressor,
    getGroupState: () => ({ index, length: group.length }),
    isLiveHolding: () => live.isHolding(),
    onMultiTouchCancelLive: () => live.cancelHoldAndStopIfHeld(),
    onSwipeCommit: (target) => go(target),
    onBackdropClose: () => {
      void close('pointer')
    },
  })

  bindLightboxKeyboard({
    els,
    canZoom: () => zoom.canZoom(),
    hasLive: () => live.hasLive(),
    getGroupState: () => ({ index, length: group.length }),
    setCloseModality: (modality) => {
      closeModality = modality
    },
    setZoom: (on, anchor, shouldAnnounce) => zoom.setZoom(on, anchor, shouldAnnounce),
    toggleLive: (shouldAnnounce) => live.toggle(shouldAnnounce),
    go,
  })

  prev.addEventListener('click', () => go(index - 1))
  next.addEventListener('click', () => go(index + 1))
  closeBtn.addEventListener('pointerdown', () => {
    closeModality = 'pointer'
  })
  closeBtn.addEventListener('pointercancel', () => {
    closeModality = undefined
  })

  window.addEventListener('resize', () => {
    if (!box.open || box.hasAttribute('data-closing')) return
    zoom.sync()
    const source = group[index]
    if (source && !zoom.isZoomed()) media.upgradeForResize(source)
  })
  visualViewport?.addEventListener('resize', () => {
    if (!box.open || box.hasAttribute('data-closing')) return
    if ((visualViewport?.scale ?? 1) > 1.01) media.upgradeToFull()
  })

  box.addEventListener('command', (event) => {
    const { command, source } = event as Command
    if (command === 'show-modal' && source) {
      if (feedLive.isSuppressed(source)) {
        event.preventDefault()
        return
      }
      show(source)
    } else if (command === 'close' && !fadesOut()) {
      event.preventDefault()
      void close()
    }
  })

  box.addEventListener('cancel', (event) => {
    if (!closeModality) closeModality = 'keyboard'
    if (fadesOut()) return
    event.preventDefault()
    void close('keyboard')
  })

  box.addEventListener('close', () => {
    live.cancelHold()
    media.clearThumbHide()
    live.pause()
    announce('')
    if (!box.open) {
      zoom.cancelAnimation()
      gestures.resetSwipeVisual(false)
      const active = group[index]
      if (active && active !== openedBy && active.isConnected) {
        const focusOpts: FocusOptions & { focusVisible?: boolean } = { preventScroll: true }
        if (closeModality !== undefined) focusOpts.focusVisible = closeModality === 'keyboard'
        active.focus(focusOpts)
      }
      openedBy = undefined
      closeModality = undefined
      const finalizeClose = () => {
        if (box.open) return
        live.teardownVideo()
        scrollLock.unlock()
      }
      const exitAnims = box.getAnimations({ subtree: true })
      if (exitAnims.length > 0) {
        void Promise.race([
          Promise.allSettled(exitAnims.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 500)),
        ]).then(finalizeClose)
      } else {
        finalizeClose()
      }
    }
  })

  box.addEventListener('click', (event) => {
    if ((event.target !== frame && event.target !== big) || clickSuppressor.isSuppressed()) return
    if (zoom.isZoomed()) {
      zoom.setZoom(false)
      box.focus({ preventScroll: true })
    } else if (zoom.canZoom()) {
      zoom.setZoom(true, { x: event.clientX, y: event.clientY })
      box.focus({ preventScroll: true })
    } else {
      void close('pointer')
    }
  })

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      live.cancelHold()
      live.stop()
      feedLive.stop(false)
    }
  })

  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return
      const button = (event.target as Element).closest<HTMLButtonElement>(
        'button[commandfor="lightbox"]',
      )
      if (!button) return
      if (button.getAttribute('command') === 'show-modal') {
        show(button)
        box.showModal()
      } else void close()
    })
  }
}
