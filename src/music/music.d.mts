import type { NoteMedia } from '../media'

export type MusicPlatformId = 'spotify' | 'ytm' | 'apple' | 'netease' | 'qq'

export interface MusicCover {
  key: string
  w: number
}

export interface MusicTrack {
  title: string
  artist: string
  album?: string
  cover: MusicCover
  source: MusicPlatformId
  apple_id?: number
  preview?: string
  links: Partial<Record<MusicPlatformId, string>>
}

export interface MusicPlatformEntry {
  id: MusicPlatformId
  label: string
  url: string
  isSearch: boolean
}

export const MEDIA_KEY_RE: RegExp
export const APPLE_PREVIEW_ORIGIN: string
export const PLATFORMS: readonly {
  id: MusicPlatformId
  label: string
  search: (q: string) => string
}[]

export function validateMusic(raw: unknown, label?: string): MusicTrack
export function parseMusicYaml(text: string, label?: string): MusicTrack
export function musicLabel(track: Pick<MusicTrack, 'title' | 'artist'>): string
export function musicCoverMedia(track: Pick<MusicTrack, 'title' | 'album' | 'cover'>): NoteMedia
export function platformEntries(track: MusicTrack): MusicPlatformEntry[]
export function isFenceOpen(
  line: string,
): { char: string; len: number; marker: string; info: string } | undefined
export function isFenceClose(line: string, char: string, len: number): boolean
export function hasMusicFence(markdown: string): boolean
export function resetMusicIds(): void
export function renderMusicHtml(
  track: MusicTrack,
  options?: { compact?: boolean; eager?: boolean; id?: string },
): string
export function renderMusicFeedHtml(track: MusicTrack): string
export function renderMusicMarkdown(track: MusicTrack): string
