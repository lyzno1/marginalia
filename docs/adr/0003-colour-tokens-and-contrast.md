# 0003. Warm-grey OKLCH colour tokens with measured contrast

Status: Accepted

## Context

With no accent colour (README.md, 设计), all colours outside code are one family of warm greys and must work in light and dark, and with increased contrast, while meeting WCAG 1.4.3 (text 4.5:1) and 1.4.11 (non-text 3:1).

## Decision

- Every colour token is `light-dark(light, dark)`, chosen by `color-scheme: light dark` on `:root`.
- Tokens are written in OKLCH with one hue, `--hue: 85`. Lightness reads straight across the steps, chroma stays near zero, and a new step is a new L.
- `--bg` is `#fbfaf8` light and `#161615` dark; its hex copy for what CSS cannot reach is `pageColor` ([0009](0009-content-files-dates-and-site-data.md)).
- `--tx-2` and `--tx-3` both reach 4.5:1 on `--bg`, `--inline` and `--hover`. In light they are nearly the same grey, so small type, not colour, sets meta lines apart. Measured on `--bg` / `--inline` / `--hover`:
  - `--tx-3`: light 5.2 / 4.8 / 4.6, dark 5.3 / 5.0 / 4.6 : 1
  - `--tx-2`: light 5.3 / 5.0 / 4.7, dark 6.9 / 6.5 / 6.0 : 1
- `--tx-faint` is never used for text: only underlines, the line joining a note page's or a post's source list, and icons beside a label.
- `--hover` uses chroma 0.0074, not 0.007. At 0.007 the red channel lands on a rounding edge and draws as `#eeece7`.
- `--float` is the surface for floating layers (menus, dialogs, popovers): identical to `--bg` in light, and lifted one step above `--inline` (L=24.5%) in dark so popups read as raised over the page and code frames. Text on it: `--tx` / `--tx-2` / `--tx-3` light 16.0 / 5.3 / 5.2, dark 13.6 / 6.2 / 4.8 : 1. In dark `--hover` is only 1.03:1 on `--float`, so a state drawn straight on a floating layer cannot use it (menu items: [0021](0021-demo-styling.md)). A control with its own fill and border, such as a dialog's `.Button`, is unaffected: its states step from its own `--inline` fill.
- `--code-mark`, the band behind a highlighted code line, is one step past `--hover`.
- `--scrollbar-thumb` is `--tx-2`: 5.3:1 on `--bg` in light, 6.9:1 in dark; on `--inline` 5.0 / 6.5 : 1. WCAG 1.4.11 asks 3:1.
- `--control-border` exists because `--line`, a box's edge, is only 1.1 to 1.3:1. WCAG 1.4.11 asks 3:1 of the boundary that shows where a control is (a demo's text field). On `--bg` / `--inline` / `--hover` / `--float`: light 3.6 / 3.4 / 3.2 / 3.6, dark 3.6 / 3.4 / 3.1 / 3.2 : 1. Dark sits at L=54% so it clears 3:1 on every surface with room on `--hover` (3.11; at 53% that drops to 2.98, below 3:1).
- `@media (prefers-contrast: more)` only steps up the faint accents:
  - `--line` reaches 3:1 on `--bg` (light 3.5, dark 3.3; on `--inline` 3.2 / 3.1).
  - `--tx-faint` reaches 4.5:1 (light 4.9, dark 4.8; on `--inline` 4.5 / 4.5).
  - `--control-border` becomes `--tx-2`, so it stays stronger than a box edge.
- `::selection` is `--tx-faint` mixed 40% with transparent. It stays in the grey family instead of the system blue, is still plain to see, and, being translucent, reads the same over `--bg`, `--inline` and a highlighted code line. Selected text keeps its own colour.
- `--float-shadow`: `light-dark()` takes colours, not shadow lists, so it is applied to each shadow's colour. In dark the small first shadow is transparent, leaving the one wide shadow. Floating layers use the border plus this shadow.
- `--scrim` (behind a dialog) and `--scrim-photo` (behind an opened photo: 0.76 light, 0.88 dark, so bright dark-mode text behind the photo does not bleed through) both depend on the scheme. `--on-scrim` is the light page colour in either scheme; its use is in [0018](0018-note-photos-and-lightbox.md).

## Consequences

Changing any L value means measuring the ratios above again. Using `--line` for a control's edge or `--tx-faint` for text fails WCAG.

Guarded by `src/style.test.ts`: "colour guards".

## Where

- `src/style.css`: `:root` in `@layer base` (colour tokens, `color-scheme`, `@media (prefers-contrast: more)`), `::selection`
