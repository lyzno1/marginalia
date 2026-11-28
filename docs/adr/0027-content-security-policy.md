# 0027. A per-page Content-Security-Policy with hashes, emitted by Astro

Status: Accepted

## Context

The site is static and loads nothing from other origins, so a strict policy costs nothing to keep. Pages do carry inline content that a strict policy would block: three `is:inline` scripts in `src/layouts/Base.astro`, Shiki's token colours in `style` attributes, and the `<style>` elements inside each diff's declarative shadow root. Astro hashes the scripts and styles it processes itself, but not `is:inline` or `set:html` scripts. A CSP delivered in `<meta http-equiv>` cannot carry `frame-ancestors`.

## Decision

- `security.csp` in `astro.config.mjs` makes Astro emit a `<meta http-equiv="content-security-policy">` on every page, with the hashes of that page's own scripts and styles. Directives: `default-src 'self'`, `img-src 'self' data:`, `base-uri 'none'`, `form-action 'none'`, `object-src 'none'`.
- `style-src` is `'self'` plus hashes, with `'unsafe-inline'` only for style attributes (Astro writes it as `style-src-attr 'unsafe-inline'`). Shiki colours each token through `style="--shiki-light:…;--shiki-dark:…"` attributes ([0010](0010-markdown-pipeline-and-post-conventions.md)), and the icon sprite has a `style` attribute too. `<style>` elements still need a hash.
- The three `is:inline` scripts in `Base.astro` get their hashes from the frontmatter through `Astro.csp.insertScriptHash`, computed with SHA-256 from the same strings the template prints:
  - `transitions`, `view-transitions.js` inlined through `?raw` ([0020](0020-cross-document-view-transitions-and-prerendering.md))
  - `speculation`, the speculation rules ([0020](0020-cross-document-view-transitions-and-prerendering.md))
  - `touch`, the iOS `touchstart` listener ([0006](0006-touch-targets-and-press-states.md))
- The JSON-LD `<script type="application/ld+json">` is a data block that the browser never runs, so it needs no hash.
- The @pierre/diffs shadow-root `<style>` elements get hashes from `diffStyleHashes()` in `src/lib/diff.mjs`, passed as `styleDirective.hashes`. It renders a sample diff with the same options and CSS as every real diff, so the hashes cannot drift from what the pages carry ([0015](0015-diffs-with-pierre-diffs.md)).
- `frame-ancestors` cannot go in a meta CSP, so `X-Frame-Options: DENY` in `public/_headers` stays ([0026](0026-response-headers.md)).
- Checked in a browser: no CSP violations on any page, the demos hydrate, and the lightbox opens.

## Consequences

A new inline script must print a string whose hash goes through `insertScriptHash`, or it is blocked; editing one of the three strings changes its hash automatically. A new third-party resource needs its origin added to the directives. Changing the diff options in one place and not the other cannot happen, because `renderDiff` and `diffStyleHashes` share `prerender`. Moving to a header-delivered CSP would allow `frame-ancestors` but lose Astro's per-page hashes.

## Where

- `astro.config.mjs`: `security.csp` (`directives`, `styleDirective`)
- `src/layouts/Base.astro`: frontmatter `transitions`, `speculation`, `touch` and the `Astro.csp?.insertScriptHash` loop
- `src/lib/diff.mjs`: `prerender`, `diffStyleHashes`
- `public/_headers`
