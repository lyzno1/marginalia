// @ts-check
import { createHash } from 'node:crypto'
import { preloadMultiFileDiff } from '@pierre/diffs/ssr'

const CSS = `
:host {
  --diffs-light-bg: var(--inline);
  --diffs-dark-bg: var(--inline);
  --diffs-light: var(--tx);
  --diffs-dark: var(--tx);
  --diffs-font-family: var(--mono);
  --diffs-font-size: var(--code-fs);
  --diffs-line-height: var(--code-lh);
  --diffs-overflow-override: auto;
}
[data-diffs-header] { display: none; }
[data-gutter] { display: none; }
[data-diff] { padding-block: 0; }
[data-code] {
  padding-block: 1rem;
  scrollbar-gutter: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: auto;
  scrollbar-color: var(--scrollbar-thumb) transparent;
}
[data-line] { padding-inline: var(--pad); }
[data-line]::before { left: calc((var(--pad) - 1ch) / 2); }
:host:has([data-code]:focus-visible) {
  outline: var(--focus-ring);
  outline-offset: var(--focus-offset);
}
@supports (animation-timeline: scroll(self inline)) {
  [data-code] {
    --fade-size: 1.5rem;
    --fade-dir: right;
    --fade-start-pos: 0;
    --fade-end-pos: 100%;
    scroll-padding-inline: var(--fade-size);
    mask:
      linear-gradient(#000, #000) no-clip subtract,
      linear-gradient(to var(--fade-dir), #000, transparent) var(--fade-start-pos) 0 / var(--fade-start) 100% no-repeat no-clip,
      linear-gradient(to var(--fade-dir), transparent, #000) var(--fade-end-pos) 0 / var(--fade-end) 100% no-repeat no-clip;
    animation-name: scroll-fade-start, scroll-fade-end;
    animation-duration: auto, auto;
    animation-timing-function: linear, linear;
    animation-fill-mode: both, both;
    animation-timeline: scroll(self inline);
    animation-range: 0 var(--fade-size), calc(100% - var(--fade-size)) 100%;
  }
  [data-code]:dir(rtl) {
    --fade-dir: left;
    --fade-start-pos: 100%;
    --fade-end-pos: 0;
  }
  @keyframes scroll-fade-start {
    to { --fade-start: var(--fade-size); }
  }
  @keyframes scroll-fade-end {
    from { --fade-end: var(--fade-size); }
  }
}`

/** @param {{ before: string, after: string, lang?: string }} diff */
const prerender = async ({ before, after, lang }) => {
  const name = `code.${lang || 'txt'}`
  const { prerenderedHTML } = await preloadMultiFileDiff({
    oldFile: { name, contents: before.replace(/\n?$/, '\n') },
    newFile: { name, contents: after.replace(/\n?$/, '\n') },
    options: {
      theme: { light: 'pierre-light', dark: 'pierre-dark' },
      diffStyle: 'unified',
      diffIndicators: 'classic',
      disableLineNumbers: true,
      hunkSeparators: 'simple',
      lineDiffType: 'none',
      expandUnchanged: true,
      unsafeCSS: CSS,
    },
  })
  return prerenderedHTML
}

/** @param {{ before: string, after: string, lang?: string }} diff */
export async function renderDiff(diff) {
  const prerenderedHTML = await prerender(diff)
  return `<figure class="diff"><diffs-container><template shadowrootmode="open">${prerenderedHTML}</template></diffs-container></figure>`
}

/** @returns {Promise<`sha256-${string}`[]>} */
export async function diffStyleHashes() {
  const html = await prerender({ before: 'a', after: 'b' })
  return [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(
    (m) => /** @type {const} */ (`sha256-${createHash('sha256').update(m[1]).digest('base64')}`),
  )
}
