# 0022. Demo behaviour: the shared frame and the three demos

Status: Accepted

Styling and sizes are in [0021](0021-demo-styling.md); reduced motion in [0019](0019-reduced-motion-in-the-motion-layer.md).

## Shared

- `Frame` only lays out: controls that change the stage (`top`) above it, so they are read first, and status (`bar`) below.
- The two versions of a demo are two views of one thing, so they are Base UI tabs (`VersionTabs`, labelled "写法") over one panel. `Tabs.List` sets `activateOnFocus`: switching is synchronous and local across two views, so arrow keys swap immediately instead of requiring an extra Enter/Space (WAI-ARIA APG). Each `Tabs.Panel` has `tabIndex={-1}`: it always holds focusable content, so Tab goes from the tabs straight to the first control (WAI-ARIA APG). Removing it adds a Tab stop.
- Three cards in every card demo: the fewest that show each direction (focus can go right, left or to the list; a popup can slide either way from the middle).

## Delete demo (`DeleteDemo.tsx`)

- Switching version or "重来" bumps a `round` key, so the lists remount and nothing carries over.
- The edit dialog's "完成" is `Dialog.Close type="submit"` in a `<form>`: Enter in the input clicks it by implicit submission, with no callback; `onSubmit` only prevents navigation. A plain close loses Enter.
- The delete dialog opens with focus on "删除" (`initialFocus`), not Base UI's default "取消": the demo is run over and over, so Enter, Enter deletes a card without moving off the keyboard. On a real page, with a delete that cannot be undone, focus would start on "取消".
- Handle version: `finalFocus` keeps Base UI's default (back to "更多") on cancel; after a delete it focuses the next card's "更多" (right, else left), or the list (`tabIndex={-1}`) when none is left. The inline version deliberately loses focus: that is what it demonstrates.
- `useFocusLabel` reads `data-focus-label` again in a `setTimeout(0)`, because `focusout` fires before focus lands; clears on a `pointerdown` outside the demo and its popups (`[data-demo-popup]`), since that drop isn't the demo's doing; and re-reads from a `MutationObserver` on `body`, because a focused element that is removed doesn't fire `focusout` in every browser (without it the status goes stale after a delete).

## Popover demo (`PopoverDemo.tsx`, `.Positioner`, `.Popover`, `.Viewport`)

- Version 1 has a Root per card, so moving cards closes one popup and opens another; version 2 has one Root opened from every card through a handle, so the popup moves.
- The whole card is the trigger (click, Enter, Space, and hover with a mouse; Base UI's `openOnHover` ignores touch). `closeDelay: 100`, against Base UI's 0, bridges the 6px gap between cards; at 0 the popup closes and reopens while crossing it.
- Under the card, centred (`side="bottom"`, `sideOffset={8}`), so one card over is one column over. The details are two, three and one lines, so the size change shows.
- Timings, measured: open 150ms, close 100ms; slide 200ms on the positioner and popup size, landing about 130ms after the pointer stops (Base UI's 350ms needs about 230ms and trails a card and a half behind). The content crossfade slides 0.75rem (12px), not Base UI's 30% (64 to 73px, swapped within about 40ms under a 100ms fade, which reads as a flicker); new text fades in over 200ms and old out over 120ms with plain `ease`, so they never sit at half opacity together, with a 2px blur on both.
- Keyboard opens and Esc closes with `data-instant`, unanimated. Base UI also sets `data-instant="trigger-change"` on the viewport once a move ends (and, under reduced motion, as the swap starts), so only other `data-instant` values turn the viewport's transitions off; a bare `[data-instant]` kills every crossfade.

## Navigation demo (`NavigationDemo.tsx`, `.Console*`, `.SkeletonBar`)

- Models Next.js `loading.tsx`: navigation runs in `startTransition`, and the versions differ only in the Suspense boundary. "loading.tsx" keys it by route, so each navigation mounts a new boundary and React shows its fallback; "页面里的 Suspense" keeps one boundary, so the transition holds the old page.
- `DELAY` is 100ms, well under React's 300ms fallback throttle, so the keyed version visibly holds its skeleton about three times longer than the data takes. Above 300ms the skeleton would be justified and the point is lost.
- The request is made in the click handler, never during render (which would refetch every render). The first page uses `settled()`, a promise already marked fulfilled, which `use` reads without suspending.
- The status is the measured time from the click to the new page's commit (about 305ms against 104ms): the skeleton is gone too fast to judge by eye. `PageView` reports it from a layout effect, which does not run while it is suspended, so the number changes in the same frame as the page. It stays until the next page arrives and clears when the version changes.
- The skeleton draws a page's two lines as grey bars, so swapping moves nothing below.
- On a narrow stage the menu column is at least 4.75rem and grows to its longest label: "Knowledge" in English is wider and ran over the page box.

## Where

- `src/demos/Frame.tsx`: `Frame`
- `src/demos/VersionTabs.tsx`: `VersionTabs`
- `src/demos/DeleteDemo.tsx`: `DeleteDemo`, `COPY`, `CopyContext`, `MoreMenu`, `EditPopup`, `DeletePopup`, `InlineList`, `InlineCard`, `HandleList`
- `src/demos/useFocusLabel.ts`: `useFocusLabel`
- `src/demos/PopoverDemo.tsx`: `triggerProps`, `DetailPortal`, `PerCardList`, `SharedList`, `COPY`
- `src/demos/NavigationDemo.tsx`: `COPY`, `DELAY`, `settled`, `request`, `NavigationDemo`, `PageView`, `Skeleton`
- `src/demos/demo.module.css`: `.Positioner`, `.Popover`, `.Viewport` rules, `.Detail`, `.Console*`, `.SkeletonBar`
