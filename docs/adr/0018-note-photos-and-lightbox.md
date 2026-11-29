# 0018. Note photos: cropped thumbnails, explicit sizes, and one native dialog lightbox that fades

Status: Accepted

## Context

A note can carry any number of photos, often screenshots. Thumbnails sit in a grid (`.gallery`); clicking one opens a large copy in `<dialog class="lightbox" id="lightbox">`, defined once in `src/layouts/Base.astro`. The lightbox must fade in and out on every browser, keep working under reduced motion, stay clear of a phone's notch and browser bars, and not scroll the page behind it. Browser support differs:

- The fade-out needs the `overlay` property and a `display` transition (`allow-discrete`). Only Chrome has both.
- Not every browser has invoker commands (`commandForElement`).
- Safari has no `closedby` on `<dialog>`.
- Switching photos while an uncached large copy decodes would flash the previous image.
- An `img` without a set size takes the size of whatever it shows. Showing the thumbnail first made the frame start small and jump when the large copy arrived, and change shape too, because the thumbnail is cropped.
- At webp's default quality (80) a screenshot's small text rings and its thin lines fade.

## Decision

Images:

- `IMAGE_QUALITY` is 90, for thumbnails and the large copy alike, which keeps small text and thin lines clean on a 2x screen.
- `fullImage` makes the large copy `min(original width, 1920)` wide: 1920px covers the 60rem lightbox on a 2x screen, and a smaller original keeps its own width (never upscaled).
- Thumbnails are cut to the box they fill: 4:3 (1080 x 810) for one image, square (1080 x 1080) for more, so the file holds only what shows. `widths` 240 to 1080 cover these boxes at 1x to 3x.
- `sizes` is that box's width, derived from the same CSS rules: the column is 100vw minus 1rem gutters on a phone (1.5rem from 40rem) and 680px (42.5rem) at most; one image is at most 22rem, two or four share at most 28rem, three share the column, with 0.375rem gaps.
- Thumbnails use `height: auto`, so the box's `aspect-ratio` wins over the img's `height` attribute, which exists only to reserve space before load. Hover grows the photo to 1.025.

Opening:

- Each thumbnail is a button with `command="show-modal" commandfor="lightbox"`, so it opens the dialog with no script of its own. `data-full` holds the large copy's address, `data-width` and `data-height` its size.
- The button's accessible name replaces the photo's alt, so it carries the alt: "看大图：…". The lightbox copies the alt to the large photo.
- `show()` loads the large copy only when the dialog opens. It sets `--w` and `--h` on the large photo first, so its frame has the final size and shape before a byte arrives: `width: min(var(--w) * 1px, var(--photo-w), var(--photo-max) * var(--w) / var(--h))` with `aspect-ratio: var(--w) / var(--h)`. The three terms are the copy's own width (never upscaled), the widest the lightbox may be, and the width at which it reaches the tallest it may be.
- The thumbnail is not shown as a stand-in: it is cropped, so inside the full frame it would be the wrong picture and would jump when the large copy arrives. Until the copy is decoded the dialog has `data-loading`: the frame shows as an 8% `--on-scrim` tint and the photo is at opacity 0, which also hides the previous photo while the next one loads. After `decode()` the attribute goes and the photo fades in over 200ms. A cached copy is `complete` at once and shows with no tint. A counter makes the latest photo win.
- Without invoker commands, one delegated click listener does what the browser would for the two commands. No polyfill: it is not worth a dependency for two commands.

Closing:

- `<dialog closedby="any">`: a backdrop click closes it, as Esc and the back gesture do. The `cancel` handler routes Esc, the back gesture and a backdrop click through the same fade. Clicking the photo also closes it (`cursor: zoom-out`).
- Without `closedby` (Safari), the dialog closes when both the press and the release are outside it, so a drag that only ends on the backdrop does not close it. "Outside" is tested by the pointer's position against the dialog's rect, not by the event target, because the dialog is also the target of its own gaps.
- The close button (`.lightbox-close`) has `autofocus`, so a keyboard has a visible way out. It is fixed in the window's top-right corner, as photo viewers do, so it is in one place whatever the photo's size and never covers it. It is fixed but inside the dialog, so it stays in the top layer and focus stays in the dialog. It is a ghost icon button like the card's links, with a 1.25rem icon, placed past the safe-area insets; its size and touch area are in [0006](0006-touch-targets-and-press-states.md). On the scrim it uses `--on-scrim` ([0003](0003-colour-tokens-and-contrast.md)): 10.6:1 over the light page under the scrim and 19.8:1 over the dark one. Its focus ring also uses `--on-scrim`, because `--tx-2` is 2.0:1 over the light one and WCAG asks 3:1 ([0005](0005-focus-ring.md)).

Fade:

- Known gap, accepted: iOS 26 and later Safari clips `position: fixed` boxes to the area between its translucent bars, and `::backdrop` is always fixed, so the strips under the status bar and the toolbar stay undimmed ([WebKit bug 300965](https://bugs.webkit.org/show_bug.cgi?id=300965); seen on iOS 27). Base UI's dialogs avoid it with a backdrop that is `position: absolute` against the body (the demos do this, [0021](0021-demo-styling.md)), which a top-layer `::backdrop` cannot be. Drawing the scrim elsewhere (on `body::after`, then the canvas as well) was tried and reverted: the native backdrop is kept until WebKit fixes it.
- The dialog and its `::backdrop` fade together, opacity only, so the fade stays under reduced motion ([0019](0019-reduced-motion-in-the-motion-layer.md)). `display` and `overlay` are transitioned with `transition-behavior: allow-discrete`, so in Chrome the closing dialog stays shown in the top layer until its fade ends. It is written as its own `transition-behavior` declaration, for the reason in [0019](0019-reduced-motion-in-the-motion-layer.md).
- Elsewhere the script fades it before closing. `fadesOut()` probes once whether `display` can transition: a probe element gets an inline `transition: display 1s allow-discrete; display: block`, a forced style pass (`getComputedStyle`) so the next change can transition, then `display: none`; if it still computes `block`, display transitions work. An inline style already beats every normal author rule, and the site's CSS has no `!important`, so the probe needs none. Together with `CSS.supports('overlay', 'auto')` this decides the path. Where it is false, `close()` sets `data-closing`, which removes the open state so the fade runs while the dialog is still open, waits for the animations (at most 2000ms), and only then calls `dialog.close()`. If the attribute was removed meanwhile, the dialog was already closed and nothing more happens.
- Timing: plain `ease`, not `--ease`. The whole window darkens, and `--ease`'s steep start did most of the fade in the first two frames, so on a phone it read as a cut (WebKit, measured: opacity 0.53 one frame into a 140ms exit). Exit 200ms, enter 250ms; the exit is faster than the entry.
- The scale (0.97 to 1) is on the `img`, not the `<dialog>`: a transform on the dialog would trap the fixed close button inside the photo's box. Reduced motion drops the scale, leaving a plain fade. A 1px inset outline in 8% white keeps a dark screenshot's edge visible on the scrim. No shadow: on a 76 to 88% black scrim it would not show.

Size and scrolling:

- `--photo-max: calc(100dvh - 2 * (var(--gutter) + 2.25rem + 0.5rem))`: the button's height plus its gap and the page edge, above and below, so even a tall centred photo ends below the close button. `dvh` is the visible height with a phone's browser bars.
- Width, `--photo-w`: `min(100vw - 2 * max(4vw, safe-area-inset-left, safe-area-inset-right), 60rem)`: 4vw each side, or more beside a notch in landscape (`viewport-fit=cover` lets the page reach under it); the same on both sides so the photo stays centred.
- `overscroll-behavior: contain` on the dialog, and on the backdrop together with `overflow: hidden`, which makes it a scroll container so the property applies. Safari does not yet honour `overscroll-behavior` on a box that cannot scroll, so there the page still moves. This is not worked around with `overflow: hidden` on `<html>`, which shifts the layout and the scroll position (modern-web-guidance: prevent-page-scroll-under-modal-dialog).

## Consequences

Any change to the gallery CSS (gutters, column width, maximum widths, gap) must be mirrored in `sizes`, or browsers fetch the wrong width; changing the crop ratios needs matching CSS aspect ratios. Lowering the quality brings back ringing on screenshots; widening the lightbox beyond 60rem needs a larger cap. Removing the probe or the `data-closing` path makes the dialog vanish without a fade outside Chrome. Dropping `--w` / `--h` or the `width` rule brings back the frame that grows when the large copy arrives. Moving the scale to the dialog breaks the close button's fixed position. Using `event.target` instead of the rect test closes the dialog on clicks in its own padding in Safari.

Guarded by `src/style.test.ts`: "the lightbox fades with plain ease" and "nothing locks page scrolling behind the lightbox".

## Where

- `src/components/NoteExtras.astro`: `width`, `height`, `sizes`, the gallery button and its `data-full` / `data-width` / `data-height`
- `src/lib/content.ts`: `IMAGE_QUALITY`, `imageItem`, `fullImage`
- `src/layouts/Base.astro`: `<dialog id="lightbox">` and the first `<script>` (`show`, `fadesOut`, `close`, the `command` / `cancel` / `click` listeners, the invoker-command and `closedby` fallbacks)
- `src/style.css`: `.gallery`, `.gallery button`, `.gallery img`, `dialog.lightbox`, `dialog.lightbox::backdrop`, `dialog.lightbox[open]:where(:not([data-closing]))`, `dialog.lightbox img`, `dialog.lightbox[data-loading]`, `.lightbox-close`, `:root` `--scrim-photo` / `--on-scrim`
- `src/pages/rss.xml.ts`
