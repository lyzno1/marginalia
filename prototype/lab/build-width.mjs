// Build the column-width comparison pages (width-a/b/c.html) from the first post's real text.
// Usage: node build-width.mjs <pkgsDir with shiki + @pierre/diffs + @pierre/theme> <article.md> <prototypeDir>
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
function highlight(b) {
  let html = hl.codeToHtml(b.code, { lang: b.lang, themes: { light: 'pierre-light', dark: 'pierre-dark' }, defaultColor: false })
  html = html.replace(/<pre class="([^"]*)" style="[^"]*"/, '<pre class="$1"')
  html = html.replace(/ style="--shiki-light:([^;]+);--shiki-dark:([^;"]+)"/g, (m, l, d) =>
    l.toLowerCase() === '#0a0a0a' && d.toLowerCase() === '#fafafa' ? '' : m)
  return `<figure class="box code">${html}</figure>`
}

// The diff reads the page's code size, so it follows each variant.
const diffCSS = `
:host {
  --diffs-light-bg: var(--inline); --diffs-dark-bg: var(--inline);
  --diffs-light: var(--tx); --diffs-dark: var(--tx);
  --diffs-font-family: var(--mono); --diffs-header-font-family: var(--sans);
  --diffs-font-size: var(--code-fs); --diffs-line-height: var(--code-lh);
}
[data-diffs-header] { display: none; }
[data-diff] { padding-block: 12px; }`
const pre = await ssr.preloadMultiFileDiff({
  oldFile: { name: 'ItemList.tsx', contents: blocks[2].code + '\n' },
  newFile: { name: 'ItemList.tsx', contents: blocks[3].code + '\n' },
  options: {
    theme: { light: 'pierre-light', dark: 'pierre-dark' }, diffStyle: 'unified', diffIndicators: 'classic',
    hunkSeparators: 'simple', lineDiffType: 'none', expandUnchanged: true, unsafeCSS: diffCSS,
  },
})
const diffHTML = `<figure class="box diff"><diffs-container><template shadowrootmode="open">${pre.prerenderedHTML}</template></diffs-container></figure>
<p class="caption">和上一段 <code>ItemList</code> 相比：红色是删掉的，绿色是新加的</p>`

// Static stand-ins for the two Base UI demos on the post branch (same frame: tabs, stage, status bar).
const deleteDemo = `<figure class="box demo" aria-label="演示（静态示意）">
  <div class="demo-top"><span class="tab on">弹窗写在卡片里</span><span class="tab">detached triggers</span></div>
  <div class="demo-stage"><ul class="cards">
    <li><span>周报</span><button type="button">更多</button></li>
    <li><span>设计稿</span><button type="button">更多</button></li>
    <li><span>报销单</span><button type="button">更多</button></li>
  </ul></div>
  <div class="demo-bar"><span>焦点：body</span><button type="button">重置</button></div>
</figure>`
const previewDemo = `<figure class="box demo" aria-label="演示（静态示意）">
  <div class="demo-stage preview"><ul class="titles">
    <li>周报</li><li class="hot">设计稿</li><li>报销单</li>
  </ul>
  <div class="pop"><strong>设计稿</strong><span>第 3 版，昨天更新</span></div></div>
  <div class="demo-bar"><span>鼠标移到标题上</span></div>
</figure>`

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const inline = (s) => esc(s)
  .replace(/`([^`]+)`/g, (_, c) => /\s/.test(c) ? `<code class="spaced">${c}</code>` : `<code>${c}</code>`)
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')

const labels = {
  a: 'A · 一栏 40rem，16px',
  b: 'B · 一栏 40em，17px（680px）',
  c: 'C · 正文 40rem，框挂出内边距',
}
function render(variant) {
  let title = ''
  const out = []
  for (const raw of body.split(/\n{2,}/)) {
    const chunk = raw.trim()
    if (!chunk) continue
    const code = chunk.match(/^@@CODE(\d+)@@$/)
    if (code) { out.push(+code[1] === 3 ? diffHTML : highlight(blocks[+code[1]])); continue }
    if (chunk.startsWith('# ')) { title = chunk.slice(2); continue }
    if (chunk.startsWith('## ')) { out.push(`<h2>${inline(chunk.slice(3))}</h2>`); continue }
    if (chunk.split('\n').every((l) => l.startsWith('- '))) {
      out.push('<ul>' + chunk.split('\n').map((l) => `<li>${inline(l.slice(2))}</li>`).join('') + '</ul>')
      continue
    }
    out.push(`<p>${inline(chunk.replace(/\n/g, ''))}</p>`)
    if (chunk.startsWith('然后你会发现')) out.push(deleteDemo)
    if (chunk.startsWith('只有一个 popup')) out.push(previewDemo)
  }
  const nav = Object.keys(labels).map((v) => v === variant
    ? `<span aria-current="page">${labels[v]}</span>`
    : `<a href="width-${v}.html">${labels[v]}</a>`).join('') + '<a href="home-b.html">B 的首页</a>'
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)} · ${variant.toUpperCase()}</title>
<link rel="stylesheet" href="width.css">
</head>
<body class="w-${variant}">
<!-- Generated by lab/build-width.mjs: real post text, Shiki + Pierre themes, static demo stand-ins -->
<nav class="lab-nav" aria-label="对照稿">${nav}</nav>
<main class="col">
  <a class="back" href="home-b.html"><span aria-hidden="true">←</span>yyh</a>
  <header><h1>${inline(title)}</h1><p class="date">2026年11月25日 · 约 8 分钟</p></header>
  ${out.join('\n  ')}
</main>
</body>
</html>
`
}
for (const v of Object.keys(labels)) writeFileSync(join(outDir, `width-${v}.html`), render(v))
console.log('ok', blocks.length, 'code blocks')
