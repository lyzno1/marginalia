// @ts-check
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSync } from 'vite-plus'

const ROOT = new URL('..', import.meta.url)
const ADRS = readdirSync(new URL('docs/adr/', ROOT))

export const SOURCE =
  /\.(?:[cm]?js|tsx?|astro|css|jsonc|ya?ml)$|^public\/_(?:headers|redirects)$|^\.vite-hooks\/[\w-]+$/
export const SKIP = /^(?:prototype|posts|notes|\.claude)\//

const DIRECTIVE =
  /^\s*(?:@ts-(?:ignore|expect-error|nocheck|check)\b|(?:oxlint|eslint)-(?:disable|enable)|\/ ?<reference |[#@]__PURE__|@vite-ignore)/

const TYPE_TAG =
  /^@(?:type|param|returns?|typedef|satisfies|import|template|property|callback|overload|this)\b/

/**
 * @param {string} text
 * @param {boolean} typed
 */
export const isDirective = (text, typed) => {
  if (DIRECTIVE.test(text)) return true
  if (!typed || !text.startsWith('*')) return false
  const lines = text
    .split('\n')
    .map((line) => line.replace(/^\s*\*?\s?/, '').trim())
    .filter(Boolean)
  return lines.length > 0 && lines.every((line) => TYPE_TAG.test(line))
}

/**
 * @param {string} file
 * @param {string} source
 */
export const isTyped = (file, source) =>
  /\.[cm]?js$/.test(file) && source.startsWith('// @ts-check\n')

/** @typedef {{ line: number, text: string }} Comment */

/**
 * @param {string} source
 * @param {number} index
 */
const lineAt = (source, index) => source.slice(0, index).split('\n').length

/**
 * @param {string} name
 * @param {string} code
 * @param {number} offset
 * @param {string} source
 * @returns {Comment[]}
 */
const scriptComments = (name, code, offset, source) =>
  parseSync(name, code).comments.map((c) => ({
    line: lineAt(source, offset + c.start),
    text: c.value,
  }))

/**
 * @param {RegExp} pattern
 * @param {string} code
 * @param {number} offset
 * @param {string} source
 * @returns {Comment[]}
 */
const matches = (pattern, code, offset, source) =>
  [...code.matchAll(pattern)].map((m) => ({
    line: lineAt(source, offset + (m.index ?? 0)),
    text: m[1] ?? m[0],
  }))

const CSS = /\/\*([\s\S]*?)\*\//g

/**
 * @param {string} source
 * @returns {Comment[]}
 */
const astroComments = (source) => {
  const found = []
  let template = source
  const front = /^---\n([\s\S]*?)\n---/.exec(source)
  if (front) {
    found.push(...scriptComments('front.ts', front[1], 4, source))
    template = ' '.repeat(front[0].length) + source.slice(front[0].length)
  }
  for (const m of template.matchAll(/<(script|style)\b[^>]*(?<!\/)>([\s\S]*?)<\/\1>/g)) {
    const offset = (m.index ?? 0) + m[0].indexOf('>') + 1
    found.push(
      ...(m[1] === 'script'
        ? scriptComments('script.ts', m[2], offset, source)
        : matches(CSS, m[2], offset, source)),
    )
    template =
      template.slice(0, m.index) +
      ' '.repeat(m[0].length) +
      template.slice((m.index ?? 0) + m[0].length)
  }
  found.push(...matches(/<!--([\s\S]*?)-->/g, template, 0, source))
  found.push(...matches(/\{\s*\/\*([\s\S]*?)\*\/\s*\}/g, template, 0, source))
  return found
}

const PINNED_ACTION = /^\s*-?\s*uses:\s*\S+@[0-9a-f]{40}\s+#\s*v[\d.]+\s*$/

/**
 * @param {string} source
 * @returns {Comment[]}
 */
const yamlComments = (source) =>
  source.split('\n').flatMap((line, i) => {
    if (PINNED_ACTION.test(line)) return []
    const m = /(?:^|\s)#(.*)$/.exec(line.replace(/'[^']*'|"[^"]*"/g, (q) => '_'.repeat(q.length)))
    return m ? [{ line: i + 1, text: m[1] }] : []
  })

/**
 * @param {string} file
 * @param {string} source
 * @returns {Comment[]}
 */
export const commentsIn = (file, source) => {
  /** @type {Comment[]} */
  let found
  if (file.endsWith('.astro')) found = astroComments(source)
  else if (file.endsWith('.css')) found = matches(CSS, source, 0, source)
  else if (file.endsWith('.jsonc')) found = scriptComments('x.js', `(${source}\n)`, -1, source)
  else if (file.startsWith('public/_') || file.startsWith('.vite-hooks/'))
    found = matches(/^\s*#(?!!)(.*)$/gm, source, 0, source)
  else if (/\.ya?ml$/.test(file)) found = yamlComments(source)
  else found = scriptComments(file, source, 0, source)
  const typed = isTyped(file, source)
  return found.filter((c) => !isDirective(c.text, typed))
}

/** @returns {string[]} */
export const sourceFiles = () =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => SOURCE.test(file) && !SKIP.test(file))

const POINTER = /^ADR-(\d{4}): [^\n]{1,100}$/

/**
 * @param {string} text
 * @returns {string | undefined}
 */
export const problem = (text) => {
  const pointer = POINTER.exec(text.trim())
  if (!pointer || /[.;!?] \S/.test(pointer[0]))
    return 'Comments are only tool directives or one-line ADR pointers, e.g. `ADR-0020: scripts open <body>` (docs/adr/0001-comments-only-point-to-adrs.md).'
  if (!ADRS.some((name) => name.startsWith(`${pointer[1]}-`)))
    return `ADR-${pointer[1]} does not exist in docs/adr/.`
}

/**
 * @param {string[]} files
 * @returns {string[]}
 */
export const check = (files) =>
  files
    .filter((file) => SOURCE.test(file) && !SKIP.test(file))
    .flatMap((file) =>
      commentsIn(file, readFileSync(new URL(file, ROOT), 'utf8')).flatMap((c) => {
        const message = problem(c.text)
        return message ? [`${file}:${c.line}  ${c.text.trim().split('\n')[0]}\n  ${message}`] : []
      }),
    )

if (import.meta.main) {
  const args = process.argv
    .slice(2)
    .map((arg) => (arg === '--list' ? arg : relative(fileURLToPath(ROOT), resolve(arg))))
  if (args[0] === '--list') {
    for (const file of args.length > 1 ? args.slice(1) : sourceFiles()) {
      if (!SOURCE.test(file) || SKIP.test(file)) continue
      for (const c of commentsIn(file, readFileSync(new URL(file, ROOT), 'utf8')))
        console.log(`${file}:${c.line}  ${c.text.trim().split('\n')[0]}`)
    }
  } else {
    const problems = check(args.length ? args : sourceFiles())
    if (problems.length) {
      console.error(problems.join('\n'))
      process.exitCode = 1
    }
  }
}
