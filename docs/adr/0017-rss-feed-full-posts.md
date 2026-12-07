# 0017. RSS carries full posts, rewritten for feed readers, and passes the W3C validator

Status: Accepted

## Context

The RSS endpoint has to render collection entries, including `.mdx` posts with React demos, from a route that is not a page. A feed reader has none of the page's CSS, scripts or SVG sprite, and drops `<template>`, and with it declarative shadow DOM, which would remove diffs entirely.

## Decision

- A post goes into the feed in full, rendered the way its page renders it, demos included (which is why the React renderer is loaded), then cut down by `forFeed()`. The Astro Container API (`experimental_AstroContainer`) is how an endpoint renders an entry's `<Content />`. When a post grew from notes (`from`), the same "由这条碎念写成" / "由这几条碎念写成" list shown on the post page and in `postMarkdown` ([0029](0029-llms-markdown-endpoints.md)) is appended as an `<h2>` and `<ul>` of the source notes' bodies, links, images and timestamp links.
- Items are newest first, so `lastBuildDate` is the first item's time.
- An `atom:link rel="self"` is included because the W3C feed validator asks for it.
- Notes get a `description` (an 80-character excerpt) ahead of `content:encoded`, because feed readers want one (W3C validator).
- Note images use the same large WebP copy the lightbox opens (`mediaFullUrl` from `src/media.ts`, [0018](0018-note-photos-and-lightbox.md)); Live Photos degrade to their still image in the feed.
- Times are converted with `site.utcOffset` ([0009](0009-content-files-dates-and-site-data.md)).
- `forFeed` rewrites the tree:
  - `<astro-island>` (a demo) becomes a line pointing to the demo on the page, linked to the nearest heading above it so the link lands next to the demo.
  - `<figure class="diff">` becomes the diff as plain text in `<pre><code class="language-diff">`, with `+`, `-` or a space in front of each line. Lines are read from the elements @pierre/diffs marks with `data-line` and `data-line-type` (`context`, `change-addition`, `change-deletion`); the gutter repeats them without `data-line`, so it is skipped. If no lines are found (an upgrade renamed them), the build fails rather than the feed silently losing the diff.
  - `.code-copy`, `.code-status` and `svg.icon` are removed: the copy button, its message and the sprite icons do nothing there ([0013](0013-code-block-frame-and-copy-button.md)). `<script>`, `<style>`, `<link>`, `<template>` and HTML comments are removed.
  - Shiki's `<pre>` becomes a bare `<pre><code class="language-…">`. Its colours are only CSS variables for the site's stylesheet, so inline styles inside it are dropped, and the language moves from `<pre data-language>` to `<code>`, where readers that highlight look for it.
  - Root-relative `src` and `href` become absolute; protocol-relative `//` is left alone.

## Consequences

The Container API is experimental and may change between Astro versions. Dropping the React renderer breaks `.mdx` posts with demos in the feed. A @pierre/diffs upgrade that renames `data-line-type` values fails the build here, by design. A new page-only widget needs its own rule in `forFeed`, or it leaks into the feed.

## Where

- `src/pages/rss.xml.ts`: `container`, `GET`
- `src/media.ts`: `mediaFullUrl`
- `src/exports/feed.ts`, `src/exports/feed.test.ts`: `DROP`, `MARK`, `plainDiff`, `demoNote`, `forFeed`
- `src/markdown/diff.mjs`, `src/markdown/code-block.mjs`
- `src/site.ts`: `utcOffset`
