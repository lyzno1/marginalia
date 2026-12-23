import type { Element, ElementContent, Root, RootContent } from 'hast'
import { fromHtml } from 'hast-util-from-html'
import { toHtml } from 'hast-util-to-html'
import { toText } from 'hast-util-to-text'
import { musicLabel } from '../music/music.mjs'

const h = (tagName: string, properties: Element['properties'], children: ElementContent[]) =>
  ({ type: 'element', tagName, properties, children }) satisfies Element
const text = (value: string) => ({ type: 'text' as const, value })

const hasClass = (node: Element, name: string) =>
  Array.isArray(node.properties.className) && node.properties.className.includes(name)

const DROP = new Set(['script', 'style', 'link', 'template'])

function* elements(node: Root | Element): Generator<Element> {
  const kids =
    node.type === 'element' && node.tagName === 'template' ? node.content?.children : node.children
  for (const child of kids ?? []) {
    if (child.type !== 'element') continue
    yield child
    yield* elements(child)
  }
}

const MARK: Record<string, string> = {
  context: ' ',
  'change-addition': '+',
  'change-deletion': '-',
}
function plainDiff(figure: Element): Element {
  const lines: string[] = []
  for (const el of elements(figure)) {
    const type = el.properties.dataLineType
    if (el.properties.dataLine === undefined || typeof type !== 'string' || !(type in MARK))
      continue
    lines.push(`${MARK[type]} ${toText(el, { whitespace: 'pre' })}`.trimEnd())
  }
  if (!lines.length) throw new Error('feed: no lines found in a @pierre/diffs diff')
  return h('pre', {}, [h('code', { className: ['language-diff'] }, [text(lines.join('\n'))])])
}

const demoNote = (href: string) =>
  h('p', {}, [
    text('这里有一个可以动手试的演示，'),
    h('a', { href }, [text('到网页上看')]),
    text('。'),
  ])

function plainMusic(card: Element): Element[] {
  const title = String(card.properties.dataTitle ?? '')
  const artist = String(card.properties.dataArtist ?? '')
  const album = card.properties.dataAlbum ? String(card.properties.dataAlbum) : ''
  const coverUrl = String(card.properties.dataCoverUrl ?? '')
  const links: { label: string; href: string }[] = []
  for (const el of elements(card)) {
    if (el.tagName !== 'a' || el.properties.dataSearch !== undefined) continue
    const href = typeof el.properties.href === 'string' ? el.properties.href : ''
    const label = toText(el).trim()
    if (href && label) links.push({ label, href })
  }
  const out: Element[] = []
  if (coverUrl) {
    out.push(h('p', {}, [h('img', { src: coverUrl, alt: `${album || title} 专辑封面` }, [])]))
  }
  const summary: ElementContent[] = [
    text(`${musicLabel({ title, artist })}${album ? `（${album}）` : ''}`),
  ]
  if (links.length > 0) {
    summary.push(text(' — '))
    links.forEach((l, i) => {
      if (i > 0) summary.push(text(' · '))
      summary.push(h('a', { href: l.href }, [text(l.label)]))
    })
  }
  out.push(h('p', {}, summary))
  return out
}

function plainGallery(gallery: Element): Element[] {
  const photos = [...elements(gallery)].filter((el) => el.properties.dataFull !== undefined)
  return photos.map((button) => {
    const thumb = [...elements(button)].find((el) => el.tagName === 'img')
    return h(
      'img',
      { src: String(button.properties.dataFull), alt: String(thumb?.properties.alt ?? '') },
      [],
    )
  })
}

export function forFeed(html: string, { site, page }: { site: string; page: string }) {
  const tree = fromHtml(html, { fragment: true })
  const absolute = (node: Element, name: 'src' | 'href') => {
    const value = node.properties[name]
    if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//'))
      node.properties[name] = new URL(value, site).href
  }
  let anchor = ''

  const plainPre = (pre: Element) => {
    const lang = pre.properties.dataLanguage
    pre.properties = {}
    const code = pre.children.find((c) => c.type === 'element' && c.tagName === 'code')
    if (code?.type === 'element' && typeof lang === 'string' && !code.properties.className)
      code.properties.className = [`language-${lang}`]
  }

  const walk = (parent: Root | Element, inPre = false) => {
    const out: RootContent[] = []
    for (const node of parent.children) {
      if (node.type === 'comment') continue
      if (node.type !== 'element') {
        out.push(node)
        continue
      }
      if (
        DROP.has(node.tagName) ||
        hasClass(node, 'code-copy') ||
        hasClass(node, 'code-status') ||
        (node.tagName === 'svg' && hasClass(node, 'icon'))
      )
        continue
      if (/^h[1-6]$/.test(node.tagName) && typeof node.properties.id === 'string')
        anchor = node.properties.id
      if (node.tagName === 'astro-island') {
        out.push(demoNote(anchor ? `${page}#${encodeURIComponent(anchor)}` : page))
        continue
      }
      if (node.tagName === 'figure' && hasClass(node, 'diff')) {
        out.push(plainDiff(node))
        continue
      }
      if (node.tagName === 'figure' && hasClass(node, 'contributions')) {
        out.push(h('p', {}, [text(`（${String(node.properties.dataLabel)}）`)]))
        continue
      }
      if (node.tagName === 'div' && hasClass(node, 'music-card')) {
        out.push(...plainMusic(node))
        continue
      }
      if (node.tagName === 'div' && hasClass(node, 'gallery')) {
        out.push(...plainGallery(node))
        continue
      }
      if (node.tagName === 'pre') plainPre(node)
      else if (inPre) delete node.properties.style
      absolute(node, 'src')
      absolute(node, 'href')
      walk(node, inPre || node.tagName === 'pre')
      out.push(node)
    }
    parent.children = out as typeof parent.children
  }
  walk(tree)
  return toHtml(tree)
}
