import { canScrollX, dedupeAnnouncement } from './helpers'

export type Command = Event & { command: string; source: HTMLButtonElement | null }

export type LightboxDialog = HTMLDialogElement & { opener?: HTMLButtonElement | null }

export type LiveVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number
  cancelVideoFrameCallback?: (id: number) => void
}

export type CloseModality = 'keyboard' | 'pointer'

export interface LightboxElements {
  box: LightboxDialog
  track: HTMLElement
  frame: HTMLElement
  thumb: HTMLImageElement
  big: HTMLImageElement
  video: LiveVideo
  liveBtn: HTMLButtonElement
  zoomBtn: HTMLButtonElement
  closeBtn: HTMLButtonElement
  nav: HTMLElement
  film: HTMLElement
  status: HTMLElement
}

export interface FitBounds {
  availW: number
  maxTallW: number
  maxW: number
  maxH: number
}

export interface ClickSuppressor {
  suppress: (ms: number) => void
  guard: (ms: number) => void
  press: () => void
  isSuppressed: () => boolean
}

export function queryLightboxElements(): LightboxElements | null {
  const box = document.querySelector<LightboxDialog>('#lightbox')
  if (!box) return null
  const frame = box.querySelector<HTMLElement>('.lightbox-frame')!
  return {
    box,
    track: box.querySelector<HTMLElement>('.lightbox-track')!,
    frame,
    thumb: frame.querySelector<HTMLImageElement>('.lightbox-thumb')!,
    big: frame.querySelector<HTMLImageElement>('.lightbox-img')!,
    video: frame.querySelector<LiveVideo>('.lightbox-video')!,
    liveBtn: box.querySelector<HTMLButtonElement>('.lightbox-live')!,
    zoomBtn: box.querySelector<HTMLButtonElement>('.lightbox-zoom')!,
    closeBtn: box.querySelector<HTMLButtonElement>('.lightbox-close')!,
    nav: box.querySelector<HTMLElement>('.lightbox-nav')!,
    film: box.querySelector<HTMLElement>('.lightbox-film')!,
    status: box.querySelector<HTMLElement>('.sr')!,
  }
}

export function scrollsFilm(target: EventTarget | null): boolean {
  const film = (target as Element | null)?.closest('.lightbox-film')
  return Boolean(film && canScrollX(film))
}

export function isPageZoomed(): boolean {
  return (visualViewport?.scale ?? 1) > 1.01
}

export function createAnnouncer(status: HTMLElement): (message: string) => void {
  let lastAnnouncement = ''
  return (message: string) => {
    const nextMessage = dedupeAnnouncement(message, lastAnnouncement)
    lastAnnouncement = nextMessage
    status.textContent = nextMessage
  }
}

export function createClickSuppressor(): ClickSuppressor {
  let ownClick = 0
  let doubleClick = 0
  return {
    suppress(ms: number) {
      ownClick = performance.now() + ms
    },
    guard(ms: number) {
      doubleClick = performance.now() + ms
    },
    press() {
      ownClick = 0
    },
    isSuppressed() {
      return performance.now() < Math.max(ownClick, doubleClick)
    },
  }
}

export function measureFitBounds(box: HTMLDialogElement, root: HTMLElement): FitBounds {
  const rem = parseFloat(getComputedStyle(root).fontSize) || 16
  const vw = innerWidth
  const vh = innerHeight
  const gutter = vw >= 40 * rem ? 1.5 * rem : rem
  let padL = gutter
  let padR = gutter
  let padT = gutter
  let padB = gutter
  let availW = Math.max(0, vw - 2 * gutter)
  if (box.open) {
    const cs = getComputedStyle(box)
    padL = parseFloat(cs.paddingLeft) || 0
    padR = parseFloat(cs.paddingRight) || 0
    padT = parseFloat(cs.paddingTop) || 0
    padB = parseFloat(cs.paddingBottom) || 0
    availW = Math.max(0, box.clientWidth - padL - padR)
  }
  const maxTallW = 60 * rem
  const edgeX = Math.max(vw * 0.04, padL, padR)
  const maxW = Math.min(vw - 2 * edgeX, maxTallW, availW || vw)
  const chrome = Math.max(padT, padB)
  const maxH = Math.max(0, vh - 2 * (chrome + 3 * rem))
  return { availW, maxTallW, maxW, maxH }
}

export function createScrollLock(root: HTMLElement) {
  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  let scrollLock: { overflow: string; gutter: string } | undefined

  return {
    lock() {
      if (scrollLock || isIOS || (visualViewport?.scale ?? 1) !== 1) return
      const inset = innerWidth - root.clientWidth > 0
      if (inset && !CSS.supports('scrollbar-gutter', 'stable')) return
      scrollLock = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter }
      if (inset) root.style.scrollbarGutter = 'stable'
      root.style.overflow = 'hidden'
    },
    unlock() {
      if (!scrollLock) return
      root.style.overflow = scrollLock.overflow
      root.style.scrollbarGutter = scrollLock.gutter
      scrollLock = undefined
    },
  }
}

export async function settled(el: Element, limit: number): Promise<void> {
  const animations = el.getAnimations()
  if (animations.length === 0) return
  await Promise.race([
    Promise.allSettled(animations.map(({ finished }) => finished)),
    new Promise((resolve) => setTimeout(resolve, limit)),
  ])
}

let displayFades: boolean | undefined

export function fadesOut(): boolean {
  if (displayFades === undefined) {
    const probe = document.createElement('div')
    probe.style.cssText = 'transition: display 1s allow-discrete; display: block;'
    document.body.append(probe)
    // ADR-0018: a forced style pass, so the display change below can transition
    const shown = getComputedStyle(probe).display
    probe.style.display = 'none'
    displayFades = getComputedStyle(probe).display === shown
    probe.remove()
  }
  return CSS.supports('overlay', 'auto') && displayFades
}
