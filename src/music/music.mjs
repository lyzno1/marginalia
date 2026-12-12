import { parse } from 'yaml'
import { mediaFullUrl, mediaSrcset, mediaThumbUrl } from '../media.ts'

export const MEDIA_KEY_RE = /^[a-z0-9]+(?:[/_-][a-z0-9]+)*$/
export const APPLE_PREVIEW_ORIGIN = 'https://audio-ssl.itunes.apple.com'

export const PLATFORMS = [
  {
    id: 'spotify',
    label: 'Spotify',
    search: (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`,
  },
  {
    id: 'ytm',
    label: 'YouTube Music',
    search: (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'apple',
    label: 'Apple Music',
    search: (q) => `https://music.apple.com/search?term=${encodeURIComponent(q)}`,
  },
  {
    id: 'netease',
    label: '网易云音乐',
    search: (q) => `https://music.163.com/#/search/m/?s=${encodeURIComponent(q)}&type=1`,
  },
  {
    id: 'qq',
    label: 'QQ 音乐',
    search: (q) => `https://y.qq.com/n/ryqq/search?w=${encodeURIComponent(q)}&t=song`,
  },
]

const PLATFORM_IDS = new Set(PLATFORMS.map((p) => p.id))
const PLATFORM_MAP = new Map(PLATFORMS.map((p) => [p.id, p]))

const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

function assertHttpsUrl(value, field, label) {
  if (typeof value !== 'string') throw new Error(`${label}: ${field} must be a URL string`)
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error(`${label}: ${field} is not a valid URL (${value})`)
  }
  if (url.protocol !== 'https:') throw new Error(`${label}: ${field} must use https://`)
  return url
}

export function validateMusic(raw, label = 'music') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`${label}: must be a YAML mapping`)
  }
  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  const artist = typeof raw.artist === 'string' ? raw.artist.trim() : ''
  if (!title) throw new Error(`${label}: title is required`)
  if (!artist) throw new Error(`${label}: artist is required`)

  let album
  if (raw.album !== undefined && raw.album !== null) {
    if (typeof raw.album !== 'string') throw new Error(`${label}: album must be a string`)
    const trimmed = raw.album.trim()
    if (trimmed && trimmed.toLowerCase() !== title.toLowerCase()) album = trimmed
  }

  if (!raw.cover || typeof raw.cover !== 'object' || Array.isArray(raw.cover)) {
    throw new Error(`${label}: cover { key, w } is required`)
  }
  const coverKey = typeof raw.cover.key === 'string' ? raw.cover.key.trim() : ''
  if (!MEDIA_KEY_RE.test(coverKey)) {
    throw new Error(`${label}: cover.key must be lowercase ASCII like music/a1b2c3d4`)
  }
  const coverW = raw.cover.w
  if (typeof coverW !== 'number' || !Number.isInteger(coverW) || coverW <= 0) {
    throw new Error(`${label}: cover.w must be a positive integer`)
  }

  const source = raw.source
  if (typeof source !== 'string' || !PLATFORM_IDS.has(source)) {
    throw new Error(`${label}: source must be one of ${[...PLATFORM_IDS].join(', ')}`)
  }

  let apple_id
  if (raw.apple_id !== undefined && raw.apple_id !== null) {
    if (typeof raw.apple_id !== 'number' || !Number.isInteger(raw.apple_id) || raw.apple_id <= 0) {
      throw new Error(`${label}: apple_id must be a positive integer`)
    }
    apple_id = raw.apple_id
  }

  let preview
  if (raw.preview !== undefined && raw.preview !== null) {
    const u = assertHttpsUrl(raw.preview, 'preview', label)
    if (u.origin !== APPLE_PREVIEW_ORIGIN) {
      throw new Error(`${label}: preview must originate from ${APPLE_PREVIEW_ORIGIN}`)
    }
    preview = u.href
  }

  if (!raw.links || typeof raw.links !== 'object' || Array.isArray(raw.links)) {
    throw new Error(`${label}: links mapping is required`)
  }
  const links = {}
  for (const [k, v] of Object.entries(raw.links)) {
    if (v === undefined || v === null || v === '') continue
    if (!PLATFORM_IDS.has(k)) {
      throw new Error(`${label}: unknown platform "${k}" in links`)
    }
    links[k] = assertHttpsUrl(v, `links.${k}`, label).href
  }
  if (!links[source]) {
    throw new Error(`${label}: links.${source} is required to match source`)
  }
  if (preview && !links.apple) {
    throw new Error(`${label}: links.apple is required whenever preview is set`)
  }

  return {
    title,
    artist,
    ...(album ? { album } : {}),
    cover: { key: coverKey, w: coverW },
    source,
    ...(apple_id ? { apple_id } : {}),
    ...(preview ? { preview } : {}),
    links,
  }
}

export function parseMusicYaml(text, label = 'music') {
  const data = parse(text)
  return validateMusic(data, label)
}

export function musicLabel(track) {
  return `《${track.title}》— ${track.artist}`
}

export function musicCoverMedia(track) {
  return {
    key: track.cover.key,
    w: track.cover.w,
    h: track.cover.w,
    alt: `${track.album ?? track.title} 专辑封面`,
  }
}

export function platformEntries(track) {
  const query = `${track.title} ${track.artist}`
  const ordered = [
    PLATFORM_MAP.get(track.source),
    ...PLATFORMS.filter((p) => p.id !== track.source),
  ]
  return ordered.map((p) => {
    const direct = track.links[p.id]
    return {
      id: p.id,
      label: p.label,
      url: direct ?? p.search(query),
      isSearch: !direct,
    }
  })
}

const FENCE_OPEN = /^[ ]{0,3}(`{3,}|~{3,})([^\n]*)$/

export function isFenceOpen(line) {
  const m = FENCE_OPEN.exec(line)
  if (!m) return undefined
  if (m[1][0] === '`' && m[2].includes('`')) return undefined
  return { char: m[1][0], len: m[1].length, marker: m[1], info: m[2] }
}

export function isFenceClose(line, char, len) {
  return new RegExp(`^[ ]{0,3}${char}{${len},}[ \\t]*$`).test(line)
}

export function hasMusicFence(markdown) {
  if (!markdown) return false
  const lines = markdown.replace(/^---\n[\s\S]*?\n---\n?/, '').split('\n')
  let fenceChar = ''
  let fenceLen = 0
  for (const line of lines) {
    if (fenceChar) {
      if (isFenceClose(line, fenceChar, fenceLen)) {
        fenceChar = ''
        fenceLen = 0
      }
      continue
    }
    const open = isFenceOpen(line)
    if (open) {
      const lang = open.info.trim().split(/\s+/)[0] ?? ''
      if (lang === 'music') return true
      fenceChar = open.char
      fenceLen = open.len
    }
  }
  return false
}

const ID_KEY = Symbol.for('marginalia.musicId')

function nextMusicId() {
  const next = (globalThis[ID_KEY] ?? 0) + 1
  globalThis[ID_KEY] = next
  return String(next)
}

export function resetMusicIds() {
  globalThis[ID_KEY] = 0
}

export function renderMusicHtml(track, { compact = false, eager = false, id } = {}) {
  const token = id ? String(id).replace(/[^a-zA-Z0-9_-]/g, '-') : nextMusicId()
  const menuId = `music-menu-${token}`
  const anchor = `--m-${token}`
  const cover = musicCoverMedia(track)
  const src = mediaThumbUrl(cover)
  const srcset = mediaSrcset(cover)
  const fullCover = mediaFullUrl(cover)
  const sizes = compact ? '2.5rem' : '(width < 24rem) 3rem, 3.5rem'
  const imgAttrs = [
    `src="${esc(src)}"`,
    srcset ? `srcset="${esc(srcset)}"` : '',
    `sizes="${sizes}"`,
    `alt="${esc(cover.alt)}"`,
    `width="${cover.w}"`,
    `height="${cover.h}"`,
    eager ? 'fetchpriority="high"' : 'loading="lazy"',
    'decoding="async"',
  ]
    .filter(Boolean)
    .join(' ')

  const coverHtml = track.preview
    ? `<button type="button" class="music-cover" aria-label="${esc(`试听《${track.title}》`)}" aria-pressed="false"><img ${imgAttrs}><span class="music-badge" aria-hidden="true"><svg class="music-ring" viewBox="0 0 32 32"><circle class="music-ring-track" cx="16" cy="16" r="14"></circle><circle class="music-ring-fill" cx="16" cy="16" r="14" stroke-dasharray="87.965" stroke-dashoffset="87.965" style="visibility:hidden"></circle></svg><svg class="icon music-ctrl" data-icon="play"><use href="#i-play"></use></svg><svg class="icon music-ctrl" data-icon="pause"><use href="#i-pause"></use></svg></span></button>`
    : `<span class="music-cover"><img ${imgAttrs}></span>`

  const subHtml = compact
    ? `<span class="music-artist">${esc(track.artist)}</span>`
    : [
        `<span class="music-artist">${esc(track.artist)}</span>`,
        track.album
          ? `<span class="music-dot music-album-dot" aria-hidden="true">·</span><span class="music-album">${esc(track.album)}</span>`
          : '',
        track.preview
          ? `<span class="music-dot music-time-dot" aria-hidden="true" hidden>·</span><span class="music-time" hidden>0:00 / 0:30</span>`
          : '',
      ].join('')

  const itemsHtml = platformEntries(track)
    .map(
      (entry) =>
        `<li><a href="${esc(entry.url)}"${entry.isSearch ? ' data-search=""' : ''}><span>${esc(entry.label)}</span>${entry.isSearch ? '<span class="music-hint">搜索</span>' : ''}</a></li>`,
    )
    .join('')

  const cardAttrs = [
    `class="${compact ? 'music-card compact' : 'music-card'}"`,
    'data-music=""',
    `data-title="${esc(track.title)}"`,
    `data-artist="${esc(track.artist)}"`,
    track.album ? `data-album="${esc(track.album)}"` : '',
    `data-cover-url="${esc(fullCover)}"`,
    track.preview ? `data-preview="${esc(track.preview)}"` : '',
  ]
    .filter(Boolean)
    .join(' ')

  return `<div ${cardAttrs}><div class="music-main">${coverHtml}<div class="music-info"><div class="music-title" title="${esc(track.title)}">${esc(track.title)}</div><div class="music-sub">${subHtml}</div></div><button type="button" class="music-trigger" popovertarget="${menuId}" aria-label="${esc(`去听《${track.title}》`)}" style="anchor-name:${anchor}">去听<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-chevron"></use></svg></button><div id="${menuId}" class="music-menu" popover="auto" style="position-anchor:${anchor}"><ul class="music-menu-list" role="list">${itemsHtml}</ul></div></div></div>`
}

export function renderMusicFeedHtml(track) {
  const cover = musicCoverMedia(track)
  const direct = platformEntries(track).filter((e) => !e.isSearch)
  const linksHtml = direct.map((e) => `<a href="${esc(e.url)}">${esc(e.label)}</a>`).join(' · ')
  const albumPart = track.album ? `（${esc(track.album)}）` : ''
  return `<p><img src="${esc(mediaFullUrl(cover))}" alt="${esc(cover.alt)}"></p><p>${esc(musicLabel(track))}${albumPart} — ${linksHtml}</p>`
}

const escMdText = (s) => String(s).replace(/([[\]])/g, '\\$1')

export function renderMusicMarkdown(track) {
  const direct = platformEntries(track).filter((e) => !e.isSearch)
  const primary = direct[0]
  const others = direct
    .slice(1)
    .map((e) => `[${e.label}](<${e.url}>)`)
    .join('、')
  const albumPart = track.album ? `（${escMdText(track.album)}）` : ''
  const suffix = others ? `（${others}）` : ''
  return `[音乐：${escMdText(musicLabel(track))}${albumPart}](<${primary.url}>)${suffix}`
}
