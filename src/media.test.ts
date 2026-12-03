import { describe, expect, test } from 'vite-plus/test'
import {
  MEDIA_BUCKET,
  MEDIA_CACHE_CONTROL,
  MEDIA_FULL_MAX_WIDTH,
  MEDIA_ORIGIN,
  MEDIA_QUALITY,
  MEDIA_THUMB_WIDTHS,
  mediaBestUrl,
  mediaFullUrl,
  mediaOgUrl,
  mediaSrcset,
  mediaThumbUrl,
  mediaThumbWidths,
  mediaUrl,
  mediaVideoUrl,
  ogCachePath,
} from './media.ts'

describe('media constants', () => {
  test('match R2 media configuration', () => {
    expect(MEDIA_ORIGIN).toBe('https://media.yyh.moe')
    expect(MEDIA_BUCKET).toBe('marginalia-media')
    expect(MEDIA_QUALITY).toBe(90)
    expect(MEDIA_FULL_MAX_WIDTH).toBe(2400)
    expect(MEDIA_THUMB_WIDTHS).toEqual([240, 360, 480, 720, 1080])
    expect(MEDIA_CACHE_CONTROL).toBe('public, max-age=31536000, immutable')
  })
})

describe('mediaThumbWidths', () => {
  test.each([
    [200, []],
    [240, []],
    [600, [240, 360, 480]],
    [1080, [240, 360, 480, 720]],
    [1920, [240, 360, 480, 720, 1080]],
    [2400, [240, 360, 480, 720, 1080]],
  ])('returns widths strictly smaller than %i', (w, expected) => {
    expect(mediaThumbWidths(w)).toEqual(expected)
  })
})

describe('media URL helpers', () => {
  const key = 'notes/2026-08-09-perler-beads-a1b2c3d4'

  test('mediaUrl joins origin, key and file', () => {
    expect(mediaUrl(key, 'full.webp')).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaUrl(key, 'w480.webp', 'https://cdn.example')).toBe(
      `https://cdn.example/${key}/w480.webp`,
    )
  })

  test('mediaFullUrl points to full.webp', () => {
    expect(mediaFullUrl({ key })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaFullUrl({ key }, 'https://cdn.example')).toBe(
      `https://cdn.example/${key}/full.webp`,
    )
  })

  test('mediaThumbUrl picks w1080.webp only when wider than 1080', () => {
    expect(mediaThumbUrl({ key, w: 200 })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaThumbUrl({ key, w: 600 })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaThumbUrl({ key, w: 1080 })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaThumbUrl({ key, w: 1920 })).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
    expect(mediaThumbUrl({ key, w: 2400 })).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
  })

  test('mediaBestUrl picks the smallest ladder step meeting targetPx', () => {
    expect(mediaBestUrl({ key, w: 2400 }, 240)).toBe(`${MEDIA_ORIGIN}/${key}/w240.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 716)).toBe(`${MEDIA_ORIGIN}/${key}/w720.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 1074)).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
    expect(mediaBestUrl({ key, w: 2400 }, 1081)).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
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
    expect(mediaSrcset({ key, w: 1080 })).toBe(
      [
        `${MEDIA_ORIGIN}/${key}/w240.webp 240w`,
        `${MEDIA_ORIGIN}/${key}/w360.webp 360w`,
        `${MEDIA_ORIGIN}/${key}/w480.webp 480w`,
        `${MEDIA_ORIGIN}/${key}/w720.webp 720w`,
        `${MEDIA_ORIGIN}/${key}/full.webp 1080w`,
      ].join(', '),
    )
    expect(mediaSrcset({ key, w: 1920 })).toBe(
      [
        `${MEDIA_ORIGIN}/${key}/w240.webp 240w`,
        `${MEDIA_ORIGIN}/${key}/w360.webp 360w`,
        `${MEDIA_ORIGIN}/${key}/w480.webp 480w`,
        `${MEDIA_ORIGIN}/${key}/w720.webp 720w`,
        `${MEDIA_ORIGIN}/${key}/w1080.webp 1080w`,
        `${MEDIA_ORIGIN}/${key}/full.webp 1920w`,
      ].join(', '),
    )
    expect(mediaSrcset({ key, w: 2400 }, 'https://cdn.example')).toBe(
      [
        `https://cdn.example/${key}/w240.webp 240w`,
        `https://cdn.example/${key}/w360.webp 360w`,
        `https://cdn.example/${key}/w480.webp 480w`,
        `https://cdn.example/${key}/w720.webp 720w`,
        `https://cdn.example/${key}/w1080.webp 1080w`,
        `https://cdn.example/${key}/full.webp 2400w`,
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

  test('mediaOgUrl matches mediaThumbUrl', () => {
    expect(mediaOgUrl({ key, w: 1080 })).toBe(`${MEDIA_ORIGIN}/${key}/full.webp`)
    expect(mediaOgUrl({ key, w: 1920 })).toBe(`${MEDIA_ORIGIN}/${key}/w1080.webp`)
    expect(mediaOgUrl({ key, w: 1920 }, 'https://cdn.example')).toBe(
      `https://cdn.example/${key}/w1080.webp`,
    )
  })

  test('ogCachePath encodes key into a collision-free cache filename', () => {
    expect(ogCachePath(key)).toBe(
      'node_modules/.cache/marginalia-og/notes%2F2026-08-09-perler-beads-a1b2c3d4.webp',
    )
    expect(ogCachePath('a/b')).not.toBe(ogCachePath('a__b'))
  })
})
