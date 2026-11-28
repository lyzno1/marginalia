# 0021. Demo styling: a CSS Module, Base UI's motion, accessible control sizes and a grid measured down to 320px

Status: Accepted

## Context

Post demos are built from Base UI parts and must look like the rest of the site: one type size, the site's colour tokens, no accent. Base UI popups are portalled to `<body>`, so an `.astro` scoped style cannot reach them. Demo controls must meet WCAG 2.2 and work in forced-colours mode. iOS 26+ Safari draws the page under its toolbars, which a `position: fixed` backdrop leaves uncovered. The grid's design and measurements are in `prototype/grid.md`. Body text is 17px (`--fs`). On phones the page gutter is 16px a side, the frame border 1px and `--pad` 1rem, so the stage's content box is the viewport minus 66px (254px at 320, 274px at 340, 309px at 375).

## Decision

Styles and motion:

- All demo styles are in one CSS Module (`demo.module.css`, hashed global classes), never a scoped style. It repeats the site's `@layer` statement ([0002](0002-cascade-layers-and-stacking-context.md)).
- The frame's border, radius and background come from the shared box rule `[data-demo-frame]` in `src/style.css`, not from `.Frame`.
- `.Frame` and `.Stage` are size containers (`frame`, `stage`), so cards size themselves to the stage, not the window.
- Motion follows the Base UI docs' examples: short ease-out transitions on opacity and a small scale (0.96), driven by `data-starting-style` / `data-ending-style`, growing from `--transform-origin`. Floating popups (`.MenuPopup`, `.Dialog`, `.Popover`) use `--float` so they sit visually above `--bg` and `--inline` in dark mode ([0003](0003-colour-tokens-and-contrast.md)). Reduced motion: [0019](0019-reduced-motion-in-the-motion-layer.md). Popover timings: [0022](0022-demo-behaviour.md).
- `.Backdrop` copies Base UI's own dialog demos: on the only engine with `-webkit-touch-callout` (Safari) it is `position: absolute` against the `position: relative` body, so it covers the page once scrolled; `min-height: 100dvh` covers a page shorter than the screen.

Control sizes, contrast and focus:

- Buttons, menu items and the text field use `min-block-size`, not a fixed height, so text spaced wider by the reader (WCAG 1.4.12) grows the control instead of being clipped.
- The "更多" icon button is 1.5rem (24px), WCAG 2.5.8's minimum. It is a ghost (no box until hovered or open), so a card reads as a name, not a box in a box. Its transparent border follows [0006](0006-touch-targets-and-press-states.md).
- Under `pointer: coarse` the icon button gets a 44 x 44 hit area (`::before`, 2.75rem wide, `inset-block: calc(50% - 1.375rem)`). It ends at the card's inner edge on the right (`inset-inline-end: calc(-1px - var(--card-pad-end))`) and reaches left over the name, never past the card: 44px fits the card's 46px inner height (3rem minus two 1px borders).
- The tab indicator's `--hover` background alone is 1.1:1 on the list, too faint to show the selected tab. It gets a 1px `--control-border` border ([0003](0003-colour-tokens-and-contrast.md)). Forced colours drop the background but draw this border, so the selected tab keeps a box.
- The text field's edge is what shows it is a field, so it uses `--control-border` too.
- No focus ring on popups (`.MenuPopup`, `.Dialog`, `.Popover`), which are already the visible context, or on menu items (`.Item`), whose highlight background shows focus. Forced colours drop that background, so highlighted and active items use `forced-color-adjust: none` with `Highlight` / `HighlightText`.
- Focus offsets ([0005](0005-focus-ring.md)): `.Tab` and `.IconButton` use `--focus-offset: 0px` (tabs are 2px apart; the icon button's ring sits just outside it, inside the card's padding). `.CardTrigger` on narrow stages uses 1px, so a 2px ring clears the 4px gap and the screen edge. `.Input` uses -1px, so the ring covers the 1px border: one ring instead of two.
- An empty `.Grid` keeps one card's height (`min-height: var(--card-h)`), so focus landing on it shows a ring around a visible box and the frame doesn't jump.

Grid measurements:

- A card is 1 border + 8 padding + 68 name (four 17px characters) + 4 gap + 24 button + 4 padding + 1 border = 110px. On a desktop the grid stops at 3 x 8rem + 2 gaps = 396px, centred in the stage.
- `@container stage (width < 24rem)`: three 110px cards no longer fit. The grid takes back the stage's padding except 4px (`margin-inline: calc(0.25rem - var(--pad))`), the gaps and card padding shrink, and the name sits right against the button's empty edge (the dots are inset 6px in it). A card then needs 1 + 4 + 68 + 24 + 2 + 1 = 100px.
- `@container stage (width < 17.75rem)` (below about a 350px viewport; a 274px stage at 340 and 254px at 320): even with the padding taken back, three 100px cards need 3 x 100 + 2 x 4 = 308px against 298 and 278 available. Cards with a button (`.Grid:has(> .Card)`) go two to a row, back inside the stage's padding (125px each at 320), so no name breaks. The details cards, names only, still fit three: 68px of name in a 90px card.
- `@container frame (width < 18.5rem)` (the narrowest phones, 320): the two version tabs take 262px and the frame leaves 254 inside its padding. The strips above and below the stage (`.Top`, `.Bar`) come in to 12px padding and the tabs to 8px a side, so each label stays on one line (258px in 262).
- The tab indicator moves with `translate` on the compositor rather than animating `left`. Its width still transitions, because the indicator keeps a 1px border: `scaleX` would distort the vertical edges, and `clip-path` would clip the border away.

## Consequences

Moving demo styles into scoped `.astro` styles leaves portalled popups unstyled. Removing the `@supports (-webkit-touch-callout: none)` branch leaves the area under iOS toolbars without a scrim, and `body` must stay `position: relative` ([0002](0002-cascade-layers-and-stacking-context.md)). Shrinking the control sizes, removing the indicator border or resetting the offsets breaks the WCAG criteria above or makes rings overlap their neighbours. Changing `--fs`, `--pad`, the gutter, the card padding or the button size invalidates the breakpoints: redo the arithmetic and check at 320, 340 and 375.

## Where

- `src/components/demos/demo.module.css`: the `@layer` statement, `.Frame`, `.Stage`, `.Top`, `.Bar`, `.Button`, `.Item`, `.Input`, `.IconButton` (and its `::before`), `.TabList`, `.Tab`, `.TabIndicator`, `.Grid`, `.Grid:empty`, `.Card`, `.CardName`, `.CardTrigger`, `.MenuPopup`, `.Dialog`, `.Backdrop`, `.Popover`, `.Viewport`, the `outline: none` rule, the `forced-colors` block, the `@container stage` and `@container frame` blocks
- `src/style.css`: `[data-demo-frame]`, `body`, `@layer motion`
- `prototype/grid.md`
