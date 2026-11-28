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
  fullImage,
  imageItem,
  linkCard,
  loadSite,
  noteHref,
  postHref,
  toDate,
} from '../lib/content'
import { forFeed } from '../lib/feed'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// A post goes into the feed in full: rendered the way its page renders it (an .mdx post's
// demos included, which is what the React renderer is for), then cut down for a reader by
// forFeed(). The Container API is how an endpoint renders a collection entry's <Content />.
const container = await experimental_AstroContainer.create({
  renderers: await loadRenderers([mdxRenderer(), reactRenderer()]),
})

export async function GET(context: APIContext) {
  const { items } = await loadSite()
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

  // items are newest first; the self link is what the W3C feed validator asks for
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
        // the large copy, as the lightbox opens it
        const images = await Promise.all(
          data.images.map(imageItem).map(async (i) => {
            const { src } = await fullImage(i.src)
            return `<p><img src="${escape(abs(src))}" alt="${escape(i.alt)}"></p>`
          }),
        )
        return {
          title: excerpt(item.entry.body ?? ''),
          // feed readers want a description ahead of content:encoded (W3C validator)
          description: excerpt(item.entry.body ?? '', 80),
          link: noteHref(item.id),
          pubDate: toDate(item.stamp),
          content: [
            feedHtml(item.entry.rendered?.html ?? '', noteHref(item.id)),
            ...links,
            ...images,
          ].join(''),
        }
      }),
    ),
  })
}
