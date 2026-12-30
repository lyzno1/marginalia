export const MEDIA_ORIGIN = 'https://media.yyh.moe'
export const MEDIA_BUCKET = 'marginalia-media'
export const MEDIA_QUALITY = 90
export const MEDIA_FULL_MAX_WIDTH = 2400
export const MEDIA_THUMB_WIDTHS = [240, 360, 480, 720, 1080, 1440] as const
export const MEDIA_UNDERSIZE = 0.95
export const MEDIA_CACHE_CONTROL = 'public, max-age=31536000, immutable'
export const MEDIA_TALL_RATIO = 1.8
export const MEDIA_KEY_RE = /^[a-z0-9]+(?:[/_-][a-z0-9]+)*$/

export interface NoteMedia {
  key: string
  w: number
  h: number
  alt: string
  live?: boolean
}

export function mediaThumbWidths(w: number): number[] {
  return MEDIA_THUMB_WIDTHS.filter((tw) => tw < w)
}

export function mediaUrl(key: string, file: string, origin = MEDIA_ORIGIN): string {
  return `${origin}/${key}/${file}`
}

export function mediaFullUrl(item: Pick<NoteMedia, 'key'>, origin?: string): string {
  return mediaUrl(item.key, 'full.webp', origin)
}

export function mediaThumbUrl(item: Pick<NoteMedia, 'key' | 'w'>, origin?: string): string {
  return mediaUrl(item.key, item.w > 1080 ? 'w1080.webp' : 'full.webp', origin)
}

export function mediaBestUrl(
  item: Pick<NoteMedia, 'key' | 'w'>,
  targetPx: number,
  origin?: string,
): string {
  if (!(targetPx > 0) || !Number.isFinite(targetPx)) return mediaFullUrl(item, origin)
  const width = mediaThumbWidths(item.w).find((tw) => tw >= targetPx * MEDIA_UNDERSIZE)
  return width ? mediaUrl(item.key, `w${width}.webp`, origin) : mediaFullUrl(item, origin)
}

export function mediaSrcset(item: Pick<NoteMedia, 'key' | 'w'>, origin?: string): string {
  return [
    ...mediaThumbWidths(item.w).map((tw) => `${mediaUrl(item.key, `w${tw}.webp`, origin)} ${tw}w`),
    `${mediaFullUrl(item, origin)} ${item.w}w`,
  ].join(', ')
}

export function mediaVideoUrl(
  item: Pick<NoteMedia, 'key' | 'live'>,
  origin?: string,
): string | undefined {
  return item.live ? mediaUrl(item.key, 'live.mp4', origin) : undefined
}

export function mediaOgUrl(item: Pick<NoteMedia, 'key' | 'w'>, origin?: string): string {
  return mediaThumbUrl(item, origin)
}

export function ogCachePath(key: string): string {
  return `node_modules/.cache/marginalia-og/${encodeURIComponent(key)}.webp`
}
