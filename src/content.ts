import type { ImageMetadata } from 'astro'
import { getImage } from 'astro:assets'
import { getCollection, type CollectionEntry } from 'astro:content'
import { site } from './site'
import { plainText } from './markdown/plain-text'

export type Note = CollectionEntry<'notes'>
export type Post = CollectionEntry<'posts'>

export interface Stamp {
  key: string
  y: number
  mo: number
  d: number
  time: string
  iso: string
}

function stamp(y: string, mo: string, d: string, h: string, mi: string): Stamp {
  return {
    key: `${y}-${mo}-${d} ${h}:${mi}`,
    y: +y,
    mo: +mo,
    d: +d,
    time: `${h}:${mi}`,
    iso: `${y}-${mo}-${d}T${h}:${mi}`,
  }
}

export function noteStamp(id: string): Stamp {
  const m = /^(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})$/.exec(id)
  if (!m) throw new Error(`notes/${id}.md: the file name must be the time, like 2026-11-24-2340.md`)
  return stamp(m[1], m[2], m[3], m[4], m[5])
}

export function postStamp(post: Post): Stamp {
  const [, y, mo, d, h, mi] = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(post.data.date)!
  return stamp(y, mo, d, h, mi)
}

export const monthDay = (s: Stamp) => `${s.mo}月${s.d}日`
export const fullDate = (s: Stamp) => `${s.y}年${s.mo}月${s.d}日`
const [, sign, oh, om] = /^([+-])(\d{2}):(\d{2})$/.exec(site.utcOffset)!
export const thisYear = new Date(
  Date.now() + (sign === '-' ? -1 : 1) * (+oh * 60 + +om) * 60_000,
).getUTCFullYear()
export const shortDate = (s: Stamp) => (s.y === thisYear ? monthDay(s) : fullDate(s))
export const isoOffset = (s: Stamp) => `${s.iso}:00${site.utcOffset}`
export const toDate = (s: Stamp) => new Date(isoOffset(s))

export const noteHref = (id: string) => `/notes/${id}/`
export const postHref = (id: string) => `/${id}/`

export const RESERVED_NAMES = [
  'notes',
  'posts',
  'about',
  'projects',
  'uses',
  'use',
  'links',
  'friends',
  'now',
  'rss.xml',
  '404',
  'img',
  '_astro',
  'sitemap-index.xml',
  'sitemap-0.xml',
  'robots.txt',
  'llms.txt',
  'llms-full.txt',
]

const FENCE = /^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^\1[ \t]*$/gm
const DEMO = /^[ \t]*<[A-Z]\w*Demo\b[^>]*\/>[ \t]*$/gm
const JSX_LINE = /^[ \t]*<\/?[A-Z][\w.]*\b[^>]*>[ \t]*$/gm
const ESM_LINE = /^(import|export)\s.*$/gm
const CJK = /[㐀-鿿豈-﫿]/g

export function readingMinutes(markdown: string) {
  let codeLines = 0
  const prose = markdown
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(FENCE, (_, _fence, code: string) => {
      codeLines += code.split('\n').filter((l) => l.trim()).length
      return ''
    })
    .replace(ESM_LINE, '')
  const demos = (prose.match(DEMO) ?? []).length
  const text = prose.replace(JSX_LINE, '').replace(/\]\([^)]*\)/g, ']')
  const cjk = (text.match(CJK) ?? []).length
  const words = (text.replace(CJK, ' ').match(/[A-Za-z0-9_]+/g) ?? []).length
  const seconds = (cjk / 400) * 60 + (words / 200) * 60 + codeLines + demos * 20
  return Math.max(1, Math.round(seconds / 60))
}

export function excerpt(markdown: string, length = 24) {
  const text = plainText(markdown)
  return text.length > length ? `${text.slice(0, length)}…` : text || '一张图'
}

export function linkCard(link: Note['data']['links'][number]) {
  const url = typeof link === 'string' ? link : link.url
  const u = new URL(url)
  const bare = `${u.host}${u.pathname}`.replace(/\/$/, '')
  return {
    url,
    title: typeof link === 'string' ? bare : link.title,
    host: u.host.replace(/^www\./, ''),
  }
}

export const IMAGE_QUALITY = 90

export function imageItem(image: Note['data']['images'][number]) {
  return 'alt' in image ? image : { src: image, alt: '' }
}

export function fullImage(src: ImageMetadata) {
  return getImage({ src, width: Math.min(src.width, 1920), quality: IMAGE_QUALITY })
}

export type Item =
  | { kind: 'note'; id: string; stamp: Stamp; entry: Note }
  | { kind: 'post'; id: string; stamp: Stamp; entry: Post }

export interface Row {
  item: Item
  date?: { year?: number; text: string }
}

export async function loadSite() {
  const notes = await getCollection('notes')
  const posts = await getCollection('posts')
  const items: Item[] = [
    ...notes.map((entry) => ({
      kind: 'note' as const,
      id: entry.id,
      stamp: noteStamp(entry.id),
      entry,
    })),
    ...posts.map((entry) => ({
      kind: 'post' as const,
      id: entry.id,
      stamp: postStamp(entry),
      entry,
    })),
  ]
  items.sort((a, b) =>
    a.stamp.key === b.stamp.key ? (a.kind === 'post' ? -1 : 1) : a.stamp.key < b.stamp.key ? 1 : -1,
  )

  const noteById = new Map(notes.map((n) => [n.id, n]))

  const children = new Map<string, string[]>()
  for (const note of notes) {
    const to = note.data.reply_to
    if (!to) continue
    if (!noteById.has(to)) throw new Error(`notes/${note.id}.md: reply_to ${to} is not a note`)
    if (noteStamp(to).key >= noteStamp(note.id).key)
      throw new Error(`notes/${note.id}.md: reply_to ${to} must be an earlier note`)
    children.set(to, [...(children.get(to) ?? []), note.id])
  }
  for (const replies of children.values()) replies.sort()

  const grownFrom = new Map<string, Post>()
  for (const post of posts) {
    if (RESERVED_NAMES.includes(post.id))
      throw new Error(`posts/${post.id}: the name ${post.id} is reserved for the site's own pages`)
    const from = post.data.from ?? []
    for (const [n, id] of from.entries()) {
      if (!noteById.has(id))
        throw new Error(`posts/${post.id}.md: from lists ${id}, which is not a note`)
      if (from.indexOf(id) !== n)
        throw new Error(`posts/${post.id}.md: from lists ${id} more than once`)
      const other = grownFrom.get(id)
      if (other)
        throw new Error(
          `notes/${id}.md grew into two posts: posts/${other.id} and posts/${post.id}`,
        )
      if (noteStamp(id).key >= postStamp(post).key)
        throw new Error(
          `posts/${post.id}.md: its date must be later than notes/${id}.md, which from lists`,
        )
      grownFrom.set(id, post)
    }
  }

  const parentOf = (id: string) => noteById.get(id)?.data.reply_to
  const ancestorsOf = (id: string) => {
    const chain: string[] = []
    for (let at = parentOf(id); at; at = parentOf(at)) chain.push(at)
    return chain
  }
  const childrenOf = (id: string) => children.get(id) ?? []
  const postOf = (id: string) => grownFrom.get(id)

  return {
    items,
    notes,
    posts,
    noteById,
    parentOf,
    ancestorsOf,
    childrenOf,
    postOf,
    rows: feedRows,
  }
}

function feedRows(items: Item[]): Row[] {
  let lastDay = ''
  let lastYear = thisYear
  return items.map((item) => {
    const day = item.stamp.key.slice(0, 10)
    let date: Row['date']
    if (day !== lastDay) {
      date = {
        text: monthDay(item.stamp),
        year: item.stamp.y !== lastYear ? item.stamp.y : undefined,
      }
      lastDay = day
      lastYear = item.stamp.y
    }
    return { item, date }
  })
}
