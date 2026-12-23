# 0032. A year of GitHub contributions as a static figure in a post

Status: Accepted

## Context

A year-in-review post wants one picture of the year. GitHub's own graph is green, needs a third-party image or script to embed, and at 53 columns its cells shrink to about 6px on a phone.

## Decision

- A post embeds a fenced ` ```contributions ` block: the year, then one line per month with one count per day. `vp run contributions -- <year>` prints it through the author's logged-in `gh`, up to today. The data sits in the post, so a build needs no network and an old post never changes.
- Levels step at 1, 10, 25 and 50 contributions. GitHub's own levels scale to the busiest day, so one 433-contribution day in 2026 put 272 days in the lowest step. Fixed steps also keep two years comparable.
- `renderContributionsHtml` draws one SVG path per level, about 7KB of HTML, with no script. Rounded corners come from a round-joined stroke. Colours are `--tx` mixed into `--inline`, so the figure stays in the warm greys ([0003](0003-colour-tokens-and-contrast.md)) and follows the scheme.
- The year is two half-year SVGs on one grid. From 30rem of container width they share a row, and June and July overlap in the one week they share. Below that they stack, which keeps cells near 11px on a phone.
- Month names are HTML, not SVG text, so they keep the site's type size. Weeks start on Sunday, as on GitHub. Days after the data ends are not drawn.
- Shades alone say when, not how much, so a row above the grid gives the total, the days with any contribution and the longest run of such days. They are computed from the counts, and a single day's count is not shown.
- The grid is one `role="img"` whose label repeats those three numbers. Feeds and Markdown exports carry that label as text ([0017](0017-rss-feed-full-posts.md), [0029](0029-llms-markdown-endpoints.md)), and reading time skips the block ([0011](0011-reading-time.md)). All of its text is Chinese.

## Consequences

A post published before the year ends keeps a gap at the end until the command is run again. An English translation ([0031](0031-english-translations-of-selected-posts.md)) cannot use the block as it is.

## Where

- `src/contributions/contributions.mjs`, `src/contributions/contributions.d.mts`, `src/contributions/contributions.test.ts`
- `scripts/contributions.ts`
- `src/markdown/remark-blocks.mjs`: `embedBlocks`
- `src/exports/feed.ts`, `src/exports/clean-markdown.ts`, `src/markdown/fences.ts`: `EMBEDS`
- `src/style.css`: `.contributions`
