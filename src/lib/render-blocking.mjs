// @ts-check
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromHtml } from 'hast-util-from-html'

const ADR = 'docs/adr/0020-cross-document-view-transitions-and-prerendering.md'

/** @param {unknown} value */
const tokens = (value) =>
  typeof value === 'string' ? value.split(/\s+/) : Array.isArray(value) ? value.map(String) : []

/**
 * @param {import('hast').Element} el
 * @param {boolean} inHead
 * @returns {string | undefined}
 */
const blockingUrl = (el, inHead) => {
  const p = el.properties
  const url = String(p.href ?? p.src ?? '')
  if (!url || url.startsWith('#')) return undefined
  if (tokens(p.blocking).includes('render')) return url
  if (el.tagName === 'link' && tokens(p.rel).includes('stylesheet')) {
    const media = String(p.media ?? 'all').trim()
    return p.disabled || (media !== 'all' && media !== '') ? undefined : url
  }
  if (el.tagName === 'script' && inHead && p.src) {
    return p.async || p.defer || p.type === 'module' ? undefined : url
  }
  return undefined
}

/**
 * @param {string} html
 * @returns {string[]}
 */
export function renderBlocking(html) {
  /** @type {string[]} */
  const urls = []
  /**
   * @param {import('hast').Parents} node
   * @param {boolean} inHead
   */
  const walk = (node, inHead) => {
    for (const child of node.children) {
      if (child.type !== 'element') continue
      const url = blockingUrl(child, inHead)
      if (url) urls.push(url)
      walk(child, inHead || child.tagName === 'head')
    }
  }
  walk(fromHtml(html), false)
  return urls.sort()
}

/**
 * @param {Record<string, string>} pages
 * @returns {string[]}
 */
export function pagesThatDiffer(pages) {
  const home = renderBlocking(pages['index.html'] ?? '').join('\n')
  return Object.entries(pages)
    .filter(([, html]) => renderBlocking(html).join('\n') !== home)
    .map(([file, html]) => `${file}: ${renderBlocking(html).join(', ')}`)
}

/** @returns {import('astro').AstroIntegration} */
export function sameRenderBlocking() {
  return {
    name: 'marginalia-same-render-blocking',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir)
        /** @type {Record<string, string>} */
        const pages = {}
        for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
          if (file.endsWith('.html')) pages[file] = readFileSync(join(root, file), 'utf8')
        }
        const differ = pagesThatDiffer(pages)
        if (differ.length > 0) {
          const home = renderBlocking(pages['index.html'] ?? '').join(', ')
          throw new Error(
            `Every page must block rendering on the same resources as index.html (${home}). See ${ADR}\n${differ.join('\n')}`,
          )
        }
      },
    },
  }
}
