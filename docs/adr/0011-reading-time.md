# 0011. Estimate reading time from prose only

Status: Accepted

## Context

Posts mix Chinese prose, English words, code, MDX imports, component tags and interactive demos. Counting all characters overstates the time, and counting identifiers in code as English words inflates it further.

## Decision

`readingMinutes` reads prose at about 400 Chinese characters or 200 English words a minute. Code is skimmed, not read word by word, so it counts about one second per non-empty line, not as words (`music` and `contributions` fenced blocks are skipped, [0030](0030-music-cards.md), [0032](0032-contributions-block.md)). Each demo (`<…Demo />`) adds about 20 seconds to try it. Front matter, MDX import and export lines, component tag lines and link targets are not counted. The result is at least 1 minute.

## Consequences

Changing the rates or the patterns (`FENCE`, `DEMO`, `JSX_LINE`, `ESM_LINE`, `CJK`) changes every post's shown reading time.

## Where

- `src/content-model.ts` (re-exported by `src/content.ts`), `src/content.test.ts`: `readingMinutes`, `FENCE`, `DEMO`, `JSX_LINE`, `ESM_LINE`, `CJK`
- `src/notes/Feed.astro`
