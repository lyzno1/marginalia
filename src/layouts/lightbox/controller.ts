import {
  createAnnouncer,
  createClickSuppressor,
  createScrollLock,
  fadesOut,
  isPageZoomed,
  queryLightboxElements,
  type CloseModality,
  type Command,
} from './dom'
import { createFeedLiveController } from './feed-live'
import { createGestureController, type GestureController } from './gestures'
import { bindLightboxKeyboard } from './keyboard'
import { createLiveController } from './live'
import { createMediaLoader } from './media'
import { canMorph, createLift, thumbBox } from './morph'
import { createFrameMotion } from './motion'
import { createPager } from './pager'
import { createPinch } from './pinch'
import { createTrackpadSwipe } from './trackpad'
import { createTurn } from './turn'
import { createZoomController } from './zoom'

const OPEN_MS = 340
const CLOSE_MS = 280
const DOUBLE_CLICK_MS = 300

export function initLightbox() {
  const els = queryLightboxElements()
  if (!els) return

  const { box, track, frame, big, closeBtn, nav, prev, next, count, status } = els
  const root = document.documentElement
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const announce = createAnnouncer(status)
  const scrollLock = createScrollLock(root)
  const clickSuppressor = createClickSuppressor()
  const motion = createFrameMotion(frame, reducedMotion)
  const lift = createLift()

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
    onReady: (id) => {
      live.triggerAutoPreview(() => media.isCurrent(id))
      media.preload(group[index + 1])
      media.preload(group[index - 1])
    },
    onPreload: () => pager.refresh(),
  })

  const pager = createPager({
    box,
    track,
    motion,
    reducedMotion,
    displayUrl: media.displayUrl,
  })

  const live = createLiveController({
    els,
    reducedMotion,
    announce,
    clickSuppressor,
    onBeforeHoldStart: () => {
      gestures.clear()
      pager.reset()
      motion.reset()
    },
    exitZoom: () => zoom.setZoom(false),
  })

  const zoom = createZoomController({
    els,
    root,
    motion,
    announce,
    clickSuppressor,
    getDimensions: () => media.getDimensions(),
    onBeforeZoomIn: () => {
      live.cancelHold()
      live.stop()
      pager.reset()
    },
    onZoomedIn: () => media.upgradeToFull(),
  })

  const pinch = createPinch({
    box,
    motion,
    isPageZoomed,
    getNaturalWidth: () => media.getDimensions().naturalW,
    getRoom: () => {
      const { paddingLeft, paddingRight, paddingTop, paddingBottom } = getComputedStyle(box)
      return {
        width: box.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight),
        height: box.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom),
      }
    },
    collapse: zoom.collapse,
    expand: zoom.expand,
    settleFit: zoom.sync,
    onStart: () => {
      live.cancelHold()
      live.stop()
      media.upgradeToFull()
    },
    onDismiss: () => {
      void close('pointer')
    },
  })

  const syncPageZoom = () => {
    box.toggleAttribute('data-page-zoomed', isPageZoomed())
  }

  const render = (shouldAnnounce: boolean) => {
    live.cancelHold()
    live.stop(true)
    gestures.clear()
    pinch.cancel()
    trackpad.cancel()
    media.clearThumbHide()
    pager.reset()
    zoom.resetForRender()

    const source = group[index]
    const { width, height, live: liveUrl } = source.dataset
    live.setSource(liveUrl || undefined, Number(width), Number(height))

    const { alt } = media.load(source, box.open)

    pager.fill(group[index - 1], group[index + 1])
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
    } else {
      box.setAttribute('aria-label', '大图')
      announce('')
    }

    if (box.open) zoom.sync()
    else requestAnimationFrame(() => zoom.sync())
  }

  const show = (source: HTMLButtonElement) => {
    feedLive.stop(false)
    clickSuppressor.guard(OPEN_MS)
    box.removeAttribute('data-closing')
    syncPageZoom()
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
    const morphs = canMorph(source, reducedMotion)
    box.toggleAttribute('data-morph', morphs)
    if (morphs) lift.set(source)
    requestAnimationFrame(() => {
      if (!box.open || box.hasAttribute('data-closing')) return
      box.focus({ preventScroll: true })
      zoom.openStrip()
      if (morphs) motion.morphFrom(...thumbBox(source), OPEN_MS)
    })
  }

  const go = (target: number) => {
    if (box.hasAttribute('data-closing')) return
    if (target < 0 || target >= group.length || target === index) return
    live.stop()
    index = target
    render(true)
    if (box.hasAttribute('data-morph')) lift.set(group[index])
  }

  const getGroupState = () => ({ index, length: group.length })

  const turn = createTurn({ box, motion, pager, getGroupState, go })

  const close = async (modality?: CloseModality) => {
    if (!box.open || box.hasAttribute('data-closing')) return
    if (modality) closeModality = modality
    live.cancelHold()
    live.pause()
    pinch.cancel()
    trackpad.cancel()
    box.removeAttribute('data-pulling')
    const target = group[index]
    if (canMorph(target, reducedMotion)) {
      lift.set(target)
      zoom.collapse()
      box.setAttribute('data-morph', '')
      box.setAttribute('data-closing', '')
      await motion.morphTo(...thumbBox(target), CLOSE_MS)
      if (!box.hasAttribute('data-closing')) return
      box.close()
      box.removeAttribute('data-closing')
      lift.clear()
      return
    }
    box.removeAttribute('data-morph')
    lift.clear()
    if (!fadesOut()) {
      box.setAttribute('data-closing', '')
      const fades = box.getAnimations()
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
    motion,
    pager,
    pinch,
    reducedMotion,
    clickSuppressor,
    getGroupState,
    isLiveHolding: () => live.isHolding(),
    onMultiTouch: () => live.cancelHoldAndStopIfHeld(),
    onSwipeCommit: turn.bySwipe,
    onDismiss: () => {
      void close('pointer')
    },
  })

  const trackpad = createTrackpadSwipe({
    box,
    motion,
    pager,
    reducedMotion,
    isPageZoomed,
    getGroupState,
    onSwipeCommit: turn.bySwipe,
  })

  bindLightboxKeyboard({
    els,
    canZoom: () => zoom.canZoom(),
    hasLive: () => live.hasLive(),
    getGroupState,
    setCloseModality: (modality) => {
      closeModality = modality
    },
    setZoom: (on, anchor, shouldAnnounce) => zoom.setZoom(on, anchor, shouldAnnounce),
    toggleLive: (shouldAnnounce) => live.toggle(shouldAnnounce),
    go,
  })

  prev.addEventListener('click', turn.byButton(-1))
  next.addEventListener('click', turn.byButton(1))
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
    syncPageZoom()
    if (!box.open || box.hasAttribute('data-closing')) return
    if (isPageZoomed()) media.upgradeToFull()
  })

  box.addEventListener('command', (event) => {
    const { command, source } = event as Command
    if (command === 'show-modal' && source) {
      if (feedLive.isSuppressed(source)) {
        event.preventDefault()
        return
      }
      show(source)
    } else if (command === 'close') {
      event.preventDefault()
      void close()
    }
  })

  box.addEventListener('cancel', (event) => {
    if (!event.cancelable) {
      if (!box.hasAttribute('data-closing')) box.removeAttribute('data-morph')
      return
    }
    event.preventDefault()
    void close()
  })

  box.addEventListener('close', () => {
    live.cancelHold()
    media.clearThumbHide()
    live.pause()
    announce('')
    if (!box.open) {
      box.removeAttribute('data-closing')
      lift.clear()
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
        gestures.clear()
        motion.clear()
        pager.reset()
        live.teardownVideo()
        scrollLock.unlock()
      }
      const exitAnims = box.getAnimations()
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

  box.addEventListener(
    'pointerdown',
    (event) => {
      if (event.isPrimary) clickSuppressor.press()
    },
    { capture: true },
  )
  box.addEventListener('click', (event) => {
    if ((event.target !== frame && event.target !== big) || clickSuppressor.isSuppressed()) return
    if (pinch.isActive()) return
    if (zoom.isZoomed()) {
      zoom.setZoom(false)
      clickSuppressor.guard(DOUBLE_CLICK_MS)
      box.focus({ preventScroll: true })
    } else if (zoom.canZoom()) {
      zoom.setZoom(true, { x: event.clientX, y: event.clientY })
      clickSuppressor.guard(DOUBLE_CLICK_MS)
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

  if (box.open) {
    if (box.opener) show(box.opener)
    else box.close()
  }
}
