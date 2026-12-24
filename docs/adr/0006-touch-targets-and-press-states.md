# 0006. Touch defaults, minimum target sizes, and press states that show on iOS

Status: Accepted

## Context

Small icon buttons and one-line text links must be easy to hit (WCAG 2.5.8 asks 24px; 44px is the comfortable touch size) without looking bigger. Double-tap zoom delays taps, and a long press selects a button's label. The site turns off the system tap highlight and gives everything that can be pressed its own `:active` state. In iOS Safari, with no touch listener on the page, a link or button only matches `:active` for a frame or two after the tap is recognised, so the press states barely show. Apple's Safari Web Content Guide, "Handling Events", says the emulated mouse events "are sent so quickly that the down or active pseudo state of buttons may never occur".

## Decision

- `html` sets `-webkit-tap-highlight-color: transparent`, so every element styled for `:hover` also defines `:active`, and every `:hover` sits behind `(hover: hover) and (pointer: fine)` so a tap never leaves a hover colour behind.
- `a, button { touch-action: manipulation }` removes the double-tap zoom delay. `button` has `user-select: none`; controls that are not buttons (`.back`, `.pager-link`, `.card-links a`, demo menu items) set it one by one; body text and prose links stay selectable.
- `src/layouts/Base.astro` runs one inline script, `document.body.addEventListener('touchstart', () => {}, { passive: true })`, at the top of `<body>`. With it, `:active` matches as the finger lands. This is WebKit's behaviour, not a spec. Checked on an iPhone on 2026-11-28: a scroll that starts on a link does not light it. The listener is passive and empty, so it never delays a scroll. Its hash is in the page's CSP ([0027](0027-content-security-policy.md)).
- A link's `:active` has `transition-duration: 0s`, so its underline and colour change as the finger lands; leaving `:active` fades back over the usual 140ms. A tap is often shorter than 140ms, so a fade on the way in showed only a faint flash.
- Press feedback: `scale: 0.96` on `:active` (0.97 on the demos' text buttons); reduced motion in [0019](0019-reduced-motion-in-the-motion-layer.md).
- Icon buttons have `border: 1px solid transparent` so forced-colours mode draws their edge.
- Target sizes:
  - `.card-links a`: icon-only links with a 2.25rem hit box, above WCAG 2.5.8's 24px. Each name is in a `.sr` span, and in `title` for a mouse. The row is pulled left by 0.5rem so the first glyph lines up with the avatar.
  - `.code-copy`: at least 1.5rem (24px) through `min-inline-size` / `min-block-size`, so content can grow the target but never shrink it. Under `pointer: coarse` a `::before` gives a 44 x 44 (2.75rem) hit area round the same button, ending at the box's inner edge.
  - `.lightbox-btn` (close and zoom): 2.25rem; under `pointer: coarse` a `::before` with `inset: -0.25rem` makes each 44 x 44.
  - `.lightbox-pick` (the small copies in the lightbox): 2.5rem with a 0.375rem gap. No larger hit area, because it would overlap the next copy.
  - `.back`: under `pointer: coarse`, a `::before` gives a 44px-tall (2 x 1.375rem) hit area round its one line of text.
  - `.meta` and `.date` links (a note's time, a post's other language, "回复「…」", the replies, "写成了文章《…》"): small text in one line, each relation after a `.sep`. They get no 44px pseudo hit area: a link's neighbour is only a separator ("·" or "、") away, so the areas would overlap and a tap would land on the wrong one. One line of `--fs-small` text at line-height 1.6 is 23.8px tall, about WCAG 2.5.8's 24px, and each date link is several characters wide.
  - Demo controls follow the same rules ([0021](0021-demo-styling.md)).

## Consequences

Removing the touchstart listener makes every press state on iOS nearly invisible; making it non-passive delays scrolling. Removing the coarse-pointer pseudo-elements shrinks touch targets below 44px. Replacing `min-*-size` with fixed sizes lets content shrink the copy button below 24px.

Marked by an `ADR-0006` comment in `src/layouts/Base.astro`. Guarded by `src/style.test.ts`: "every :hover is gated by (hover: hover) and (pointer: fine)" and "every rule with :hover also defines :active".

## Where

- `src/layouts/Base.astro`: `touch` in the frontmatter and its `<script is:inline>` at the top of `<body>`
- `src/style.css`: `html`, `a, button`, `button`, `.card-links`, `.card-links a`, `.code-copy`, `.lightbox-btn`, `.back`
- `src/demos/demo.module.css`: `.Button`, `.IconButton`, `.Item`
- `src/style.test.ts`
