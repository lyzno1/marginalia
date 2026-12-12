import { render } from 'astro:content'
import { site } from '../site'
import { renderMusicMarkdown } from '../music/music.mjs'
import { cleanMarkdown } from './clean-markdown'
import {
  fullDate,
  linkCard,
  noteExcerpt,
  noteHref,
  noteStamp,
  postHref,
  type Item,
  type Note,
  type Post,
} from '../content'

type PostItem = Extract<Item, { kind: 'post' }>
type NoteItem = Extract<Item, { kind: 'note' }>

export async function postMarkdown(
  item: PostItem,
  { origin, noteById }: { origin: URL; noteById: Map<string, Note> },
): Promise<string> {
  const { data } = item.entry
  const pageUrl = new URL(postHref(item.id), origin).href
  const { headings } = await render(item.entry)
  const parts = [
    `# ${data.title}`,
    '',
    `> ${data.summary}`,
    '',
    `- 发布时间：${fullDate(item.stamp)} ${item.stamp.time} (${site.utcOffset})`,
    `- 原文链接：${pageUrl}`,
    '',
    cleanMarkdown(item.entry.body ?? '', {
      origin,
      pageUrl,
      headingSlugs: headings.map((h) => h.slug),
    }),
  ]

  const sources = (data.from ?? [])
    .map((id) => noteById.get(id))
    .filter((n): n is Note => !!n)
    .sort((a, b) => (a.id < b.id ? -1 : 1))

  if (sources.length > 0) {
    parts.push('', `## ${sources.length === 1 ? '由这条碎念写成' : '由这几条碎念写成'}`, '')
    for (const source of sources) {
      const s = noteStamp(source.id)
      const url = new URL(noteHref(source.id), origin).href
      const text = cleanMarkdown(source.body ?? '', { origin, pageUrl: url }).replace(/\n+/g, ' ')
      const { music, links, images } = noteExtras(source)
      parts.push(
        `- ${fullDate(s)} ${s.time}（${url}）：${[text, ...(music ? [music] : []), ...links, ...images].filter(Boolean).join(' ')}`,
      )
    }
  }

  return `${parts.join('\n')}\n`
}

function noteExtras(note: Note): { music?: string; links: string[]; images: string[] } {
  return {
    music: note.data.music ? renderMusicMarkdown(note.data.music) : undefined,
    links: note.data.links.map((link) => {
      const card = linkCard(link)
      return `[${card.title}](${card.url})`
    }),
    images: note.data.images.map(
      (image) => `[${image.live ? '实况图片' : '图片'}${image.alt ? `：${image.alt}` : ''}]`,
    ),
  }
}

export function noteMarkdown(
  item: NoteItem,
  { origin, postOf }: { origin: URL; postOf: (id: string) => Post | undefined },
): string {
  const { data } = item.entry
  const url = new URL(noteHref(item.id), origin).href
  const lines = [`### ${fullDate(item.stamp)} ${item.stamp.time}`, '', `- 链接：${url}`]

  if (data.reply_to) {
    const s = noteStamp(data.reply_to)
    const parentUrl = new URL(noteHref(data.reply_to), origin).href
    lines.push(`- 回复 ${fullDate(s)} ${s.time}：${parentUrl}`)
  }

  const post = postOf(item.id)
  if (post) {
    const postUrl = new URL(postHref(post.id), origin).href
    lines.push(`- 写成了文章《${post.data.title}》：${postUrl}`)
  }

  const body = cleanMarkdown(item.entry.body ?? '', { origin, pageUrl: url })
  if (body) lines.push('', body)

  const { music, links, images } = noteExtras(item.entry)
  if (music) lines.push('', `- ${music}`)
  for (const link of links) lines.push('', `- ${link}`)
  for (const image of images) lines.push('', image)

  return lines.join('\n')
}

export function llmsIndex(items: Item[], origin: URL): string {
  const abs = (path: string) => new URL(path, origin).href
  const posts = items.filter((i): i is PostItem => i.kind === 'post')
  const notes = items.filter((i): i is NoteItem => i.kind === 'note')

  const lines = [
    `# ${site.name}`,
    '',
    `> ${site.bio}`,
    '',
    `${site.name} 的个人网站（${abs('/')}），包含文章和碎念。文章是写完整的长文，碎念是页边随手记的一两句。`,
    '',
    '## 文章',
    '',
  ]

  for (const post of posts) {
    const mdUrl = abs(`/${post.id}.md`)
    lines.push(
      `- [${post.entry.data.title}](${mdUrl}) (${post.stamp.key.slice(0, 10)}): ${post.entry.data.summary}`,
    )
  }

  lines.push(
    '',
    '## 站点资源',
    '',
    `- [全文合集 (llms-full.txt)](${abs('/llms-full.txt')}): 所有文章（${posts.length} 篇）和碎念（${notes.length} 条）的纯文本 Markdown 合集`,
    `- [碎念](${abs('/notes/')}): 全部碎念，最近一条为「${notes[0] ? noteExcerpt(notes[0].entry, 32) : ''}」`,
    `- [RSS 订阅](${abs('/rss.xml')}): 文章和碎念的全文订阅`,
  )

  return `${lines.join('\n')}\n`
}

export async function llmsFull(
  items: Item[],
  {
    origin,
    noteById,
    postOf,
  }: { origin: URL; noteById: Map<string, Note>; postOf: (id: string) => Post | undefined },
): Promise<string> {
  const abs = (path: string) => new URL(path, origin).href
  const posts = items.filter((i): i is PostItem => i.kind === 'post')
  const notes = items.filter((i): i is NoteItem => i.kind === 'note')

  const sections = [
    `# ${site.name}`,
    '',
    `> ${site.bio}`,
    '',
    `- 网站：${abs('/')}`,
    `- 索引：${abs('/llms.txt')}`,
    `- RSS：${abs('/rss.xml')}`,
  ]

  const renderedPosts = await Promise.all(
    posts.map((post) => postMarkdown(post, { origin, noteById })),
  )
  for (const md of renderedPosts) {
    sections.push('', '---', '', md.trimEnd())
  }

  if (notes.length > 0) {
    sections.push('', '---', '', '## 碎念')
    for (const note of notes) {
      sections.push('', noteMarkdown(note, { origin, postOf }))
    }
  }

  return `${sections.join('\n')}\n`
}
