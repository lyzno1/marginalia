# 0012. Draw the favicon, touch icon and share images at build time

Status: Accepted

## Context

The site needs a favicon, an Apple home-screen icon, a default Open Graph image, and per-post / per-note Open Graph cards so links shared to X, Telegram and chat apps preview the title or note rather than the same bare avatar on every page. Importing the 1000px original avatar would emit it into `dist/_astro/`, and builds run on Linux in CI and Cloudflare Workers Builds without macOS system fonts or runtime network access.

## Decision

- `src/lib/icons.ts` reads `src/assets/avatar.png` by path with sharp, not as an import, for `src/pages/favicon.ico.ts`, `src/pages/apple-touch-icon.png.ts` and the default `src/pages/og.jpg.ts` (used by `/` and `/notes/`).
  - Favicon: an ICO built by hand (a 6-byte header, one 16-byte entry per image, then the images; PNG payloads are allowed) at 16, 32 and 48px. Transparent corners are fine in a tab, so the circle fills the icon.
  - Apple touch icon (180px, a 156px circle) and default share image (1200 x 630 at `OG.scale`, a 300px circle): iOS fills transparency with black, so the circle is composited onto the page's light background, `pageColor.light` from `src/site.ts` ([0009](0009-content-files-dates-and-site-data.md)).
  - Default share image: a JPEG (quality 90, mozjpeg), about a sixth of the lossless PNG's bytes, with no visible difference at 1x.
- `src/lib/og.tsx` lays cards out at 1200 x 630 and renders them at `OG.scale` (2), so the files are 2400 x 1260 JPEGs (quality 92), at build time with `takumi-js` (native Rust renderer with `emoji: 'from-font'` so builds never touch the network):
  - Every card follows the article page's order: the avatar (with the same 1px border as `.avatar` on the home page) and site name at weight 500 at the top left, then the text and its date anchored to the bottom, with the empty space between them. No summary (`og:description` already shows under the card) and no host (platforms print the domain).
  - Posts (`/og/<id>.jpg`): the title at 72px, weight 600, balanced, up to three lines, then the date. Cards are shown about 500px wide in feeds, so the title still reads at about 30px there.
  - Notes (`/og/notes/<id>.jpg`): the plain note text at weight 500, then `碎念 · <date>`. The size comes from measuring the text with takumi's `measure` in its column, not from counting characters (a Latin letter is about half a CJK character wide): the largest of 60 / 48 / 40px that sets the note on one line, otherwise the largest that stays within 2 / 3 / 4 lines, clamped at four. A note with photos puts the first photo on the right, fitted whole inside the card with a translucent `rgba(0, 0, 0, 0.08)` edge that shows on light and dark photos alike, and the text column on the left.
  - Colours match the light page tokens (`pageColor.light` background, warm-grey text and hairline border, no accent colour).
  - Fonts come offline from `@fontsource-variable/inter` and `@fontsource-variable/noto-sans-sc` (variable WOFF2 subsets parsed with their `unicode-range` descriptors). Inter is read from `opsz.css`, the files with the optical-size axis, so 72px Latin gets Inter's display cut (tighter spacing) without a `letter-spacing` that would also squeeze CJK. Inter's ranges are filtered to `<= U+02FF` so CJK quotes and punctuation fall through to Noto Sans SC rather than narrow Western glyphs. Emoji come from `twemoji-colr-font` (Twemoji as a COLRv0 WOFF2, about 0.5 MB), registered last with `emoji: 'from-font'`; takumi draws COLRv0 but leaves Noto Color Emoji's COLRv1 glyphs blank, and its default `twemoji` mode fetches SVGs from a CDN.
  - Note text goes through `plainText` in `src/lib/plain-text.ts`, shared with `excerpt`, which removes Markdown syntax only (paired emphasis, code backticks, `#` and `>` at line start), so `C#`, `snake_case` and `2 * 3` stay intact. A note photo that has no file under `notes/img/` fails the build instead of quietly dropping the photo.
  - Notes with several photos show only the first, like Mastodon, Misskey and Bluesky, whose first `og:image` is the one most consumers show; only Discord and Matrix render later tags as a gallery.

- Pages link the cards through `ogUrl` in `src/lib/og-url.ts`, which appends `?v=` and a hash of the `og.tsx` source, `avatar.png`, the site name and the card's inputs (post title and date; note body and images). X and Telegram cache a preview image by URL for days, so a changed title or a redesign gets a new URL and a fresh image.

- Cards are drawn at twice the size they are laid out at. Telegram keeps a preview in several sizes and shows a roughly 800px copy in the chat bubble when the source is only 1200px wide, which blurs the title; a 2400px source gives it a 1280px copy to show. `og:image:width` and `og:image:height` in `Base.astro` give the drawn size. Each card is about 100 to 200 KB; Workers serves static assets without request or bandwidth charges, and visitors never load them.

## Consequences

Importing the avatar instead ships the large original. A transparent touch icon shows black corners on iOS. Changing the light background in `site.ts` changes the icons and cards too. The font packages stay in `devDependencies` only; nothing from them ships to browsers.

## Where

- `src/lib/icons.ts`: `favicon`, `onBackground`, `appleTouchIcon`, `OG`, `ogImage`
- `src/lib/og.tsx`: `fontsourceFaces`, `getRenderer`, `Byline`, `Column`, `Card`, `fittedNoteText`, `postOgImage`, `noteOgImage`
- `src/lib/og-url.ts`: `ogUrl`
- `src/lib/plain-text.ts`: `plainText`; `src/lib/content.ts`: `excerpt`
- `src/pages/favicon.ico.ts`, `src/pages/apple-touch-icon.png.ts`, `src/pages/og.jpg.ts`, `src/pages/og/[id].jpg.ts`, `src/pages/og/notes/[id].jpg.ts`
- `src/layouts/Base.astro`, `src/pages/[id].astro`, `src/pages/notes/[id].astro`
- `src/site.ts`: `pageColor`
