# 0022. Demo frame, version tabs, and the delete demo's focus handling

Status: Accepted

## Context

Several post demos show the same thing written two ways, and need a consistent shell and keyboard path. The delete demo ("删一张试试") shows where focus goes when a card is deleted: in one version the dialogs live inside each card and die with it; in the other one Root per dialog lives on the list and cards open it through a handle. Layout: `prototype/grid.md`.

## Decision

- `Frame` lays things out only, with no behaviour, after the Base UI docs' demos: `top` (controls that change what the stage shows, such as tabs) above the stage so they are read first, then the stage, then an optional `bar` (status and secondary actions) below.
- `VersionTabs` renders a Base UI `Tabs.List` labelled "写法" and must sit inside a `Tabs.Root` whose panels hold the versions. The two versions are two views of the same content, so they are tabs with the content as their panel.
- Each `Tabs.Panel` has `tabIndex={-1}`: it always holds focusable content, so Tab goes from the tabs straight to the first control (WAI-ARIA APG).
- Switching version or pressing "重来" bumps a `round` key, so both lists remount with fresh components and nothing carries over between versions.
- Three cards, the fewest that show every place focus can go after a delete: the card on the right (delete the middle one), the card on the left (delete the last one), the list (delete them all).
- The menu opens with `align="end"`, lining up with the button at the card's right edge.
- The edit dialog's "完成" is `Dialog.Close type="submit"` inside a `<form>`. Dialog.Close renders a native `<button>`, so Enter in the input clicks it by implicit submission and closes the dialog without a callback prop; `onSubmit` only prevents navigation. A real form with validation or an async save would close in `onSubmit` instead.
- Inline version: on confirm the data refreshes and the card, with its dialog, is gone at once (the behaviour being demonstrated).
- Handle version: `finalFocus` returns `true` (Base UI's default, back to "更多") when cancelled; after a delete it focuses the next card's "更多" (right, else left), or the list (`tabIndex={-1}`) when nothing is left.
- `useFocusLabel`, used only by the delete demo's status line, reports the `data-focus-label` of the focused element.
  - `focusout` fires before focus lands anywhere, so it reads again in a `setTimeout(0)`.
  - A click elsewhere on the page also drops focus to body. That is not the demo's doing, so a `pointerdown` outside the demo and its popups (`[data-demo-popup]`) clears the label.
  - An element removed while focused does not fire `focusout` in every browser, so a `MutationObserver` on `body` triggers a re-read.

## Consequences

Removing `tabIndex={-1}` on panels adds an extra Tab stop per demo. Removing the `MutationObserver` leaves the status line stale after a delete in some browsers. Replacing `type="submit"` with a plain close loses Enter-to-close.

## Where

- `src/components/demos/Frame.tsx`: `Frame`
- `src/components/demos/VersionTabs.tsx`: `VersionTabs`
- `src/components/demos/DeleteDemo.tsx`: `DeleteDemo`, `ITEMS`, `MoreMenu`, `EditPopup`, `DeletePopup`, `InlineList`, `InlineCard`, `HandleList`
- `src/components/demos/useFocusLabel.ts`: `useFocusLabel`
- `prototype/grid.md`
