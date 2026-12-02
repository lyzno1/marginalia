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

describe('slugify', () => {
  test.each([
    ['2026-08-09-perler-beads', '2026-08-09-perler-beads'],
    ['IMG_4821', 'img-4821'],
    ['  Hello___World!!  ', 'hello-world'],
    ['a--b---c', 'a-b-c'],
    ['中文照片', 'photo'],
    ['---', 'photo'],
    ['', 'photo'],
  ])('normalizes %j to %j', (input, expected) => {
    expect(slugify(input)).toBe(expected)
  })
})

describe('buildKey', () => {
  test('hashes buffers into deterministic prefix/slug-hash8 key', () => {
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
  test('parses single photo with defaults', () => {
    expect(parseArgs(['photo.jpg'])).toEqual({
      photos: ['photo.jpg'],
      noLive: false,
      alt: '',
      dryRun: false,
      prefix: 'notes',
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
      help: false,
    })
  })

  test('allows --help without photos and strips leading pnpm -- separator', () => {
    expect(parseArgs(['--help']).help).toBe(true)
    expect(parseArgs(['-h']).help).toBe(true)
    expect(parseArgs(['--', '--help']).help).toBe(true)
    expect(parseArgs(['--', 'photo.jpg', '--dry-run'])).toEqual({
      photos: ['photo.jpg'],
      noLive: false,
      alt: '',
      dryRun: true,
      prefix: 'notes',
      help: false,
    })
  })

  test('allows multiple photos with --no-live', () => {
    expect(parseArgs(['a.jpg', 'b.png', '--no-live'])).toEqual({
      photos: ['a.jpg', 'b.png'],
      noLive: true,
      alt: '',
      dryRun: false,
      prefix: 'notes',
      help: false,
    })
  })

  test.each([
    [[], /At least one photo/],
    [['a.jpg', 'b.jpg', '--live', 'a.mov'], /--live can only be used with a single photo/],
    [['a.jpg', 'b.jpg', '--slug', 'dup'], /--slug can only be used with a single photo/],
    [['a.jpg', '--live', 'a.mov', '--no-live'], /Cannot combine --live and --no-live/],
    [['a.jpg', '--unknown'], /Unknown option/],
    [['a.jpg', '--alt'], /Missing value/],
    [['a.jpg', '--alt', '--dry-run'], /Missing value for --alt/],
    [['a.jpg', '--slug', '--help'], /Missing value for --slug/],
    [['a.jpg', '--prefix', 'Bad Prefix!'], /Invalid --prefix/],
  ])('rejects invalid args %j', (argv, pattern) => {
    expect(() => parseArgs(argv)).toThrow(pattern)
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

  test('finds sibling .MOV video matching photo stem', () => {
    const dir = makeDir()
    const photo = join(dir, 'IMG_1001.HEIC')
    const video = join(dir, 'IMG_1001.MOV')
    writeFileSync(photo, '')
    writeFileSync(video, '')
    expect(findSiblingVideo(photo)).toBe(video)
  })

  test('finds sibling .mp4 video when no .mov exists', () => {
    const dir = makeDir()
    const photo = join(dir, 'clip.jpg')
    const video = join(dir, 'clip.mp4')
    writeFileSync(photo, '')
    writeFileSync(video, '')
    expect(findSiblingVideo(photo)).toBe(video)
  })

  test('returns undefined when no sibling video exists', () => {
    const dir = makeDir()
    const photo = join(dir, 'still.png')
    writeFileSync(photo, '')
    writeFileSync(join(dir, 'other.mov'), '')
    expect(findSiblingVideo(photo)).toBeUndefined()
  })
})

describe('formatYaml', () => {
  test('formats static and live photo entries', () => {
    const yaml = formatYaml([
      { key: 'notes/perler-a1b2c3d4', w: 1920, h: 1440, alt: '拼豆作品' },
      { key: 'notes/sunset-deadbeef', w: 2400, h: 1800, alt: '', live: true },
    ])
    expect(yaml).toBe(
      [
        'images:',
        '  - key: notes/perler-a1b2c3d4',
        '    w: 1920',
        '    h: 1440',
        '    alt: "拼豆作品"',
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
