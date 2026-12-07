import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, test } from 'vite-plus/test'
import { sameStylesheets, stylesheets } from './stylesheets.mjs'

const page = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`

describe('stylesheets', () => {
  test('ignores non-stylesheet links and normalizes link order', () => {
    const home = page(
      '<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="/b.css"><link rel="canonical" href="https://yyh.moe/"><link rel="stylesheet" href="/a.css">',
    )
    const reordered = page(
      '<link rel="stylesheet" href="/a.css"><link rel="alternate" type="application/rss+xml" href="/rss.xml"><link rel="stylesheet" href="/b.css">',
    )
    const extra = page(
      '<link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/b.css"><link rel="stylesheet" href="/demo.css">',
    )
    expect(stylesheets(home)).toBe('/a.css, /b.css')
    expect(stylesheets(reordered)).toBe('/a.css, /b.css')
    expect(
      stylesheets(extra),
      'docs/adr/0020-cross-document-view-transitions-and-prerendering.md',
    ).not.toBe(stylesheets(home))
  })
})

describe('sameStylesheets', () => {
  const dirs: string[] = []
  const makeDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'marginalia-stylesheets-test-'))
    dirs.push(dir)
    return dir
  }

  afterEach(() => {
    while (dirs.length > 0) rmSync(dirs.pop()!, { recursive: true, force: true })
  })

  const runHook = (dir: string) => {
    const hook = sameStylesheets().hooks['astro:build:done']!
    return hook({ dir: pathToFileURL(dir) } as Parameters<typeof hook>[0])
  }

  test('passes when all built pages link the same stylesheets and throws with ADR and file on mismatch', () => {
    const dir = makeDir()
    const base = page('<link rel="stylesheet" href="/_astro/base.css">')
    mkdirSync(join(dir, 'notes'), { recursive: true })
    writeFileSync(join(dir, 'index.html'), base)
    writeFileSync(join(dir, 'notes', 'index.html'), base)
    expect(() => runHook(dir)).not.toThrow()

    mkdirSync(join(dir, 'demo-post'), { recursive: true })
    writeFileSync(
      join(dir, 'demo-post', 'index.html'),
      page(
        '<link rel="stylesheet" href="/_astro/base.css"><link rel="stylesheet" href="/_astro/demo.css">',
      ),
    )
    expect(() => runHook(dir)).toThrow(
      /docs\/adr\/0020-cross-document-view-transitions-and-prerendering\.md/,
    )
    expect(() => runHook(dir)).toThrow(/demo-post[\\/]index\.html/)
  })
})
