# 0005. One keyboard focus ring in the secondary text colour

Status: Accepted

## Context

There is no accent colour, yet a focus indicator needs 3:1 (WCAG 2.2). Some focusable elements are inner scrollers whose ring would be clipped or would sit inside a scroll-fade mask. The diff is rendered in a shadow root that the page's CSS cannot reach.

## Decision

- `--focus-ring` is `2px solid var(--tx-2)`, whose contrast on the page is measured in [0003](0003-colour-tokens-and-contrast.md). `--focus-offset` is 2px.
- The site's outline rules are in the base layer on `:focus-visible`, so only keyboard focus shows a ring, never a mouse click. Components may tune only `--focus-offset` (for example `.card-links a` and `.code-copy` set 0px, so the ring sits just outside the button and, for the copy button, inside the code header; `.lightbox-btn` and `.lightbox-pick` over a zoomed photo set -4px, so the ring stays on the button's dark backing instead of a light photo), plus the lightbox buttons' `outline-color`. The lightbox `<dialog>` itself has `outline: none`: it takes focus on open, and Safari would draw a ring around the whole screen ([0018](0018-note-photos-and-lightbox.md)).
- A code block's `<pre>` and a table's `.table-scroll` scroll sideways and become Tab stops while they overflow ([0014](0014-sideways-scrollers-fades-and-tab-stops.md)). Their own outline is removed and the ring is drawn on the outer `.code-block` / `.table-box` through `:has()`, so it surrounds the whole box including header and border, not the inner scroller, whose scroll-fade mask would also sit inside the box.
- The diff cannot use these rules; see [0015](0015-diffs-with-pierre-diffs.md).
- A link with no radius gets `--radius-link` (0.25rem); why it sits in a `:where()` rule in base is in [0002](0002-cascade-layers-and-stacking-context.md).
- The lightbox close button's ring colour: see [0018](0018-note-photos-and-lightbox.md).
- Demo controls set their own offsets ([0021](0021-demo-styling.md)).

## Consequences

Outline rules in components break the single source. Removing the `:has()` pair puts the ring inside masked scrollers.

Guarded by `src/style.test.ts`: ":focus-visible rules stay out of @layer components".

## Where

- `src/style.css`: `:root` `--focus-ring` / `--focus-offset`, `:focus-visible`, `.code-block > pre:focus-visible`, `.table-scroll:focus-visible`, `.code-block:has(> pre:focus-visible)`, `.table-box:has(> .table-scroll:focus-visible)`, `:where(a:focus-visible)`, `.lightbox-btn`, `.lightbox-pick`, `.card-links a`, `.code-copy`
