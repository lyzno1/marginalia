# 0025. The site has one address, served as Workers static assets

Status: Accepted

## Context

The site is a static Astro build deployed to Cloudflare Workers static assets. Astro is configured with `trailingSlash: 'always'`. Posts used to live at `/posts/<slug>/` and now live at `/<slug>/` ([0009](0009-content-files-dates-and-site-data.md)).

## Decision

- `wrangler.jsonc` routes only the custom domain `yyh.moe`. `www.yyh.moe` redirects to it through a Cloudflare Rules redirect, outside this repo; [`docs/cloudflare.md`](../cloudflare.md) records its details. `workers_dev: false` and `preview_urls: false`: no `*.workers.dev` address and no per-version preview URLs, so the site has exactly one address.
- Immutable note photos and Live Photos live separately in the Cloudflare R2 bucket `marginalia-media`, served solely through the custom domain `https://media.yyh.moe` with the public `r2.dev` subdomain disabled so media also has a single canonical address ([0018](0018-note-photos-and-lightbox.md)). A Cloudflare Cache Rule on `media.yyh.moe` (`cache: true`, respecting origin TTLs) ensures edge caching covers Live Photo `.mp4` objects as well as `.webp` images ([`docs/cloudflare.md`](../cloudflare.md)).
- `assets.not_found_handling: "404-page"` serves `dist/404.html` with status 404 for any missing path; `src/pages/404.astro` builds that file.
- `assets.html_handling: "auto-trailing-slash"` is the default but is stated explicitly because it matches `trailingSlash: 'always'`: `foo/index.html` is served at `/foo/`, and `/foo` redirects there.
- `public/_headers` and `public/_redirects` are copied to `dist/`; Wrangler reads them and does not serve them ([0026](0026-response-headers.md)).
- `public/_redirects` sends `/posts/*` to `/:splat` with a 301, so old post links keep working.
- The sitemap lists every page except the 404 page and the résumé ([0033](0033-resume-page-and-pdf.md)); `public/robots.txt` points at it.

## Consequences

Turning on `workers_dev`, preview URLs or R2's `r2.dev` subdomain creates duplicate addresses for the same content. Changing `html_handling` or `trailingSlash` alone makes URLs disagree with the build output. Any future page under `/posts/` is caught by the redirect. The www redirect and R2 / Cache Rule settings live in the Cloudflare dashboard, not in this repo.

## Where

- `wrangler.jsonc`
- `astro.config.mjs`: `site`, `trailingSlash`, the `sitemap` filter
- `src/media.ts`: `MEDIA_ORIGIN`, `MEDIA_BUCKET`
- `src/pages/404.astro`
- `public/_redirects`, `public/robots.txt`
- README.md: deployment
- docs/cloudflare.md: Cloudflare dashboard settings
