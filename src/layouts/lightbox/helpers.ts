import { MEDIA_TALL_RATIO } from '../../media'

export const STRIP_RATIO = 4

export interface ZoomState {
  tall: boolean
  zoomWidth: number
  canZoom: boolean
}

export type TouchAxis = 'pending' | 'horizontal' | 'vertical'

export function fitFrameWidth(
  naturalW: number,
  naturalH: number,
  maxW: number,
  maxH: number,
): number {
  if (!(naturalW > 0) || !(naturalH > 0) || !(maxW > 0) || !(maxH > 0)) return 0
  return Math.min(naturalW, maxW, (maxH * naturalW) / naturalH)
}

export function targetMediaPixels(fitCssWidth: number, dpr: number): number {
  if (!(fitCssWidth > 0) || !Number.isFinite(fitCssWidth)) return 0
  const scale = Number.isFinite(dpr) && dpr > 0 ? Math.min(Math.max(dpr, 1), 3) : 1
  return Math.ceil(fitCssWidth * scale)
}

export function mediaUrlWidth(url: string, naturalW: number): number {
  const match = /\/w(\d+)\.webp(?:$|[?#])/.exec(url)
  return match ? Number(match[1]) : naturalW
}

export function computeZoomState(
  naturalW: number,
  naturalH: number,
  fitW: number,
  availW: number,
  maxTallW = 960,
  tallRatio = MEDIA_TALL_RATIO,
): ZoomState {
  if (!(naturalW > 0) || !(naturalH > 0) || !(fitW > 0) || !(availW > 0)) {
    return { tall: false, zoomWidth: 0, canZoom: false }
  }
  const tall = naturalH / naturalW > tallRatio
  const zoomWidth = Math.round(
    tall ? Math.min(naturalW, maxTallW, availW) : Math.min(naturalW, fitW * 2),
  )
  return { tall, zoomWidth, canZoom: zoomWidth > fitW * 1.1 }
}

export function dedupeAnnouncement(message: string, last: string): string {
  if (!message) return ''
  return message === last ? `${message}\u00a0` : message
}

export function classifyTouchAxis(dx: number, dy: number, threshold = 6): TouchAxis {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return 'pending'
  return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical'
}

export function canElementScrollY(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
  deltaY: number,
): boolean {
  if (scrollHeight <= clientHeight + 1) return false
  if (deltaY > 0) return scrollTop > 0
  return scrollTop < scrollHeight - clientHeight - 1
}

export function canScrollX(box: Pick<HTMLElement, 'scrollWidth' | 'clientWidth'>): boolean {
  return box.scrollWidth > box.clientWidth + 2
}

export function isImageReady(
  img: Pick<HTMLImageElement, 'complete' | 'naturalWidth'> | null | undefined,
): boolean {
  return Boolean(img && img.complete && img.naturalWidth > 0)
}
