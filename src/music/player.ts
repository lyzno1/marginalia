const CIRCUMFERENCE = 2 * Math.PI * 14
const BUFFERING_DELAY = 600

interface CardParts {
  btn: HTMLButtonElement | null
  fill: SVGCircleElement | null
  time: HTMLElement | null
  timeDot: HTMLElement | null
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

function queryParts(card: HTMLElement): CardParts {
  return {
    btn: card.querySelector<HTMLButtonElement>('button.music-cover'),
    fill: card.querySelector<SVGCircleElement>('.music-ring-fill'),
    time: card.querySelector<HTMLElement>('.music-time'),
    timeDot: card.querySelector<HTMLElement>('.music-time-dot'),
  }
}

export function initMusicPlayer(): void {
  const cards = document.querySelectorAll<HTMLElement>('.music-card[data-music]')
  if (cards.length === 0) return

  let audio: HTMLAudioElement | undefined
  let activeCard: HTMLElement | undefined
  let activeParts: CardParts | undefined
  let rafId = 0
  let bufferTimer = 0
  let runId = 0
  let lastText = ''
  let lastAnnouncement = ''

  const liveRegion = document.createElement('span')
  liveRegion.className = 'sr'
  liveRegion.setAttribute('role', 'status')
  liveRegion.setAttribute('aria-live', 'polite')
  document.body.append(liveRegion)

  const announce = (message: string) => {
    // ADR-0013: VoiceOver skips repeated live-region text, so alternate trailing nbsp
    let text = message
    if (text === lastAnnouncement) text += '\u00a0'
    lastAnnouncement = text
    liveRegion.textContent = ''
    requestAnimationFrame(() => {
      liveRegion.textContent = text
    })
  }

  const stopRaf = () => {
    if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  const setRing = (parts: CardParts, progress: number) => {
    const { fill } = parts
    if (!fill) return
    const clamped = Math.min(1, Math.max(0, progress))
    fill.style.visibility = clamped > 0 ? '' : 'hidden'
    fill.style.strokeDashoffset = (CIRCUMFERENCE * (1 - clamped)).toFixed(3)
  }

  const setTime = (parts: CardParts, current: number, total: number) => {
    const { time } = parts
    if (!time || activeCard?.dataset.buffering !== undefined) return
    const next = `${formatTime(current)} / ${formatTime(total)}`
    if (next !== lastText) {
      time.textContent = next
      lastText = next
    }
  }

  const stopBuffering = () => {
    if (bufferTimer) {
      clearTimeout(bufferTimer)
      bufferTimer = 0
    }
    if (!activeCard || activeCard.dataset.buffering === undefined) return
    delete activeCard.dataset.buffering
    activeParts?.btn?.removeAttribute('aria-busy')
    lastText = ''
  }

  const scheduleBuffering = () => {
    if (bufferTimer) clearTimeout(bufferTimer)
    const card = activeCard
    bufferTimer = window.setTimeout(() => {
      bufferTimer = 0
      if (!card || card !== activeCard || !activeParts) return
      const stalled =
        card.dataset.state === 'loading' ||
        (card.dataset.state === 'playing' &&
          (audio?.readyState ?? 0) < HTMLMediaElement.HAVE_FUTURE_DATA)
      if (!stalled) return
      card.dataset.buffering = ''
      activeParts.btn?.setAttribute('aria-busy', 'true')
      if (activeParts.time) activeParts.time.textContent = '加载中'
    }, BUFFERING_DELAY)
  }

  const resetCard = (card: HTMLElement, parts: CardParts) => {
    delete card.dataset.state
    parts.btn?.setAttribute('aria-pressed', 'false')
    setRing(parts, 0)
    if (parts.time) parts.time.hidden = true
    if (parts.timeDot) parts.timeDot.hidden = true
    lastText = ''
  }

  const clearMediaSession = () => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = null
    navigator.mediaSession.setActionHandler('play', null)
    navigator.mediaSession.setActionHandler('pause', null)
    navigator.mediaSession.playbackState = 'none'
  }

  const resetActive = () => {
    stopRaf()
    runId++
    if (audio && !audio.paused) audio.pause()
    if (activeCard && activeParts) {
      stopBuffering()
      resetCard(activeCard, activeParts)
      activeCard = undefined
      activeParts = undefined
    }
    clearMediaSession()
  }

  const durationOf = () =>
    audio && Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30

  const tick = () => {
    if (!audio || !activeCard || !activeParts || audio.paused) {
      rafId = 0
      return
    }
    const dur = durationOf()
    setRing(activeParts, audio.currentTime / dur)
    setTime(activeParts, audio.currentTime, dur)
    rafId = requestAnimationFrame(tick)
  }

  const syncMediaSession = (card: HTMLElement) => {
    if (!('mediaSession' in navigator)) return
    const cover = card.dataset.coverUrl
    navigator.mediaSession.metadata = new MediaMetadata({
      title: card.dataset.title ?? '',
      artist: card.dataset.artist ?? '',
      album: card.dataset.album ?? '',
      artwork: cover ? [{ src: cover, type: 'image/webp' }] : [],
    })
    navigator.mediaSession.setActionHandler('play', () => {
      if (activeCard && audio?.paused) startCard(activeCard)
    })
    navigator.mediaSession.setActionHandler('pause', () => {
      if (activeCard && audio && !audio.paused) audio.pause()
    })
  }

  const ensureAudio = () => {
    if (audio) return audio
    audio = new Audio()
    audio.preload = 'none'
    audio.addEventListener('loadedmetadata', () => {
      if (!activeParts) return
      setTime(activeParts, audio!.currentTime, durationOf())
    })
    audio.addEventListener('playing', () => {
      if (!activeCard || !activeParts) return
      activeCard.dataset.state = 'playing'
      activeParts.btn?.setAttribute('aria-pressed', 'true')
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'
      stopBuffering()
      stopRaf()
      // ADR-0030: drive the progress ring via rAF so motion stays smooth instead of 250ms jumps
      rafId = requestAnimationFrame(tick)
    })
    audio.addEventListener('waiting', () => {
      if (activeCard && !audio!.paused) scheduleBuffering()
    })
    audio.addEventListener('pause', () => {
      stopRaf()
      // ADR-0030: ignore queued pause events fired after switching tracks
      if (!activeCard || !activeParts || audio!.ended || !audio!.paused) return
      stopBuffering()
      if (activeCard.dataset.state === 'playing' || activeCard.dataset.state === 'loading') {
        activeCard.dataset.state = 'paused'
        activeParts.btn?.setAttribute('aria-pressed', 'false')
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'
      }
    })
    audio.addEventListener('ended', () => {
      resetActive()
    })
    audio.addEventListener('error', () => {
      if (!activeCard || !audio!.error) return
      resetActive()
      announce('试听加载失败')
    })
    return audio
  }

  const startCard = (card: HTMLElement) => {
    const src = card.dataset.preview
    if (!src) return
    const player = ensureAudio()

    if (activeCard === card && activeParts) {
      if (card.dataset.state === 'loading') {
        resetActive()
        return
      }
      if (!player.paused) {
        player.pause()
        return
      }
      card.dataset.state = 'loading'
      activeParts.btn?.setAttribute('aria-pressed', 'true')
      scheduleBuffering()
      const myRun = ++runId
      player.play().catch((err: unknown) => {
        if (myRun !== runId) return
        if (err instanceof DOMException && err.name === 'AbortError') return
        resetActive()
        announce('试听加载失败')
      })
      return
    }

    if (activeCard) resetActive()
    activeCard = card
    activeParts = queryParts(card)
    const myRun = ++runId
    card.dataset.state = 'loading'
    activeParts.btn?.setAttribute('aria-pressed', 'true')
    setRing(activeParts, 0)
    if (activeParts.time) {
      activeParts.time.textContent = '0:00 / 0:30'
      activeParts.time.hidden = false
      lastText = '0:00 / 0:30'
    }
    if (activeParts.timeDot) activeParts.timeDot.hidden = false

    syncMediaSession(card)
    scheduleBuffering()
    const srcChanged = player.src !== src
    if (srcChanged) {
      player.src = src
    } else if (player.readyState > 0 && !player.error) {
      try {
        player.currentTime = 0
      } catch {}
    }
    player.play().catch((err: unknown) => {
      if (myRun !== runId) return
      if (err instanceof DOMException && err.name === 'AbortError') return
      resetActive()
      announce('试听加载失败')
    })
  }

  document.addEventListener('click', (event) => {
    const target = event.target as Element
    const playBtn = target.closest<HTMLButtonElement>('button.music-cover')
    if (playBtn) {
      const card = playBtn.closest<HTMLElement>('.music-card[data-music]')
      if (card) startCard(card)
      return
    }
    if (target.closest('.music-menu-list a, a.music-trigger') && activeCard) {
      resetActive()
    }
  })

  window.addEventListener('pagehide', resetActive)
  window.addEventListener('marginalia:live-audio', resetActive)

  const supportsAnchor =
    typeof CSS !== 'undefined' && CSS.supports('position-area: block-end span-inline-start')
  const coarsePointer = window.matchMedia('(pointer: coarse)')

  for (const menu of document.querySelectorAll<HTMLElement>('.music-menu[popover]')) {
    const trigger = document.querySelector<HTMLButtonElement>(
      `button.music-trigger[popovertarget="${CSS.escape(menu.id)}"]`,
    )
    if (!trigger) continue

    let cleanupFallback: AbortController | undefined

    const closeOnFocusLeave = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (!(next instanceof Node) || next === trigger || menu.contains(next)) return
      if (menu.matches(':popover-open')) menu.hidePopover()
    }
    trigger.addEventListener('focusout', closeOnFocusLeave)
    menu.addEventListener('focusout', closeOnFocusLeave)

    const estimatedHeight = () => (coarsePointer.matches ? 230 : 170)

    const positionFallback = () => {
      const margin = 16
      const gap = 6
      const tr = trigger.getBoundingClientRect()
      const vw = document.documentElement.clientWidth
      const vh = window.innerHeight
      const mw = menu.offsetWidth || 180
      const mh = menu.offsetHeight || estimatedHeight()
      const flipTop = tr.bottom + gap + mh + margin > vh && tr.top - gap - mh >= margin
      const top = flipTop
        ? Math.max(margin, tr.top - gap - mh)
        : Math.max(margin, Math.min(vh - margin - mh, tr.bottom + gap))
      const left = Math.min(vw - margin - mw, Math.max(margin, tr.right - mw))
      menu.style.top = `${Math.round(top)}px`
      menu.style.left = `${Math.round(left)}px`
      if (flipTop) menu.dataset.side = 'top'
      else delete menu.dataset.side
    }

    // ADR-0030: position and predict flip direction in beforetoggle before @starting-style paints
    menu.addEventListener('beforetoggle', (event) => {
      const { newState } = event as ToggleEvent
      cleanupFallback?.abort()
      cleanupFallback = undefined
      if (newState !== 'open') return
      if (supportsAnchor) {
        const tr = trigger.getBoundingClientRect()
        const flipTop =
          tr.bottom + 6 + estimatedHeight() + 16 > window.innerHeight &&
          tr.top - 6 - estimatedHeight() >= 16
        if (flipTop) menu.dataset.side = 'top'
        else delete menu.dataset.side
      } else {
        positionFallback()
      }
    })

    menu.addEventListener('toggle', (event) => {
      const { newState } = event as ToggleEvent
      if (newState !== 'open') {
        cleanupFallback?.abort()
        cleanupFallback = undefined
        return
      }
      if (supportsAnchor) {
        const mr = menu.getBoundingClientRect()
        const tr = trigger.getBoundingClientRect()
        if (mr.bottom <= tr.top + 2) menu.dataset.side = 'top'
        else delete menu.dataset.side
      } else {
        positionFallback()
        cleanupFallback = new AbortController()
        const close = () => {
          if (menu.matches(':popover-open')) menu.hidePopover()
        }
        window.addEventListener('scroll', close, { passive: true, signal: cleanupFallback.signal })
        window.addEventListener('resize', close, { passive: true, signal: cleanupFallback.signal })
      }
    })
  }
}
