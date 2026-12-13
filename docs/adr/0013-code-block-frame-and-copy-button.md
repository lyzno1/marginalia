# 0013. Build the code-block frame at build time, with a header and copy button only on labelled blocks

Status: Accepted

## Context

Every fenced code block needs a frame, and a labelled block needs a header with a copy button. The site renders no markup from script on the page. Base UI's docs give a header only to a block that has a title, and put the copy button in that header. Shiki makes every `<pre>` a Tab stop, but only a `<pre>` whose lines overflow should be one. The copy result must reach screen-reader users as well as sighted readers, and two screen-reader facts shape how:

- VoiceOver skips a live-region message identical to the previous one.
- A live region only reads as changed if its text changes after it has been emptied, not in the same frame.

## Decision

- `transformerCodeBlock`, a Shiki transformer registered in `astro.config.mjs` after `transformerNotationHighlight`, wraps each `<pre>` at build time:
  - ` ```ts ` becomes `<div class="code-block"><pre>`: no header and no copy button, just 1rem of padding all round.
  - ` ```ts label="之前" ` becomes `<figure class="code-block" aria-labelledby=…>` holding `<figcaption id=…>之前</figcaption>`, the status span, the copy button, then the `<pre>`.
  - It removes Shiki's `tabindex`; the page script adds it back only while the block overflows ([0014](0014-sideways-scrollers-fades-and-tab-stops.md)).
  - Label ids come from one module-level counter for the whole build (`code-label-N`), so they never repeat on a page.
- The header (`figcaption`) is a bar `--copy-box` tall (2.5rem: the copy button's `--copy`, 1.5rem, plus its `--copy-gap` of 0.5rem on each side): the label on the left, then the status and the copy button on the right. Lines marked `// [!code highlight]` get `.highlighted` from `transformerNotationHighlight` and a `--code-mark` band ([0003](0003-colour-tokens-and-contrast.md)). Each `.line` is as wide as the box or the longest line and is padded by `--pad`, so a highlighted line's band runs edge to edge and continues when scrolled.
- Copy button (`.code-copy`): a ghost icon button like the demos' (size and touch area in [0006](0006-touch-targets-and-press-states.md)), centred in the header 0.5rem in from the box edge. It holds three sprite icons (`data-icon` copy / done / failed): copy at rest, a check for 2s after copying, a cross if the browser refused. The icons share one grid cell and crossfade over 150ms with a 2px blur and a scale from 0.75, as the popover viewport's text swap does ([0022](0022-demo-behaviour.md)); reduced motion in [0019](0019-reduced-motion-in-the-motion-layer.md). The button is never disabled; a retry restarts the 2s. On a translated page its name, the status and the scroller labels are English ([0031](0031-english-translations-of-selected-posts.md)).
- Status (`.code-status`, `role="status"`): empty until a copy, then "已复制" or "复制失败" for the same 2s, in small grey type with no green or red, positioned left of the button (`right` and `height` are `--copy-box`, so it follows the button's size) with a short fade over `--inline` so a truncated `figcaption` never shifts when the status appears. What a reader sees is what a screen reader hears, as one live region. It sits outside the button because a button's children are presentational and a live region inside it is not reliably read. Empty, it collapses its padding and background without using `display: none`, which would remove the live region from the accessibility tree.
- The script in `src/layouts/Base.astro` does the copying with one delegated click listener on `document`, no framework. It copies the `<code>`'s text exactly as in the source. If the message equals the previous one, a no-break space is appended, written as the escape `'\u00a0'` so it is visible in the source (VoiceOver does not read it, but the text differs), and the status is set one `requestAnimationFrame` after it was emptied. Not `command="--copy"`: that needs an id on every block plus this same click listener as the fallback where invoker commands are missing, two ways in where one serves every browser.
- The feed removes these elements by class name ([0017](0017-rss-feed-full-posts.md)).

## Consequences

Moving the status span into the button, or hiding it with `display: none`, breaks the announcement. Removing the no-break space or the `requestAnimationFrame` makes repeated copies silent in VoiceOver. Resetting the id counter per file could produce duplicate ids on a page. Keeping Shiki's `tabindex` puts a Tab stop on every block, scrolling or not.

## Where

- `src/markdown/code-block.mjs`, `src/markdown/code-block.test.ts`: `attr`, `icon`, `copyButton`, `status`, `ids`, `transformerCodeBlock`, `rehypeCodeCopyLabel`
- `astro.config.mjs`: `markdown.shikiConfig.transformers`
- `src/layouts/Base.astro`: the second `<script>` (the click listener on `button.code-copy`, `reset`)
- `src/style.css`: `figure.code-block`, `figure.code-block > figcaption`, `.code-block > pre`, `.code-block .line`, `.code-block .line.highlighted`, `.code-copy`, `.code-copy .icon`, `.code-status`
