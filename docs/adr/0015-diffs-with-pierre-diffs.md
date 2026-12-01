# 0015. Render before/after diffs at build time with @pierre/diffs, styled as a code block

Status: Accepted

## Context

A post can show the same code before and after a change as a diff (` ```tsx id="before" ` and ` ```tsx diff-from="before" `). The diff should load no client script and look like the site's plain code blocks, but @pierre/diffs ships its own header, gutter, scrollbar and focus styles inside a shadow root, which the site's stylesheet cannot reach.

## Decision

- `renderDiff` calls `preloadMultiFileDiff` from `@pierre/diffs/ssr` (through `prerender`) and returns `<figure class="diff"><diffs-container><template shadowrootmode="open">…`: declarative shadow DOM, so no client script is loaded.
- Options: unified style, classic `+` / `-` indicators, no line numbers (a unified diff mixes old and new numbers), simple hunk separators, no inline word diff, unchanged lines expanded.
- CSS injected through `unsafeCSS` (`CSS`):
  - Colours and type come from the site's tokens (`--inline`, `--tx`, `--mono`, `--code-fs`, `--code-lh`), which inherit through the shadow boundary, so phones get the smaller code size and padding too.
  - The file header is hidden: its icon and +/- counts would put colour outside the code. A diff has no title, so, like an unlabelled code block, it has no header and no copy button ([0013](0013-code-block-frame-and-copy-button.md)).
  - Laid out like a plain code block (`prototype/diff-review.md`): code starts at `--pad`, the `+` / `-` sits centred in that left padding, 1rem above and below. The gutter, kept 4px wide on the left for the unused 'bars' indicator, is hidden.
  - Like a `<pre>`, no room is kept for a scrollbar (`scrollbar-gutter: auto`); the library's reserved space only showed as uneven spacing.
  - Scrolling, scrollbar and edge fades follow the code block's rules in [0014](0014-sideways-scrollers-fades-and-tab-stops.md), repeated inside the shadow root because the library overrides them there: it asks Firefox for `scrollbar-width: thin`, sets its own `scrollbar-color`, which beats the one inherited from `:root`, and uses `overflow-x: scroll`, which draws an empty track on systems with classic scrollbars, so `--diffs-overflow-override: auto` shows the bar only when a line is too long.
  - When a line is too long, `[data-code]` scrolls and becomes a Tab stop. The page's focus rule ([0005](0005-focus-ring.md)) cannot reach into the shadow root and the library sets `outline: none`, so the ring goes on the host (`:host:has([data-code]:focus-visible)`), outside the border and following its radius. A ring on the code itself would be clipped by the host's `overflow: hidden`.
- `diffStyleHashes` supplies the CSP hashes of the shadow root's `<style>` elements; see [0027](0027-content-security-policy.md).
- In `remark-blocks.mjs`, both sides first lose Shiki's `[!code …]` notation (`plain`): a line holding only the notation comment goes, a trailing one is cut off. The block a diff compares against may highlight lines; the diff shows neither the comments nor the highlight. A `diff-from` naming no block fails the build.
- In `.mdx` files there is no raw HTML node, so the diff becomes `<Fragment set:html=…/>` (Astro's MDX integration provides `Fragment` to every `.mdx` file); in `.md` it is an `html` node.

## Consequences

A @pierre/diffs upgrade that renames its `data-*` hooks or custom properties silently breaks the styling, so check a diff visually after upgrading. The feed also reads the library's markup ([0017](0017-rss-feed-full-posts.md)). Removing `plain` leaks notation comments into the diff.

## Where

- `src/markdown/diff.mjs`: `CSS`, `prerender`, `renderDiff`, `diffStyleHashes`
- `src/markdown/remark-blocks.mjs`: `NOTATION`, `NOTATION_LINE`, `NOTATION_END`, `plain`, `diffs`
- `src/style.css`: `figure.diff diffs-container`
- `prototype/diff-review.md`
