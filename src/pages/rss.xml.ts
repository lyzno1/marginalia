import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { site } from '../site'
import { excerpt, imageItem, linkCard, loadSite, noteHref, postHref, toDate } from '../lib/content'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

export async function GET(context: APIContext) {
  const { items } = await loadSite()
  const origin = context.site!
  const abs = (path: string) => new URL(path, origin).href

  return rss({
    title: site.title,
    description: site.bio,
    site: origin,
    customData: '<language>zh-CN</language>',
    items: items.map((item) => {
      if (item.kind === 'post') {
        return {
          title: item.entry.data.title,
          description: item.entry.data.summary,
          link: postHref(item.id),
          pubDate: toDate(item.stamp),
          // An .mdx post has interactive demos and no static HTML to put in a feed.
          content: item.entry.filePath?.endsWith('.mdx')
            ? `<p>${escape(item.entry.data.summary)}</p><p>这篇文章里有可以点的演示，<a href="${abs(postHref(item.id))}">到网页上看</a>。</p>`
            : item.entry.rendered?.html?.replace(/(src|href)="\/(?!\/)/g, `$1="${abs('/')}`),
        }
      }
      const { data } = item.entry
      const links = data.links
        .map(linkCard)
        .map((l) => `<p><a href="${escape(l.url)}">${escape(l.title)}</a></p>`)
      const images = data.images
        .map(imageItem)
        .map((i) => `<p><img src="${escape(abs(i.src))}" alt="${escape(i.alt)}"></p>`)
      return {
        title: excerpt(item.entry.body ?? ''),
        link: noteHref(item.id),
        pubDate: toDate(item.stamp),
        content: [item.entry.rendered?.html ?? '', ...links, ...images].join(''),
      }
    }),
  })
}
