import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vite-plus/test'
import { hasMusicFence } from './music/music.mjs'
import {
  buildSite,
  excerpt,
  feedRows,
  isoOffset,
  linkCard,
  noteStamp,
  postStamp,
  readingMinutes,
  shortDate,
  shortDateEn,
  type NoteEntry,
  type PostEntry,
} from './content-model'

const note = (id: string, data: NoteEntry['data'] = {}, body = ''): NoteEntry => ({
  id,
  body,
  data,
})

const post = (id: string, date: string, from?: string[], body = ''): PostEntry => ({
  id,
  body,
  data: { date, ...(from ? { from } : {}) },
})

describe('stamps and dates', () => {
  test('parses noteStamp and postStamp, formats isoOffset and shortDate, and rejects bad note ids', () => {
    const ns = noteStamp('2026-11-24-2340')
    expect(ns).toEqual({
      key: '2026-11-24 23:40',
      y: 2026,
      mo: 11,
      d: 24,
      time: '23:40',
      iso: '2026-11-24T23:40',
    })
    expect(isoOffset(ns)).toBe('2026-11-24T23:40:00+08:00')
    expect(shortDate(ns, 2026)).toBe('11月24日')
    expect(shortDateEn(ns, 2026)).toBe('Nov 24')
    expect(shortDateEn(ns, 2027)).toBe('Nov 24, 2026')
    expect(shortDate(ns, 2027)).toBe('2026年11月24日')
    expect(postStamp(post('hello', '2025-01-05 09:05'))).toEqual({
      key: '2025-01-05 09:05',
      y: 2025,
      mo: 1,
      d: 5,
      time: '09:05',
      iso: '2025-01-05T09:05',
    })
    expect(() => noteStamp('not-a-timestamp')).toThrow(/notes\/not-a-timestamp\.md/)
  })
})

describe('readingMinutes', () => {
  test('estimates prose, code lines, and demos while stripping frontmatter, ESM, JSX, and URLs', () => {
    expect(readingMinutes('短句')).toBe(1)
    expect(readingMinutes('字'.repeat(800))).toBe(2)
    expect(readingMinutes('word '.repeat(600))).toBe(3)

    const codeAndDemos = [
      '---',
      `title: ${'字'.repeat(1000)}`,
      '---',
      'import { FooDemo } from "../src/demos/FooDemo.tsx"',
      'export const meta = { note: "ignored" }',
      '<Wrapper>',
      '看 [链接](https://example.com/very/long/url/with/many/words/ignored/here)',
      '<FooDemo client:visible />',
      '<BarDemo client:load />',
      '<BazDemo />',
      '```ts',
      ...Array.from({ length: 60 }, (_, i) => `const x${i} = ${i}`),
      '',
      '```',
      '~~~js',
      ...Array.from({ length: 60 }, (_, i) => `const y${i} = ${i}`),
      '~~~',
      '</Wrapper>',
    ].join('\n')
    expect(readingMinutes(codeAndDemos)).toBe(3)
  })
})

describe('excerpt and linkCard', () => {
  test('excerpt keeps exact-length text, truncates longer text, and falls back to 一张图', () => {
    expect(excerpt('一二三四', 4)).toBe('一二三四')
    expect(excerpt('一二三四五', 4)).toBe('一二三四…')
    expect(excerpt('![photo](a.png)')).toBe('一张图')
    expect(excerpt('   ')).toBe('一张图')
  })

  test('linkCard handles bare URLs and titled objects while stripping www. from host', () => {
    expect(linkCard('https://www.example.com/posts/1/')).toEqual({
      url: 'https://www.example.com/posts/1/',
      title: 'www.example.com/posts/1',
      host: 'example.com',
    })
    expect(linkCard({ url: 'https://www.example.com/', title: '主页' })).toEqual({
      url: 'https://www.example.com/',
      title: '主页',
      host: 'example.com',
    })
  })
})

describe('buildSite and feedRows', () => {
  test('sorts newest first with same-minute post before note, builds thread maps, and groups rows by day/year', () => {
    const n1 = note('2025-12-31-2000')
    const n2 = note('2026-01-02-1000', { reply_to: n1.id })
    const n3 = note('2026-01-02-1200', { reply_to: n2.id })
    const n4 = note('2026-01-02-1100', { reply_to: n1.id })
    const p1 = post('grown', '2026-01-02 12:00', [n1.id])

    const built = buildSite([n1, n3, n4, n2], [p1], [], 2026)

    expect(built.items.map((i) => `${i.kind}:${i.id}`)).toEqual([
      'post:grown',
      'note:2026-01-02-1200',
      'note:2026-01-02-1100',
      'note:2026-01-02-1000',
      'note:2025-12-31-2000',
    ])
    expect(built.ancestorsOf(n3.id)).toEqual([n2.id, n1.id])
    expect(built.childrenOf(n1.id)).toEqual([n2.id, n4.id])
    expect(built.postOf(n1.id)).toBe(p1)

    const rows = feedRows(built.items, 2026)
    expect(rows.map((r) => r.date)).toEqual([
      { text: '1月2日', year: undefined },
      undefined,
      undefined,
      undefined,
      { text: '12月31日', year: 2025 },
    ])
  })

  test('rejects invalid reply_to references (missing, self, future)', () => {
    expect(() => buildSite([note('2026-01-02-1000', { reply_to: '2026-01-01-1000' })], [])).toThrow(
      /is not a note/,
    )
    expect(() => buildSite([note('2026-01-02-1000', { reply_to: '2026-01-02-1000' })], [])).toThrow(
      /must be an earlier note/,
    )
    expect(() =>
      buildSite(
        [note('2026-01-02-1000', { reply_to: '2026-01-03-1000' }), note('2026-01-03-1000')],
        [],
      ),
    ).toThrow(/must be an earlier note/)
  })

  test('rejects reserved post names and invalid from references', () => {
    const src = note('2026-01-01-1000')
    expect(() => buildSite([], [post('notes', '2026-01-02 10:00')])).toThrow(/reserved/)
    expect(() => buildSite([], [post('a', '2026-01-02 10:00', ['2026-01-01-1000'])])).toThrow(
      /which is not a note/,
    )
    expect(() => buildSite([src], [post('a', '2026-01-02 10:00', [src.id, src.id])])).toThrow(
      /more than once/,
    )
    expect(() =>
      buildSite(
        [src],
        [post('a', '2026-01-02 10:00', [src.id]), post('b', '2026-01-03 10:00', [src.id])],
      ),
    ).toThrow(/grew into two posts/)
    expect(() => buildSite([src], [post('a', '2026-01-01 10:00', [src.id])])).toThrow(
      /must be later than/,
    )
    expect(() => buildSite([src], [post('a', '2025-12-31 10:00', [src.id])])).toThrow(
      /must be later than/,
    )
  })

  test('pairs a translation with its post and rejects one without an original', () => {
    const t = { id: 'a', data: { title: 'A', summary: 'S' } }
    expect(buildSite([], [post('a', '2026-01-02 10:00')], [t]).translationOf('a')).toBe(t)
    expect(() => buildSite([], [post('b', '2026-01-02 10:00')], [t])).toThrow(/needs posts\/a/)
    expect(() => buildSite([], [post('en', '2026-01-02 10:00')])).toThrow(/reserved/)
  })
})

describe('translations', () => {
  const outline = (markdown: string) => {
    const text = markdown.replace(/^[ ]{0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ ]{0,3}\1[ \t]*$/gm, '')
    return {
      headings: [...text.matchAll(/^(#{1,6})[ \t]/gm)].map((m) => m[1].length),
      demos: [...text.matchAll(/<([A-Z]\w*Demo)\b/g)].map((m) => m[1]),
    }
  }
  const files = readdirSync('posts').filter((f) => /\.en\.mdx?$/.test(f))

  test.each(files)("%s keeps its original's headings and demos in order", (file) => {
    const slug = file.replace(/\.en\.mdx?$/, '')
    const original = readdirSync('posts').find((f) => f === `${slug}.md` || f === `${slug}.mdx`)
    expect(original, `posts/${file} has no original`).toBeDefined()
    expect(outline(readFileSync(`posts/${file}`, 'utf8'))).toEqual(
      outline(readFileSync(`posts/${original}`, 'utf8')),
    )
  })

  test.each(files)('%s has no music card, whose text is Chinese only', (file) => {
    expect(hasMusicFence(readFileSync(`posts/${file}`, 'utf8'))).toBe(false)
  })
})
