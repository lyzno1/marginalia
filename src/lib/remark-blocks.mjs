import { renderDiff } from './diff.mjs'

// Small Markdown conventions for posts, so a post stays plain Markdown:
//
//   [Title](https://…)          a link alone in its paragraph  -> a link card
//   ![alt](file.svg "caption")   an image alone in its paragraph -> a bordered figure with a caption
//   ```css label="之前"          two or more labelled code blocks in a row -> side-by-side code pair
//   ```tsx id="before"           a code block another one can be compared with
//   ```tsx diff-from="before"    the same code changed: shown as a diff against "before"
//                                (diff-label="ItemList" names it in the caption)
//   `a b`                        inline code with spaces may wrap at the spaces; without, never
//
// Everything else is ordinary Markdown. Code blocks are highlighted by Shiki (astro.config.mjs).

const el = (tagName, properties, children = []) => ({
  type: 'mdBlock',
  data: { hName: tagName, hProperties: properties },
  children,
})
const text = (value) => ({ type: 'text', value })

function attr(meta, name) {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(meta ?? '')
  return m ? m[1] : undefined
}
const label = (meta) => attr(meta, 'label')

const only = (node) => {
  const kids = node.children.filter((c) => !(c.type === 'text' && !c.value.trim()))
  return kids.length === 1 ? kids[0] : undefined
}

function linkCard(link) {
  let host = ''
  try {
    host = new URL(link.url).host.replace(/^www\./, '')
  } catch {}
  return el('div', { className: ['links'] }, [
    el('a', { className: ['link'], href: link.url }, [
      el('svg', { className: ['icon'], ariaHidden: 'true' }, [el('use', { href: '#i-link' })]),
      el('span', { className: ['link-title'] }, link.children),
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
        out.push(
          el(
            'div',
            { className: ['code-pair'] },
            run.map((c) => el('figure', {}, [el('figcaption', {}, [text(label(c.meta))]), c])),
          ),
        )
        continue
      }
    }
    if (node.children && node.type !== 'paragraph') walk(node)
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
      before: before.value,
      after: node.value,
      lang: node.lang,
      label: attr(node.meta, 'diff-label'),
    })
    // MDX has no raw HTML node, so there it becomes <CodeDiff html=…/>, passed in by the post page.
    const replacement = mdx
      ? {
          type: 'mdxJsxFlowElement',
          name: 'CodeDiff',
          attributes: [{ type: 'mdxJsxAttribute', name: 'html', value: html }],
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
