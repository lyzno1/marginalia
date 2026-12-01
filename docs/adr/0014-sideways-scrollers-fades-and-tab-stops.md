# 0014. Code blocks and tables scroll sideways in their box, with CSS edge fades and Tab stops only while they overflow

Status: Accepted

## Context

Code blocks, diffs and tables can be wider than the column. They must scroll sideways inside a bordered box without breaking the box's border, background or focus ring. Content hidden past the edge must be reachable by keyboard (WCAG 2.1.1), but a block that fits should not be a Tab stop. `aria-labelledby` on a bare `<pre>` (role generic) is ignored.

## Decision

- Tables (`prototype/table.md`) are a box like a labelled code block: `.table-box` holds the border and `--inline` background, `.table-scroll` scrolls. The header row is the header bar, grey text over a border, and rows are split by the same line. Cells stay on one line like code, the box scrolls sideways, and the `<table>` keeps its semantics. The first and last columns are `--pad` in from the border so they line up with a code block's text. Markdown's `|--:|` and `|:-:|` arrive as inline `text-align`, which beats `text-align: start`, so no extra rule is needed.
- `overscroll-behavior-x: contain` on every scroller (`.code-block > pre`, `.table-scroll`, the diff's `[data-code]`), so a sideways swipe at the end does not become the browser's back gesture.
- Scroll fades are pure CSS inside `@supports (animation-timeline: scroll(self inline))`, driven by the scroller's own inline scroll position. Each fade is 0 when content fits or rests at that edge, and grows up to `--fade-size` (1.5rem) when content is hidden past it.
  - The mask is on the inner scroller, so the outer box's border and `--inline` background are untouched; `no-clip subtract` keeps any outline unclipped.
  - Right-to-left text flips the direction (`:dir(rtl)`).
  - `--fade-start` and `--fade-end` are registered with `@property` as `<length>` at the top level, outside the layers, so they interpolate and so the diff's shadow root can use them.
- Scrollbars: every scrollbar uses the grey thumb (`--scrollbar-thumb`) on no track, at the system's own width; a thin one is too small a target for some hands. `scrollbar-color` is set once on `:root` and inherits.
- The diff repeats the fade and scrollbar rules inside its shadow root; why is in [0015](0015-diffs-with-pierre-diffs.md).
- Tab stops: a `ResizeObserver` in `src/layouts/Base.astro` (`scrollers`, `sync`) makes each scroller (`.code-block > pre`, `.table-scroll`, and the diff's `[data-code]` inside the open declarative shadow root of `figure.diff diffs-container`) a Tab stop only while `scrollWidth > clientWidth`. While it is one it gets `role="region"` and a name: `aria-labelledby` pointing at its figcaption, or `aria-label` "代码" / "表格". If it stops overflowing while focused, the attributes are removed only after blur.
- Cmd/Ctrl+A in a focused code block (or the diff's `[data-code]`) selects that block's code, not the page.
- The focus ring of a scroller is drawn on its outer box ([0005](0005-focus-ring.md)).

## Consequences

Moving the mask to the outer box clips its border and focus ring. Unregistering the `@property` types stops the fade from animating. Changes to the fades or the scrollbar colour must be mirrored in `src/markdown/diff.mjs`. Making every block a permanent Tab stop adds useless stops; never making them stops breaks WCAG 2.1.1. Dropping `role="region"` makes the name ignored.

## Where

- `src/style.css`: `.table-scroll`, `.table-box` and its `th` / `td` / `tr` rules, `.code-block > pre`, `@supports (animation-timeline: scroll(self inline))`, `@keyframes scroll-fade-start`, `@keyframes scroll-fade-end`, `@property --fade-start`, `@property --fade-end`, `:root` `scrollbar-color`
- `src/layouts/Base.astro`: the second `<script>` (`labels`, `sync`, `scrollers`, the `keydown` listener)
- `src/markdown/remark-blocks.mjs`: `walk` (table wrappers)
- `src/markdown/diff.mjs`: `CSS`
- `prototype/table.md`
