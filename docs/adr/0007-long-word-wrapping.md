# 0007. Break long words and tokens so nothing widens a 320px screen

Status: Accepted

## Context

Posts mix Chinese with English words, code tokens, names and URLs that don't break. Nothing may push the page wider than a 320px screen (WCAG 1.4.10).

## Decision

- `body { overflow-wrap: break-word }`, inherited by every box (a post's paragraph, a note, a pager link). Not `anywhere`: `break-word` leaves ordinary words whole when a flex or grid item sizes itself. Only inline code, which is all long tokens, and post titles, which must fit while the morph sizes them to `fit-content` ([0020](0020-cross-document-view-transitions-and-prerendering.md)), use `anywhere`.
- Running text keeps the default wrapping and flush-left alignment:
  - Not `text-wrap: pretty`: WebKit (Safari and every iOS browser) balances the entire paragraph, so on phones Chinese lines stop well short of the right edge instead of filling the column.
  - Not `text-align: justify`: a line often ends 100px or more short, and justify spreads that slack between characters (17px to 21.5px per character in Chrome, looser in Safari and Firefox).
- Inline code outside `pre` and links (`.prose :not(pre, a) > code:not(.spaced)`) is an `inline-block` with `max-inline-size: 100%` and `overflow-wrap: anywhere`: a token moves to the next line as one piece, and only a token longer than the line breaks. Not `white-space: nowrap`: a token that starts with "-" (such as `--popup-height`) cannot move down after "、", because Unicode line breaking allows no break before a hyphen, so nowrap pushed it past the column. `line-height: normal` keeps the box the size the inline one was.
- Because `inline-block` acts as an atomic object in Unicode line breaking, trailing Chinese punctuation (such as `、` or `，`, and closing brackets and quotes such as `）` or `”`) immediately after an inline code token could otherwise wrap onto the start of the next line. `src/lib/remark-blocks.mjs` wraps such a token and the whole run of punctuation after it in `<span class="code-glue">` (`white-space: nowrap`): the whole run, because Chrome breaks between the two marks of `……`. The inline-code rule caps a token at `calc(100% - var(--code-tail, 0px))` and resets `white-space: normal`; `.code-glue` sets `--code-tail` to two body characters (`2 * var(--fs)`), so an overlong token still breaks and leaves room for a run like `）、` or `……` (measured: one mark needs 17px; no overflow and no mark at a line start from 150 to 680px). Not a separate rule for the glued `<code>`: the first version had one, and it never applied, because the inline-code selector is more specific (0,2,2 against 0,2,1). A variable set on the wrapper keeps a single declaration with nothing to outrank.
- Inline code with spaces (a whole JSX tag) is marked `.spaced` by `src/lib/remark-blocks.mjs` and may wrap at its spaces (`white-space: normal`, `box-decoration-break: clone`). A single token never splits there.
- Inline code inside a link drops its box, as on Base UI's docs: the mono face says code, the link's underline says link, and no border runs through the underline. A heading link has no underline at rest, so code there keeps its box (`a:not(.h-link)`).
- Inline code is monochrome at 0.875em.

## Consequences

Adding `text-wrap: pretty` or `justify` to prose spoils Chinese layout on phones. `text-wrap: pretty` was added, removed and added again across commits b5358d8, 55ef385 and a11bc42 before the reason was written down, which is why it is now a test. Changing inline code to `nowrap` brings back overflow at 320px.

Guarded by `src/style.test.ts`: "running text is neither justified nor text-wrap: pretty".

## Where

- `src/style.css`: `body`, `.prose code`, `.prose :not(pre, a) > code:not(.spaced)`, `.prose a:not(.h-link) > code`, `.prose :not(pre) > code.spaced`
- `src/lib/remark-blocks.mjs`: `inlineCode`
- `src/style.test.ts`
