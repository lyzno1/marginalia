import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vite-plus/test'

test('every page registers a touchstart listener on body', () => {
  const base = readFileSync('src/layouts/Base.astro', 'utf8')
  expect(base, 'docs/adr/0006-touch-targets-and-press-states.md').toMatch(
    /document\.body\.addEventListener\('touchstart', \(\) => \{\}, \{ passive: true \}\)/,
  )
  expect(base).toMatch(/<script is:inline set:html=\{touch\} \/>/)
})

test('HSTS covers this host only', () => {
  const hsts = /Strict-Transport-Security:\s*(.+)/.exec(
    readFileSync('public/_headers', 'utf8'),
  )?.[1]
  expect(hsts, 'docs/adr/0026-response-headers.md').toBe('max-age=31536000')
})

test('every docs/adr link in tests and skills points at an ADR', () => {
  const sources = [
    'src/style.test.ts',
    'src/platform.test.ts',
    'src/lib/render-blocking.mjs',
    'src/lib/render-blocking.test.ts',
    '.claude/skills/delete-comment/SKILL.md',
  ]
  const links = sources.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/docs\/adr\/\d{4}-[\w-]+\.md/g)].map((m) => m[0]),
  )
  expect(links.filter((link) => !existsSync(link))).toEqual([])
})
