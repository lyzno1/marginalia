// Before/after of the same code as a diff, rendered at build time by @pierre/diffs. The output
// is declarative shadow DOM, so no client script is loaded for it.
import { preloadMultiFileDiff } from '@pierre/diffs/ssr'

// Inside the diff's shadow root: the site's code-block colours and type (the tokens inherit
// through the shadow boundary, so phones get the smaller code size too), and no file header,
// whose icon and +/- counts would put colour outside the code.
const CSS = `
:host {
  --diffs-light-bg: var(--inline);
  --diffs-dark-bg: var(--inline);
  --diffs-light: var(--tx);
  --diffs-dark: var(--tx);
  --diffs-font-family: var(--mono);
  --diffs-font-size: var(--code-fs);
  --diffs-line-height: calc(var(--code-fs) * var(--code-lh));
}
[data-diffs-header] { display: none; }
[data-gutter] { display: none; }
[data-line]::before { left: 8px; }
[data-diff] { padding-block: 12px; }`

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A <figure class="diff"> with the diff and a one-line caption under it. */
export async function renderDiff({ before, after, lang, label }) {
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
  const what = label ? ` <code>${escape(label)}</code> ` : '代码'
  return (
    `<figure class="diff"><diffs-container><template shadowrootmode="open">${prerenderedHTML}</template></diffs-container>` +
    `<figcaption>和上一段${what}相比：红色是删掉的，绿色是新加的</figcaption></figure>`
  )
}
