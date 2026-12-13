import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { ReactNode } from 'react'
import sharp from 'sharp'
import { measure, render, type RenderOptions } from 'takumi-js'
import { Renderer, type FontDetails } from 'takumi-js/node'
import { MEDIA_TALL_RATIO, mediaOgUrl, ogCachePath, type NoteMedia } from '../media'
import { pageColor, site } from '../site'
import { OG } from './icons'
import { HTML_LANG, type Lang } from '../lang'

const require = createRequire(import.meta.url)

const BG = pageColor.light
const TX = '#1f1e1c'
const TX_2 = '#6a665f'
const LINE = '#e6e4de'
const PHOTO_EDGE = 'rgba(0, 0, 0, 0.08)'
const PAD = 80
const AVATAR = 56
const GAP = 56
const INSET = 56

const inFlightPhotos = new Map<string, Promise<Buffer>>()
const FETCH_ATTEMPTS = 3
const FETCH_TIMEOUT_MS = 15_000

async function fetchNotePhoto(url: string): Promise<Buffer> {
  let lastError: unknown
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt++) {
    let status: number | undefined
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      status = res.status
      lastError = new Error(`Failed to fetch OG note photo ${url}: ${res.status}`)
    } catch (error) {
      lastError = error
    }
    if (status !== undefined && status < 500 && status !== 429) throw lastError
    if (attempt < FETCH_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 250 * attempt))
    }
  }
  throw lastError
}

async function loadNotePhoto(photo: Pick<NoteMedia, 'key' | 'w' | 'h'>): Promise<Buffer> {
  const existing = inFlightPhotos.get(photo.key)
  if (existing) return existing
  const promise = (async () => {
    const cachePath = ogCachePath(photo.key)
    try {
      return await readFile(cachePath)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    const buf = await fetchNotePhoto(mediaOgUrl(photo))
    await mkdir(dirname(cachePath), { recursive: true })
    const tmpPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`
    await writeFile(tmpPath, buf)
    await rename(tmpPath, cachePath)
    return buf
  })()
  inFlightPhotos.set(photo.key, promise)
  try {
    return await promise
  } finally {
    inFlightPhotos.delete(photo.key)
  }
}

function parseUnicodeRange(value: string): [number, number][] {
  const ranges: [number, number][] = []
  for (const part of value.split(',')) {
    const m = /^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/.exec(part.trim())
    if (!m) continue
    const start = Number.parseInt(m[1], 16)
    const end = m[2] ? Number.parseInt(m[2], 16) : start
    ranges.push([start, end])
  }
  return ranges
}

async function fontsourceFaces(
  stylesheet: string,
  name: string,
  filterRange?: (range: [number, number]) => boolean,
): Promise<FontDetails[]> {
  const cssPath = require.resolve(stylesheet)
  const css = await readFile(cssPath, 'utf8')
  const base = dirname(cssPath)
  const faces: FontDetails[] = []
  const blocks = css.matchAll(/@font-face\s*\{([^}]+)\}/g)
  for (const [, block] of blocks) {
    const file = /url\(\.\/([^)]+\.woff2)\)/.exec(block)?.[1]
    const rangeRaw = /unicode-range:\s*([^;]+)/.exec(block)?.[1]
    if (!file || !rangeRaw) continue
    const ranges = parseUnicodeRange(rangeRaw)
    const filtered = filterRange ? ranges.filter(filterRange) : ranges
    if (filtered.length === 0) continue
    faces.push({
      name,
      data: await readFile(join(base, file)),
      style: 'normal',
      unicodeRange: filtered,
    })
  }
  return faces
}

let rendererPromise: Promise<Renderer> | undefined
function getRenderer(): Promise<Renderer> {
  if (!rendererPromise) {
    rendererPromise = (async () => {
      const renderer = new Renderer()
      const [inter, noto, emoji] = await Promise.all([
        // ADR-0012: limit Inter to Latin so CJK quotes and punctuation use Noto Sans SC
        fontsourceFaces('@fontsource-variable/inter/opsz.css', 'Inter', ([, end]) => end <= 0x02ff),
        fontsourceFaces('@fontsource-variable/noto-sans-sc/index.css', 'Noto Sans SC'),
        readFile(require.resolve('@sableclient/twemoji-font/files/twemoji.woff2')),
      ])
      for (const face of [
        ...inter,
        ...noto,
        { name: 'Twemoji', data: emoji, style: 'normal' as const },
      ]) {
        await renderer.registerFont(face)
      }
      return renderer
    })()
  }
  return rendererPromise
}

let avatarPromise: Promise<Uint8Array> | undefined
function getAvatar(): Promise<Uint8Array> {
  if (!avatarPromise) {
    avatarPromise = sharp('src/assets/avatar.png')
      .resize(AVATAR * OG.scale, AVATAR * OG.scale)
      .png()
      .toBuffer()
      .then((b) => new Uint8Array(b))
  }
  return avatarPromise
}

const TEXT_OPTIONS: RenderOptions = {
  lang: HTML_LANG.zh,
  fontFamilies: ['Inter', 'Noto Sans SC', 'Twemoji'],
  emoji: 'from-font',
}

async function renderCard(
  element: Parameters<typeof render>[0],
  extraImages: { src: string; data: Uint8Array }[] = [],
  lang = TEXT_OPTIONS.lang,
): Promise<Uint8Array> {
  const [renderer, avatar] = await Promise.all([getRenderer(), getAvatar()])
  return render(element, {
    ...TEXT_OPTIONS,
    lang,
    renderer,
    width: OG.width * OG.scale,
    height: OG.height * OG.scale,
    devicePixelRatio: OG.scale,
    format: 'jpeg',
    quality: 92,
    images: [{ src: 'avatar', data: avatar }, ...extraImages],
  })
}

function Byline() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <img
        src="avatar"
        width={AVATAR}
        height={AVATAR}
        style={{
          width: AVATAR,
          height: AVATAR,
          borderRadius: '50%',
          border: `1px solid ${LINE}`,
        }}
      />
      <span style={{ fontSize: 30, fontWeight: 500, color: TX }}>{site.name}</span>
    </div>
  )
}

function Column({ text, meta }: { text: ReactNode; meta: string }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 0,
      }}
    >
      <Byline />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {text}
        <div style={{ fontSize: 30, color: TX_2 }}>{meta}</div>
      </div>
    </div>
  )
}

function Card({ padding = PAD, children }: { padding?: number; children: ReactNode }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: GAP,
        width: OG.width,
        height: OG.height,
        padding,
        backgroundColor: BG,
        color: TX,
      }}
    >
      {children}
    </div>
  )
}

export function postOgImage({
  title,
  date,
  lang = 'zh',
}: {
  title: string
  date: string
  lang?: Lang
}) {
  return renderCard(
    <Card>
      <Column
        meta={date}
        text={
          <div
            style={{
              fontSize: 72,
              fontWeight: 600,
              lineHeight: 1.3,
              textWrap: 'balance',
              lineClamp: 3,
            }}
          >
            {title}
          </div>
        }
      />
    </Card>,
    [],
    HTML_LANG[lang],
  )
}

const NOTE_LEADING = 1.45
const NOTE_SIZES = [
  { fontSize: 60, lines: 2 },
  { fontSize: 48, lines: 3 },
  { fontSize: 40, lines: 4 },
]

function noteText(text: string, fontSize: number, clamp?: number) {
  return (
    <div
      style={{
        fontSize,
        fontWeight: 500,
        lineHeight: NOTE_LEADING,
        textWrap: 'balance',
        lineClamp: clamp,
      }}
    >
      {text}
    </div>
  )
}

async function fittedNoteText(text: string, width: number) {
  if (!text) return null
  const renderer = await getRenderer()
  const fits = await Promise.all(
    NOTE_SIZES.map(async ({ fontSize, lines }) => {
      const box = await measure(
        <div style={{ display: 'flex', width }}>{noteText(text, fontSize)}</div>,
        { ...TEXT_OPTIONS, renderer },
      )
      return { fontSize, lines, used: Math.round(box.height / (fontSize * NOTE_LEADING)) }
    }),
  )
  const pick =
    fits.find((f) => f.used === 1) ?? fits.find((f) => f.used <= f.lines) ?? fits[fits.length - 1]
  return noteText(text, pick.fontSize, pick.lines)
}

export async function noteOgImage({
  text,
  date,
  photo,
}: {
  text: string
  date: string
  photo?: Pick<NoteMedia, 'key' | 'w' | 'h'>
}) {
  const meta = `碎念 · ${date}`

  if (!photo) {
    return renderCard(
      <Card>
        <Column meta={meta} text={await fittedNoteText(text, OG.width - PAD * 2)} />
      </Card>,
    )
  }

  const photoBuffer = await loadNotePhoto(photo)
  const image = sharp(photoBuffer)
  if (photo.h / photo.w > MEDIA_TALL_RATIO) {
    const { width, height } = await image.metadata()
    image.extract({ left: 0, top: 0, width, height: Math.min(height, Math.round(width * 1.5)) })
  }
  const maxW = 640
  const maxH = OG.height - INSET * 2
  const { data, info } = await image
    .resize({
      width: maxW * OG.scale,
      height: maxH * OG.scale,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .withIccProfile('srgb', { attach: false })
    .png()
    .toBuffer({ resolveWithObject: true })
  const fit = Math.min(1, maxW / info.width, maxH / info.height)
  const shown = { width: Math.round(info.width * fit), height: Math.round(info.height * fit) }
  const textWidth = OG.width - INSET * 2 - GAP - shown.width - (PAD - INSET)

  return renderCard(
    <Card padding={INSET}>
      <div
        style={{
          display: 'flex',
          flexGrow: 1,
          flexShrink: 1,
          flexBasis: 0,
          padding: `${PAD - INSET}px 0 ${PAD - INSET}px ${PAD - INSET}px`,
        }}
      >
        <Column meta={meta} text={await fittedNoteText(text, textWidth)} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <img
          src="photo"
          width={shown.width}
          height={shown.height}
          style={{
            width: shown.width,
            height: shown.height,
            borderRadius: 16,
            border: `1px solid ${PHOTO_EDGE}`,
          }}
        />
      </div>
    </Card>,
    [{ src: 'photo', data: new Uint8Array(data) }],
  )
}
