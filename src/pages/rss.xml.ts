import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { site } from '../site'
import { excerpt, imageItem, linkCard, loadSite, noteHref, postHref, toDate } from '../lib/content'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// The page's UI has no place in a feed: a code block's copy button (code-block.mjs), and the
// icons in it and in link cards (remark-blocks.mjs), whose <use href="#i-…"> points at the
// page's SVG sprite, which a feed reader doesn't have. Both are our own build output, so a
// pattern on that exact markup is enough.
const COPY_BUTTON = /<button[^>]*\bclass="code-copy"[^>]*>[\s\S]*?<\/button>/g
const ICON = /<svg[^>]*\bclass="icon"[^>]*>[\s\S]*?<\/svg>/g
const forFeed = (html: string, root: string) =>
  html
    .replace(COPY_BUTTON, '')
    .replace(ICON, '')
    .replace(/(src|href)="\/(?!\/)/g, `$1="${root}`)

export async function GET(context: APIContext) {
  const { items } = await loadSite()
  const origin = context.site!
  const abs = (path: string) => new URL(path, origin).href

  // items are newest first; the self link is what the W3C feed validator asks for
  const lastBuild = items.length ? toDate(items[0].stamp) : new Date()
  return rss({
    title: site.title,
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
        return {
          title: item.entry.data.title,
          description: item.entry.data.summary,
          link: postHref(item.id),
          pubDate: toDate(item.stamp),
          // An .mdx post has interactive demos and no static HTML to put in a feed.
          content: item.entry.filePath?.endsWith('.mdx')
            ? `<p>${escape(item.entry.data.summary)}</p><p>这篇文章里有可以点的演示，<a href="${abs(postHref(item.id))}">到网页上看</a>。</p>`
            : forFeed(item.entry.rendered?.html ?? '', abs('/')),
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
        // feed readers want a description ahead of content:encoded (W3C validator)
        description: excerpt(item.entry.body ?? '', 80),
        link: noteHref(item.id),
        pubDate: toDate(item.stamp),
        content: [forFeed(item.entry.rendered?.html ?? '', abs('/')), ...links, ...images].join(''),
      }
    }),
  })
}
