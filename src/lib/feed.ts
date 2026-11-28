import type { Element, ElementContent, Root, RootContent } from 'hast'
import { fromHtml } from 'hast-util-from-html'
import { toHtml } from 'hast-util-to-html'
import { toText } from 'hast-util-to-text'

// A post's HTML as the page has it, made fit for a feed reader, which has none of the page's
// CSS, scripts or SVG sprite and drops <template> (so declarative shadow DOM) altogether:
//
//   <astro-island> (a demo)        -> a line pointing to the demo on the page
//   <figure class="diff">          -> the diff as plain text in a <pre>, +/- in front of the lines
//   .code-copy, .code-status,      -> gone: the copy button, its message and sprite icons do
//   svg.icon                          nothing there
//   <script>, <style>, <link>      -> gone
//   Shiki's <pre>                  -> a bare <pre><code class="language-…">: its colours are only
//                                     CSS variables for style.css, so they are dropped
//   src="/…", href="/…"            -> absolute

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

// @pierre/diffs (diff.mjs) marks every code line with data-line-type: context,
// change-addition or change-deletion. Those are the lines; the gutter repeats them as numbers.
// If an upgrade renames them, the build fails here rather than the feed losing the diff.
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

export function forFeed(html: string, { site, page }: { site: string; page: string }) {
  const tree = fromHtml(html, { fragment: true })
  const absolute = (node: Element, name: 'src' | 'href') => {
    const value = node.properties[name]
    if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//'))
      node.properties[name] = new URL(value, site).href
  }
  // the nearest heading above a demo, so the link lands next to it
  let anchor = ''

  // Shiki puts the language on <pre data-language>; readers that highlight look on <code>.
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
