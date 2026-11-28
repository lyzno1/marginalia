# 0023. Popover demo: one Root per card versus one shared Root, with measured timings

Status: Accepted

## Context

The post section "换成需要锚点定位的浮层" compares two ways to write card popovers. Design: `prototype/popover.md`, `prototype/demo-count.md`, `prototype/grid.md`. Base UI's `openOnHover` ignores touch, and its default `closeDelay` is 0. Base UI's own example slides in 350ms, which needs about 230ms after the pointer stops and trails a card and a half behind the pointer. Its content slide of 64 to 73px, cut from old to new text within about 40ms with a 100ms fade, reads as a flicker.

## Decision

- Version 1: every card has its own Popover Root, so moving to another card closes one popup and opens another. Version 2: one Root on the list is opened from every card through a handle, and moving between cards moves that one popup to the new anchor.
- The whole card is the trigger: it opens on click, Enter or Space, and on hover with a mouse. Base UI adds `aria-haspopup` and `aria-expanded`; the trigger is named by its visible text.
- `closeDelay: 100` bridges the 6px gap between adjacent cards.
- The popup sits under the card (`side="bottom"`, `sideOffset={8}`), centred on it, so moving one card over moves it one column. `item` is undefined only while a shared Root has no payload yet.
- Three cards, as in the delete demo, so from the middle one the popup can slide left or right. The details are two, three and one lines long, so the popup visibly grows and shrinks.
- Timings are measured, not picked:
  - Open 150ms: opacity and a small scale from the trigger, as the menu and dialogs.
  - Close 100ms, faster than opening.
  - Slide 200ms on the positioner's `top` / `left` and the popup's `width` / `height`, so the popup lands about 130ms after the pointer stops.
  - The content crossfade only hints at direction: it slides 0.75rem (12px, about 30% of Base UI's), the new text fades in over the whole 200ms and the old fades out in 120ms, with plain `ease`, so they never sit at half opacity together, and a 2px blur on both blends the overlap (Emil Kowalski's crossfade).
- Keyboard: Enter or Space opens and Esc closes with `data-instant`, no animation. Base UI also sets `data-instant="trigger-change"` on the viewport once a move ends, and, under reduced motion (nothing on the positioner to wait for), in the same frame the swap starts. That value must not skip the fade, so only other `data-instant` values turn off the viewport's transitions.
- Reduced motion: [0019](0019-reduced-motion-in-the-motion-layer.md).

## Consequences

Setting `closeDelay` to 0 makes the popup close and reopen while crossing the gap. Using a plain `[data-instant]` selector on the viewport kills the crossfade on every trigger change. Lengthening the slide toward 350ms brings back the lag behind the pointer.

## Where

- `src/components/demos/PopoverDemo.tsx`: `triggerProps`, `DetailPortal`, `PerCardList`, `SharedList`, `ITEMS`
- `src/components/demos/demo.module.css`: `.Positioner`, `.Popover`, `.Viewport` rules, `.Detail`
- `prototype/popover.md`, `prototype/demo-count.md`
