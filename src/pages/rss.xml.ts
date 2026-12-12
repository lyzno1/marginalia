import { getContainerRenderer as mdxRenderer } from '@astrojs/mdx/container-renderer'
import { getContainerRenderer as reactRenderer } from '@astrojs/react/container-renderer'
import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { experimental_AstroContainer } from 'astro/container'
import { loadRenderers } from 'astro:container'
import { render } from 'astro:content'
import { site } from '../site'
import {
  fullDate,
  linkCard,
  loadSite,
  noteExcerpt,
  noteHref,
  noteStamp,
  postHref,
  toDate,
} from '../content'
import { forFeed } from '../exports/feed'
import { mediaFullUrl } from '../media'
import { renderMusicFeedHtml } from '../music/music.mjs'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const container = await experimental_AstroContainer.create({
  renderers: await loadRenderers([mdxRenderer(), reactRenderer()]),
})

export async function GET(context: APIContext) {
  const { items, noteById, postOf } = await loadSite()
  const origin = context.site!
  const abs = (path: string) => new URL(path, origin).href
  const feedHtml = (html: string, path: string) =>
    forFeed(html, { site: abs('/'), page: abs(path) })
  const noteParts = (note: Extract<(typeof items)[number], { kind: 'note' }>['entry']) => {
    const path = noteHref(note.id)
    const links = note.data.links
      .map(linkCard)
      .map((l) => `<p><a href="${escape(l.url)}">${escape(l.title)}</a></p>`)
    const music = note.data.music ? [renderMusicFeedHtml(note.data.music)] : []
    const images = note.data.images.map(
      (i) => `<p><img src="${escape(mediaFullUrl(i))}" alt="${escape(i.alt)}"></p>`,
    )
    return [feedHtml(note.rendered?.html ?? '', path), ...music, ...links, ...images]
  }
  const posts = new Map(
    await Promise.all(
      items
        .filter((item) => item.kind === 'post')
        .map(async (item) => {
          const { Content } = await render(item.entry)
          return [item.id, await container.renderToString(Content)] as const
        }),
    ),
  )

  const lastBuild = items.length ? toDate(items[0].stamp) : new Date()
  return rss({
    title: site.name,
    description: site.bio,
    site: origin,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    customData: [
      '<language>zh-CN</language>',
      `<lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`,
      `<atom:link href="${abs('/rss.xml')}" rel="self" type="application/rss+xml"/>`,
    ].join(''),
    items: items.map((item) => {
      if (item.kind === 'post') {
        const sources = (item.entry.data.from ?? [])
          .map((id) => noteById.get(id)!)
          .sort((a, b) => (a.id < b.id ? -1 : 1))
        const sourcesHtml = sources.length
          ? [
              `<h2>${sources.length === 1 ? '由这条碎念写成' : '由这几条碎念写成'}</h2>`,
              '<ul>',
              ...sources.map((source) => {
                const s = noteStamp(source.id)
                const link = `<p><a href="${escape(abs(noteHref(source.id)))}">${fullDate(s)} ${s.time}</a></p>`
                return `<li>${[...noteParts(source), link].join('')}</li>`
              }),
              '</ul>',
            ].join('')
          : ''
        return {
          title: item.entry.data.title,
          description: item.entry.data.summary,
          link: postHref(item.id),
          pubDate: toDate(item.stamp),
          content: `${feedHtml(posts.get(item.id)!, postHref(item.id))}${sourcesHtml}`,
        }
      }
      const { data } = item.entry
      const to = data.reply_to
      const post = postOf(item.id)
      const relations = [
        to &&
          `<p>回复 <a href="${escape(abs(noteHref(to)))}">${fullDate(noteStamp(to))} ${noteStamp(to).time}</a></p>`,
        post &&
          `<p>写成了文章《<a href="${escape(abs(postHref(post.id)))}">${escape(post.data.title)}</a>》</p>`,
      ].filter(Boolean)
      return {
        title: noteExcerpt(item.entry),
        description: noteExcerpt(item.entry, 80),
        link: noteHref(item.id),
        pubDate: toDate(item.stamp),
        content: [...noteParts(item.entry), ...relations].join(''),
      }
    }),
  })
}
