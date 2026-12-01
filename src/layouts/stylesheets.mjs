// @ts-check
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromHtml } from 'hast-util-from-html'

const ADR = 'docs/adr/0020-cross-document-view-transitions-and-prerendering.md'

/**
 * @param {string} html
 * @returns {string}
 */
export function stylesheets(html) {
  /** @type {string[]} */
  const hrefs = []
  /** @param {import('hast').Parents} node */
  const walk = (node) => {
    for (const child of node.children) {
      if (child.type !== 'element') continue
      const { rel, href } = child.properties
      if (child.tagName === 'link' && Array.isArray(rel) && rel.includes('stylesheet'))
        hrefs.push(String(href))
      walk(child)
    }
  }
  walk(fromHtml(html))
  return hrefs.sort().join(', ')
}

/** @returns {import('astro').AstroIntegration} */
export function sameStylesheets() {
  return {
    name: 'marginalia-same-stylesheets',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir)
        const home = stylesheets(readFileSync(join(root, 'index.html'), 'utf8'))
        const differ = readdirSync(root, { recursive: true, encoding: 'utf8' })
          .filter((file) => file.endsWith('.html'))
          .map((file) => [file, stylesheets(readFileSync(join(root, file), 'utf8'))])
          .filter(([, links]) => links !== home)
        if (differ.length > 0) {
          throw new Error(
            `Every page must link the same stylesheets as index.html (${home}). See ${ADR}\n${differ.map(([file, links]) => `${file}: ${links}`).join('\n')}`,
          )
        }
      },
    },
  }
}
