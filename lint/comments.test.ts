import { describe, expect, test } from 'vite-plus/test'
import { check, commentsIn, problem, sourceFiles } from './comments.js'

describe('commentsIn', () => {
  test('finds comments, not strings or regexes that look like them', () => {
    const ts = `const url = 'https://a.b' // x\nconst re = /\\/\\//g\n/* y */`
    expect(commentsIn('a.ts', ts).map((c) => c.line)).toEqual([1, 3])
  })

  test('keeps tool directives, and type-only JSDoc in type-checked JS', () => {
    const js = `// @ts-check\n// @ts-expect-error\n/** @param {string} a */\n/** Prose. @param {string} b */`
    expect(commentsIn('a.js', js).map((c) => c.line)).toEqual([4])
    expect(commentsIn('a.js', '/** @param {string} a */').length).toBe(1)
    expect(commentsIn('a.ts', '// @ts-check\n/** @param a */').length).toBe(1)
  })

  test('reads every part of an Astro file', () => {
    const astro = [
      '---',
      '// front',
      "const a = '<!-- not -->'",
      '---',
      '<!-- markup -->',
      '<script is:inline set:html={x} />',
      '<p>{/* jsx */}</p>',
      '<script>',
      '  // script',
      '</script>',
      '<style>',
      '  /* style */',
      '</style>',
    ].join('\n')
    expect(commentsIn('a.astro', astro).map((c) => c.line)).toEqual([2, 9, 12, 5, 7])
  })

  test('reads CSS, JSONC and Cloudflare files', () => {
    expect(commentsIn('a.css', 'a { b: c; } /* d */').length).toBe(1)
    expect(commentsIn('a.jsonc', '{ "a": "//", // b\n}').length).toBe(1)
    expect(commentsIn('public/_headers', '# a\n/*\n  X: y\n').length).toBe(1)
  })

  test('reads YAML, keeping the version note after a pinned action', () => {
    const yml = [
      '# a',
      'on: push # b',
      "name: 'not # a comment'",
      `- uses: actions/checkout@${'a'.repeat(40)} # v7.0.1`,
    ].join('\n')
    expect(commentsIn('ci.yml', yml).map((c) => c.line)).toEqual([1, 2])
  })
})

describe('problem', () => {
  test('accepts a one-line pointer to an ADR that exists', () => {
    expect(problem(' ADR-0020: scripts open <body>, not <head> ')).toBeUndefined()
  })

  test('rejects prose, a second sentence, extra lines and missing ADRs', () => {
    expect(problem(' the feed ')).toMatch(/ADR pointers/)
    expect(problem(' ADR-0020: one. Two more. ')).toMatch(/ADR pointers/)
    expect(problem(' ADR-0020: one\n  two ')).toMatch(/ADR pointers/)
    expect(problem(` ADR-0020: ${'x'.repeat(101)} `)).toMatch(/ADR pointers/)
    expect(problem(' ADR-9999: nothing here ')).toMatch(/does not exist/)
  })
})

test('every comment is a directive or an ADR pointer', () => {
  expect(check(sourceFiles())).toEqual([])
})
