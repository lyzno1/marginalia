# 0009. Content file names are addresses, dates stay wall-clock, and author data lives in one file

Status: Accepted

## Context

Notes and posts are plain files in `notes/` and `posts/`. Notes are named by their time (`2026-11-24-2340.md`) and posts carry `date: "2026-11-24 23:40"`. A `Date` would let a time zone shift the shown time. Posts are served at the site root (`/<slug>/`), next to the site's own pages. Some facts about the author and the page colour are needed both in pages and in places CSS cannot reach.

## Decision

- A note is `notes/<YYYY-MM-DD-HHMM>.md`: the file name is its time, to the minute (`noteId` in `src/content.config.ts`; `noteStamp` throws on any other name).
- A note's image is an object `{ key, w, h, alt?, live? }` pointing at pre-encoded assets in Cloudflare R2 (`https://media.yyh.moe`) rather than a file committed to the repository. `mediaKey` validates the key shape (lowercase alphanumeric segments separated by `/`, `_` or `-`), `w` and `h` record the encoded `full.webp` dimensions, `alt` defaults to `''`, and `live: true` marks a Live Photo with a sibling `live.mp4` ([0018](0018-note-photos-and-lightbox.md)).
- A post is `posts/<slug>.md` or `.mdx`, and its address is `/<slug>/`, at the root. Old `/posts/<slug>/` links redirect ([0025](0025-single-address-hosting.md)).
- `RESERVED_NAMES` lists the names a post cannot take because a page or section at the root has them or will have them: notes, posts, about, projects, uses, use, links, friends, now, rss.xml, 404, img, _astro, sitemap-index.xml, sitemap-0.xml, robots.txt, llms.txt, llms-full.txt and en ([0031](0031-english-translations-of-selected-posts.md)). `loadSite` throws if a post uses one.
- `Stamp` keeps a time as parts, to the minute, so no time zone ever shifts it:
  - `key` ("2026-11-24 23:40") sorts correctly as text and is used for ordering.
  - `iso` ("2026-11-24T23:40") feeds `<time datetime>`.
  - `isoOffset` adds `:00` and `site.utcOffset`, for meta tags, JSON-LD and RSS.
- Times in `notes/` and `posts/` are wall-clock times in `utcOffset` (+08:00). Only the machine-readable outputs need the offset.
- `src/site.ts` holds everything about the author that pages print. Nothing private goes there.
  - Each link's `icon` names a symbol in `Base.astro`'s sprite, without its `i-` prefix. All icons are drawn the same way: outlines on the 24 grid, 1.8 stroke, kept within about 3 to 21, so they read as one size.
  - `me: true` marks one of the author's own identities: the link gets `rel="me"`, and if it is a web page (http or https), it goes into the home page's `Person.sameAs` JSON-LD.
- `pageColor` is the page background (`--bg` in `src/style.css`) as hex, for what CSS cannot reach: the browser's `theme-color` meta in `Base.astro` and the icons and share image drawn at build time ([0012](0012-icons-from-avatar.md)). CSS cannot export a value to them, so a change to `--bg` ([0003](0003-colour-tokens-and-contrast.md)) must be made in `site.ts` too.

## Consequences

Renaming a note file changes its id, its address and every `reply_to` / `from` that points at it. Adding a page at the root needs its name in `RESERVED_NAMES`. Parsing stamps into `Date` for display brings back time-zone shifts. New icons that break the drawing rules look a different size. `--bg` and `pageColor` would drift apart if only one changed.

Guarded by `src/style.test.ts`: "src/site.ts pageColor is --bg, for theme-color and the build-time icons".

## Where

- `src/content.config.ts`: `noteId`, `mediaKey`, `noteImage`, `notes`, `posts`, `translations`
- `src/content-model.ts`, `src/content.ts`, `src/content.test.ts`: `Stamp`, `stamp`, `noteStamp`, `postStamp`, `isoOffset`, `toDate`, `RESERVED_NAMES`, `buildSite`, `loadSite`
- `src/media.ts`: `MEDIA_ORIGIN`, `MEDIA_BUCKET`, `NoteMedia`, URL and `ogCachePath` helpers
- `src/site.ts`: `SiteLink`, `site`, `pageColor`
- `src/layouts/Base.astro`: the `<svg>` sprite, `theme-color`, `person`
