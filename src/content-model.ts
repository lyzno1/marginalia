import { plainText } from './markdown/plain-text'
import { musicLabel, type MusicTrack } from './music/music.mjs'
import { site } from './site'

export type NoteLink = string | { url: string; title: string }

export interface NoteEntry {
  id: string
  body?: string
  data: {
    reply_to?: string
    links?: NoteLink[]
    music?: MusicTrack
  }
}

export interface PostEntry {
  id: string
  body?: string
  data: {
    date: string
    from?: string[]
  }
}

export interface TranslationEntry {
  id: string
  body?: string
  data: {
    title: string
    summary: string
  }
}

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

export function postStamp(post: PostEntry): Stamp {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(post.data.date)
  if (!m) throw new Error(`posts/${post.id}: date must look like "2026-11-21 20:00"`)
  return stamp(m[1], m[2], m[3], m[4], m[5])
}

export const monthDay = (s: Stamp) => `${s.mo}月${s.d}日`
export const fullDate = (s: Stamp) => `${s.y}年${s.mo}月${s.d}日`
const [, sign, oh, om] = /^([+-])(\d{2}):(\d{2})$/.exec(site.utcOffset)!
export const thisYear = new Date(
  Date.now() + (sign === '-' ? -1 : 1) * (+oh * 60 + +om) * 60_000,
).getUTCFullYear()
export const shortDate = (s: Stamp, currentYear = thisYear) =>
  s.y === currentYear ? monthDay(s) : fullDate(s)
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
export const fullDateEn = (s: Stamp) => `${MONTHS[s.mo - 1]} ${s.d}, ${s.y}`
export const shortDateEn = (s: Stamp, currentYear = thisYear) =>
  `${MONTHS[s.mo - 1].slice(0, 3)} ${s.d}${s.y === currentYear ? '' : `, ${s.y}`}`
export const isoOffset = (s: Stamp) => `${s.iso}:00${site.utcOffset}`
export const toDate = (s: Stamp) => new Date(isoOffset(s))

export const noteHref = (id: string) => `/notes/${id}/`
export const postHref = (id: string) => `/${id}/`
export const translationHref = (id: string) => `/en/${id}/`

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
  'en',
]

const FENCE = /^[ ]{0,3}(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)^[ ]{0,3}\1[ \t]*$/gm
const DEMO = /^[ \t]*<[A-Z]\w*Demo\b[^>]*\/>[ \t]*$/gm
const JSX_LINE = /^[ \t]*<\/?[A-Z][\w.]*\b[^>]*>[ \t]*$/gm
const ESM_LINE = /^(import|export)\s.*$/gm
const CJK = /[㐀-鿿豈-﫿]/g

const EMBEDS = new Set(['music', 'contributions'])

export function readingMinutes(markdown: string) {
  let codeLines = 0
  const prose = markdown
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(FENCE, (_, _fence, info: string, code: string) => {
      const lang = info.trim().split(/\s+/)[0]
      if (!EMBEDS.has(lang)) codeLines += code.split('\n').filter((l) => l.trim()).length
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

export function excerpt(markdown: string, length = 24, fallback = '一张图') {
  const text = plainText(markdown)
  return text.length > length ? `${text.slice(0, length)}…` : text || fallback
}

export function noteExcerpt(note: Pick<NoteEntry, 'body' | 'data'>, length = 24) {
  return excerpt(note.body ?? '', length, note.data.music ? musicLabel(note.data.music) : '一张图')
}

export function linkCard(link: NoteLink) {
  const url = typeof link === 'string' ? link : link.url
  const u = new URL(url)
  const bare = `${u.host}${u.pathname}`.replace(/\/$/, '')
  return {
    url,
    title: typeof link === 'string' ? bare : link.title,
    host: u.host.replace(/^www\./, ''),
  }
}

export type Item<N extends NoteEntry = NoteEntry, P extends PostEntry = PostEntry> =
  | { kind: 'note'; id: string; stamp: Stamp; entry: N }
  | { kind: 'post'; id: string; stamp: Stamp; entry: P }

export interface Row<N extends NoteEntry = NoteEntry, P extends PostEntry = PostEntry> {
  item: Item<N, P>
  date?: { year?: number; text: string }
}

export function feedRows<N extends NoteEntry, P extends PostEntry>(
  items: Item<N, P>[],
  currentYear = thisYear,
): Row<N, P>[] {
  let lastDay = ''
  let lastYear = currentYear
  return items.map((item) => {
    const day = item.stamp.key.slice(0, 10)
    let date: Row<N, P>['date']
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

export function buildSite<
  N extends NoteEntry,
  P extends PostEntry,
  T extends TranslationEntry = TranslationEntry,
>(notes: N[], posts: P[], translations: T[] = [], currentYear = thisYear) {
  const items: Item<N, P>[] = [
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

  const grownFrom = new Map<string, P>()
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

  const postIds = new Set(posts.map((p) => p.id))
  const translationById = new Map<string, T>()
  for (const t of translations) {
    if (!postIds.has(t.id))
      throw new Error(`posts/${t.id}.en: a translation needs posts/${t.id}.md or .mdx beside it`)
    translationById.set(t.id, t)
  }

  const parentOf = (id: string) => noteById.get(id)?.data.reply_to
  const ancestorsOf = (id: string) => {
    const chain: string[] = []
    for (let at = parentOf(id); at; at = parentOf(at)) chain.push(at)
    return chain
  }
  const childrenOf = (id: string) => children.get(id) ?? []
  const postOf = (id: string) => grownFrom.get(id)
  const translationOf = (id: string) => translationById.get(id)
  const translated = items.flatMap((item) => {
    if (item.kind !== 'post') return []
    const translation = translationById.get(item.id)
    return translation ? [{ item, translation }] : []
  })

  return {
    items,
    notes,
    posts,
    noteById,
    parentOf,
    ancestorsOf,
    childrenOf,
    postOf,
    translationOf,
    translated,
    rows: (list: Item<N, P>[], year = currentYear) => feedRows(list, year),
  }
}
