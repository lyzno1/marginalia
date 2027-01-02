# 0033. The résumé is one page whose print layout is the PDF

Status: Accepted

## Context

The résumé is needed as a link and as a PDF to send. Two files kept by hand drift apart. Chrome embeds variable fonts, which include the system's PingFang SC and SF, as Type 3: some PDF readers then lose the spaces between English words and split the email address, and an applicant tracking system may do the same. Cloudflare's Linux build has neither the system fonts nor Chrome.

## Decision

- All text lives in `src/resume/resume.ts`. `/resume/` renders it, and the PDF is that page printed.
- `vp run resume` prints the page with local Chrome to `public/resume.pdf`, which is committed. It swaps in static Inter and Noto Sans SC (`@fontsource/*`, 400, 500 and 600), which embed as TrueType and extract correctly. Only the export uses them; the site keeps its system fonts ([0004](0004-type-scale-and-rhythm.md)).
- The export also writes a hash of the text to `src/resume/exported.json`, and a test fails when the text has changed since.
- Nothing on the site links to the page. It is `noindex`, the sitemap leaves it out, and the PDF gets `X-Robots-Tag: noindex` ([0026](0026-response-headers.md)). `robots.txt` does not block either, because a crawler that cannot fetch a page never sees its `noindex`. Both are still public to anyone with the address or the repository.
- Layout: section titles sit alone in a narrow left column, and everything else shares one left edge, so a project never reads as a peer of the section it belongs to. Space separates sections, not rules. Below 40rem it is one column.
- Print is one A4 page on white in either colour scheme. Text is set ragged, not justified: with this many English words, justifying opens uneven gaps.

## Consequences

The hash covers the text only, so a change to the layout, the styles or the fonts needs `vp run resume` by hand. After a change, check that the PDF is still one page.

Guarded by `src/resume/resume.test.ts`: "the PDF was exported from the current text", "search engines are told to skip the PDF".

## Where

- `src/resume/resume.ts`, `src/resume/Inline.astro`, `src/resume/content-hash.ts`, `src/resume/exported.json`, `src/resume/resume.test.ts`
- `src/pages/resume.astro`
- `scripts/resume.ts`, `public/resume.pdf`
- `src/style.css`: `.resume*`, `@page resume`, `@media print`
- `public/_headers`, `astro.config.mjs`: the `sitemap` filter
