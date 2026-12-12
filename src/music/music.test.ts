import { describe, expect, test } from 'vite-plus/test'
import { noteExcerpt, readingMinutes } from '../content-model'
import { cleanMarkdown } from '../exports/clean-markdown'
import { forFeed } from '../exports/feed'
import {
  hasMusicFence,
  musicCoverMedia,
  musicLabel,
  parseMusicYaml,
  platformEntries,
  renderMusicFeedHtml,
  renderMusicHtml,
  renderMusicMarkdown,
  resetMusicIds,
  validateMusic,
} from './music.mjs'

const SAMPLE = {
  title: '山海',
  artist: '草東沒有派對',
  album: '醜奴兒',
  cover: { key: 'music/a1b2c3d4', w: 600 },
  source: 'spotify' as const,
  apple_id: 1441234567,
  preview: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview/sample.m4a',
  links: {
    spotify: 'https://open.spotify.com/track/123456',
    apple: 'https://music.apple.com/tw/album/1441234567',
  },
}

describe('music validation & normalization', () => {
  test('validates a complete track and omits album when identical to title', () => {
    const t = validateMusic({ ...SAMPLE, album: '山海' })
    expect(t.album).toBeUndefined()
    expect(musicLabel(t)).toBe('《山海》— 草東沒有派對')
    expect(musicCoverMedia(t)).toEqual({
      key: 'music/a1b2c3d4',
      w: 600,
      h: 600,
      alt: '山海 专辑封面',
    })
  })

  test('enforces Apple links rule whenever preview is present', () => {
    expect(() =>
      validateMusic({
        ...SAMPLE,
        links: { spotify: 'https://open.spotify.com/track/123456' },
      }),
    ).toThrow(/links\.apple/)
  })

  test('rejects non-Apple preview origins and non-ASCII cover keys', () => {
    expect(() =>
      validateMusic({
        ...SAMPLE,
        preview: 'https://media.yyh.moe/music/sample.m4a',
      }),
    ).toThrow(/audio-ssl\.itunes\.apple\.com/)

    expect(() =>
      validateMusic({
        ...SAMPLE,
        cover: { key: 'music/山海-a1b2c3d4', w: 600 },
      }),
    ).toThrow(/cover\.key/)
  })

  test('orders source platform first and generates search fallbacks for missing platforms', () => {
    const t = validateMusic({
      ...SAMPLE,
      source: 'netease',
      links: {
        netease: 'https://music.163.com/song?id=186016',
        apple: 'https://music.apple.com/tw/album/1441234567',
      },
    })
    const entries = platformEntries(t)
    expect(entries.map((e) => e.id)).toEqual(['netease', 'spotify', 'ytm', 'apple', 'qq'])
    expect(entries[0].isSearch).toBe(false)
    expect(entries[1].isSearch).toBe(true)
    expect(entries[1].url).toContain('open.spotify.com/search/')
    expect(entries[3].isSearch).toBe(false)
    expect(entries[4].isSearch).toBe(true)
  })
})

describe('music HTML, RSS, Markdown, readingMinutes & excerpt', () => {
  test('renders native popovertarget HTML with unique IDs and downgrades cleanly in forFeed', () => {
    resetMusicIds()
    const track = validateMusic(SAMPLE)
    const html = renderMusicHtml(track)
    expect(html).toContain('popovertarget="music-menu-1"')
    expect(html).toContain('id="music-menu-1"')
    expect(html).toContain('popover="auto"')
    expect(html).toContain('aria-label="去听《山海》"')
    expect(html).toContain('data-icon="play"')
    expect(html).toContain('data-icon="pause"')
    expect(html).not.toContain('target="_blank"')
    expect(html).not.toContain('直达')

    const rss = forFeed(html, { site: 'https://yyh.moe/', page: 'https://yyh.moe/test/' })
    expect(rss).not.toContain('<button')
    expect(rss).not.toContain('<svg')
    expect(rss).not.toContain('popover')
    expect(rss).toContain('https://media.yyh.moe/music/a1b2c3d4/full.webp')
    expect(rss).toContain('https://open.spotify.com/track/123456')
    expect(rss).toContain('https://music.apple.com/tw/album/1441234567')
    expect(rss).not.toContain('open.spotify.com/search')

    expect(renderMusicFeedHtml(track)).toBe(rss)
  })

  test('renders compact mode without timer and no-preview mode without play button', () => {
    const track = validateMusic({ ...SAMPLE, preview: undefined })
    const html = renderMusicHtml(track)
    expect(html).not.toContain('button class="music-cover"')
    expect(html).toContain('<span class="music-cover">')

    const compact = renderMusicHtml(validateMusic(SAMPLE), { compact: true })
    expect(compact).toContain('class="music-card compact"')
    expect(compact).not.toContain('music-time')
  })

  test('cleanMarkdown converts ```music blocks without leaking YAML and readingMinutes skips them', () => {
    const md = [
      '开头一段话。',
      '',
      '```music',
      'title: 山海',
      'artist: 草東沒有派對',
      'album: 醜奴兒',
      'cover:',
      '  key: music/a1b2c3d4',
      '  w: 600',
      'source: spotify',
      'apple_id: 1441234567',
      'preview: https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview/sample.m4a',
      'links:',
      '  spotify: https://open.spotify.com/track/123456',
      '  apple: https://music.apple.com/tw/album/1441234567',
      '```',
      '',
      '结尾一段话。',
    ].join('\n')

    expect(hasMusicFence(md)).toBe(true)
    expect(hasMusicFence('```ts\nconst x = 1\n```')).toBe(false)
    expect(hasMusicFence('```` ```music ```` 代码块\n\n```music\ntitle: A\n```')).toBe(true)

    const cleaned = cleanMarkdown(md, {
      origin: new URL('https://yyh.moe'),
      pageUrl: 'https://yyh.moe/test/',
    })
    expect(cleaned).not.toContain('apple_id')
    expect(cleaned).not.toContain('audio-ssl.itunes.apple.com')
    expect(cleaned).toContain(renderMusicMarkdown(validateMusic(SAMPLE)))

    const customId = renderMusicHtml(validateMusic(SAMPLE), { id: 'n-2026-12-12-1200-f' })
    expect(customId).toContain('popovertarget="music-menu-n-2026-12-12-1200-f"')
    expect(customId).toContain('style="anchor-name:--m-n-2026-12-12-1200-f"')

    const withLongMusic = `${md}\n`.repeat(5)
    expect(readingMinutes(withLongMusic)).toBe(1)
  })

  test('noteExcerpt falls back to music label when body is empty', () => {
    const track = parseMusicYaml(
      [
        'title: 山海',
        'artist: 草東沒有派對',
        'cover:',
        '  key: music/a1b2c3d4',
        '  w: 600',
        'source: spotify',
        'links:',
        '  spotify: https://open.spotify.com/track/123456',
      ].join('\n'),
    )
    expect(noteExcerpt({ body: '', data: { music: track } })).toBe('《山海》— 草東沒有派對')
    expect(noteExcerpt({ body: '', data: {} })).toBe('一张图')
  })
})
