import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vite-plus/test'
import {
  assertCleanVideoMetadata,
  buildKey,
  findSiblingVideo,
  formatYaml,
  parseArgs,
  slugify,
} from './media.ts'

describe('slugify and buildKey', () => {
  test('slugify normalizes ASCII names and falls back to photo', () => {
    expect(slugify('2026-08-09-perler-beads')).toBe('2026-08-09-perler-beads')
    expect(slugify('IMG_4821')).toBe('img-4821')
    expect(slugify('  Hello___World!!  ')).toBe('hello-world')
    expect(slugify('a--b---c')).toBe('a-b-c')
    expect(slugify('中文照片')).toBe('photo')
    expect(slugify('---')).toBe('photo')
    expect(slugify('')).toBe('photo')
  })

  test('buildKey hashes buffers into deterministic prefix/slug-hash8 key', () => {
    const bufA = new Uint8Array([1, 2, 3, 4])
    const bufB = new Uint8Array([5, 6, 7, 8])
    const key1 = buildKey('notes', 'IMG_0001', [bufA])
    const key2 = buildKey('/notes/', 'img 0001', [bufA])
    const keyWithVideo = buildKey('notes', 'IMG_0001', [bufA, bufB])

    expect(key1).toBe(key2)
    expect(key1).toMatch(/^notes\/img-0001-[0-9a-f]{8}$/)
    expect(keyWithVideo).toMatch(/^notes\/img-0001-[0-9a-f]{8}$/)
    expect(keyWithVideo).not.toBe(key1)
  })
})

describe('parseArgs', () => {
  test('parses single photo with defaults and multiple photos with --no-live', () => {
    expect(parseArgs(['photo.jpg'])).toEqual({
      photos: ['photo.jpg'],
      noLive: false,
      alt: '',
      dryRun: false,
      prefix: 'notes',
      post: false,
      help: false,
    })
    expect(parseArgs(['a.jpg', 'b.png', '--no-live'])).toEqual({
      photos: ['a.jpg', 'b.png'],
      noLive: true,
      alt: '',
      dryRun: false,
      prefix: 'notes',
      post: false,
      help: false,
    })
  })

  test('parses all flags including equals syntax', () => {
    expect(
      parseArgs([
        'photo.heic',
        '--live=photo.mov',
        '--slug',
        'sunset',
        '--alt',
        '海边日落',
        '--prefix=/posts/2026/',
        '--dry-run',
      ]),
    ).toEqual({
      photos: ['photo.heic'],
      live: 'photo.mov',
      noLive: false,
      slug: 'sunset',
      alt: '海边日落',
      dryRun: true,
      prefix: 'posts/2026',
      post: false,
      help: false,
    })
  })

  test('--post defaults the prefix to posts and keeps an explicit one', () => {
    expect(parseArgs(['a.jpg', '--post'])).toMatchObject({ post: true, prefix: 'posts' })
    expect(parseArgs(['a.jpg', '--post', '--prefix', 'trips'])).toMatchObject({ prefix: 'trips' })
  })

  test('handles --help, leading pnpm -- separator, and positional-only -- separator', () => {
    expect(parseArgs(['--help']).help).toBe(true)
    expect(parseArgs(['-h']).help).toBe(true)
    expect(parseArgs(['--', '--help']).help).toBe(true)
    expect(parseArgs(['--', 'photo.jpg', '--dry-run'])).toEqual({
      photos: ['photo.jpg'],
      noLive: false,
      alt: '',
      dryRun: true,
      prefix: 'notes',
      post: false,
      help: false,
    })
    expect(parseArgs(['photo.jpg', '--', '--dry-run'])).toEqual({
      photos: ['photo.jpg', '--dry-run'],
      noLive: false,
      alt: '',
      dryRun: false,
      prefix: 'notes',
      post: false,
      help: false,
    })
    expect(parseArgs(['--', '--', '-photo.jpg']).photos).toEqual(['-photo.jpg'])
  })

  test('rejects missing photo paths, unknown options, and missing flag values', () => {
    expect(() => parseArgs([])).toThrow(/At least one photo/)
    expect(() => parseArgs(['a.jpg', '--unknown'])).toThrow(/Unknown option/)
    expect(() => parseArgs(['a.jpg', '-x'])).toThrow(/Unknown option/)
    expect(() => parseArgs(['a.jpg', '--alt'])).toThrow(/Missing value/)
    expect(() => parseArgs(['a.jpg', '--alt', '--dry-run'])).toThrow(/Missing value for --alt/)
    expect(() => parseArgs(['a.jpg', '--slug', '--help'])).toThrow(/Missing value for --slug/)
  })

  test('rejects conflicting option combos and invalid prefix', () => {
    expect(() => parseArgs(['a.jpg', 'b.jpg', '--live', 'a.mov'])).toThrow(
      /--live can only be used with a single photo/,
    )
    expect(() => parseArgs(['a.jpg', 'b.jpg', '--slug', 'dup'])).toThrow(
      /--slug can only be used with a single photo/,
    )
    expect(() => parseArgs(['a.jpg', '--live', 'a.mov', '--no-live'])).toThrow(
      /Cannot combine --live and --no-live/,
    )
    expect(() => parseArgs(['a.jpg', '--prefix', 'Bad Prefix!'])).toThrow(/Invalid --prefix/)
  })
})

describe('findSiblingVideo', () => {
  const dirs: string[] = []
  const makeDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'marginalia-media-test-'))
    dirs.push(dir)
    return dir
  }

  afterEach(() => {
    while (dirs.length > 0) rmSync(dirs.pop()!, { recursive: true, force: true })
  })

  test('prefers .mov over .mp4 and falls back to .mp4', () => {
    const bothDir = makeDir()
    const photoA = join(bothDir, 'IMG_1001.HEIC')
    const mov = join(bothDir, 'IMG_1001.MOV')
    writeFileSync(photoA, '')
    writeFileSync(mov, '')
    writeFileSync(join(bothDir, 'IMG_1001.mp4'), '')
    expect(findSiblingVideo(photoA)).toBe(mov)

    const mp4Dir = makeDir()
    const photoB = join(mp4Dir, 'clip.jpg')
    const mp4 = join(mp4Dir, 'clip.mp4')
    writeFileSync(photoB, '')
    writeFileSync(mp4, '')
    expect(findSiblingVideo(photoB)).toBe(mp4)
  })

  test('matches stems case-insensitively and returns undefined when absent', () => {
    const ciDir = makeDir()
    const photo = join(ciDir, 'Clip_01.jpg')
    const video = join(ciDir, 'CLIP_01.mov')
    writeFileSync(photo, '')
    writeFileSync(video, '')
    expect(findSiblingVideo(photo)).toBe(video)

    const noneDir = makeDir()
    const still = join(noneDir, 'still.png')
    writeFileSync(still, '')
    writeFileSync(join(noneDir, 'other.mov'), '')
    expect(findSiblingVideo(still)).toBeUndefined()
  })
})

describe('formatYaml', () => {
  test('formats static, live, and quote-containing alt entries', () => {
    const yaml = formatYaml([
      { key: 'notes/perler-a1b2c3d4', w: 1920, h: 1440, alt: '写着 "hello" 的拼豆' },
      { key: 'notes/sunset-deadbeef', w: 2400, h: 1800, alt: '', live: true },
    ])
    expect(yaml).toBe(
      [
        'images:',
        '  - key: notes/perler-a1b2c3d4',
        '    w: 1920',
        '    h: 1440',
        '    alt: "写着 \\"hello\\" 的拼豆"',
        '  - key: notes/sunset-deadbeef',
        '    w: 2400',
        '    h: 1800',
        '    live: true',
        '    alt: ""',
      ].join('\n'),
    )
  })
})

describe('assertCleanVideoMetadata', () => {
  test('accepts standard ffmpeg container and stream tags', () => {
    const clean = JSON.stringify({
      format: {
        tags: {
          major_brand: 'isom',
          minor_version: '512',
          compatible_brands: 'isomiso2avc1mp41',
          encoder: 'Lavf63.16.100',
        },
      },
      streams: [
        { tags: { language: 'und', handler_name: 'VideoHandler', encoder: 'Lavc63 libx264' } },
        { tags: { language: 'und', handler_name: 'SoundHandler', vendor_id: '[0][0][0][0]' } },
      ],
    })
    expect(() => assertCleanVideoMetadata(clean)).not.toThrow()
    expect(() => assertCleanVideoMetadata('{}')).not.toThrow()
  })

  test('rejects residual location, Apple QuickTime, or creation_time tags', () => {
    const withLocation = JSON.stringify({
      format: {
        tags: {
          major_brand: 'isom',
          'com.apple.quicktime.location.ISO6709': '+39.9370+116.3426/',
        },
      },
      streams: [{ tags: { creation_time: '2026-08-09T09:16:56.000000Z' } }],
    })
    expect(() => assertCleanVideoMetadata(withLocation, 'IMG_7387.MOV')).toThrow(
      /Refusing to upload IMG_7387\.MOV: video metadata was not stripped \(format:com\.apple\.quicktime\.location\.ISO6709, stream\[0\]:creation_time\)/,
    )
  })
})
