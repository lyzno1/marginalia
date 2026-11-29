# 0008. Page layout: page end, home lists, back link, path and pager

Status: Accepted

## Context

Home, the notes feed, posts and note pages share one column ([0004](0004-type-scale-and-rhythm.md)). There is no header or footer; each page starts with a way up and ends with its content or its neighbours. The feed's own lane and dates are in [0016](0016-notes-feed-threads-and-lanes.md).

## Decision

- Page end: with no footer, `.page`'s bottom padding (4rem, 6rem from 40rem up, plus the safe-area inset) is where every page ends. It is enough room that the last item reads as the end, not as cut off.
- Home post list: one heading per year (`.year-h`), and rows carry only "11月12日". Section headings (`.sec-h`, `.sources h2`) sit at weight 500 in `--tx-2` so they lead above `.year-h` (`--tx-3`, weight 400). Year groups are 1.5rem apart, more than the 0.5rem between rows. Everything stays in the column at every width, so titles, notes and the card share one left edge. The date sits to the right of the title on its first line, so a post is one line, not two. With a mouse (`(hover: hover) and (pointer: fine)`), `.post-list-title` hides its underline at rest and shows it on hover, like the other navigation titles, so the view transition to the post's un-underlined `<h1>` has no line to drop. On touch it keeps the faint underline every link has: with no hover, a title that grew its underline only on the tap flashed it just before the page changed.
- Home latest notes (`.t.compact`): a short list under its own "碎念" heading, not a timeline: no day headings and no lane ([0016](0016-notes-feed-threads-and-lanes.md)), nothing beside the text. Each note's date goes in its time link instead and reads "6月14日 18:03", with the year only on a note from a different year than the newest one (the same way the post list's year labels change only between groups). Notes are 1.5rem apart, as the year groups: well clear of the 0.625rem between a note's text and its meta line, so each note reads as one item, but not the feed's 2.25rem, which spaces out days.
- Back link (`.back`): above every page but home and a note's page. It goes one level up, not to the page you came from: browser back already returns there with its scroll position, so the link is for readers who arrived from elsewhere and lands at the top of the page above, as a post's "← yyh" lands at the top of home. Home's "全部碎念 →" (`.back.more`, spaced by `.home-sec > .more`) looks the same. The page's end has no second one; it ends with the content or the pager. It is body size, not small text, because it is the page's navigation and its first item, and the home card's name is this size too. It is grey so the title below leads. The arrow is the card's line icon (`#i-arrow-left` / `#i-arrow-right`), not a font "←". The left arrow's stroke starts 4.1 units into its 24-unit box (x = 5, less half the 1.8 stroke), so a back link that starts with it moves left by that much (`--icon-size`, 0.95em, x 4.1 / 24: about 2.8px) and the arrow's tip lines up with the title and text below. Matched on `#i-arrow-left`, not on the icon being first, because `:first-child` ignores text and would also catch "全部碎念 →".
- Path (`.crumbs`): a note's page sits two levels down (home, then the notes feed), and a single "← 碎念" sent a reader who came from home's latest notes to a feed they had not seen, one more step from home. It starts with "yyh / 碎念" instead, both links, so either level is one click away. Other pages are one level down and keep the arrow: an arrow names one way back, a path names where the page is. The path has no arrow, because an arrow in front of "yyh" reads as belonging to that link only. Each link is a `.back` (same size, colour and touch area), inside `<nav aria-label="位置">` with an `<ol>`, the usual breadcrumb markup. The current note is not a step: its name is the excerpt, too long for one line. The "/" is `--tx-faint`, from `content: '/' / ''` so screen readers skip it, with 0.5rem each side, so the two links' 44px touch areas (8px past each side) do not meet. "碎念" goes to `/notes/` with no `#n-<id>`: like the back link, it lands at the top.
- Pager (`src/components/Pager.astro`): a post or note page ends with its older and newer neighbours, as docs sites do.
  - Two cells, older left, newer right and right-aligned; stacked on phones. The whole cell is the link. Bordered and unfilled, so it reads as page chrome, not content. A newer one alone still sits in the right column.
  - A missing side is left out; with neither, nothing is drawn and the page ends with its own content (the back link above is the way home).
  - `prev` is older and `next` is newer. Items run newest first, so the older item is at index + 1 in both `src/pages/[id].astro` and `src/pages/notes/[id].astro`.
  - Note neighbours are named by the same excerpt their own page uses as its heading. Post titles are bold everywhere, so the post pager passes `bold`; note excerpts are plain.
  - The `aria-label` names what the items are neighbours of ("相邻文章", "相邻碎念"), without "导航", because the `nav` role already says that. A visually hidden colon after the word makes a link read "上一篇：标题", not "上一篇标题".
- Note page: `.note-page .note` copies the feed `.entry` box (a negative margin plus equal padding, adding nothing to layout), so a note's view transition moves between two boxes of one size ([0020](0020-cross-document-view-transitions-and-prerendering.md)). A visually hidden `<h1>` gives the page its document heading without disturbing layout or the post-title view transition selector.
- Thread list (`.sources`, on note pages and grown posts): draws the feed's lane: the line, dot and ring rules are shared with `.lane` (sizes in [0016](0016-notes-feed-threads-and-lanes.md)), and `.sources` only sets their position, so the thread looks the same on every page. On a note page, the current entry inside `.sources` steps down to `--tx-2` with a `--tx` dot so it marks position without competing with the main note above.
- Clickable cards (`.link`, `.post-block`, `.pager-link`) step to `--hover` on pointer hover and `--line` on `:active`, matching buttons' press feedback.

## Consequences

Reversing item order breaks the prev/next index arithmetic in both page files. Removing the hidden colon runs word and title together for screen readers. Changing the `.entry` box without `.note-page .note` makes the note's morph change size. Narrowing the space round the path's "/" below 0.5rem makes its two touch areas overlap.

## Where

- `src/style.css`: `.page`, `.home-sec`, `.post-years`, `.post-list`, `.year-h`, `.t.compact`, `.entry`, `.back`, `.crumbs`, `.back:has(> .icon use[href='#i-arrow-left'])`, `.home-sec > .more`, `.pager*`, `.note-page .note`
- `src/components/Feed.astro`: `when`
- `src/components/Pager.astro`
- `src/pages/index.astro`, `src/pages/notes/index.astro`, `src/pages/[id].astro`, `src/pages/notes/[id].astro`, `src/pages/404.astro`
