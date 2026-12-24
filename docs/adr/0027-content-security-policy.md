# 0027. A per-page Content-Security-Policy with hashes, emitted by Astro

Status: Accepted

## Context

The site is static, and aside from its own R2 media origin (`https://media.yyh.moe`) and Cloudflare Web Analytics, its pages load nothing from other origins, so a strict policy costs little to keep. The one third-party script is Cloudflare Web Analytics, which stays on: Cloudflare injects its beacon (`https://static.cloudflareinsights.com/beacon.min.js/…`) into the served pages, and the beacon posts its measurements to `/cdn-cgi/rum` on the site's own origin (checked on the live site: both its XHR and its `sendBeacon` go there). The beacon never appears in a local build. Pages do carry inline content that a strict policy would block: `is:inline` scripts in `src/layouts/Base.astro`, Shiki's token colours in `style` attributes, and the `<style>` elements inside each diff's declarative shadow root. Astro hashes the scripts and styles it processes itself, but not `is:inline` or `set:html` scripts. A CSP delivered in `<meta http-equiv>` cannot carry `frame-ancestors`.

## Decision

- `security.csp` in `astro.config.mjs` makes Astro emit a `<meta http-equiv="content-security-policy">` on every page, with the hashes of that page's own scripts and styles. Directives: `default-src 'self'` (which also covers the beacon's same-origin reports), `img-src 'self' data: https://media.yyh.moe`, `media-src 'self' https://media.yyh.moe https://audio-ssl.itunes.apple.com`, `base-uri 'none'`, `form-action 'none'`, `object-src 'none'`. `https://media.yyh.moe` is the exact custom domain for the R2 bucket serving note photos, Live Photo videos and music covers ([0018](0018-note-photos-and-lightbox.md), [0025](0025-single-address-hosting.md), [0030](0030-music-cards.md)), and `https://audio-ssl.itunes.apple.com` is the exact origin for Apple's 30-second previews ([0030](0030-music-cards.md)), with no wildcards.
- `script-src` is `'self'`, `https://static.cloudflareinsights.com` for the analytics beacon, and the hashes. Only that one exact origin is allowed, with no wildcards. The first release of this policy left it out and blocked the beacon on every live page.
- `style-src` is `'self'` plus hashes, with `'unsafe-inline'` only for style attributes (Astro writes it as `style-src-attr 'unsafe-inline'`). Shiki colours each token through `style="--shiki-light:…;--shiki-dark:…"` attributes ([0010](0010-markdown-pipeline-and-post-conventions.md)), and the icon sprite has a `style` attribute too. `<style>` elements still need a hash.
- The `is:inline` scripts in `Base.astro` get their hashes from the frontmatter through `Astro.csp.insertScriptHash`, computed with SHA-256 from the same strings the template prints:
  - `transitions`, `view-transitions.js` inlined through `?raw` ([0020](0020-cross-document-view-transitions-and-prerendering.md))
  - `speculation`, the speculation rules ([0020](0020-cross-document-view-transitions-and-prerendering.md))
  - `touch`, the iOS `touchstart` listener ([0006](0006-touch-targets-and-press-states.md))
  - `opener`, only on pages with a lightbox: it remembers which photo was clicked before the lightbox script arrived ([0018](0018-note-photos-and-lightbox.md))
- The JSON-LD `<script type="application/ld+json">` is a data block that the browser never runs, so it needs no hash.
- The @pierre/diffs shadow-root `<style>` elements get hashes from `diffStyleHashes()` in `src/markdown/diff.mjs`, passed as `styleDirective.hashes`. It renders a sample diff with the same options and CSS as every real diff, so the hashes cannot drift from what the pages carry ([0015](0015-diffs-with-pierre-diffs.md)).
- `frame-ancestors` cannot go in a meta CSP, so `X-Frame-Options: DENY` in `public/_headers` stays ([0026](0026-response-headers.md)).
- Checked in a browser: the local build has no CSP violations on any page, the demos hydrate, and the lightbox opens. A CSP change also has to be checked on the deployed site, because only there does Cloudflare inject the beacon.

## Consequences

A new inline script must print a string whose hash goes through `insertScriptHash`, or it is blocked; editing one of these strings changes its hash automatically. A new third-party resource needs its origin added to the directives. Turning Web Analytics off in the Cloudflare dashboard leaves that origin unused; remove it in the same change. Changing the diff options in one place and not the other cannot happen, because `renderDiff` and `diffStyleHashes` share `prerender`. Moving to a header-delivered CSP would allow `frame-ancestors` but lose Astro's per-page hashes.

## Where

- `astro.config.mjs`: `security.csp` (`directives`, `scriptDirective`, `styleDirective`)
- `src/media.ts`: `MEDIA_ORIGIN`
- `src/layouts/Base.astro`: frontmatter `transitions`, `speculation`, `touch`, `opener` and the `Astro.csp?.insertScriptHash` loop
- `src/markdown/diff.mjs`: `prerender`, `diffStyleHashes`
- `public/_headers`
- `docs/cloudflare.md`: Web Analytics dashboard setting
