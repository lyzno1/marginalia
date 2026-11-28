# 0002. Cascade layers order the CSS, and the page is its own stacking context

Status: Accepted

## Context

Rules from the reset, the base page, components, demos and motion all touch the same elements. Winning by selector weight or `!important` turns every new rule into a fight with the old ones. Base UI portals popups to `<body>`, outside the page. Astro injects `astro-island { display: contents }`, unlayered, into every page that has an island.

## Decision

- `src/style.css` starts with `@layer reset, base, components, motion;`, lowest first. A later layer beats an earlier one whatever the selectors, so no rule needs `!important` or an extra selector.
  - reset: the browser's defaults removed.
  - base: tokens, the page, links and the focus ring.
  - components: everything else, including the demos.
  - motion: page transitions and reduced motion, which must beat every component ([0019](0019-reduced-motion-in-the-motion-layer.md)).
- `src/components/demos/demo.module.css` repeats the same `@layer` statement. The first `@layer` statement the browser reads fixes the order, so it holds whichever sheet loads first.
- A photo's `<button>` (`.gallery button`) is reset with `all: unset` in the reset layer, below base, so the base focus ring still applies to it. Its look is then set in components.
- `:where(a:focus-visible) { border-radius }` sits in base, below components, so any component class that sets a radius wins.
- `.page` has `isolation: isolate`, as Base UI's quick start asks of the app root. Popups portalled to `<body>` sit outside it and so always above the page, whatever z-index a page element has.
- `body` is `position: relative`, also from Base UI's quick start, so a dialog backdrop that is `position: absolute` (used on iOS 26+ Safari, [0021](0021-demo-styling.md)) covers the whole page after scrolling.
- Unlayered CSS beats every layer. Two things stay outside the layers:
  - `@view-transition`, an at-rule, not a style.
  - `.prose > astro-island { display: block }`. Astro's own `display: contents` rule is unlayered and would beat any layered rule; outside the layers this rule wins on specificity. An island is inline by default, and a demo should be a block like a code block.
- The scroll-fade `@property` registrations are also at the top level; see [0014](0014-sideways-scrollers-fades-and-tab-stops.md).

## Consequences

Adding a layer, or moving a rule between layers, changes who wins without any selector change. Moving the gallery button reset out of the reset layer hides its focus ring. Putting the `astro-island` rule in a layer makes demos inline again. Removing `isolation` lets page z-indexes cover popups. Dropping the layer statement from the demo module can reorder the layers when the module loads first, and then the reduced-motion rule no longer wins.

Guarded by `src/style.test.ts`: "no transition: all or !important".

## Where

- `src/style.css`: the `@layer` statement, `@layer reset` (`.gallery button`), `body`, `:where(a:focus-visible)`, `.page`, `.prose > astro-island`, `@view-transition`
- `src/components/demos/demo.module.css`: the `@layer` statement
