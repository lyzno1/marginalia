# 0010. Markdown runs on unified with a few build-time conventions and site-coloured Shiki

Status: Accepted

## Context

Posts should stay plain Markdown, readable and portable, while the site needs link cards, figures, code pairs, diffs, boxed tables and linkable headings. Some posts are `.mdx` with interactive React demos. Code blocks are the one place on the site where colour is allowed. Astro's default Markdown processor is Sätteri, its native pipeline, which cannot run the site's remark plugins. Astro adds heading ids after the user's rehype plugins, so a rehype plugin that links headings would otherwise see no ids.

## Decision

- React is integrated only for the interactive demos inside `.mdx` posts; they live in `src/demos/` and the post imports them. MDX inherits the `markdown` settings, so `.md` and `.mdx` render the same way.
- `markdown.processor` is `unified()`, not the default Sätteri, so the conventions in `src/markdown/remark-blocks.mjs` can run.
- `remarkBlocks` applies the post conventions that `CONTENT.md` lists for the author; everything else is ordinary Markdown. What is not in `CONTENT.md`:
  - The label header of a code block is drawn by the Shiki transformer ([0013](0013-code-block-frame-and-copy-button.md)), so the `.code-pair` wrapper adds no label of its own.
  - `public/img/` is for diagrams. A raster file there fails the build, because photos have one path: a ` ```gallery ` block ([0018](0018-note-photos-and-lightbox.md)).
  - Fenced blocks the site draws (`music`, `contributions`, `gallery`) are listed once, as `EMBEDS` in `src/markdown/fences.ts`; the page flags, the exports and reading time all read that list. They must sit at the top level of a post.
  - Diffs: [0015](0015-diffs-with-pierre-diffs.md). Inline code with spaces gets `.spaced`: [0007](0007-long-word-wrapping.md). A table gets two wrappers, `.table-box` and `.table-scroll`: [0014](0014-sideways-scrollers-fades-and-tab-stops.md).
- Note text is Markdown too, so the inline styles a post's text gets (inline code, `.code-glue`, `.spaced`, blockquotes, unclassed lists and their markers) are written for `:is(.prose, .entry, .note, .sources li)`: a post's `.prose`, a feed or home row, a note's page, and a note quoted in a source list or thread. Without that, inline code in a note had only the browser's monospace and a list lost its bullets to the reset. Source lists decorate only their own items (`.sources > :is(ul, ol) > li`, `ol.sources > li`), so a list inside a quoted note does not get the list's dots and thread line ([0008](0008-page-layout-back-link-and-pager.md)).
- `rehypeHeadingIds` is listed explicitly before `rehypeHeadingLinks`, so headings have ids for the links to point at. Astro keeps an id that is already set, so its own later pass does no harm.
- `rehypeHeadingLinks` makes a post's h2 and h3 links to themselves (`<h2 id="x"><a class="h-link" href="#x">…</a></h2>`), so a section's address can be copied from its heading. Its look is in [0004](0004-type-scale-and-rhythm.md). Notes are left alone (only files under `posts/`), and a heading that already holds a link is skipped, because links don't nest.
- Shiki uses Pierre's light and dark themes with `defaultColor: false`: colours are emitted as CSS variables (`--shiki-light`, `--shiki-dark`) on each token's `style` attribute, and `src/style.css` picks one with `light-dark()`. Those style attributes are why the CSP allows inline style attributes ([0027](0027-content-security-policy.md)).
- The `marginalia-site-colours` transformer deletes the `<pre>` inline style, so the block's background and border come from the site, not the theme. It also deletes the style of any span whose colour is exactly each theme's `editor.foreground` (the `PLAIN` pair), so plain text takes the site's own text colour and only real syntax colours remain.
- `transformerNotationHighlight` and then `transformerCodeBlock` follow it.

## Consequences

Switching to Sätteri drops the conventions. Removing the explicit `rehypeHeadingIds`, or moving `rehypeHeadingLinks` before it, leaves headings without links. Changing Pierre themes needs no change to `PLAIN`, since it reads the themes' foreground, but the string match is exact (after lowercasing): if Shiki changes how it writes the style, plain text starts showing the theme colour.

## Where

- `astro.config.mjs`: `PLAIN`, `integrations`, `markdown.shikiConfig` (`marginalia-site-colours`), `markdown.processor`
- `src/markdown/remark-blocks.mjs`, `src/markdown/remark-blocks.test.ts`: `linkCard`, `figure`, `walk`, `inlineCode`, `embedBlocks`, `remarkBlocks`
- `src/markdown/fences.ts`, `src/markdown/fences.test.ts`: `EMBEDS`, `embedsIn`
- `src/markdown/rehype-heading-links.mjs`, `src/markdown/rehype-heading-links.test.ts`: `rehypeHeadingLinks`
- `src/content.config.ts`: `posts`
- `src/style.css`: `.astro-code span[style]`, `.code-pair`, `.links`, `.media`, the inline code, blockquote and list rules under `:is(.prose, .entry, .note, .sources li)`, `.sources` items
- `CONTENT.md`
