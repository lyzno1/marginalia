# 0012. Draw the favicon, touch icon and share image from one avatar at build time

Status: Accepted

## Context

The site needs a favicon, an Apple home-screen icon and an Open Graph image, all from the one avatar in `src/assets/`. Importing the 1000px original would also emit it into `dist/_astro/`.

## Decision

`src/lib/icons.ts` reads `src/assets/avatar.png` by path with sharp, not as an import, for the endpoints `src/pages/favicon.ico.ts`, `src/pages/apple-touch-icon.png.ts` and `src/pages/og.jpg.ts`.

- Favicon: an ICO built by hand (a 6-byte header, one 16-byte entry per image, then the images; PNG payloads are allowed) at 16, 32 and 48px. Transparent corners are fine in a tab, so the circle fills the icon.
- Apple touch icon (180px, a 156px circle) and share image (1200 x 630, a 300px circle): iOS fills transparency with black, so the circle is composited onto the page's light background, `pageColor.light` from `src/site.ts` ([0009](0009-content-files-dates-and-site-data.md)).
- Share image: a JPEG (quality 90, mozjpeg), about a sixth of the lossless PNG's bytes, with no visible difference at 1x.

## Consequences

Importing the avatar instead ships the large original. A transparent touch icon shows black corners on iOS. Changing the light background in `site.ts` changes the icons too.

## Where

- `src/lib/icons.ts`: `favicon`, `onBackground`, `appleTouchIcon`, `OG`, `ogImage`
- `src/pages/favicon.ico.ts`, `src/pages/apple-touch-icon.png.ts`, `src/pages/og.jpg.ts`
- `src/site.ts`: `pageColor`
