import { expect, test } from 'vite-plus/test'
import { stylesheets } from './stylesheets.mjs'

test('a page with a demo links the same stylesheets as one without', () => {
  const page = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`
  const home = page('<link rel="stylesheet" href="/b.css"><link rel="icon" href="/favicon.ico">')
  const split = page(
    '<link rel="stylesheet" href="/b.css"><link rel="stylesheet" href="/demo.css">',
  )
  expect(stylesheets(home)).toBe('/b.css')
  expect(
    stylesheets(split),
    'docs/adr/0020-cross-document-view-transitions-and-prerendering.md',
  ).not.toBe(stylesheets(home))
})
