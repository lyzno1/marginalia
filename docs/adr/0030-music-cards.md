# 0030. Music cards: R2 covers, native popover links, and on-demand Apple 30s previews

Status: Accepted

## Context

Notes and posts occasionally share a single track. Third-party music iframes (Spotify, Apple Music, NetEase Cloud Music, QQ Music) break the site's warm-grey monochrome design ([0003](0003-colour-tokens-and-contrast.md)), inject heavy scripts, fail across regional/VIP walls, and require loosening `frame-src`. Runtime proxy APIs for Chinese platforms are fragile and blocked from overseas edge IPs, while public cross-platform link aggregators (Odesli/Songwhip) are deprecated or shut down.

At the same time, readers use fragmented platforms (Spotify, YouTube Music, Apple Music, NetEase Cloud Music, QQ Music), and hearing a 30-second snippet in place makes a recommendation immediately tangible without leaving the page.

## Decision

Data model and authoring:

- A note (`notes/<id>.md`) accepts an optional single `music` frontmatter object (`title`, `artist`, optional `album`, required `cover: { key, w }`, `source`, optional `apple_id`, optional `preview`, and `links`). A post (`posts/<slug>.{md,mdx}`) embeds the same YAML inside a fenced ` ```music ` block parsed with `yaml` in `src/markdown/remark-blocks.mjs` ([0010](0010-markdown-pipeline-and-post-conventions.md)), using `<Fragment set:html>` in `.mdx` so plain `.md` posts stay framework-free. The fence must sit at the top level of a post: the build rejects one inside a quote or list, and any in a note body, because the page flags (`hasMusicFence`, `data.music`) and `cleanMarkdown()` only see top-level fences and note frontmatter. Menu ids for post cards hash the post's path relative to the project root, so a local build and Cloudflare's build print the same HTML.
- `src/music/music.mjs` owns validation, normalization, platform ordering, HTML rendering, and RSS/Markdown fallbacks with zero `astro:*` imports so `astro.config.mjs`, `src/content.config.ts`, `src/exports/*`, `NoteExtras.astro`, and `scripts/music.ts` share one source of truth.
- `cover` reuses the existing R2 bucket (`media.yyh.moe`), `MEDIA_THUMB_WIDTHS` ladder, lowercase ASCII `mediaKey` (`music/<ascii>-<hash8>` or `music/<hash8>` for non-ASCII titles), and OG cache helpers ([0018](0018-note-photos-and-lightbox.md)). `album` is omitted when blank or identical to `title`.
- `preview` must originate from `https://audio-ssl.itunes.apple.com/` and is never mirrored into R2, respecting Apple's terms ([0027](0027-content-security-policy.md)). Validation requires `links[source]`, and requires `links.apple` whenever `preview` is set. Storing `apple_id` lets `vp run music -- --refresh` patch rotated `preview:` URLs in place without rewriting surrounding Markdown.
- `scripts/music.ts` (`vp run music`) resolves short links and metadata locally from the author's machine (Spotify page OG metadata with interactive fallback, YouTube oEmbed, iTunes Lookup/Search, NetEase SSR HTML, QQ Music desktop SSR `__INITIAL_DATA__`), uploads the cover through `scripts/media.ts`, and prints YAML. Every field remains hand-editable.
- The script also finds direct NetEase and QQ Music links through their public search endpoints (`music.163.com/api/search/get/web`, `c.y.qq.com/soso/fcgi-bin/client_search_cp`). A candidate counts only if its title matches a source title or keyword (Traditional and Simplified folded), its artist matches by name or by a NetEase artist alias (NetEase lists A-Lin as 黄丽玲), and its length is within 3s; titles with version markers (伴奏, 消音, KTV, Live, Remix…) are dropped unless the source title has one. Among the rest the Apple album wins; a tie, or no match, adds nothing. Checked on 2026-12-12: QQ Music returned a KTV backing track at 393s and a muted version at 396s beside the original at 394s. Spotify has no keyless search (Odesli's free API returns 401, the web player token 403, and the Web API needs a Premium developer account), so a Spotify link comes only from the author pasting one.

Card UI, native popover, and playback:

- `.music-card` joins the shared `--inline` / `--border` / `--radius` card family ([0003](0003-colour-tokens-and-contrast.md)); album cover art is the sole colour, framed by a 1px translucent edge. No platform logos are redrawn.
- Two controls only: left cover button plays/pauses the 30s preview (rendered as a plain image with no button when `preview` is absent); right ghost trigger `去听 ⌄` opens a native `popover="auto"` via `popovertarget` (Baseline 2024, zero toggle JS, no `localStorage` preference memory to prevent MPA hydration jitter) when the track has two or more links, and is a plain `去听` link (no chevron, the platform in `title` and the accessible name) when it has one.
- The trigger keeps `⌄` unrotated while open, showing open state with `--hover` via `:has(+ .music-menu:popover-open)`. Popover items list only the platforms with a direct link, in plain text with no divider: `source` first, the rest in fixed order (`Spotify`, `YouTube Music`, `Apple Music`, `网易云音乐`, `QQ 音乐`). There are no search fallbacks: a search page often leads to a live version, a cover or another artist's song, and three `搜索` rows out of five read as if the card had no real links. Links open in the same tab like `.link`.
- Popover positioning uses CSS Anchor Positioning (`@supports (position-area: block-end span-inline-start)` with `position-try-fallbacks: flip-block, flip-inline`) and a lightweight `beforetoggle` viewport-clamped fallback when unsupported. Initial open has no highlighted item; only `:hover` (under `(hover: hover) and (pointer: fine)`), `:focus-visible`, or `:active` inverts to `--tx` / `--bg` on `--float` ([0021](0021-demo-styling.md)).
- Motion matches existing site timings: popover enters from `top right` (`bottom right` when flipped above) at `scale: 0.96` + `opacity` over `150ms var(--ease)` and exits over `100ms` with `transition-behavior: allow-discrete`; the cover button presses to `scale: 0.97`, while the borderless text trigger `去听 ⌄` uses background/color press without scaling so CJK glyphs and chevron avoid subpixel compositor layer snapping; play/pause icons crossfade in one grid cell over `150ms` with `2px` blur and `scale(0.75)` ([0013](0013-code-block-frame-and-copy-button.md)); reduced motion drops scale and blur ([0019](0019-reduced-motion-in-the-motion-layer.md)).
- Zero `<audio>` elements exist in initial HTML. Clicking play synchronously creates/reuses one singleton `Audio` element (preserving iOS Safari gesture permission), immediately flips to the pause icon and empty 2px SVG ring track (no spinner), and drives `stroke-dashoffset` smoothly via `requestAnimationFrame` while playing (cancelling on pause/end/error/`pagehide`). Playback updates `navigator.mediaSession`, pauses when a platform link is clicked or a Lightbox Live Photo plays audio, and announces load errors in a polite `.sr` live region with `\u00a0` deduplication ([0013](0013-code-block-frame-and-copy-button.md)).
- If playback has not started, or stalls mid-preview (`waiting`), for 600ms, the card gets `data-buffering`: the ring track brightens and breathes in opacity (1.2s, static under reduced motion), the timer reads `加载中`, and the cover button gets `aria-busy`; `playing` clears it. Checked on 2026-12-12: over a slow path to Apple's CDN, iOS Safari buffered 10–15s before `playing`, and the card looked frozen without this.
- Zero height change during playback: progress lives on the cover's circular 2px SVG ring and `0:14 / 0:30` replaces the album in the subtitle. `.music-card` is an inline size container: below `22rem` (320px phones and reply threads), playback shows only `0:14 / 0:30` on the subtitle line. `compact` mode (home, ancestors, replies, grown-post sources) stays single-line with a 40px cover (28px ring, 44px coarse hit area) and shows the ring without the numeric timer.

Exports, pages, and OG:

- `forFeed()` (`src/exports/feed.ts`) and `noteParts()` (`src/pages/rss.xml.ts`) downgrade music cards to plain cover + track links without buttons, SVGs, or popovers ([0017](0017-rss-feed-full-posts.md)). `cleanMarkdown()` and `noteExtras()` (`src/exports/llms.ts`) emit clean Markdown track links instead of raw YAML ([0029](0029-llms-markdown-endpoints.md)). `readingMinutes()` skips ` ```music ` fences ([0011](0011-reading-time.md)).
- Empty-body music notes fall back to `《title》— artist` in `excerpt()`, `.reply-ref-text`, and OG cards; `.reply-ref-thumb` and note OG images reuse `music.cover` when a note has no photos, and `ogUrl()` hashes `music` so edits bust social caches ([0012](0012-icons-from-avatar.md)).
- Page templates separate `lightbox` (gallery images only) from `preconnectMedia` (images or music covers) and `music` (mounts `src/music/player.ts` only on pages containing a music card).

## Consequences

Every music card must provide a valid R2 cover (`{ key, w }`), and adding a preview requires `links.apple`. Removing the `rAF` loop makes ring progress jump at ~250ms `timeupdate` intervals. Moving `.music-card` styles into an `.astro` `<style>` block breaks `sameStylesheets` ([0020](0020-cross-document-view-transitions-and-prerendering.md)).

## Where

- `src/music/music.mjs`, `src/music/music.d.mts`, `src/music/player.ts`, `src/music/music.test.ts`
- `src/content.config.ts`, `src/content-model.ts`, `src/markdown/remark-blocks.mjs`
- `src/notes/NoteExtras.astro`, `src/notes/Feed.astro`, `src/layouts/Base.astro`, `src/layouts/lightbox/live.ts`
- `src/pages/index.astro`, `src/pages/notes/index.astro`, `src/pages/notes/[id].astro`, `src/pages/[id].astro`, `src/pages/og/notes/[id].jpg.ts`, `src/pages/rss.xml.ts`
- `src/exports/feed.ts`, `src/exports/clean-markdown.ts`, `src/exports/llms.ts`
- `src/style.css`, `astro.config.mjs`
- `scripts/media.ts`, `scripts/music.ts`, `scripts/music.test.ts`
