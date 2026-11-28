// Before/after of the same code as a diff, rendered at build time by @pierre/diffs. The output
// is declarative shadow DOM, so no client script is loaded for it.
import { preloadMultiFileDiff } from '@pierre/diffs/ssr'

// Inside the diff's shadow root: the site's code-block colours and type (the tokens inherit
// through the shadow boundary, so phones get the smaller code size and padding too), and no
// file header, whose icon and +/- counts would put colour outside the code.
//
// Laid out like a plain code block (prototype/diff-review.md): the code starts at --pad, the
// +/- sits centred in that left padding, and there is 1rem above and below. Like a pre, no
// room is kept for a scrollbar (the library keeps some, which only showed as uneven spacing).
// No line numbers (a unified diff mixes old and new ones), so the gutter, which is left 4px
// wide for the 'bars' indicator we don't use, is hidden.
//
// Line height and scrollbar match a code block (style.css): the same --code-lh, a scrollbar
// in the site's grey at the system's width (auto: the library asks Firefox for a thin one,
// too small a target for some hands; the colour is said again because the library sets its
// own, which beats the one inherited from :root), shown only when a line is too long (the
// library's overflow-x: scroll would draw an empty track on systems with classic
// scrollbars), and a sideways swipe at its end doesn't turn into the browser's back gesture.
// A diff has no title, so, like a code block without one, no header and no copy button.
//
// When a line is longer than the box, [data-code] scrolls and browsers make it a Tab stop.
// style.css's focus rule can't reach into the shadow root and the library sets outline: none,
// so the site's ring goes on the host, where it sits like a code block's: outside the
// border, following its radius (the host's overflow: hidden would clip one on the code).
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

/** A <figure class="diff"> holding the diff. */
export async function renderDiff({ before, after, lang }) {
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
  return `<figure class="diff"><diffs-container><template shadowrootmode="open">${prerenderedHTML}</template></diffs-container></figure>`
}
