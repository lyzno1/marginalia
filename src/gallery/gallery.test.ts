import { describe, expect, test } from 'vite-plus/test'
import { formatGallery } from '../../scripts/media.ts'
import { readingMinutes } from '../content-model'
import { cleanMarkdown } from '../exports/clean-markdown'
import { forFeed } from '../exports/feed'
import { parseGalleryYaml, renderGalleryFigure, renderGalleryHtml } from './gallery'

const photo = { key: 'posts/desk-a1b2c3d4', w: 1600, h: 1200, alt: '工位 "A" & <B>' }
const FULL = `https://media.yyh.moe/${photo.key}/full.webp`

describe('parseGalleryYaml', () => {
  test('reads what vp run media --post prints', () => {
    const yaml = formatGallery([photo]).split('\n').slice(1, -1).join('\n')
    expect(parseGalleryYaml(yaml)).toEqual({ images: [photo] })
    expect(parseGalleryYaml(`${yaml}\ncaption: 说明`).caption).toBe('说明')
  })

  test('names the file and field when the block is wrong', () => {
    expect(() => parseGalleryYaml('images: []', 'posts/a.md')).toThrow(
      /^posts\/a\.md: [\s\S]*images/,
    )
    expect(() => parseGalleryYaml('images:\n  - key: Bad Key\n    w: 1\n    h: 1')).toThrow(
      /media key looks like/,
    )
    expect(() =>
      parseGalleryYaml('images:\n  - key: a/b\n    w: 1\n    h: 1\n    caption: x'),
    ).toThrow(/caption/)
  })
})

describe('renderGalleryHtml', () => {
  test('a wide photo fills the column in a post and stays within 27rem of height in a note', () => {
    expect(renderGalleryHtml([photo], { variant: 'post' })).toContain('--n1-w: 42.5rem')
    expect(renderGalleryHtml([photo])).toContain('--n1-w: 36rem')
    expect(renderGalleryHtml([photo], { variant: 'compact' })).toContain('--n1-w: 10rem')
  })

  test('escapes alt text and opens the lightbox', () => {
    const html = renderGalleryHtml([photo])
    expect(html).toContain('alt="工位 &quot;A&quot; &amp; &lt;B&gt;"')
    expect(html).toContain('command="show-modal" commandfor="lightbox"')
  })

  test('tells the lightbox the size, the full copy, the video and what is cropped', () => {
    const html = renderGalleryHtml([photo, { ...photo, w: 1000, h: 2000, live: true }])
    const [still, live] = html.split('</button>')
    expect(still).toContain(`data-key="${photo.key}" data-full="${FULL}"`)
    expect(still).toContain('data-width="1600" data-height="1200"')
    expect(still).not.toMatch(/data-live|data-tall/)
    expect(live).toContain(`data-live="https://media.yyh.moe/${photo.key}/live.mp4"`)
    expect(live).toContain('data-tall')
    expect(still).toContain('aria-label="看大图：工位')
    expect(live).toContain('aria-label="看实况大图：工位')
  })
})

describe('exports', () => {
  const block = { images: [photo], caption: '说明' }

  test('the feed gets a plain figure with the full photo', () => {
    const html = forFeed(renderGalleryFigure(block), {
      site: 'https://yyh.moe',
      page: 'https://yyh.moe/a/',
    })
    expect(html).toBe(
      `<figure class="media"><img src="${FULL}" alt="工位 &#x22;A&#x22; &#x26; <B>"><figcaption>说明</figcaption></figure>`,
    )
  })

  test('Markdown gets an image and the caption, and reading time skips the block', () => {
    const yaml = `images:\n  - key: ${photo.key}\n    w: 1600\n    h: 1200\n    alt: 工位\ncaption: 说明`
    const md = `\`\`\`gallery\n${yaml}\n\`\`\``
    expect(
      cleanMarkdown(md, { origin: new URL('https://yyh.moe'), pageUrl: 'https://yyh.moe/a/' }),
    ).toBe(`![工位](${FULL})\n\n说明`)
    expect(readingMinutes('字'.repeat(400) + `\n\n${md}`)).toBe(1)
  })
})
