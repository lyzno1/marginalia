import { attr } from './code-block.mjs'
import { renderDiff } from './diff.mjs'

// Small Markdown conventions for posts, so a post stays plain Markdown:
//
//   [Title](https://…)          a link alone in its paragraph  -> a link card
//   ![alt](file.svg "caption")   an image alone in its paragraph -> a bordered figure with a caption
//   ```css label="之前"          a code block with a header bar holding the label (code-block.mjs);
//                                two or more in a row -> a code pair, stacked
//   const a = 1 // [!code highlight]   that line gets a background band (Shiki notation)
//   ```tsx id="before"           a code block another one can be compared with
//   ```tsx diff-from="before"    the same code changed: shown as a diff against "before"
//   `a b`                        inline code with spaces may wrap at the spaces; without, never
//   | a | b |                    a table -> boxed like a code block, scrolling sideways when wide
//
// Everything else is ordinary Markdown. Code blocks are highlighted by Shiki (astro.config.mjs).

const el = (tagName, properties, children = []) => ({
  type: 'mdBlock',
  data: { hName: tagName, hProperties: properties },
  children,
})
const text = (value) => ({ type: 'text', value })

const label = (meta) => attr(meta, 'label')

const only = (node) => {
  const kids = node.children.filter((c) => !(c.type === 'text' && !c.value.trim()))
  return kids.length === 1 ? kids[0] : undefined
}

const plainText = (node) =>
  node.value ?? (node.children ? node.children.map(plainText).join('') : '')

function linkCard(link) {
  let host = ''
  try {
    host = new URL(link.url).host.replace(/^www\./, '')
  } catch {}
  const title = plainText(link)
  return el('div', { className: ['links'] }, [
    el('a', { className: ['link'], href: link.url }, [
      el('svg', { className: ['icon'], ariaHidden: 'true' }, [el('use', { href: '#i-link' })]),
      el('span', { className: ['link-title'], title }, link.children),
      el('span', { className: ['link-host'] }, [text(host)]),
    ]),
  ])
}

function figure(image) {
  const src = /^(https?:)?\//.test(image.url) ? image.url : `/img/${image.url}`
  const kids = [el('img', { src, alt: image.alt ?? '', loading: 'lazy' })]
  if (image.title) kids.push(el('figcaption', {}, [text(image.title)]))
  return el('figure', { className: ['media'] }, kids)
}

function walk(parent) {
  const out = []
  const kids = parent.children ?? []
  for (let i = 0; i < kids.length; i++) {
    const node = kids[i]
    if (node.type === 'paragraph') {
      const one = only(node)
      if (one?.type === 'link' && /^https?:/.test(one.url)) {
        out.push(linkCard(one))
        continue
      }
      if (one?.type === 'image') {
        out.push(figure(one))
        continue
      }
    }
    if (node.type === 'code' && label(node.meta) !== undefined) {
      const run = []
      while (i < kids.length && kids[i].type === 'code' && label(kids[i].meta) !== undefined)
        run.push(kids[i++])
      i--
      if (run.length > 1) {
        // each block draws its own label in its header (the Shiki transformer in code-block.mjs)
        out.push(el('div', { className: ['code-pair'] }, run))
        continue
      }
    }
    if (node.children && node.type !== 'paragraph') walk(node)
    if (node.type === 'table') {
      // outer frame (.table-box) holds the border and --inline background; inner .table-scroll
      // scrolls sideways and carries the edge-fade mask (as .code-block > pre does)
      out.push(
        el('div', { className: ['table-box'] }, [
          el('div', { className: ['table-scroll'] }, [node]),
        ]),
      )
      continue
    }
    out.push(node)
  }
  parent.children = out
}

function inlineCode(node) {
  if (node.type === 'inlineCode' && /\s/.test(node.value)) {
    node.data = { ...node.data, hProperties: { className: ['spaced'] } }
  }
  for (const child of node.children ?? []) inlineCode(child)
}

// The code a reader sees, without Shiki's `[!code …]` notation: a line holding only the
// comment goes, a comment at the end of a line is cut off. The block a diff compares with may
// highlight its lines; the diff shows neither the comments nor the highlight.
const NOTATION = String.raw`(?:\/\/|\/\*|\{\/\*)\s*\[!code [^\]]*\]\s*(?:\*\/\}?)?`
const NOTATION_LINE = new RegExp(`^\\s*${NOTATION}\\s*$`)
const NOTATION_END = new RegExp(`\\s*${NOTATION}\\s*$`)
const plain = (code) =>
  code
    .split('\n')
    .filter((line) => !NOTATION_LINE.test(line))
    .map((line) => line.replace(NOTATION_END, ''))
    .join('\n')

// Replace each `diff-from` block with the rendered diff against the block it names.
async function diffs(tree, file) {
  const byId = new Map()
  const targets = []
  const visit = (node, parent) => {
    if (node.type === 'code') {
      const id = attr(node.meta, 'id')
      if (id) byId.set(id, node)
      if (attr(node.meta, 'diff-from')) targets.push({ node, parent })
    }
    for (const child of node.children ?? []) visit(child, node)
  }
  visit(tree)
  const mdx = String(file.path ?? '').endsWith('.mdx')
  for (const { node, parent } of targets) {
    const from = attr(node.meta, 'diff-from')
    const before = byId.get(from)
    if (!before)
      throw new Error(`${file.path}: diff-from="${from}" names no code block with id="${from}"`)
    const html = await renderDiff({
      before: plain(before.value),
      after: plain(node.value),
      lang: node.lang,
    })
    // MDX has no raw HTML node, so there it becomes <Fragment set:html=…/> (Astro's MDX
    // integration provides Fragment to every .mdx file).
    const replacement = mdx
      ? {
          type: 'mdxJsxFlowElement',
          name: 'Fragment',
          attributes: [{ type: 'mdxJsxAttribute', name: 'set:html', value: html }],
          children: [],
        }
      : { type: 'html', value: html }
    parent.children[parent.children.indexOf(node)] = replacement
  }
}

export function remarkBlocks() {
  return async (tree, file) => {
    walk(tree)
    inlineCode(tree)
    await diffs(tree, file)
  }
}
