import { getContainerRenderer as mdxRenderer } from '@astrojs/mdx/container-renderer'
import { getContainerRenderer as reactRenderer } from '@astrojs/react/container-renderer'
import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { experimental_AstroContainer } from 'astro/container'
import { loadRenderers } from 'astro:container'
import { render } from 'astro:content'
import { site } from '../site'
import {
  excerpt,
  fullDate,
  fullImage,
  imageItem,
  linkCard,
  loadSite,
  noteHref,
  noteStamp,
  postHref,
  toDate,
} from '../content'
import { forFeed } from '../exports/feed'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const container = await experimental_AstroContainer.create({
  renderers: await loadRenderers([mdxRenderer(), reactRenderer()]),
})

export async function GET(context: APIContext) {
  const { items, postOf } = await loadSite()
  const origin = context.site!
  const abs = (path: string) => new URL(path, origin).href
  const feedHtml = (html: string, path: string) =>
    forFeed(html, { site: abs('/'), page: abs(path) })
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
    items: await Promise.all(
      items.map(async (item) => {
        if (item.kind === 'post') {
          return {
            title: item.entry.data.title,
            description: item.entry.data.summary,
            link: postHref(item.id),
            pubDate: toDate(item.stamp),
            content: feedHtml(posts.get(item.id)!, postHref(item.id)),
          }
        }
        const { data } = item.entry
        const links = data.links
          .map(linkCard)
          .map((l) => `<p><a href="${escape(l.url)}">${escape(l.title)}</a></p>`)
        const to = data.reply_to
        const post = postOf(item.id)
        const relations = [
          to &&
            `<p>回复 <a href="${escape(abs(noteHref(to)))}">${fullDate(noteStamp(to))} ${noteStamp(to).time}</a></p>`,
          post &&
            `<p>写成了文章《<a href="${escape(abs(postHref(post.id)))}">${escape(post.data.title)}</a>》</p>`,
        ].filter(Boolean)
        const images = await Promise.all(
          data.images.map(imageItem).map(async (i) => {
            const { src } = await fullImage(i.src)
            return `<p><img src="${escape(abs(src))}" alt="${escape(i.alt)}"></p>`
          }),
        )
        return {
          title: excerpt(item.entry.body ?? ''),
          description: excerpt(item.entry.body ?? '', 80),
          link: noteHref(item.id),
          pubDate: toDate(item.stamp),
          content: [
            feedHtml(item.entry.rendered?.html ?? '', noteHref(item.id)),
            ...links,
            ...images,
            ...relations,
          ].join(''),
        }
      }),
    ),
  })
}
