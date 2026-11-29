# 0004. One type size in rem, a 40-character column, and rhythm in lines of body text

Status: Accepted

## Context

The site uses one column and essentially one type size. A value used twice must live in one place, and the reader's browser font-size setting must scale everything. The design record is `prototype/proposal.md`, section 4, plan B.

## Decision

- Tokens live in `:root`; pages do not carry their own numbers. Type sizes are in rem; the px figures below are at the default 16px.
- `--fs` is 1.0625rem (17px) and `--lh` 1.8, so one body line, `--line-h`, is 30.6px. `--fs-small` is 0.875 of `--fs` (meta lines, captions). `--fs-title` is 1.25 times (21.25px), for a page's h1 (a post, the notes page, the 404): every page title is a step up. Post titles, in the h1 and in every list or link that shows one, use `text-wrap: balance`, so a two-line title splits into near-equal lines and breaks at the same characters wherever it appears. Balance is the usual advice for headings; on a phone it can end the first line early, as in "Next.js 的 loading.tsx 为 / 什么请求再快也会出现", and that is the cost of the title breaking the same way on the list and on its page ([0020](0020-cross-document-view-transitions-and-prerendering.md)); running text does not ([0007](0007-long-word-wrapping.md)). It used to be a post's only, but once the back link above it went to body size ([0008](0008-page-layout-back-link-and-pager.md)), a body-size title on the notes page was no bigger than the link and read as a second label. All other headings are body size; hierarchy comes from weight and grey.
- `--col` is 40 characters of body text (`--fs * 40`, 680px at the default size), the clreq and WCAG line-length limit. Because it is in rem it grows with the reader's setting.
- Code: `--code-fs` is 0.9375rem (15px), chosen so the longest line in the first post (63 characters) is 569px and fits. `--code-lh` is a length, not a ratio: no single ratio near 1.55 gives whole pixels at both 15px and 13px (15 x 1.55 = 23.25). 1.4375rem / 0.9375rem (23/15) is 1.53 on wide screens; 1.25rem / 0.8125rem (20/13) is 1.54 on phones, as Base UI's 13/20.
- Phones (`width < 40rem`): boxes stay in the column with their border and radius, as on a wide screen (`prototype/codeblock.md`); only `--pad` (1.25rem to 1rem) and the code size (13px / 20px) shrink. `--gutter` is 1rem, and 1.5rem from 40rem up.
- Rhythm tokens are multiples of `--line-h`, so vertical space keeps time with the text:
  - `--flow` 0.75 lines (23px) between paragraphs and around boxes
  - `--flow-tight` 0.25 lines (7.65px) from a heading to its text and between list items
  - `--flow-heading` 1.5 lines (45.9px) above an h2
  - `--space-start` 1 line (30.6px) from a page's head to its content
  - `--space-section` 1.5 lines (45.9px) between large sections

  They use `calc` on `--line-h`, not the `lh` unit, because `lh` follows each element's own line height, which differs on a title or small text. Page edges and spacing inside components stay in rem: that is geometry, not text rhythm.

- A box (code block, code pair, figure, table, link card, demo island) right under an h2 or h3 keeps `--flow` instead of `--flow-tight`. A bordered frame 7.65px under a heading looks stuck to it, where a paragraph's first line does not.
- A page's h1 uses line-height 1.4 (29.75px) to hold a two-line title together; 1.8 would set its lines as far apart as paragraphs. The date under it gets 0.375rem instead of the usual 0.25rem because the bigger title's lines sit closer.
- Each prose h2 and h3 links to itself ([0010](0010-markdown-pipeline-and-post-conventions.md)) with no mark of its own: heading colour and weight, and a faint underline only on hover. `scroll-margin-top: var(--line-h)` leaves a line above it after a jump. A negative inline margin plus equal padding (0.5rem) gives room for the arrival band without moving the text; arriving at `#heading` lights it up in `--hover` and fades out over 1.6s (`@keyframes arrived`). A highlight that stayed read as a stuck tap for as long as the `#id` was in the address. It changes colour only, so it runs under reduced motion.
- Markdown lists have no class, so `.prose ul:not([class])` and `.prose ol:not([class])` style them and leave a demo's own lists alone.

## Consequences

Changing `--fs` or `--lh` changes every rhythm value and the column width together, by design. Switching rhythm to the `lh` unit makes spacing vary by element. A unitless `--code-lh` gives fractional pixel line heights.

## Where

- `src/style.css`: `:root` (type, layout, rhythm and shape tokens, `@media (width < 40rem)`), `.article > h1`, `.article > h1 + .date`, `.prose` rules, `.prose :is(h2, h3)`, `.h-link`, `.prose :is(h2, h3):target`, `@keyframes arrived`, `.prose ul:not([class])`, `.prose ol:not([class])`
- `prototype/proposal.md`, `prototype/codeblock.md`
