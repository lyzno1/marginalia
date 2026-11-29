import { expect, test } from 'vite-plus/test'
import { pagesThatDiffer, renderBlocking } from './render-blocking.mjs'

const page = (head: string) =>
  `<!doctype html><html><head>${head}</head><body><p>x</p></body></html>`

test('render-blocking resources are stylesheets, classic head scripts and blocking=render', () => {
  const html = page(
    [
      '<link rel="stylesheet" href="/a.css">',
      '<link rel="stylesheet" href="/print.css" media="print">',
      '<link rel="expect" href="#fold" blocking="render">',
      '<script src="/classic.js"></script>',
      '<script type="module" src="/module.js"></script>',
      '<script defer src="/defer.js"></script>',
      '<script async src="/async.js"></script>',
      '<script blocking="render" type="module" src="/held.js"></script>',
    ].join(''),
  )
  expect(renderBlocking(html)).toEqual(['/a.css', '/classic.js', '/held.js'])
})

test('a page that blocks on a stylesheet the home page lacks is reported', () => {
  const home = page('<link rel="stylesheet" href="/base.css">')
  const post = page(
    '<link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/demo.css">',
  )
  expect(pagesThatDiffer({ 'index.html': home, 'notes/index.html': home })).toEqual([])
  expect(
    pagesThatDiffer({ 'index.html': home, 'post/index.html': post }),
    'docs/adr/0020-cross-document-view-transitions-and-prerendering.md',
  ).toEqual(['post/index.html: /base.css, /demo.css'])
})
