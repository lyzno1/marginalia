import { fromHtml } from 'hast-util-from-html'
import { toHtml } from 'hast-util-to-html'
import { describe, expect, test } from 'vite-plus/test'
import { rehypeHeadingLinks } from './rehype-heading-links.mjs'

const transform = (html: string, path: string) => {
  const tree = fromHtml(html, { fragment: true })
  rehypeHeadingLinks()(tree, { history: [path] })
  return toHtml(tree)
}

describe('rehypeHeadingLinks', () => {
  test('wraps h2 and h3 with id in .h-link for posts/ on POSIX and Windows paths', () => {
    const html = '<h2 id="intro">开头 <code>code</code></h2><h3 id="sub">小节</h3>'
    const expected =
      '<h2 id="intro"><a class="h-link" href="#intro">开头 <code>code</code></a></h2><h3 id="sub"><a class="h-link" href="#sub">小节</a></h3>'

    expect(transform(html, '/repo/posts/demo.mdx')).toBe(expected)
    expect(transform(html, 'C:\\repo\\posts\\demo.md')).toBe(expected)
  })

  test('skips notes/, h1/h4, headings without id, and headings already containing links', () => {
    const html = [
      '<h1 id="title">标题</h1>',
      '<h2 id="plain">段落</h2>',
      '<h2>无 id</h2>',
      '<h4 id="deep">四级</h4>',
      '<h2 id="direct"><a href="/x">直接链接</a></h2>',
      '<h3 id="nested"><em><a href="/y">嵌套链接</a></em></h3>',
    ].join('')

    expect(transform(html, '/repo/notes/2026-11-24-2340.md')).toBe(html)
    expect(transform(html, '/repo/posts/demo.md')).toBe(
      [
        '<h1 id="title">标题</h1>',
        '<h2 id="plain"><a class="h-link" href="#plain">段落</a></h2>',
        '<h2>无 id</h2>',
        '<h4 id="deep">四级</h4>',
        '<h2 id="direct"><a href="/x">直接链接</a></h2>',
        '<h3 id="nested"><em><a href="/y">嵌套链接</a></em></h3>',
      ].join(''),
    )
  })
})
