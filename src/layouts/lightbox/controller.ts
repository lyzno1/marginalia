import { createDialog } from './dialog'
import { createAnnouncer, createClickSuppressor, isPageZoomed, queryLightboxElements } from './dom'
import { createFeedLiveController } from './feed-live'
import { createFilmstrip } from './filmstrip'
import { bindGestures } from './gestures'
import { bindLightboxKeyboard } from './keyboard'
import { createLiveController } from './live'
import { createMediaLoader } from './media'
import { createLift } from './morph'
import { createFrameMotion } from './motion'
import { createPager } from './pager'
import { createPhotoSet } from './photos'
import { createPinch } from './pinch'
import { createLightboxState } from './state'
import { bindTrackpadSwipe } from './trackpad'
import { createTurn } from './turn'
import { createZoomController } from './zoom'

const DOUBLE_CLICK_MS = 300

export function initLightbox() {
  const els = queryLightboxElements()
  if (!els) return

  const { box, track, frame, big, film, status } = els
  const root = document.documentElement
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const announce = createAnnouncer(status)
  const clickSuppressor = createClickSuppressor()
  const state = createLightboxState(box)
  const motion = createFrameMotion(frame, reducedMotion)
  const lift = createLift()
  const photos = createPhotoSet({ els, announce })
  const filmstrip = createFilmstrip({
    film,
    reducedMotion,
    onPick: (index, event) => turn.toPicked(index, event),
  })
  const feedLive = createFeedLiveController({ isLightboxOpen: () => box.open })
  const dismiss = () => void dialog.close('pointer')

  const media = createMediaLoader({
    els,
    root,
    state,
    announce,
    onReady: (id) => {
      live.triggerAutoPreview(() => media.isCurrent(id))
      media.preload(photos.after())
      media.preload(photos.before())
    },
    onPreload: () => pager.refresh(),
  })

  const pager = createPager({ box, track, motion, reducedMotion, displayUrl: media.displayUrl })

  const live = createLiveController({
    els,
    state,
    reducedMotion,
    announce,
    clickSuppressor,
    onBeforeHoldStart: () => {
      pager.reset()
      motion.reset()
    },
    exitZoom: () => zoom.setZoom(false),
  })

  const zoom = createZoomController({
    els,
    root,
    state,
    motion,
    announce,
    clickSuppressor,
    getDimensions: media.getDimensions,
    onBeforeZoom: (on) => {
      state.cancelInteractions('zoom')
      if (on) {
        if (film.contains(document.activeElement)) box.focus({ preventScroll: true })
        live.stop()
        pager.reset()
      } else pager.letGo()
    },
    onZoomedIn: media.upgradeToFull,
  })

  const pinch = createPinch({
    box,
    state,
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
      pager.letGo()
      live.stop()
      media.upgradeToFull()
    },
    onDismiss: dismiss,
  })

  const render = (shouldAnnounce: boolean) => {
    state.cancelInteractions('reset')
    live.stop(true)
    media.clearThumbHide()
    pager.reset()
    zoom.resetForRender()

    const source = photos.current()
    const { width, height, live: liveUrl } = source.dataset
    live.setSource(liveUrl || undefined, Number(width), Number(height))
    const { alt } = media.load(source, box.open)
    pager.fill(photos.before(), photos.after())
    photos.label(alt, shouldAnnounce)
    filmstrip.select(photos.position().index)

    if (box.open) zoom.sync()
    else requestAnimationFrame(() => zoom.sync())
  }

  const go = (target: number) => {
    if (!photos.moveTo(target)) return
    render(true)
    lift.move(photos.current())
  }

  const syncPageZoom = () => {
    box.toggleAttribute('data-page-zoomed', isPageZoomed())
  }

  const dialog = createDialog({
    els,
    root,
    state,
    motion,
    lift,
    reducedMotion,
    clickSuppressor,
    current: photos.current,
    canShow: (source) => !feedLive.isSuppressed(source),
    onShow: (source) => {
      feedLive.stop(false)
      syncPageZoom()
      photos.open(source)
      filmstrip.fill(photos.all())
      announce('')
      render(false)
    },
    onShown: () => {
      zoom.openStrip()
      filmstrip.centre()
    },
    onFlyHome: zoom.collapse,
    onClosing: live.pause,
    onClosed: () => {
      media.clearThumbHide()
      live.pause()
      announce('')
    },
    onGone: () => {
      motion.clear()
      pager.reset()
      live.teardownVideo()
    },
  })

  const getGroupState = photos.position
  const turn = createTurn({ state, motion, pager, getGroupState, current: photos.current, go })

  bindGestures({
    box,
    state,
    motion,
    pager,
    pinch,
    reducedMotion,
    clickSuppressor,
    getGroupState,
    onSwipeCommit: turn.bySwipe,
    onDismiss: dismiss,
  })

  bindTrackpadSwipe({
    box,
    state,
    motion,
    pager,
    reducedMotion,
    isPageZoomed,
    getGroupState,
    onSwipeCommit: turn.bySwipe,
  })

  bindLightboxKeyboard({
    els,
    state,
    canZoom: zoom.canZoom,
    hasLive: live.hasLive,
    getGroupState,
    setCloseModality: dialog.setModality,
    setZoom: zoom.setZoom,
    toggleLive: live.toggle,
    go,
  })

  window.addEventListener('resize', () => {
    if (!state.isOpen()) return
    zoom.sync()
    if (!state.isZoomed()) media.upgradeForResize(photos.current())
  })
  visualViewport?.addEventListener('resize', () => {
    syncPageZoom()
    if (state.isOpen() && isPageZoomed()) media.upgradeToFull()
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
    if (state.isActive('pinch')) return
    if (!state.isZoomed() && !zoom.canZoom()) {
      dismiss()
      return
    }
    zoom.setZoom(!state.isZoomed(), { x: event.clientX, y: event.clientY })
    clickSuppressor.guard(DOUBLE_CLICK_MS)
    box.focus({ preventScroll: true })
  })

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    live.cancelHold()
    live.stop()
    feedLive.stop(false)
  })

  dialog.adoptOpened()
}
