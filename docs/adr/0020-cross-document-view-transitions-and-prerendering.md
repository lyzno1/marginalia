# 0020. Cross-document view transitions name one element, render-block on #fold, and prerender likely links

Status: Accepted

## Context

Cross-document navigation should feel continuous: the page fades, and one element moves to its new place, a post's title between a list and the post, a note between the feed and its page. Constraints:

- Two elements with the same `view-transition-name` make the browser skip the transition, and a name left on a page kept in the back/forward cache would join its next transition.
- `pagereveal` fires before the first frame, which a module script can miss.
- Firefox has no cross-document view transitions; it fires neither `pageswap` nor `pagereveal` and just navigates.
- Astro puts the stylesheets last in `<head>`. In Chrome, a script in `<head>` ahead of those stylesheets (the transitions script, or the speculation rules) drops the cross-document view transition on any page that is still being parsed when its first frame is drawn. A long post hits this every time.
- Without a render-blocking target the browser waits for the whole document before the first paint, which is only slower.
- Prefetching fetches only the HTML and is cheap; prerendering loads the whole page ready to show and is expensive. Chrome caps both, so a long notes page only loads the few links in view.
- Prerendering often does not happen (memory or battery limits, other browsers), and Firefox and Safari do not prefetch either. A resource the new page waits on before its first paint and the old page did not load costs one more round trip. Measured on 2026-11-29: from the home page, a post that also linked `VersionTabs.*.css` (3 KB) painted about 290 ms after the click with the HTML prefetched, and about 60 ms once that file was cached.
- Astro splits CSS by page: a stylesheet that only some pages import becomes a file only those pages link.

## Decision

CSS:

- `@view-transition { navigation: auto }`, an at-rule outside the layers. The page itself only fades: the old one out in 120ms, the new one in over 200ms.
- A post title (list to h1) and a note (feed to its page) morph in 300ms with `--ease`. `src/lib/view-transitions.js` sets `data-vt`, which `@layer motion` turns into `view-transition-name` (`post-title`, `note`).
- Every title the morph pairs wraps the same way: one rule over the home list's `.post-list-title`, the notes feed's `.post-title`, a note's grown-post link (`.sources li.grown p:first-child`, so the link inherits it in either display) and the post's `.article > h1` sets `text-wrap: balance` and `overflow-wrap: anywhere`.
  - Balance puts the breaks where the lines come out nearly equal, which depends on the words, not on the box width, so two copies with the same number of lines break at the same characters. Plain wrapping breaks where the box runs out, and a list title shares its row with the date while the h1 has the whole column and is 1.25 times larger, so the two differ by a character at most phone widths. With the h1 alone balanced, they differed at every width a title takes two lines, and the morph showed two different images.
  - `anywhere`, not the inherited `break-word`: during the morph the title is `width: fit-content`, and `break-word` leaves a long token in the min-content size, so at 320px a 50-character token widened the box past the screen.
  - Not `word-break: keep-all` (hyoban.cc uses it for its pager titles, 349e1c9c): it breaks mixed titles at their spaces ("Next.js 的 loading.tsx / 为什么请求再快也会出现"), but a Chinese run with no spaces then breaks only where it overflows, at any character and without line-breaking rules, so "越来越 / 低" and a line holding only "，" appeared at 320px.
  - Measured on 2026-11-29 at 320, 375, 402 and 768px with mixed, all-Chinese, Chinese-with-comma, English and long-token titles: the breaks matched everywhere except where the line counts differ, and nothing overflowed.
- The title's box is its text (`display: block; width: fit-content`), so both snapshots hold the same words. The h1 is 1.25 times the list title and the morph scales it evenly; a snapshot keeps its aspect ratio, so nothing stretches.
- No crossfade for those two: old and new are the same text in the same type, and a crossfade shows both at half strength, a double image wherever lines don't align exactly. The new snapshot is there in full from the start, on top; the old one under it is gone in 90ms (`mix-blend-mode: normal`).
- Title snapshots are centred vertically (`inset-block-start: 50%; translate: 0 -50%`). Each is drawn as wide as the moving box; the h1's lines are 1.4 high and a list title's 1.8, so at one width the old one is taller and, hung from the top, its text would sit a few pixels low and show as a second image while fading.
- A note's page box matches its feed box ([0008](0008-page-layout-back-link-and-pager.md)).

Script (`src/lib/view-transitions.js`, which starts with `// @ts-check`, so its JSDoc types are checked):

- On `pageswap` and `pagereveal` it finds this page's half of the pair (`pair`) and sets `data-vt` on that one element only until `transition.finished`. Each pair is the same element on either side, so it does not matter which page is being left. `name` takes the other page's URL as `string | null | undefined`, the types the two events give.
- It names the new page's element only when its lines break at the same characters as the old one's (`breaks`, the offsets where each line starts, measured with the name already set, so in the snapshot's layout; an element whose first child is not text, such as a note, gives an empty string on both sides). The leaving page stores them as its history entry's state (`navigation.updateCurrentEntry`) on `pageswap`, or `null` when it names nothing, and the new page reads them from `navigation.activation.from.getState()` on `pagereveal`. The script already needs `navigation.activation` to know where it came from, so every browser that morphs titles has this API. Breaks still differ where one copy just fits on one line and the other does not, or where a long token breaks by overflow. Then the old title only fades out where it was.
- It names an element only while it is on screen (`onScreen`). Going up from a note's page lands at the top of the feed or home, where that note's row may be further down; a morph to it would fly the note out of the window. With no name on the new side, the old note only fades out where it was (`vt-out`, 90ms).
- With `prefers-reduced-motion: reduce` it sets no names, so only the crossfade runs, rather than turning the transition off as is usually advised ([0019](0019-reduced-motion-in-the-motion-layer.md)).
- A post's page is recognised by an `h1` with a `.date` right after it (`.article > h1:has(+ .date)`); the 404's h1 has none.
- From a post, the notes page counts as a pair only when the post has a `#sources` list, because the notes page shows only posts that grew from notes.
- Between two posts (the pager's older and newer) nothing moves; the pages only fade. The pager sits at the page's foot and the new page opens at its top, so the title would fly the whole window height, and the next post is not the link you clicked turning into a page, as a list's title is.

Placement and loading (`src/layouts/Base.astro`):

- `<link rel="expect" href="#fold" blocking="render">` in `<head>`: the new page is painted, and its snapshot taken, only once the element with `id="fold"` is parsed. `#fold` is the last thing each page shows on its first screen: the home page's post list section, the notes feed ([0016](0016-notes-feed-threads-and-lanes.md)), a post's date line, the note, the 404's text.
- The transitions script, inlined from `view-transitions.js?raw`, and the `speculationrules` script are the first things in `<body>`, not in `<head>`: after the stylesheets, and still before `#fold`, so the `pagereveal` listener is in place before the first frame. Both are `is:inline` and carry CSP hashes ([0027](0027-content-security-policy.md)).
- Speculation rules follow Chrome's two-step pattern: `prefetch` with eagerness `eager` (on a phone once a link has been on screen for a moment, on a desktop as soon as the pointer is on it) and `prerender` with eagerness `moderate` (hover or press on a desktop; on a phone, the large links near the last tap). The page behind a link then shows at once and its transition starts straight away.
- Both rules share one `pages` condition so they cannot drift apart: same-origin pages only, excluding `/rss.xml`, `/img/*`, `/_astro/*`, any `/*.:ext` file, and `[rel~=nofollow]` links.
- A navigation should wait only for the new page's HTML, so every page links the same stylesheets as the home page. They are cached for a year ([0026](0026-response-headers.md)), so after the first page none is fetched again. Styles any page needs are imported in `Base.astro`, including `demo.module.css` ([0021](0021-demo-styling.md)). That gives two stylesheets, not one: Astro keeps a CSS Module that client islands import in its own file even with `vite.build.cssCodeSplit: false`, and two files in parallel on the first visit cost nothing extra on later ones. Inlining is not used: `build.inlineStylesheets: 'always'` would put the whole site stylesheet into every page's HTML, which no page can then take from the cache. Only stylesheets are checked: they are what Astro splits by page on its own. Astro's own scripts are modules, which do not block rendering, and a blocking script would have to be written into `Base.astro` by hand.
- The integration `sameStylesheets` checks the built pages in `astro:build:done` and fails the build when one differs. It runs in every build, so Workers Builds does not deploy a site that breaks the rule ([0025](0025-single-address-hosting.md), [0028](0028-repo-tooling-and-checks.md)). A page that really needs a large stylesheet of its own is a decision to make here first, not a file to add.

## Consequences

Leaving a name on an element permanently, or naming more than one element, breaks transitions. Loading the script as a module, or moving either script into `<head>`, brings back the missed `pagereveal` or the Chrome bug where long posts lose their transition. A new page type should give its last first-screen element `id="fold"`, or it waits for the whole document. A stylesheet imported only by some pages' components makes the build fail; import it in `Base.astro`. Splitting the `pages` condition into two copies lets prefetch and prerender target different links by accident. Re-enabling a crossfade on the morph shows a double image. Removing `text-wrap: balance` from the paired titles, or adding `word-break: keep-all`, brings back mismatched breaks on phones (guarded by `src/style.test.ts`). Writing anything else into the history entry's state on these pages breaks the comparison. Renaming `.post-list-title`, `.post-block .post-title`, `.sources .grown a`, `#sources`, `.note`, `.entry`, the `n-<id>` row ids or the `.article > h1` + `.date` structure breaks pairing silently.

Guarded by `src/lib/stylesheets.test.ts` and by the build itself.

## Where

- `src/lib/view-transitions.js`: `kind`, `link`, `pair`, `name`
- `src/layouts/Base.astro`: the CSS imports; frontmatter `transitions`, `pages`, `speculation`; `<link rel="expect">`; the `<script is:inline>` elements at the top of `<body>`
- `src/style.css`: `@view-transition`, `@layer motion` (`::view-transition-*`, `@keyframes vt-out`, `@keyframes vt-in`, `[data-vt='title']`, `[data-vt='note']`)
- `id="fold"` in `src/pages/index.astro`, `src/pages/[id].astro`, `src/pages/notes/index.astro`, `src/pages/notes/[id].astro`, `src/pages/404.astro`
- `src/lib/stylesheets.mjs`: `stylesheets`, `sameStylesheets`; registered in `astro.config.mjs`
