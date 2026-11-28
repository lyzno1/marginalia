---
name: delete-comment
description: Clean up code comments in marginalia. Sort each one into tautology, excuse, stale or decision record; delete it; fix the hack behind each excuse in the same change; give each decision record a home (better code, a guard test, an ADR pointer comment, or an ADR in docs/adr/). Use when asked to delete or clean up comments, or when the comment format check fails.
---

# /delete-comment

This skill is the procedure. The policy lives in `docs/adr/0001-comments-only-point-to-adrs.md`: what a comment may be, the four places a reason can go and the order to try them, and when a guard test is worth writing. Read it first.

## Scope

- Argument: files or directories, e.g. `/delete-comment src/style.css`. With no argument, take every file that `node lint/comments.js` reports.
- `SKIP` in `lint/comments.js` lists the paths that are out of scope.

## Steps

1. **List the comments.** `node lint/comments.js --list <files>` prints every comment that is not a tool directive as `file:line  text`. `node lint/comments.js <files>` prints only the comments that break the format.
2. **Sort each comment** into one of four kinds. Before you choose, read the code around it and grep for what it mentions:
   - **Tautology**: it says what the code already says, e.g. `/* 17px */` next to `1.0625rem`.
   - **Stale**: it names a file, selector, function or behaviour that no longer exists or no longer works that way. A suppression that is no longer needed is stale too: remove it and run the type check.
   - **Excuse**: it covers for a hack that could be fixed properly.
   - **Decision record**: a non-obvious choice someone could undo by mistake.
3. **Act on each kind:**
   - Tautology or stale: delete it.
   - Excuse: delete it and fix the hack in the same change. Don't open an issue. Find the root cause and verify the fix the way the code is used: a test, the type check, or the built page in a browser.
   - Decision record: write the reason into an ADR. If an ADR in `docs/adr/` already covers the decision, extend it instead. Keep every number and every "why not the obvious way". Then make the line safe in the first way from 0001 that works:
     - better code;
     - a guard test, whose message is the ADR path (CSS guards go in `src/style.test.ts`, the rest in `src/platform.test.ts`; break the line on purpose to see the test fail);
     - an `ADR-NNNN: <one sentence>` pointer comment;
     - nothing more, when the ADR alone is enough.
4. **Edit only the comments,** and the fixes from step 3. Remove a blank line only where a deleted comment leaves two in a row. In `.astro` markup, write a pointer as `{/* … */}`, never `<!-- -->`, which ends up in the HTML.
5. **Verify.** Run `node lint/comments.js`, `vp check`, `vp test` and `vp run build`. For CSS, `git diff` should show that no declaration changed apart from the fixes.

## ADR format

Files are `docs/adr/NNNN-kebab-title.md`, numbered after the highest one present. Add each new ADR to the list in `docs/adr/README.md`. Each file has a title line `# NNNN. Title`, then `Status: Accepted`, then four sections: `## Context` (the problem, with its numbers, browsers and spec references), `## Decision` (what the code does, and why), `## Consequences` (what breaks if someone changes it, and the guard tests that cover it) and `## Where` (files and selectors or functions, never line numbers). A list of small decisions in one area may use one section per sub-area, with the consequence inline, instead of Context, Decision and Consequences; every ADR keeps `Status` and `## Where`, whose full paths are what a search from the code finds.

Write each fact once. If another ADR or README.md already states something, link to it instead of repeating it. Write in plain English, stating plain facts, with no slogans. If an ADR's decision is reversed, set its status to `Superseded by NNNN` and update the pointers to it.
