# 0016. Show replies and grown posts as links in each note's meta line

Status: Accepted

## Context

A note can reply to one earlier note (`reply_to`), and a post can grow out of several notes (`from`). Replies form a tree: one note can have several replies, and a reply can have its own. The notes page (`/notes/`) is the whole feed, newest first. Dates and years must line up with the text at three widths (below 40rem, 40 to 64rem, 64rem and up).

A line drawn down the feed only fits a chain: two replies to the same note read as one replying to the other, and two groups that overlap in time cannot share one line. Text naming the parent fits any shape.

## Decision

- Data (`loadSite`, `feedRows` in `src/content.ts`):
  - Items are sorted newest first; when a post and a note share the same minute, the post goes above.
  - `parentOf(id)` is the note's `reply_to`; `ancestorsOf(id)` follows it to the root (parent first); `childrenOf(id)` lists the direct replies, oldest first; `postOf(id)` is the post whose `from` lists the note.
  - The build fails when `reply_to` names a missing or not earlier note, when `from` names a missing note or the same note twice, when a note is in two posts' `from`, and when a post's `date` is not later than every note in its `from`. Each error names the files.
  - `rows(list)` returns the feed rows. A day's date goes on its first row and the year only when it changes, both counted within that list only, so the same item can show a year on one page and not on another.
- The notes page includes posts that grew from notes (`from` set), at their own date, with "由碎念写成" linking to the post's sources. A post written directly is not in the notes feed.
- Relations (`src/notes/Relations.astro`) follow the time in a note's meta line, each after a `.sep`, with dates from `shortDate` ([0008](0008-page-layout-back-link-and-pager.md)). The text is visible, so screen readers need no hidden copy.
  - Feed and home: "回复 3月18日 23:53" (the date links to the parent) and "写成了文章《标题》" (the title links to the post). Replies are found from the note's page.
  - Note page: only the grown post link goes in the focal note's meta line; ancestors run chronologically above it and one level of direct replies sits below it in `<section class="sources">` without a connecting line ([0008](0008-page-layout-back-link-and-pager.md)).
- The post link sits in `.meta .grown`, a flex box, so the link is a flex item: the title view transition sets `display: block` on it ([0020](0020-cross-document-view-transitions-and-prerendering.md)), which would otherwise break the meta line.
- Feed layout (`src/notes/Feed.astro`, `src/style.css`):
  - Below 40rem the date is a line above the row's text.
  - Year label: on a day that starts a year other than this one, the year is a label one line above the date (this year's notes come first and carry none, as in [0008](0008-page-layout-back-link-and-pager.md)), so the date stays level with the note's first line. It stays inside the day's heading, so a screen reader hears "2026 11月25日" once. On phones it is inline before the date, followed by "年" (leaving spacing to `text-autospace: normal`, matching `fullDate`).
  - Phones: a post block has an edge, so the date above it gets 0.25rem, matching the meta line below: about 11px between the block's edge and the text on either side.
  - From 40rem: a post's date aligns with the title inside its block (`1px + 0.75rem`, the border plus the top padding).
  - 40 to 64rem: a 5.5rem date column, left-aligned, 0.75rem from the text. Its left edge is the h1's, and the feed starts only `--space-start` (30.6px) below the h1, so a hung year would sit on the h1. Instead the year takes its own line in the date column and the text starts on the date's line below it.
  - From 64rem: the date hangs in the left margin, right-aligned 1.5rem left of the column's edge, so notes, post blocks and the card all start at that edge, like an article. 1.5rem (`--gutter` at this width) keeps the date clear of a post block's border, which sits on that edge; the 0.75rem of 40 to 64rem works there only because left-aligned dates mostly end short of their column. `.row .body` is `flow-root` because, as a plain block, the entry's -0.5rem top margin would collapse through it. The year hangs one line above the date and takes no line of the row; it lands beside the gap above the row (the h1's gap for the first row, the previous row's 2.25rem bottom padding later, which is more than a line).
  - Row rhythm uses whitespace alone (no horizontal divider rules, keeping borders strictly for content objects as in [0008](0008-page-layout-back-link-and-pager.md)): `2.25rem` between days and `1.5rem` between entries on the same day.
  - Post blocks show the author's own excerpt in full, like a note; only other sites' link titles are ever truncated.
- The notes page passes `id="fold"` to the feed: going back from a note's page restores the scroll position, which can be at any row, so the whole feed is the render-blocking `#fold` target ([0020](0020-cross-document-view-transitions-and-prerendering.md)).

## Consequences

The feed no longer shows a reply chain at a glance; a reader follows "回复 …" links or opens a note's page. Changing `.row .body` from `flow-root` collapses margins at 64rem. Changing the post block's border or padding means changing the `1px + 0.75rem` offset. Moving the post link out of `.meta .grown` breaks the meta line during the title transition.

## Where

- `src/content.ts`: `Row`, `loadSite` (`parentOf`, `ancestorsOf`, `childrenOf`, `postOf`), `feedRows`
- `src/notes/Relations.astro`
- `src/notes/Feed.astro`
- `src/pages/notes/index.astro`
- `src/style.css`: `.notes-feed`, `.row`, `.row .body`, `.day-date`, `.day-date .year`, `.post-block`, `.post-excerpt`, `.meta .grown`, the `width >= 40rem`, `40rem <= width < 64rem` and `width >= 64rem` media queries
