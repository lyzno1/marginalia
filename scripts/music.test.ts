import { describe, expect, test } from 'vite-plus/test'
import {
  artistsMatch,
  buildMusicKey,
  canonicalizeUrl,
  detectPlatform,
  formatMusicYaml,
  metaContent,
  parseArgs,
  patchPreviewInText,
  selectItunesMatch,
  selectStoreMatch,
} from './music.ts'

describe('scripts/music helpers', () => {
  test('builds valid lowercase ASCII cover keys for CJK and Latin titles', () => {
    const buf = Buffer.from('sample-cover')
    expect(buildMusicKey('山海', buf)).toMatch(/^music\/[a-f0-9]{8}$/)
    expect(buildMusicKey('Pink + White', buf)).toMatch(/^music\/pink-white-[a-f0-9]{8}$/)
  })

  test('detects and canonicalizes all 5 platforms including mobile and short hosts', () => {
    expect(detectPlatform('https://open.spotify.com/track/abc123?si=xyz')).toBe('spotify')
    expect(canonicalizeUrl('https://open.spotify.com/track/abc123?si=xyz', 'spotify')).toBe(
      'https://open.spotify.com/track/abc123',
    )

    expect(detectPlatform('https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share')).toBe(
      'ytm',
    )
    expect(detectPlatform('https://youtube.com/watch?v=dQw4w9WgXcQ')).toBe('ytm')
    expect(
      canonicalizeUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share', 'ytm'),
    ).toBe('https://music.youtube.com/watch?v=dQw4w9WgXcQ')

    expect(detectPlatform('https://music.163.com/#/song?id=186016')).toBe('netease')
    expect(detectPlatform('https://m.music.163.com/m/song/186016/')).toBe('netease')
    expect(canonicalizeUrl('https://m.music.163.com/m/song/186016/', 'netease')).toBe(
      'https://music.163.com/song?id=186016',
    )

    expect(detectPlatform('https://y.qq.com/n/ryqq_v2/songDetail/0039MnYb0qxYhV')).toBe('qq')
    expect(canonicalizeUrl('https://y.qq.com/n/ryqq_v2/songDetail/0039MnYb0qxYhV', 'qq')).toBe(
      'https://y.qq.com/n/ryqq/songDetail/0039MnYb0qxYhV',
    )
  })

  test('metaContent preserves apostrophes inside double-quoted attributes', () => {
    const html = `<meta property="og:title" content="Don't Stop Me Now"><meta content="Guns N' Roses" name="author">`
    expect(metaContent(html, 'og:title')).toBe("Don't Stop Me Now")
    expect(metaContent(html, 'author')).toBe("Guns N' Roses")
  })

  test('artistsMatch requires exact or Trad/Simp equality for 2-char CJK names and keeps ratio for 3+ chars', () => {
    expect(artistsMatch('A-Lin', 'A-Lin')).toBe(true)
    expect(artistsMatch('A-Lin', '周杰伦')).toBe(false)

    expect(artistsMatch('王菲', '王菲')).toBe(true)
    expect(artistsMatch('王菲', '王杰')).toBe(false)
    expect(artistsMatch('张杰', '张亮')).toBe(false)
    expect(artistsMatch('张杰', '張傑')).toBe(true)
    expect(artistsMatch('张杰', '張杰')).toBe(true)
    expect(artistsMatch('陈粒', '陳粒')).toBe(true)
    expect(artistsMatch('许巍', '許巍')).toBe(true)
    expect(artistsMatch('朴树', '朴樹')).toBe(true)
    expect(artistsMatch('林峰', '林峯')).toBe(true)

    expect(artistsMatch('周杰伦', '周杰倫')).toBe(true)
    expect(artistsMatch('草东没有派对', '草東沒有派對')).toBe(true)
    expect(artistsMatch('张震岳', '張震嶽')).toBe(true)
    expect(artistsMatch('周杰伦', '周杰抡')).toBe(true)
    expect(artistsMatch('张学友', '张国荣')).toBe(false)
  })

  test('selectItunesMatch matches by duration + artist and tie-breaks by release year and original album', () => {
    const ranked = selectItunesMatch(
      [
        {
          trackId: 1,
          trackName: '最後的晚餐 (Live)',
          artistName: 'A-Lin',
          collectionName: 'Concert Live',
          trackTimeMillis: 418_000,
          releaseDate: '2016-01-01T00:00:00Z',
        },
        {
          trackId: 2,
          trackName: '最後的晚餐',
          artistName: 'A-Lin',
          collectionName: 'A-Lin 精選合集',
          trackTimeMillis: 395_500,
          releaseDate: '2020-05-01T00:00:00Z',
        },
        {
          trackId: 3,
          trackName: '最後的晚餐',
          artistName: 'A-Lin',
          collectionName: '罪惡感',
          trackTimeMillis: 395_500,
          releaseDate: '2014-12-30T00:00:00Z',
        },
        {
          trackId: 4,
          trackName: 'Other Song',
          artistName: 'Someone Else',
          collectionName: 'Other',
          trackTimeMillis: 396_000,
          releaseDate: '2014-12-30T00:00:00Z',
        },
      ],
      { artist: 'A-Lin', durationSec: 396, releaseYear: 2014 },
    )
    expect(ranked.map((r) => r.trackId)).toEqual([3, 2])
  })

  test('selectItunesMatch without durationSec requires candidate title to match source title or keywords', () => {
    const candidates = [
      {
        trackId: 10,
        trackName: '七里香',
        artistName: '周杰倫',
        collectionName: '七里香',
      },
      {
        trackId: 11,
        trackName: '最後的晚餐 (Remastered)',
        artistName: 'A-Lin',
        collectionName: '罪惡感',
      },
      {
        trackId: 12,
        trackName: '給我一個理由忘記',
        artistName: 'A-Lin',
        collectionName: '寂寞不痛',
      },
    ]

    expect(
      selectItunesMatch(candidates, {
        title: '最后的晚餐',
        artist: 'A-Lin',
      }).map((r) => r.trackId),
    ).toEqual([11])

    expect(
      selectItunesMatch(candidates, {
        title: 'Zui Hou De Wan Can',
        keywords: ['Zui Hou De Wan Can', '最后的晚餐', 'A-Lin'],
        artist: 'A-Lin',
      }).map((r) => r.trackId),
    ).toEqual([11])

    expect(
      selectItunesMatch(candidates, {
        title: '晴天',
        artist: '周杰伦',
      }),
    ).toEqual([])

    expect(
      selectItunesMatch(candidates, {
        title: 'Zui Hou De Wan Can',
        artist: 'A-Lin',
      }),
    ).toEqual([])
  })

  test('patchPreviewInText stays strictly inside each music block and ignores non-music YAML', () => {
    const src = [
      '```yaml',
      'apple_id: 222',
      'preview: https://audio-ssl.itunes.apple.com/example.m4a',
      '```',
      '',
      '```music',
      'title: Track One',
      'artist: Artist',
      'apple_id: 111',
      '```',
      '',
      '```music',
      'title: Track Two',
      'artist: Artist',
      'apple_id: 222',
      'preview: https://audio-ssl.itunes.apple.com/old2.m4a',
      '```',
    ].join('\n')

    const { text, changed } = patchPreviewInText(
      src,
      new Map([
        [111, 'https://audio-ssl.itunes.apple.com/new1.m4a'],
        [222, 'https://audio-ssl.itunes.apple.com/new2.m4a'],
      ]),
    )
    expect(changed).toBe(1)
    expect(text).toContain('preview: https://audio-ssl.itunes.apple.com/example.m4a')
    expect(text).toContain('preview: https://audio-ssl.itunes.apple.com/new2.m4a')
    expect(text).not.toContain('new1.m4a')
  })

  test('parseArgs enforces known flags and supports --flag=value', () => {
    expect(() => parseArgs(['--dryrun', 'https://open.spotify.com/track/1'])).toThrow(
      /Unknown option/,
    )
    const parsed = parseArgs(['--', '--country=tw', '--post', 'https://open.spotify.com/track/1'])
    expect(parsed.country).toBe('tw')
    expect(parsed.post).toBe(true)
    expect(parsed.urls).toEqual(['https://open.spotify.com/track/1'])
  })

  test('formats note frontmatter YAML and post fenced block cleanly', () => {
    const track = {
      title: 'Nude',
      artist: 'Radiohead',
      cover: { key: 'music/nude-12345678', w: 600 },
      source: 'spotify' as const,
      links: { spotify: 'https://open.spotify.com/track/123' },
    }
    expect(formatMusicYaml(track, false)).toMatch(/^music:\n  title: Nude/)
    expect(formatMusicYaml(track, true)).toMatch(/^```music\ntitle: Nude[\s\S]*\n```$/)
  })

  test('selectStoreMatch skips karaoke and muted versions that share the duration (QQ Music, 2026-12-12)', () => {
    const query = {
      titles: ['最後的晚餐', '最后的晚餐'],
      artists: ['A-Lin'],
      durationSec: 396,
      album: '罪惡感',
    }
    const hit = selectStoreMatch(
      [
        {
          id: '002ibSHJ2VPOwf',
          title: '最后的晚餐 (KTV版伴奏)',
          artists: ['A-Lin'],
          durationSec: 393,
        },
        {
          id: '002u2E3R0jVSzO',
          title: '最后的晚餐 (消音版)',
          artists: ['A-Lin'],
          durationSec: 396,
        },
        {
          id: '003QFbgr2iAeN0',
          title: '最后的晚餐',
          artists: ['A-Lin'],
          album: '罪恶感',
          durationSec: 394,
        },
        { id: '002mN1ff03mQO8', title: '爱，请问怎么走', artists: ['A-Lin'], durationSec: 268 },
      ],
      query,
    )
    expect(hit?.id).toBe('003QFbgr2iAeN0')
  })

  test('selectStoreMatch accepts an artist found by NetEase alias (A-Lin is 黄丽玲) and rejects others', () => {
    const candidates = [
      {
        id: '29897550',
        title: '最后的晚餐',
        artists: ['黄丽玲'],
        artistIds: ['7063'],
        album: '罪恶感',
        durationSec: 395,
      },
      {
        id: '103833',
        title: '最后的晚餐',
        artists: ['纪佳松'],
        artistIds: ['1'],
        album: 'Blue J',
        durationSec: 243.5,
      },
    ]
    const base = { titles: ['最後的晚餐'], durationSec: 396, album: '罪惡感' }
    expect(selectStoreMatch(candidates, { ...base, artists: ['A-Lin'] })).toBeUndefined()
    expect(
      selectStoreMatch(candidates, { ...base, artists: ['A-Lin', '黄丽玲'], artistIds: ['7063'] })
        ?.id,
    ).toBe('29897550')
  })

  test('selectStoreMatch gives up when it cannot tell two candidates apart', () => {
    const tie = [
      { id: 'a', title: '山海', artists: ['草東沒有派對'], album: '醜奴兒', durationSec: 300 },
      { id: 'b', title: '山海', artists: ['草東沒有派對'], album: '醜奴兒', durationSec: 300 },
    ]
    expect(
      selectStoreMatch(tie, { titles: ['山海'], artists: ['草東沒有派對'], durationSec: 300 }),
    ).toBeUndefined()
  })
})
