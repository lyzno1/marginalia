# 0021. Demo styling: a CSS Module, Base UI's motion, accessible control sizes and a grid measured down to 320px

Status: Accepted

## Context

Post demos are built from Base UI parts and must look like the rest of the site: one type size, the site's colour tokens, no accent. Base UI popups are portalled to `<body>`, so an `.astro` scoped style cannot reach them. Demo controls must meet WCAG 2.2 and work in forced-colours mode. iOS 26+ Safari draws the page under its toolbars, which a `position: fixed` backdrop leaves uncovered. The grid's design and measurements are in `prototype/grid.md`. Body text is 17px (`--fs`). On phones the page gutter is 16px a side, the frame border 1px and `--pad` 1rem, so the stage's content box is the viewport minus 66px (254px at 320, 274px at 340, 309px at 375).

## Decision

Styles and motion:

- All demo styles are in one CSS Module (`demo.module.css`, hashed global classes), never a scoped style. It repeats the site's `@layer` statement ([0002](0002-cascade-layers-and-stacking-context.md)).
- `Base.astro` imports it after `style.css`, so every page links it and a post with a demo waits on no stylesheet the home page did not load ([0020](0020-cross-document-view-transitions-and-prerendering.md)).
- The frame's border, radius and background come from the shared box rule `[data-demo-frame]` in `src/style.css`, not from `.Frame`.
- `.Frame` and `.Stage` are size containers (`frame`, `stage`), so cards size themselves to the stage, not the window.
- Motion follows the Base UI docs' examples: short ease-out transitions on opacity and a small scale (0.96), driven by `data-starting-style` / `data-ending-style`, growing from `--transform-origin`. Floating popups (`.MenuPopup`, `.Dialog`, `.Popover`) use `--float` so they sit visually above `--bg` and `--inline` in dark mode ([0003](0003-colour-tokens-and-contrast.md)). Reduced motion: [0019](0019-reduced-motion-in-the-motion-layer.md). Popover timings: [0022](0022-demo-behaviour.md).
- `.Backdrop` copies Base UI's own dialog demos: on the only engine with `-webkit-touch-callout` (Safari) it is `position: absolute` against the `position: relative` body, so it covers the page once scrolled; `min-height: 100dvh` covers a page shorter than the screen.

Control sizes, contrast and focus:

- Buttons, menu items and the text field use `min-block-size`, not a fixed height, so text spaced wider by the reader (WCAG 1.4.12) grows the control instead of being clipped.
- The "更多" icon button is 1.5rem (24px), WCAG 2.5.8's minimum. It is a ghost (no box until hovered or open), so a card reads as a name, not a box in a box. Its transparent border follows [0006](0006-touch-targets-and-press-states.md).
- Under `pointer: coarse` the icon button gets a 44 x 44 hit area (`::before`, 2.75rem wide, `inset-block: calc(50% - 1.375rem)`). It ends at the card's inner edge on the right (`inset-inline-end: calc(-1px - var(--card-pad-end))`) and reaches left over the name, never past the card: 44px fits the card's 46px inner height (3rem minus two 1px borders).
- The version tabs sit directly in `.Top` with no enclosing pill track; `.TabIndicator` is a 2px bottom border in `--tx` sitting on `.Top`'s divider (`bottom: -1px`). A boxed pill needed a 3:1 border all round for WCAG 1.4.11, which collided visually with the monochrome focus ring and sat heavier than its own track; an underline clears 14:1 on `--inline`, stays geometrically distinct from a focus ring, and keeps drawing in forced-colours mode because it is a border, not a background.
- The text field's edge is what shows it is a field, so it uses `--control-border` ([0003](0003-colour-tokens-and-contrast.md)).
- No focus ring on popups (`.MenuPopup`, `.Dialog`, `.Popover`), which are already the visible context, or on menu items (`.Item`), whose `[data-highlighted]` fill is the only focus indicator. Base UI sets that one attribute for both pointer hover and arrow keys, so there is one state and one indicator, held to WCAG 1.4.11 (3:1 against `--float`). A soft `--hover` fill was 1.13:1 light and 1.03:1 dark there, invisible in dark (2.4.7). `.Item:is([data-highlighted], :active)` inverts to `--tx` with `--bg` text, the same ink fill as `.Primary`: 16.0:1 light, 13.6:1 dark against `--float`, text 16.0 / 15.2 : 1. `:active` adds `0.86` opacity, like `.Primary`, except in forced colours, where it would dim `Highlight`. The fill is loud on purpose: it exists only while a menu is open, on one item. The tab underline is always on screen and stays quiet. Forced colours drop that fill, so highlighted/active items and `.ConsoleLink[aria-current='page']` use `forced-color-adjust: none` with `Highlight` / `HighlightText`.
- Focus offsets ([0005](0005-focus-ring.md)): `.Tab` keeps the default 2px offset inside its 6px vertical margin (2px clear of `.Frame`'s clipped top edge and 1px clear of the underline), and under `pointer: coarse` its `::before` extends the touch target to ~44px tall without overlapping the adjacent tab. `.IconButton` uses `--focus-offset: 0px`, so its ring sits just outside it inside the card's padding. `.CardTrigger` on narrow stages uses 1px, so a 2px ring clears the 4px gap and the screen edge. `.Input` uses -1px, so the ring covers the 1px border: one ring instead of two.
- An empty `.Grid` keeps one card's height (`min-height: var(--card-h)`), so focus landing on it shows a ring around a visible box and the frame doesn't jump.

Grid measurements:

- A card is 1 border + 8 padding + 68 name (four 17px characters) + 4 gap + 24 button + 4 padding + 1 border = 110px. On a desktop the grid stops at 3 x 8rem + 2 gaps = 396px, centred in the stage.
- `@container stage (width < 24rem)`: three 110px cards no longer fit. The grid takes back the stage's padding except 4px (`margin-inline: calc(0.25rem - var(--pad))`), the gaps and card padding shrink, and the name sits right against the button's empty edge (the dots are inset 6px in it). A card then needs 1 + 4 + 68 + 24 + 2 + 1 = 100px.
- `@container stage (width < 17.75rem)` (below about a 350px viewport; a 274px stage at 340 and 254px at 320): even with the padding taken back, three 100px cards need 3 x 100 + 2 x 4 = 308px against 298 and 278 available. Cards with a button (`.Grid:has(> .Card)`) go two to a row, back inside the stage's padding (125px each at 320), so no name breaks. The details cards, names only, still fit three: 68px of name in a 90px card.
- `@container frame (width < 18.5rem)` (the narrowest phones, 320): the frame leaves 254px inside `--pad` (16px each side); shrinking `.TabList`'s gap from 1.25rem to 0.875rem (14px) keeps the widest pair (~225px of labels) on one line (~239px in 254px) without pulling `.Top` out of alignment with `.Stage` and `.Bar`.
- `.TabIndicator` spans `.TabList` and slides by transitioning `clip-path: inset(0 var(--active-tab-right) 0 var(--active-tab-left))` on the compositor, with no `width` layout transition. Because it is a bottom border only, clipping the sides leaves the active segment intact; under reduced motion `@layer motion` drops `clip-path` from `transition-property` ([0019](0019-reduced-motion-in-the-motion-layer.md)).

## Consequences

Moving demo styles into scoped `.astro` styles leaves portalled popups unstyled. Removing the `@supports (-webkit-touch-callout: none)` branch leaves the area under iOS toolbars without a scrim, and `body` must stay `position: relative` ([0002](0002-cascade-layers-and-stacking-context.md)). Shrinking the control sizes, switching the tab indicator from a border to a background (lost in forced colours), or resetting the offsets breaks the WCAG criteria above or clips/overlaps focus rings. Changing `--fs`, `--pad`, the gutter, the card padding or the button size invalidates the breakpoints: redo the arithmetic and check at 320, 340 and 375.

Guarded by `src/style.test.ts`: "highlighted menu item clears 3:1 on popup (WCAG 1.4.11) and 4.5:1 text (WCAG 1.4.3)".

## Where

- `src/components/demos/demo.module.css`: the `@layer` statement, `.Frame`, `.Stage`, `.Top`, `.Bar`, `.Button`, `.Item`, `.Input`, `.IconButton` (and its `::before`), `.TabList`, `.Tab`, `.TabIndicator`, `.Grid`, `.Grid:empty`, `.Card`, `.CardName`, `.CardTrigger`, `.MenuPopup`, `.Dialog`, `.Backdrop`, `.Popover`, `.Viewport`, the `outline: none` rule, the `forced-colors` block, the `@container stage` and `@container frame` blocks
- `src/style.css`: `[data-demo-frame]`, `body`, `@layer motion`
- `src/layouts/Base.astro`: the `demo.module.css` import
- `prototype/grid.md`
