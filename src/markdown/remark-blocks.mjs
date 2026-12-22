import { createHash } from 'node:crypto'
import { join, relative, sep } from 'node:path'
import sharp from 'sharp'
import { parseContributions, renderContributionsHtml } from '../contributions/contributions.mjs'
import { parseMusicYaml, renderMusicHtml } from '../music/music.mjs'
import { attr } from './code-block.mjs'
import { renderDiff } from './diff.mjs'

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
        out.push(el('div', { className: ['code-pair'] }, run))
        continue
      }
    }
    if (node.children && node.type !== 'paragraph') walk(node)
    if (node.type === 'table') {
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

const TRAILING_PUNCT = /^[，。、；：！？）》」』】〉〕”’…]+/

function inlineCode(node, inLink = false) {
  if (!node.children) return
  const link = inLink || node.type === 'link'
  const out = []
  const kids = node.children
  for (let i = 0; i < kids.length; i++) {
    const child = kids[i]
    if (child.type === 'inlineCode') {
      if (/\s/.test(child.value)) {
        child.data = { ...child.data, hProperties: { className: ['spaced'] } }
        out.push(child)
        continue
      }
      const next = kids[i + 1]
      if (!link && next?.type === 'text') {
        const m = TRAILING_PUNCT.exec(next.value)
        if (m) {
          out.push(el('span', { className: ['code-glue'] }, [child, text(m[0])]))
          const rest = next.value.slice(m[0].length)
          if (rest) next.value = rest
          else i++
          continue
        }
      }
      out.push(child)
      continue
    }
    inlineCode(child, link)
    out.push(child)
  }
  node.children = out
}

const NOTATION = String.raw`(?:\/\/|\/\*|\{\/\*)\s*\[!code [^\]]*\]\s*(?:\*\/\}?)?`
const NOTATION_LINE = new RegExp(`^\\s*${NOTATION}\\s*$`)
const NOTATION_END = new RegExp(`\\s*${NOTATION}\\s*$`)
const plain = (code) =>
  code
    .split('\n')
    .filter((line) => !NOTATION_LINE.test(line))
    .map((line) => line.replace(NOTATION_END, ''))
    .join('\n')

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
    parent.children[parent.children.indexOf(node)] = rawHtmlNode(html, mdx)
  }
}

function rawHtmlNode(html, mdx) {
  return mdx
    ? {
        type: 'mdxJsxFlowElement',
        name: 'Fragment',
        attributes: [{ type: 'mdxJsxAttribute', name: 'set:html', value: html }],
        children: [],
      }
    : { type: 'html', value: html }
}

function embedBlocks(tree, file) {
  const path = String(file.path ?? '')
  const mdx = path.endsWith('.mdx')
  const rel = path
    ? relative(file.cwd ?? process.cwd(), path)
        .split(sep)
        .join('/')
    : ''
  const fileTag = rel ? createHash('sha256').update(rel).digest('hex').slice(0, 6) : undefined
  let index = 0
  const visit = (parent) => {
    const kids = parent.children
    if (!kids) return
    for (let i = 0; i < kids.length; i++) {
      const node = kids[i]
      if (node.type === 'code' && node.lang === 'music') {
        if (rel.startsWith('notes/'))
          throw new Error(`${rel}: a note shares a song with music: in its frontmatter`)
        if (parent !== tree)
          throw new Error(`${rel || 'music'}: a music block must not sit inside a quote or list`)
        const track = parseMusicYaml(node.value, rel || 'music')
        const id = fileTag ? `p-${fileTag}-${++index}` : undefined
        kids[i] = rawHtmlNode(renderMusicHtml(track, { id }), mdx)
        continue
      }
      if (node.type === 'code' && node.lang === 'contributions') {
        const data = parseContributions(node.value, rel || 'contributions')
        kids[i] = rawHtmlNode(renderContributionsHtml(data), mdx)
        continue
      }
      visit(node)
    }
  }
  visit(tree)
}

async function imageSizes(tree, file) {
  const images = []
  const visit = (node) => {
    const props = node.data?.hProperties
    if (node.data?.hName === 'img' && /^\/img\/.+\.(webp|png|jpe?g|avif)$/.test(props.src))
      images.push(props)
    node.children?.forEach(visit)
  }
  visit(tree)
  for (const props of images) {
    const path = join(file.cwd ?? process.cwd(), 'public', props.src)
    const { width, height } = await sharp(path).metadata()
    Object.assign(props, { width, height })
  }
}

export function remarkBlocks() {
  return async (tree, file) => {
    walk(tree)
    inlineCode(tree)
    embedBlocks(tree, file)
    await imageSizes(tree, file)
    await diffs(tree, file)
  }
}
