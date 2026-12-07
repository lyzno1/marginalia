import type { LiveVideo } from './dom'

interface FeedHold {
  id: number
  btn: HTMLButtonElement
  x: number
  y: number
  timer?: ReturnType<typeof setTimeout>
  video?: LiveVideo
  frameCb?: number
  active: boolean
  ac: AbortController
}

export function createFeedLiveController({ isLightboxOpen }: { isLightboxOpen: () => boolean }) {
  let feedSuppressBtn: HTMLButtonElement | undefined
  let feedSuppressUntil = 0
  let feedHold: FeedHold | undefined

  const teardownFeedVideo = (vid: LiveVideo, hadPlaying: boolean) => {
    vid.pause()
    const cleanup = () => {
      vid.removeAttribute('src')
      vid.load()
      vid.remove()
    }
    if (hadPlaying) setTimeout(cleanup, 220)
    else cleanup()
  }

  const stop = (suppress: boolean) => {
    const cur = feedHold
    if (!cur) return
    feedHold = undefined
    cur.ac.abort()
    clearTimeout(cur.timer)
    if (cur.active && suppress) {
      feedSuppressBtn = cur.btn
      feedSuppressUntil = performance.now() + 450
    }
    const hadPlaying = cur.btn.hasAttribute('data-live-playing')
    delete cur.btn.dataset.livePlaying
    delete cur.btn.dataset.liveHeld
    if (cur.video) {
      if (cur.frameCb !== undefined && cur.video.cancelVideoFrameCallback) {
        cur.video.cancelVideoFrameCallback(cur.frameCb)
      }
      teardownFeedVideo(cur.video, hadPlaying)
    }
  }

  const start = (cur: FeedHold) => {
    if (feedHold !== cur) return
    const url = cur.btn.dataset.live
    if (!url) return
    cur.active = true
    cur.btn.dataset.liveHeld = ''
    for (const stale of cur.btn.querySelectorAll<LiveVideo>('.gallery-live-video')) {
      stale.pause()
      stale.removeAttribute('src')
      stale.load()
      stale.remove()
    }
    const vid = document.createElement('video') as LiveVideo
    vid.className = 'gallery-live-video'
    vid.muted = true
    vid.playsInline = true
    vid.setAttribute('playsinline', '')
    vid.setAttribute('disablepictureinpicture', '')
    vid.setAttribute('disableremoteplayback', '')
    vid.setAttribute('aria-hidden', 'true')
    const w = Number(cur.btn.dataset.width)
    const h = Number(cur.btn.dataset.height)
    if (w && h) {
      vid.width = Math.round(w)
      vid.height = Math.round(h)
    }
    vid.src = url
    cur.video = vid
    cur.btn.insertBefore(vid, cur.btn.querySelector('.live-badge'))

    const reveal = () => {
      if (feedHold !== cur) return
      cur.btn.dataset.livePlaying = ''
    }
    if (vid.requestVideoFrameCallback) {
      cur.frameCb = vid.requestVideoFrameCallback(() => {
        cur.frameCb = undefined
        reveal()
      })
    } else {
      vid.addEventListener('playing', reveal, { once: true })
    }
    const finishFeedVideo = () => {
      if (feedHold !== cur) return
      const hadPlaying = cur.btn.hasAttribute('data-live-playing')
      delete cur.btn.dataset.livePlaying
      if (cur.video) {
        if (cur.frameCb !== undefined && cur.video.cancelVideoFrameCallback) {
          cur.video.cancelVideoFrameCallback(cur.frameCb)
        }
        cur.frameCb = undefined
        const v = cur.video
        cur.video = undefined
        teardownFeedVideo(v, hadPlaying)
      }
    }
    vid.addEventListener('ended', finishFeedVideo)
    vid.addEventListener('error', finishFeedVideo)
    const playPromise = vid.play()
    if (playPromise) {
      playPromise.catch(finishFeedVideo)
    }
  }

  document.addEventListener('pointerdown', (event) => {
    if (isLightboxOpen() || !event.isPrimary || event.button !== 0 || event.ctrlKey) return
    const btn = (event.target as Element | null)?.closest<HTMLButtonElement>(
      '.gallery button[data-live]',
    )
    if (!btn) return
    stop(false)
    const ac = new AbortController()
    const cur: FeedHold = {
      id: event.pointerId,
      btn,
      x: event.clientX,
      y: event.clientY,
      active: false,
      ac,
    }
    cur.timer = setTimeout(() => {
      cur.timer = undefined
      start(cur)
    }, 300)
    feedHold = cur
    window.addEventListener(
      'pointermove',
      (moveEvent) => {
        if (feedHold !== cur || cur.active || moveEvent.pointerId !== cur.id) return
        if (Math.hypot(moveEvent.clientX - cur.x, moveEvent.clientY - cur.y) > 8) {
          stop(false)
        }
      },
      { signal: ac.signal },
    )
    const endFeedHold = (endEvent: PointerEvent) => {
      if (feedHold !== cur || endEvent.pointerId !== cur.id) return
      stop(cur.active)
    }
    window.addEventListener('pointerup', endFeedHold, { signal: ac.signal })
    window.addEventListener('pointercancel', endFeedHold, { signal: ac.signal })
    window.addEventListener('blur', () => stop(false), { signal: ac.signal })
  })

  document.addEventListener('contextmenu', (event) => {
    const btn = (event.target as Element | null)?.closest<HTMLButtonElement>(
      '.gallery button[data-live]',
    )
    if (
      btn &&
      (feedHold?.btn === btn || (feedSuppressBtn === btn && performance.now() < feedSuppressUntil))
    ) {
      event.preventDefault()
    }
  })

  document.addEventListener(
    'click',
    (event) => {
      const btn = (event.target as Element | null)?.closest<HTMLButtonElement>(
        '.gallery button[data-live]',
      )
      if (btn && btn === feedSuppressBtn && performance.now() < feedSuppressUntil) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
    { capture: true },
  )

  return {
    stop,
    isSuppressed: (btn: HTMLButtonElement) =>
      btn === feedSuppressBtn && performance.now() < feedSuppressUntil,
  }
}
