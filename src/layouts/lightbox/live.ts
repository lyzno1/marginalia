import type { ClickSuppressor, LightboxElements } from './dom'
import type { LightboxState } from './state'

interface LiveHold {
  id: number
  x: number
  y: number
  held: boolean
  ac: AbortController
}

export interface LiveControllerOptions {
  els: Pick<LightboxElements, 'box' | 'frame' | 'video' | 'liveBtn' | 'closeBtn'>
  state: LightboxState
  reducedMotion: MediaQueryList
  announce: (message: string) => void
  clickSuppressor: ClickSuppressor
  onBeforeHoldStart: () => void
  exitZoom: () => void
}

export function createLiveController({
  els,
  state,
  reducedMotion,
  announce,
  clickSuppressor,
  onBeforeHoldStart,
  exitZoom,
}: LiveControllerOptions) {
  const { box, frame, video, liveBtn, closeBtn } = els

  let liveUrl: string | undefined
  let naturalW = 0
  let naturalH = 0
  let liveTouched = false
  let liveRun = 0
  let liveFrameCb: number | undefined
  let livePlayingHandler: (() => void) | undefined
  let liveHoldTimer: ReturnType<typeof setTimeout> | undefined
  let liveHold: LiveHold | undefined

  const cancelFrame = () => {
    if (liveFrameCb !== undefined && video.cancelVideoFrameCallback) {
      video.cancelVideoFrameCallback(liveFrameCb)
    }
    liveFrameCb = undefined
    if (livePlayingHandler) {
      video.removeEventListener('playing', livePlayingHandler)
      livePlayingHandler = undefined
    }
  }

  const cancelHold = () => {
    clearTimeout(liveHoldTimer)
    if (!liveHold?.held) liveHold?.ac.abort()
    liveHold = undefined
    state.end('hold')
  }
  state.onCancel('hold', (by) => {
    if (by !== 'drag' || liveHold?.held) cancelHold()
  })

  const pause = () => {
    liveRun++
    cancelFrame()
    liveBtn.removeAttribute('data-live-loading')
    liveBtn.setAttribute('aria-pressed', 'false')
    if (!video.paused) video.pause()
  }

  const stop = (instant = false) => {
    pause()
    delete frame.dataset.livePlaying
    if (instant) video.hidden = true
  }

  const play = ({ muted }: { muted: boolean }) => {
    if (!liveUrl || !state.isOpen() || state.isActive('pinch') || state.isZoomed()) return
    const run = ++liveRun
    if (!muted) window.dispatchEvent(new Event('marginalia:live-audio'))
    cancelFrame()
    delete frame.dataset.livePlaying
    video.hidden = false
    liveBtn.toggleAttribute('data-live-loading', liveTouched)
    liveBtn.setAttribute('aria-pressed', 'true')

    if (naturalW && naturalH) {
      video.width = Math.round(naturalW)
      video.height = Math.round(naturalH)
    }
    const srcChanged = video.dataset.src !== liveUrl || Boolean(video.error)
    if (srcChanged) {
      video.src = liveUrl
      video.dataset.src = liveUrl
    }
    video.muted = muted
    if (!srcChanged && video.readyState > 0) {
      try {
        video.currentTime = 0
      } catch {}
    }

    const reveal = () => {
      if (liveRun !== run) return
      liveBtn.removeAttribute('data-live-loading')
      frame.dataset.livePlaying = ''
    }

    if (video.requestVideoFrameCallback) {
      liveFrameCb = video.requestVideoFrameCallback(() => {
        liveFrameCb = undefined
        reveal()
      })
    } else {
      livePlayingHandler = () => {
        livePlayingHandler = undefined
        reveal()
      }
      video.addEventListener('playing', livePlayingHandler, { once: true })
    }

    const playPromise = video.play()
    if (playPromise) {
      playPromise.catch(() => {
        if (liveRun !== run) return
        if (!video.muted) {
          video.muted = true
          void video.play().catch(() => {
            if (liveRun === run) stop()
          })
        } else {
          stop()
        }
      })
    }
  }

  const toggle = (shouldAnnounce = false) => {
    if (!liveUrl || !state.isOpen() || state.isActive('pinch')) return
    const autoPlaying =
      !liveTouched && liveBtn.getAttribute('aria-pressed') === 'true' && video.muted
    liveTouched = true
    if (liveBtn.getAttribute('aria-pressed') === 'true' && !autoPlaying) {
      cancelHold()
      stop()
      if (shouldAnnounce) announce('已停止实况')
      return
    }
    if (state.isZoomed()) exitZoom()
    play({ muted: false })
    if (shouldAnnounce) announce('正在播放实况')
  }

  const triggerAutoPreview = (isCurrent: () => boolean) => {
    const autoPreview = () => {
      if (
        !isCurrent() ||
        !state.isOpen() ||
        !liveUrl ||
        liveTouched ||
        reducedMotion.matches ||
        liveBtn.getAttribute('aria-pressed') === 'true'
      )
        return
      play({ muted: true })
    }
    if (liveUrl && !reducedMotion.matches) {
      if (box.open) autoPreview()
      else requestAnimationFrame(autoPreview)
    }
  }

  const setSource = (url: string | undefined, width: number, height: number) => {
    liveTouched = false
    liveUrl = url
    naturalW = width
    naturalH = height
    frame.toggleAttribute('data-live', Boolean(liveUrl))
    if (!liveUrl && document.activeElement === liveBtn) closeBtn.focus({ preventScroll: true })
    liveBtn.hidden = !liveUrl
  }

  const teardownVideo = () => {
    delete frame.dataset.livePlaying
    video.hidden = true
    if (video.dataset.src) {
      delete video.dataset.src
      video.removeAttribute('src')
      video.load()
    }
  }

  video.addEventListener('ended', () => {
    if (liveBtn.getAttribute('aria-pressed') === 'true') stop()
  })
  video.addEventListener('error', () => {
    if (!video.dataset.src) return
    const notify = liveTouched && liveBtn.getAttribute('aria-pressed') === 'true'
    delete video.dataset.src
    stop()
    if (notify) announce('实况视频加载失败')
  })
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && !liveHold?.held) stop()
  })
  liveBtn.addEventListener('click', () => toggle())

  frame.addEventListener('contextmenu', (event) => {
    if (liveUrl && (liveHold || clickSuppressor.isSuppressed())) event.preventDefault()
  })
  frame.addEventListener('pointerdown', (event) => {
    if (
      !liveUrl ||
      !event.isPrimary ||
      event.button !== 0 ||
      event.ctrlKey ||
      state.isZoomed() ||
      !state.isOpen()
    )
      return
    cancelHold()
    const ac = new AbortController()
    const cur: LiveHold = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      held: false,
      ac,
    }
    liveHold = cur
    liveHoldTimer = setTimeout(() => {
      state.begin('hold')
      cur.held = true
      liveTouched = true
      onBeforeHoldStart()
      play({ muted: false })
    }, 260)
    window.addEventListener(
      'pointermove',
      (moveEvent) => {
        if (liveHold !== cur || cur.held || moveEvent.pointerId !== cur.id) return
        if (Math.hypot(moveEvent.clientX - cur.x, moveEvent.clientY - cur.y) > 8) {
          cancelHold()
        }
      },
      { signal: ac.signal },
    )
    const endLightboxHold = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== cur.id) return
      ac.abort()
      if (cur.held) clickSuppressor.suppress(400)
      if (liveHold !== cur) return
      cancelHold()
      if (cur.held) stop()
    }
    window.addEventListener('pointerup', endLightboxHold, { signal: ac.signal })
    window.addEventListener('pointercancel', endLightboxHold, { signal: ac.signal })
  })

  return {
    setSource,
    triggerAutoPreview,
    toggle,
    pause,
    stop,
    cancelHold,
    teardownVideo,
    hasLive: () => Boolean(liveUrl),
  }
}
