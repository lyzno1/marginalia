import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vite-plus/test'

const TEXT_FILE = /\.(?:[cm]?js|tsx?|astro|css|md|mdx|ya?ml|jsonc?)$/

test('HSTS covers this host only', () => {
  const ADR = 'docs/adr/0026-response-headers.md'
  const headers = readFileSync('public/_headers', 'utf8')
  const values = [...headers.matchAll(/^\s*Strict-Transport-Security\s*:\s*(.+)$/gim)].map((m) =>
    m[1].trim(),
  )
  expect(values.length, ADR).toBeGreaterThan(0)
  for (const value of values) {
    const maxAge = /\bmax-age=(\d+)\b/i.exec(value)
    expect(Number(maxAge?.[1]), ADR).toBeGreaterThan(0)
    expect(value, ADR).not.toMatch(/\b(?:includeSubDomains|preload)\b/i)
  }
})

test('every docs/adr link in tracked files points at an ADR', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => file && !file.startsWith('prototype/') && TEXT_FILE.test(file))
    .filter((file) => existsSync(file))

  const broken = files.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/docs\/adr\/\d{4}-[\w-]+\.md/g)]
      .map((m) => m[0])
      .filter((link) => !existsSync(link))
      .map((link) => `${file}: ${link}`),
  )
  expect(broken).toEqual([])
})
