# 0018. Note photos: R2 WebP ladder, Live Photos, and one native dialog lightbox

Status: Accepted

## Context

A note can carry any number of photos, screenshots or Live Photos. Keeping originals in Git would bloat the repo and force Astro to re-encode every image on every build (without preserving wide-gamut Display P3 profiles cleanly or handling Live Photo video tracks). Thumbnails sit in a grid (`.gallery`); clicking one opens a large copy in `<dialog class="lightbox" id="lightbox">`, rendered once by `src/layouts/Lightbox.astro` inside `src/layouts/Base.astro`. The lightbox must fade in and out on every browser, step through multi-photo notes, let a reader zoom into downscaled or tall screenshots, play Live Photos smoothly without black flashes or idle video downloads, keep working under reduced motion, stay clear of a phone's notch and browser bars, and not scroll the page behind it. Browser support differs:

- The fade-out needs the `overlay` property and a `display` transition (`allow-discrete`). Only Chrome has both.
- Not every browser has invoker commands (`commandForElement`).
- Switching photos while an uncached large copy decodes would flash the previous image.
- An `img` without a set size takes the size of whatever it shows. Showing the thumbnail first made the frame start small and jump when the large copy arrived, and change shape too when the thumbnail was cropped.
- At webp's default quality (80) a screenshot's small text rings and its thin lines fade.

## Decision

Images and R2 media pipeline:

- Note media lives in the Cloudflare R2 bucket `marginalia-media`, served at `https://media.yyh.moe` under content-addressed keys (`<prefix>/<slug>-<sha256[:8]>`) with `Cache-Control: public, max-age=31536000, immutable` ([0025](0025-single-address-hosting.md)). `src/media.ts` owns all URL, `srcset` and OG cache-path helpers.
- `scripts/media.ts` (`vp run media -- <photo...> [options]`) prepares and uploads assets via Wrangler R2 `--remote`, and pre-warms `node_modules/.cache/marginalia-og/` ([0012](0012-icons-from-avatar.md)):
  - Stills are baked for orientation (`.rotate()`), preserve Display P3 ICC profiles (`.keepIccProfile()`), strip EXIF/XMP/IPTC/GPS (refusing upload if any remains; HEIC/HEIF falls back to `magick` on `[0]` or `sips`), and encode at `MEDIA_QUALITY = 90` into `full.webp` (width capped at 2400px, never upscaled) plus every width in `[240, 360, 480, 720, 1080]` smaller than `w`.
  - When a Live Photo video is present (sibling `.mov`/`.mp4` or `--live`), `ffmpeg` transcodes `live.mp4` (H.264 High 4.1, `yuv420p`, longest edge ≤ 1440 with even dimensions, metadata and chapters stripped, AAC 96k, `+faststart`) and `ffprobe` verifies that only standard container/stream tags remain before upload.
- `NoteExtras.astro` renders native `<img>` elements (`mediaThumbUrl`, `mediaSrcset`, `sizes`). On dedicated note pages (`src/pages/notes/[id].astro`), `eager` omits `loading="lazy"` and sets `fetchpriority="high"` on the first photo.
- A single photo keeps its aspect ratio clamped between 2:3 and 2:1 via `--n1-ratio` (`aspect-ratio: var(--n1-ratio); object-fit: cover`), bounded to at most 24rem wide, 22rem tall, and its natural width (`--n1-w`). Multi-photo tiles crop square (`aspect-ratio: 1; object-fit: cover`) in CSS; R2 stores uncropped aspect ratios so thumbnails are layout-independent.
- `sizes` mirrors the CSS box width: the column is 100vw minus 1rem gutters on a phone (1.5rem from 40rem) and 680px (42.5rem) at most; one image uses `--n1-w`, two or four share at most 28rem in two columns, and three or five-plus share the column in three columns, with 0.375rem gaps. Hover grows the photo to 1.025; `.gallery img` uses `pointer-events: none` so touch holds hit the `<button>` without triggering iOS Safari image drag.

Opening and switching:

- Each thumbnail is a button with `command="show-modal" commandfor="lightbox"`, carrying `data-full`, `data-width`, `data-height` and optional `data-live`. Its accessible name carries the alt (`看大图：…` or `看实况大图：…`), and the lightbox copies the alt to the large photo.
- `show()` collects the sibling buttons in the same `.gallery` and clears any stale `data-closing`; `go()` returns early while `data-closing` is set so a key press or swipe during fade-out cannot cancel closing. `render()` sets `--w` and `--h` first so the frame has its final size and shape before a byte arrives: `width: min(var(--w) * 1px, var(--photo-w), var(--photo-max) * var(--w) / var(--h))` with `aspect-ratio: var(--w) / var(--h)`.
- Until the copy is decoded the dialog has `data-loading`: the frame shows an 8% `--on-scrim` tint and the photo stays at opacity 0, hiding the previous photo while the next one loads. After `decode()` the attribute goes and the photo fades in over 200ms. A cached copy is `complete` at once and shows with no tint. A counter makes the latest photo win.
- Multi-photo sets show a centred bottom bar (`.lightbox-nav`, `hidden` for one photo) with previous/next buttons around a `tabular-nums` counter (`2 / 4`, `aria-hidden="true"`). Boundary buttons use `aria-disabled="true"`, not `disabled`, so stepping to either end never drops keyboard focus. Switching updates the dialog's `aria-label` ("大图，第 N 张，共 M 张"), announces the photo in an `aria-live="polite"` `.sr` node inside the dialog, and lazily preloads `index ± 1`.
- On touch, a single-finger horizontal swipe (`|dx| >= 48px`, `|dx| > 1.5 * |dy|`, passive listeners) switches photos when not zoomed, ignoring multi-touch, zoomed viewports (`visualViewport.scale > 1.01`) and 24px screen edges. `touch-action: pan-y pinch-zoom` keeps pinch-zoom working. Vertical swipe-to-dismiss is omitted because on Safari it fights background scroll and pull-to-refresh without disabling pinch-zoom.
- Without invoker commands, one delegated click listener handles both commands. No polyfill: not worth a dependency for two commands.

Live Photos:

- Feed thumbnails show a non-interactive concentric `#i-live` corner mark (`.live-badge`, `--radius-link` inset `0.375rem` inside `--radius-sm`, no `backdrop-filter`) and zero `<video>` elements in initial HTML. Pressing and holding a thumbnail mounts a temporary muted `playsinline` `<video>` on demand, crossfading over the still only once a decoded frame is ready (`requestVideoFrameCallback`, fallback `playing`) and tearing down on release while suppressing the following click. Movement cancels only before the hold activates, so vertical scroll stays smooth while an active hold tolerates thumb drift; `data-live-held` lifts the `:active` dim and `:hover` scales both still and video together so crossfading does not jump.
- Inside the lightbox, `.lightbox-frame` holds one reusable `<video class="lightbox-video" playsinline preload="none">` (`object-fit: cover`, revealed via the same frame-ready crossfade; `.lightbox-frame[data-live] img` sets `pointer-events: none` so iOS Safari does not hijack long-press).
  - Top-left `.lightbox-live` (fixed label `"LIVE 实况"` matching its visible `"LIVE"` text, with `aria-pressed`, inheriting `.lightbox-btn`'s `--radius-control` transparent rest state, `1.25rem` icon, `--fs-small` label and `--gutter` alignment without looping animations) plays with audio (upgrading an untouched muted auto-preview straight to audio on the first click, or stopping once user-triggered; unzooming via `setZoom(false)` if zoomed) and moves focus to `.lightbox-close` when stepping to a still while focused. Pressing `l` toggles it from the keyboard (announcing in `.sr`); user-triggered loading dims the button via `data-live-loading` until the first frame arrives, and load errors announce in `.sr`.
  - Pressing and holding the photo while unzoomed plays until release (attempting audio, falling back to muted if the browser blocks unmuted playback).
  - Opening or navigating to a Live Photo auto-plays once muted unless `prefers-reduced-motion: reduce`; zooming, switching or closing stops playback, and dialog `close` clears `video.src`.

Zooming:

- Following PhotoSwipe's `zoom-or-close` rule: when the target zoom width exceeds fit width by more than 1.1x, clicking the photo toggles zoom (`data-zoomed`) anchored at the click point; a photo already near its target size has no zoom button and closes on click. Standard photos zoom to `min(w, 2 × fit)` (keeping high-resolution photos crisp around 2x fit instead of overshooting Retina pixel density); tall screenshots (`data-tall`, `h / w > 1.8`) use `min(w, 60rem, available width)`. Gallery thumbnails and lightbox frames leave cursors to native browser defaults rather than overriding `zoom-in`, `zoom-out` or `grabbing`.
- The dialog stays a fixed full-viewport flex container (`inset: 0; width: 100%; height: 100%`, `display: flex` scoped to `:where([open])`) across both fit and zoomed states, switching only `overflow: hidden` to `overflow: auto`. Keeping the layout box and `display` unchanged prevents `@starting-style` from replaying on zoom and lets `.lightbox-frame` centre safely with `margin: auto` so top and left edges of zoomed photos stay reachable.
- Tall screenshots (`data-tall`, `h / w > 1.8`) use `width: min(var(--w) * 1px, 60rem, 100%)` when zoomed so they fill the inner width without creating a horizontal scrollbar even when a vertical scrollbar takes space; button/keyboard zoom starts at `scrollTop = 0`.
- Zoom transitions run a 220ms GPU `transform` FLIP animation on `.lightbox-frame` via WAAPI (cancelled on re-entry/close and skipped under `prefers-reduced-motion: reduce`). Mouse drag pans with a 5px threshold; touch uses native scroll and pinch-zoom.
- A zoom toggle button (`.lightbox-zoom`, fixed label `"放大查看"` with `aria-pressed`) sits beside `.lightbox-close` in `.lightbox-actions` when zoomable (`z` / `+` / `-` / `0` also toggle and announce the state in `.sr`). If stepping to a non-zoomable photo would hide a focused `.lightbox-zoom`, focus moves to `.lightbox-close` (`preventScroll: true`) first so keyboard navigation stays inside the dialog. `.lightbox-actions` and `.lightbox-nav` sit at `z-index: 1` above the scaled `.lightbox-frame` and take a `--scrim-photo` backing under `data-zoomed` so `--on-scrim` keeps its contrast over a light screenshot.

Closing:

- `showModal()` natively handles Esc and the mobile back gesture (`closerequest`); the `cancel` handler routes them through the same fade. `closedby="any"` is omitted because the dialog spans the viewport in both fit and zoomed states, so native outside-click light dismiss can never hit outside it. Instead, one unified primary-pointer `pointerdown`/`pointerup` check (`event.target === box`, inside `clientWidth`/`clientHeight` so scrollbar clicks do not dismiss, and movement `<= 8px`) handles backdrop light dismiss on every browser. `close()` ignores re-entry when already closed or fading (`data-closing`).
- All lightbox buttons share `.lightbox-btn` inside the dialog (so they stay in the top layer and focus trap), fixed past the safe-area insets with a 1.25rem icon; their size and touch area are in [0006](0006-touch-targets-and-press-states.md). `.lightbox-close` keeps `autofocus`. On the scrim they use `--on-scrim` ([0003](0003-colour-tokens-and-contrast.md)): 10.6:1 over light and 19.8:1 over dark. Their focus ring uses `--on-scrim` ([0005](0005-focus-ring.md)).

Fade:

- Known gap, accepted: iOS 26 and later Safari clips `position: fixed` boxes to the area between its translucent bars, and `::backdrop` is always fixed, so the strips under the status bar and the toolbar stay undimmed ([WebKit bug 300965](https://bugs.webkit.org/show_bug.cgi?id=300965); seen on iOS 27). Base UI's dialogs avoid it with a backdrop that is `position: absolute` against the body (the demos do this, [0021](0021-demo-styling.md)), which a top-layer `::backdrop` cannot be. Drawing the scrim elsewhere (on `body::after`, then the canvas as well) was tried and reverted: the native backdrop is kept until WebKit fixes it.
- The dialog and its `::backdrop` fade together, opacity only, so the fade stays under reduced motion ([0019](0019-reduced-motion-in-the-motion-layer.md)). `display` and `overlay` are transitioned with `transition-behavior: allow-discrete`, written as its own declaration ([0019](0019-reduced-motion-in-the-motion-layer.md)).
- Elsewhere `fadesOut()` probes once whether `display` can transition (an inline `transition: display 1s allow-discrete; display: block`, forced style read, then `display: none`) and checks `CSS.supports('overlay', 'auto')`. When false, `close()` sets `data-closing`, waits for `getAnimations()` (at most 2000ms), and calls `dialog.close()` if `data-closing` is still present. `close` does not strip `data-zoomed`, so closing from zoom fades out in place.
- Timing: plain `ease`, not `--ease` (which faded 0.53 in one frame on WebKit and read as a cut). Exit 200ms, enter 250ms.
- The scale (0.97 to 1) is on `.lightbox-frame`, not the `<dialog>`: a transform on the dialog would trap the fixed controls inside the photo's box. Reduced motion drops the scale. A 1px inset outline in 8% white keeps a dark screenshot's edge visible on the scrim.

Size and scrolling:

- `--chrome-inset: max(var(--gutter), env(safe-area-inset-top, 0px), env(safe-area-inset-bottom, 0px))` and `--photo-max: calc(100dvh - 2 * (var(--chrome-inset) + 2.25rem + 0.5rem))`, keeping a tall centred photo clear of both top and bottom controls. `--photo-w`: `min(100vw - 2 * max(4vw, safe-area-inset-left, safe-area-inset-right), 60rem, 100%)`.
- `dialog.lightbox > .sr` is `position: fixed; top: 0; left: 0` so the live region never adds to the flex scroll box.
- `overflow: hidden` (fit) and `overscroll-behavior: contain` on the dialog and its backdrop prevent stray scrollbars and stop scroll chaining where supported. Keyboard scroll keys (`Arrow*`, `Page*`, `Home`, `End`, and `Space` on the dialog) are intercepted inside the dialog: blocked in fit mode (even when focus sits on a `position: fixed` control), and routed to scroll the dialog in zoomed mode.
- Even where non-scrollable `overscroll-behavior` is supported (Chrome on macOS), trackpad scrolling in fit mode wakes the root viewport overlay scrollbar above the top layer, and macOS Safari still scrolls the page behind the backdrop. On non-iOS browsers (and when `visualViewport.scale === 1`), `lockScroll()` dynamically sets `overflow: hidden` on `<html>` while the dialog is open—pairing `scrollbar-gutter: stable` when an inset scrollbar occupies width (`innerWidth > clientWidth`) and skipping if `scrollbar-gutter: stable` is unsupported—then `unlockScroll()` restores both inline styles on `close`. This avoids layout shift, keeps stylesheets free of permanent root `overflow: hidden`, and leaves iOS untouched (matching Base UI's `useScrollLock`, which avoids iOS `position: fixed` hacks).

## Consequences

Any change to the gallery CSS (gutters, column width, maximum widths, gap) must be mirrored in `sizes`, or browsers fetch the wrong width. Lowering `MEDIA_QUALITY` brings back ringing on screenshots; widening the lightbox beyond 60rem needs a larger `MEDIA_FULL_MAX_WIDTH` cap. Removing the `requestVideoFrameCallback` reveal gate or leaving `<video>` elements in initial feed markup brings back black flashes or idle video downloads. Removing the probe or `data-closing` drops exit fades outside Chrome; clearing `data-closing` inside `render()` lets a key press during fade-out cancel closing. Moving the scale to the dialog traps the fixed controls. Switching `display` on the dialog between fit and zoomed replays `@starting-style` and makes zoom jump. Setting `display: flex` on `dialog.lightbox` without `:where([open])` leaves closed dialogs visible; using `align-items: center` instead of `margin: auto` clips the top of zoomed tall screenshots. Using `disabled` instead of `aria-disabled` on `.lightbox-prev`/`.lightbox-next` drops focus at the ends. Locking root scrolling from static CSS instead of `lockScroll()` / `unlockScroll()` risks horizontal shift on browsers without `scrollbar-gutter: stable` or stray gutters on short pages.

Guarded by `src/style.test.ts`: "the lightbox fades with plain ease" and "stylesheets do not lock root scrolling behind the lightbox".

## Where

- `src/media.ts`, `src/media.test.ts`: R2 origin, bucket, quality, `srcset`, video and OG cache helpers
- `scripts/media.ts`, `scripts/media.test.ts`: WebP ladder + Live Photo upload CLI
- `src/notes/NoteExtras.astro`, `src/pages/notes/[id].astro`: gallery grid, `--n1-w`/`--n1-ratio`, `eager`, `.live-badge`
- `src/layouts/Lightbox.astro`, `src/layouts/Base.astro`: `<dialog id="lightbox">`, Live Photo playback, zoom/pan/swipe/fade, `#i-live`/`#i-zoom-*`
- `src/style.css`: `.gallery`, `.live-badge`, `dialog.lightbox`, `.lightbox-frame`, `.lightbox-video`, `.lightbox-live`, `.lightbox-btn`
- `src/pages/rss.xml.ts`
