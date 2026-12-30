import { describe, expect, test } from 'vite-plus/test'
import {
  MEDIA_ORIGIN,
  mediaBestUrl,
  mediaSrcset,
  mediaThumbUrl,
  mediaThumbWidths,
  mediaVideoUrl,
  ogCachePath,
} from './media.ts'

describe('media helpers', () => {
  const key = 'notes/2026-08-09-perler-beads-a1b2c3d4'

  test('mediaThumbWidths returns ladder widths strictly smaller than natural width', () => {
    expect(mediaThumbWidths(200)).toEqual([])
    expect(mediaThumbWidths(240)).toEqual([])
    expect(mediaThumbWidths(600)).toEqual([240, 360, 480])
    expect(mediaThumbWidths(1080)).toEqual([240, 360, 480, 720])
    expect(mediaThumbWidths(1081)).toEqual([240, 360, 480, 720, 1080])
    expect(mediaThumbWidths(1440)).toEqual([240, 360, 480, 720, 1080])
    expect(mediaThumbWidths(2400)).toEqual([240, 360, 480, 720, 1080, 1440])
  })

  test('mediaThumbUrl picks w1080.webp only when wider than 1080', () => {
    expect(mediaThumbUrl({ key, w: 200 })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaThumbUrl({ key, w: 1080 })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaThumbUrl({ key, w: 1920 })).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
    expect(mediaThumbUrl({ key, w: 2400 }, 'https://cdn.example')).toBe(
      `https://cdn.example/${key}/w1080.webp`,
    )
  })

  test('mediaBestUrl picks the smallest ladder step within 5% of targetPx', () => {
    expect(mediaBestUrl({ key, w: 2400 }, 240)).toBe(`${MEDIA_ORIGIN}/${key}/w240.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 716)).toBe(`${MEDIA_ORIGIN}/${key}/w720.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 1074)).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 1083)).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 1110)).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 1187)).toBe(`${MEDIA_ORIGIN}/${key}/w1440.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 1516)).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaBestUrl({ key, w: 900 }, 720)).toBe(`${MEDIA_ORIGIN}/${key}/w720.webp`)
    expect(mediaBestUrl({ key, w: 900 }, 800)).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 0)).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, Number.NaN)).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 720, 'https://cdn.example')).toBe(
      `https://cdn.example/${key}/w720.webp`,
    )
  })

  test('mediaSrcset lists smaller thumb widths plus full width', () => {
    expect(mediaSrcset({ key, w: 200 })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp 200w`)
    expect(mediaSrcset({ key, w: 600 })).toBe(
      [
        `${MEDIA_ORIGIN}/${key}/w240.webp 240w`,
        `${MEDIA_ORIGIN}/${key}/w360.webp 360w`,
        `${MEDIA_ORIGIN}/${key}/w480.webp 480w`,
        `${MEDIA_ORIGIN}/${key}/full.webp 600w`,
      ].join(', '),
    )
    expect(mediaSrcset({ key, w: 1920 }, 'https://cdn.example')).toBe(
      [
        `https://cdn.example/${key}/w240.webp 240w`,
        `https://cdn.example/${key}/w360.webp 360w`,
        `https://cdn.example/${key}/w480.webp 480w`,
        `https://cdn.example/${key}/w720.webp 720w`,
        `https://cdn.example/${key}/w1080.webp 1080w`,
        `https://cdn.example/${key}/w1440.webp 1440w`,
        `https://cdn.example/${key}/full.webp 1920w`,
      ].join(', '),
    )
  })

  test('mediaVideoUrl returns live.mp4 only when live is true', () => {
    expect(mediaVideoUrl({ key })).toBeUndefined()
    expect(mediaVideoUrl({ key, live: false })).toBeUndefined()
    expect(mediaVideoUrl({ key, live: true })).toBe(`${MEDIA_ORIGIN}/${key}/live.mp4`)
    expect(mediaVideoUrl({ key, live: true }, 'https://cdn.example')).toBe(
      `https://cdn.example/${key}/live.mp4`,
    )
  })

  test('ogCachePath encodes key into a collision-free cache filename', () => {
    expect(ogCachePath(key)).toBe(
      'node_modules/.cache/marginalia-og/notes%2F2026-08-09-perler-beads-a1b2c3d4.webp',
    )
    expect(ogCachePath('a/b')).not.toBe(ogCachePath('a__b'))
  })
})
