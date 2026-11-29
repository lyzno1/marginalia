import type { ImageMetadata } from 'astro'
import { getImage } from 'astro:assets'
import { getCollection, type CollectionEntry } from 'astro:content'
import { site } from '../site'
import { plainText } from './plain-text'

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
const thisYear = new Date(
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

export interface Thread {
  items: Item[]
  post?: Post
}

export interface Lane {
  kind: 'none' | 'pass' | 'node'
  end?: 'top' | 'bottom'
}

export interface Row {
  item: Item
  date?: { year?: number; text: string }
  lane: Lane
  thread?: Thread
}

const keyOf = (i: { kind: string; id: string }) => `${i.kind}:${i.id}`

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

  const parent = new Map<string, string>()
  const find = (k: string): string => {
    const p = parent.get(k) ?? k
    if (p === k) return k
    const root = find(p)
    parent.set(k, root)
    return root
  }
  const join = (a: string, b: string) => parent.set(find(a), find(b))

  for (const note of notes) {
    const to = note.data.reply_to
    if (!to) continue
    if (!noteById.has(to)) throw new Error(`notes/${note.id}.md: reply_to ${to} is not a note`)
    if (noteStamp(to).key >= noteStamp(note.id).key)
      throw new Error(`notes/${note.id}.md: reply_to ${to} must be an earlier note`)
    join(`note:${note.id}`, `note:${to}`)
  }
  const grownFrom = new Map<string, Post>()
  for (const post of posts) {
    if (RESERVED_NAMES.includes(post.id))
      throw new Error(`posts/${post.id}: the name ${post.id} is reserved for the site's own pages`)
    for (const id of post.data.from ?? []) {
      if (!noteById.has(id))
        throw new Error(`posts/${post.id}.md: from lists ${id}, which is not a note`)
      if (grownFrom.has(id)) throw new Error(`notes/${id}.md grew into two posts`)
      grownFrom.set(id, post)
      join(`post:${post.id}`, `note:${id}`)
    }
  }

  const groups = new Map<string, Item[]>()
  for (const item of items) {
    const root = find(keyOf(item))
    if (!groups.has(root)) groups.set(root, [])
    groups.get(root)!.push(item)
  }
  const threads = new Map<string, Thread>()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const thread: Thread = {
      items: [...group].reverse(),
      post: group.find((i) => i.kind === 'post')?.entry as Post | undefined,
    }
    for (const i of group) threads.set(keyOf(i), thread)
  }
  const threadOf = (i: Item) => threads.get(keyOf(i))

  return {
    items,
    notes,
    posts,
    noteById,
    threadOf,
    grownFrom,
    rows: (list: Item[], { lanes = true } = {}) => feedRows(list, threadOf, lanes),
  }
}

function feedRows(items: Item[], threadOf: (i: Item) => Thread | undefined, lanes: boolean): Row[] {
  const index = new Map(items.map((i, n) => [keyOf(i), n]))
  const threads = new Set(lanes ? items.map(threadOf).filter((t) => !!t) : [])
  const spans = [...threads]
    .map((t) => {
      const ns = t.items.map((i) => index.get(keyOf(i))).filter((n) => n !== undefined)
      return { thread: t, top: Math.min(...ns), bottom: Math.max(...ns) }
    })
    .sort((a, b) => a.top - b.top)
  const drawn: typeof spans = []
  for (const s of spans) {
    if (drawn.some((d) => s.top <= d.bottom && d.top <= s.bottom)) {
      console.warn(
        `[marginalia] two threads overlap in time; only the newer one is drawn on the notes page (${s.thread.items[0].id} …)`,
      )
      continue
    }
    drawn.push(s)
  }

  let lastDay = ''
  let lastYear = 0
  return items.map((item, n) => {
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
    let lane: Lane = { kind: 'none' }
    const span = drawn.find((d) => n >= d.top && n <= d.bottom)
    if (span) {
      const on = threadOf(item) === span.thread
      lane = on
        ? { kind: 'node', end: n === span.top ? 'top' : n === span.bottom ? 'bottom' : undefined }
        : { kind: 'pass' }
    }
    return { item, date, lane, thread: threadOf(item) }
  })
}
