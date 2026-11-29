# 0016. Join notes and posts into threads and draw one lane on the notes page

Status: Accepted — open question: how to draw two concurrent threads is not decided

## Context

A note can reply to an earlier note (`reply_to`), and a post can grow out of notes (`from`). The notes page (`/notes/`) is the whole feed, with a lane connecting a thread's rows. The home page lists only the latest notes, which are seldom one thread. Dates, the lane and years must line up with the text at three widths (below 40rem, 40 to 64rem, 64rem and up) without breaking a thread or adding lines. Screen readers cannot see the lane.

## Decision

- Data (`loadSite`, `feedRows` in `src/lib/content.ts`):
  - Items are sorted newest first; when a post and a note share the same minute, the post goes above.
  - Threads are built by union-find over item keys (`note:<id>`, `post:<id>`) from `reply_to` and `from`. A thread lists its items oldest first (a note page reverses it to read newest first, as the feed does) and carries the post that grew from it, if any. `reply_to` must name an existing, earlier note, and a note can grow into only one post; the build fails otherwise.
  - `rows(list, { lanes })` returns the feed rows. A day's date goes on its first row and the year only when it changes, both counted within that list only, so the same item can show a year on one page and not on another.
  - With lanes (the notes page) the list draws one lane; without (the home page's latest notes) none at all, because a lane there would only be stubs.
  - A row's lane is `none` (no thread here), `pass` (a thread goes by this row) or `node` (this row is on the thread), with `end` `top` / `bottom` on the thread's first and last row.
  - Threads that follow one another share the single lane. When two threads overlap in time, only the newer one is drawn and the build prints a warning (`[marginalia] two threads overlap in time; …`). The older thread's rows show no lane. How two concurrent threads should be drawn is not decided; the warning makes each case visible when it happens.
- The notes page includes a post that grew from a thread (`from` set), placed at the thread's end so the lane ends in it. A post written directly is not in the notes feed.
- Drawing (`src/components/Feed.astro`, `src/style.css`):
  - The lane is a 1px `--tx-faint` line with a dot level with the middle of the row's first line: a `--dot` (7px) dot for a note, a `--ring` (11px) ring with a dot inside for a post: a `--ring-edge` (1.5px) edge and a `--ring-gap` (2px) gap, drawn as two inset shadows over a filled circle, so it needs no extra element. The thread list under a note or a grown post shares these rules ([0008](0008-page-layout-back-link-and-pager.md)). Dashed (`.lane.pass`) means the thread only passes by these notes; solid with a dot means part of the thread.
  - Below 64rem the lane has its own column. If the feed has no thread (`.t:not(.has-lane)`), the column is removed so notes line up with what is above them.
  - Year label: on a day that starts a year, the year is a label one line above the date, so the date stays level with the note's first line. It stays inside the day's heading, so a screen reader hears "2026 11月25日" once. On phones it is inline before the date, followed by "年" (leaving spacing to `text-autospace: normal`, matching `fullDate`).
  - Phones: a post block has an edge, so the date above it gets 0.25rem, matching the meta line below: about 11px between the block's edge and the text on either side.
  - From 40rem: a post's dot and date align with the title inside its block (`1px + 0.75rem`, the border plus the top padding).
  - 40 to 64rem: the date column's left edge is the h1's, and the feed starts only `--space-start` (30.6px) below the h1, so a hung year would sit on the h1. Instead the year takes its own line in the date column and the text starts on the date's line below it. When a lane is drawn (`.t.has-lane`), `.day-date` is right-aligned so shorter dates and the year hug the lane rather than leaving an uneven gap. The lane runs through the year's line so a thread stays unbroken, and the dot moves down a line with the text.
  - From 64rem: the date and lane hang in the left margin, so notes, post blocks and the card all start at the column's edge, like an article. `.row .body` is `flow-root` because, as a plain block, the entry's -0.5rem top margin would collapse through it. The year hangs one line above the date and takes no line of the row; it lands beside the gap above the row (the h1's gap for the first row, the previous row's 2.25rem bottom padding later, which is more than a line).
  - Post blocks show the author's own excerpt in full, like a note; only other sites' link titles are ever truncated.
- A note on a thread gets visually hidden text saying where it connects ("回复 … 的碎念", "已写成文章《…》"), because screen readers cannot see the lane (`threadText`).
- The notes page passes `id="fold"` to the feed: going back from a note's page restores the scroll position, which can be at any row, so the whole feed is the render-blocking `#fold` target ([0020](0020-cross-document-view-transitions-and-prerendering.md)).

## Consequences

Two overlapping threads lose one lane until the open question is settled. Changing `.row .body` from `flow-root` collapses margins at 64rem. Changing the post block's border or padding means changing the `1px + 0.75rem` offsets. Removing the hidden thread text loses the thread structure for screen-reader users.

## Where

- `src/lib/content.ts`: `Thread`, `Lane`, `Row`, `loadSite`, `feedRows`
- `src/components/Feed.astro`: `laneClass`, `threadText`
- `src/pages/notes/index.astro`
- `src/style.css`: `.notes-feed`, `.row`, `.row .body`, `.day-date`, `.day-date .year`, `.lane`, `.lane.pass`, `.lane i`, `.lane i.post`, `.post-block`, `.post-excerpt`, `.t:not(.has-lane)`, the `width >= 40rem`, `40rem <= width < 64rem`, `width < 64rem` and `width >= 64rem` media queries
