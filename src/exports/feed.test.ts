import { describe, expect, test } from 'vite-plus/test'
import { renderDiff } from '../markdown/diff.mjs'
import { forFeed } from './feed'

const SITE = 'https://yyh.moe'
const PAGE = 'https://yyh.moe/demo/'

describe('forFeed', () => {
  test('strips scripts, styles, links, templates, comments, copy UI, and sprite icons while keeping content', () => {
    const html = [
      '<!-- build note -->',
      '<p>正文<svg class="icon"><use href="#i-link"></use></svg><svg class="diagram"><circle r="4"></circle></svg></p>',
      '<script>alert(1)</script>',
      '<style>.x{color:red}</style>',
      '<link rel="stylesheet" href="/a.css">',
      '<template><p>hidden</p></template>',
      '<span class="code-status" role="status"></span>',
      '<button class="code-copy" type="button">复制</button>',
    ].join('')

    expect(forFeed(html, { site: SITE, page: PAGE })).toBe(
      '<p>正文<svg class="diagram"><circle r="4"></circle></svg></p>',
    )
  })

  test('replaces astro-island with a link to the nearest preceding heading or bare page URL', () => {
    const html = [
      '<astro-island uid="1"><div>demo</div></astro-island>',
      '<h2 id="删一张试试">删一张试试</h2>',
      '<astro-island uid="2"><div>demo</div></astro-island>',
      '<h3 id="sec-2">Second</h3>',
      '<astro-island uid="3"></astro-island>',
    ].join('')

    const expected = [
      `<p>这里有一个可以动手试的演示，<a href="${PAGE}">到网页上看</a>。</p>`,
      '<h2 id="删一张试试">删一张试试</h2>',
      `<p>这里有一个可以动手试的演示，<a href="${PAGE}#${encodeURIComponent('删一张试试')}">到网页上看</a>。</p>`,
      '<h3 id="sec-2">Second</h3>',
      `<p>这里有一个可以动手试的演示，<a href="${PAGE}#sec-2">到网页上看</a>。</p>`,
    ].join('')

    expect(forFeed(html, { site: SITE, page: PAGE })).toBe(expected)
  })

  test('normalizes Shiki code blocks, strips styles inside pre only, and preserves existing code classes', () => {
    const html = [
      '<p style="color:red">保留</p>',
      '<pre class="astro-code" data-language="ts" style="background:#fff"><code><span style="--shiki-light:#000">const x = 1</span></code></pre>',
      '<pre data-language="js"><code class="custom"><span style="color:blue">y</span></code></pre>',
    ].join('')

    expect(forFeed(html, { site: SITE, page: PAGE })).toBe(
      [
        '<p style="color:red">保留</p>',
        '<pre><code class="language-ts"><span>const x = 1</span></code></pre>',
        '<pre><code class="custom"><span>y</span></code></pre>',
      ].join(''),
    )
  })

  test('resolves root-relative src and href against site while leaving https, //, and # alone', () => {
    const html = [
      '<a href="/notes/1/">站内</a>',
      '<img src="/img/a.png" alt="">',
      '<a href="https://example.com/x">外部</a>',
      '<img src="//cdn.example/b.png" alt="">',
      '<a href="#top">锚点</a>',
    ].join('')

    expect(forFeed(html, { site: SITE, page: PAGE })).toBe(
      [
        '<a href="https://yyh.moe/notes/1/">站内</a>',
        '<img src="https://yyh.moe/img/a.png" alt="">',
        '<a href="https://example.com/x">外部</a>',
        '<img src="//cdn.example/b.png" alt="">',
        '<a href="#top">锚点</a>',
      ].join(''),
    )
  })

  test('extracts shadow-DOM diff figures into plain language-diff blocks and throws when empty', () => {
    const html = [
      '<figure class="diff"><diffs-container><template shadowrootmode="open">',
      '<div data-line-type="change-deletion">gutter</div>',
      '<div data-line="1" data-line-type="context">const a = 1</div>',
      '<div data-line="2" data-line-type="change-deletion">const b = 2</div>',
      '<div data-line="2" data-line-type="change-addition">const b = 3</div>',
      '</template></diffs-container></figure>',
    ].join('')

    expect(forFeed(html, { site: SITE, page: PAGE })).toBe(
      '<pre><code class="language-diff">  const a = 1\n- const b = 2\n+ const b = 3</code></pre>',
    )

    expect(() =>
      forFeed('<figure class="diff"><diffs-container></diffs-container></figure>', {
        site: SITE,
        page: PAGE,
      }),
    ).toThrow(/no lines found/)
  })

  test('round-trips real renderDiff output through forFeed', async () => {
    const diffHtml = await renderDiff({
      before: 'const a = 1\nconst b = 2',
      after: 'const a = 1\nconst b = 3',
      lang: 'ts',
    })

    expect(forFeed(diffHtml, { site: SITE, page: PAGE })).toBe(
      '<pre><code class="language-diff">  const a = 1\n- const b = 2\n+ const b = 3</code></pre>',
    )
  })
})
