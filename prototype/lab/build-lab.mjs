// Build the article-width / highlight comparison pages for prototype/.
// Usage: node build-lab.mjs <pkgsDir> <article.md> <prototypeDir>
import { pathToFileURL } from 'node:url'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [pkgs, mdPath, outDir] = process.argv.slice(2)
const nm = (p) => pathToFileURL(join(pkgs, 'node_modules', p)).href
const shiki = await import(nm('shiki/dist/index.mjs'))
const ssr = await import(nm('@pierre/diffs/dist/ssr/index.js'))
const theme = (n) => JSON.parse(readFileSync(join(pkgs, 'node_modules/@pierre/theme/themes', n + '.json'), 'utf8'))

const md = readFileSync(mdPath, 'utf8')
const blocks = []
const body = md.replace(/```(\w+)\n([\s\S]*?)```/g, (_, lang, code) => {
  blocks.push({ lang, code: code.replace(/\n$/, '') })
  return `\n@@CODE${blocks.length - 1}@@\n`
})

const hl = await shiki.createHighlighter({ themes: [theme('pierre-light'), theme('pierre-dark')], langs: ['tsx', 'css'] })
const LIGHT_FG = '#0a0a0a', DARK_FG = '#fafafa'
function highlight(b) {
  let html = hl.codeToHtml(b.code, { lang: b.lang, themes: { light: 'pierre-light', dark: 'pierre-dark' }, defaultColor: false })
  // Drop the theme's own background and plain-text colour: the site's tokens supply those.
  html = html.replace(/<pre class="([^"]*)" style="[^"]*"/, '<pre class="$1"')
  html = html.replace(/ style="--shiki-light:([^;]+);--shiki-dark:([^;"]+)"/g, (m, l, d) =>
    l.toLowerCase() === LIGHT_FG && d.toLowerCase() === DARK_FG ? '' : m)
  return `<figure class="code wide" data-lang="${b.lang}">${html}</figure>`
}

const diffCSS = `
:host {
  --diffs-light-bg: var(--inline); --diffs-dark-bg: var(--inline);
  --diffs-light: var(--tx); --diffs-dark: var(--tx);
  --diffs-font-family: var(--mono); --diffs-header-font-family: var(--sans);
  --diffs-font-size: 13.5px; --diffs-line-height: 23px;
}
/* no file header: its icon and +/- counts would be accent colour outside the code */
[data-diffs-header] { display: none; }
[data-diff] { padding-block: 12px; }`
async function diff(oldB, newB, name) {
  const r = await ssr.preloadMultiFileDiff({
    oldFile: { name, contents: oldB.code + '\n' },
    newFile: { name, contents: newB.code + '\n' },
    options: {
      theme: { light: 'pierre-light', dark: 'pierre-dark' },
      diffStyle: 'unified', diffIndicators: 'classic', hunkSeparators: 'simple',
      lineDiffType: 'none', expandUnchanged: true, unsafeCSS: diffCSS,
    },
  })
  // Declarative shadow DOM, so the prototype renders without the client runtime.
  return `<figure class="code wide diff"><diffs-container><template shadowrootmode="open">${r.prerenderedHTML}</template></diffs-container>`
    + `<figcaption>和上一段 <code>ItemList</code> 相比：红色是删掉的，绿色是新加的</figcaption></figure>`
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, (_, c) => /\s/.test(c) ? `<code class="spaced">${c}</code>` : `<code>${c}</code>`)
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')

async function render(variant) {
  let title = ''
  const out = []
  let list = null
  for (const raw of body.split(/\n{2,}/)) {
    const chunk = raw.trim()
    if (!chunk) continue
    const code = chunk.match(/^@@CODE(\d+)@@$/)
    if (code) {
      const i = +code[1]
      out.push(variant === 'c' && i === 3 ? await diff(blocks[2], blocks[3], 'ItemList.tsx') : highlight(blocks[i]))
      continue
    }
    if (chunk.startsWith('# ')) { title = chunk.slice(2); continue }
    if (chunk.startsWith('## ')) { out.push(`<h2>${inline(chunk.slice(3))}</h2>`); continue }
    if (chunk.split('\n').every((l) => l.startsWith('- '))) {
      out.push('<ul>' + chunk.split('\n').map((l) => `<li>${inline(l.slice(2))}</li>`).join('') + '</ul>')
      continue
    }
    out.push(`<p>${inline(chunk.replace(/\n/g, ''))}</p>`)
  }
  void list
  const label = { a: 'A · 正文 40rem，代码外扩到 48rem', b: 'B · 整体加宽到 46rem', c: 'C · 同 A，改前改后用 diff' }
  const nav = ['a', 'b', 'c'].map((v) => v === variant
    ? `<span aria-current="page">${label[v]}</span>`
    : `<a href="post-lab-${v}.html">${label[v]}</a>`).join('')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)} · ${variant.toUpperCase()}</title>
<link rel="stylesheet" href="post-lab.css">
</head>
<body class="lab-${variant}">
<!-- Generated comparison page: real article text, Shiki + Pierre themes; see proposal.md -->
<nav class="lab-nav" aria-label="对照稿">${nav}</nav>
<main class="post">
  <a class="back" href="index-thread.html"><span aria-hidden="true">←</span>yyh</a>
  <header>
    <h1>${inline(title)}</h1>
    <p class="date">2026年11月25日 · 约 8 分钟</p>
  </header>
  ${out.join('\n  ')}
</main>
</body>
</html>
`
}

for (const v of ['a', 'b', 'c']) writeFileSync(join(outDir, `post-lab-${v}.html`), await render(v))
console.log('ok', blocks.length, 'code blocks')
