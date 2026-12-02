# 0029. Machine-readable llms.txt, llms-full.txt and per-post Markdown endpoints

Status: Accepted

## Context

Readers and AI agents often want a clean Markdown copy of the site or a single post without scraping HTML, client islands, or Shiki markup. Adding visible UI links would add noise to the single-column reading layout.

## Decision

- Emit three static text endpoints with no visible links in the page UI (like `robots.txt` and `sitemap-index.xml`):
  - `/llms.txt` (`src/pages/llms.txt.ts`): site summary, post index pointing at each post's `.md` URL with date and summary, and pointers to `/llms-full.txt`, `/notes/` and `/rss.xml`.
  - `/llms-full.txt` (`src/pages/llms-full.txt.ts`): all posts and notes in one Markdown document, newest first.
  - `/<slug>.md` (`src/pages/[id].md.ts`): a standalone clean Markdown file for each post.
- `cleanMarkdown` in `src/exports/clean-markdown.ts` strips MDX `import`/`export` lines, Shiki `[!code ...]` comments, custom fence metadata (`id`, `diff-from`; `label` becomes a bold heading above the fence) and `&nbsp;` entities, rewrites standalone post images (`diagram.svg` -> `/img/diagram.svg`) and root-relative links to absolute URLs, and replaces `<…Demo />` tags with a link to the nearest heading on the live page using the `slug` list from Astro's `render()` `headings` (matching `rehypeHeadingIds` and `forFeed`, [0017](0017-rss-feed-full-posts.md)).
- `noteMarkdown` renders attached note photos as `[图片]` (or `[实况图片]` when `live: true`, [0018](0018-note-photos-and-lightbox.md)), appending `：<alt>` when alt text is present, and link cards as `[title](url)`. `postMarkdown`'s "由这几条碎念写成" list puts the same link and photo markers (`noteExtras`) after each source's text on its one line, so a source note that is only a photo still says what it shows instead of ending at the colon.
- `llms.txt` and `llms-full.txt` are reserved names in `RESERVED_NAMES` ([0009](0009-content-files-dates-and-site-data.md)), and `public/_headers` sends UTF-8 `Content-Type` headers for them and `/*.md` ([0026](0026-response-headers.md)).

## Consequences

Any new MDX-only syntax in posts needs a cleanup rule in `src/exports/llms.ts` so raw JSX or build directives do not leak into the Markdown output.

## Where

- `src/exports/clean-markdown.ts`: `cleanMarkdown`
- `src/exports/llms.ts`: `postMarkdown`, `noteMarkdown`, `llmsIndex`, `llmsFull`
- `src/exports/llms.test.ts`
- `src/pages/llms.txt.ts`, `src/pages/llms-full.txt.ts`, `src/pages/[id].md.ts`
- `src/content.ts`: `RESERVED_NAMES`
- `public/_headers`
