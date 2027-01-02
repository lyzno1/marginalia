# 0026. Security and cache headers come from public/_headers

Status: Accepted

## Context

Workers static assets apply response headers from `dist/_headers`, copied from `public/_headers`. [`docs/cloudflare.md`](../cloudflare.md) records that the Cloudflare dashboard's HSTS is off and that Browser Cache TTL respects existing headers, so this file is the only source of these headers.

## Decision

- Every path gets HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` denying camera, microphone and geolocation, and `X-Frame-Options: DENY`.
- HSTS is `max-age=31536000` (browsers go straight to https for a year), without `includeSubDomains` or `preload`. Both are hard to take back once browsers have cached them, so they wait until every subdomain is known to be https.
- `X-Frame-Options: DENY` stays because the Content-Security-Policy is delivered in a `<meta>` tag, and `frame-ancestors` is ignored there ([0027](0027-content-security-policy.md)).
- `/_astro/*` gets `Cache-Control: public, max-age=31536000, immutable`, because Astro's build output file names carry a content hash and never change.
- `/llms.txt`, `/llms-full.txt` and `/*.md` set an explicit UTF-8 `Content-Type` (`text/plain; charset=utf-8` and `text/markdown; charset=utf-8`) so browsers and agents decode Chinese text cleanly ([0029](0029-llms-markdown-endpoints.md)).
- `/resume.pdf` gets `X-Robots-Tag: noindex`, because a PDF has no `<meta>` tag to carry it ([0033](0033-resume-page-and-pdf.md)).

## Consequences

Adding `includeSubDomains` or `preload` commits every subdomain to https for a year or longer. Serving anything without a hash under `/_astro/` makes browsers keep stale copies for a year. Removing `X-Frame-Options` lets other sites frame the pages.

Guarded by `src/platform.test.ts`: "HSTS covers this host only".

## Where

- `public/_headers`
- `src/platform.test.ts`
- docs/cloudflare.md: Cloudflare dashboard settings
