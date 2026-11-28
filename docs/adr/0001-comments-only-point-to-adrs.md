# 0001. Comments only point to ADRs

Status: Accepted

## Context

Comments in this repo had drifted into four kinds. Tautologies repeated what the code already said (`/* 17px */` next to `1.0625rem`). Stale comments named files, selectors and behaviour that had since changed. Excuses covered for a hack that could have been fixed. Decision records explained a non-obvious choice: why this value, why not the obvious way, a measured number, a browser bug, a spec or WCAG requirement.

Only decision records were worth keeping, but as comments they were scattered and never checked against the code. Moving them all into ADRs loses the one thing a comment does well: it is on the line someone is about to tidy. `text-wrap: pretty` was added, removed and added again (b5358d8, 55ef385, a11bc42) before its reason was written down next to it.

## Decision

- A comment is either a tool directive or a one-line pointer to an ADR. Nothing else.
  - A pointer reads `ADR-NNNN: <one sentence>`, in whatever comment syntax the file uses: `// ADR-0020: …`, `/* ADR-0020: … */`, `{/* ADR-0020: … */}`, `<!-- ADR-0020: … -->` or `# ADR-0020: …`. The sentence names what to keep, at most 100 characters. The ADR holds the reason, so the pointer never restates it.
  - A pointer goes only where a tidy-up would plausibly break the line and no guard test covers it. A line a guard test covers gets no pointer. Use as few pointers as possible.
- The other kinds of comment get removed:
  - A tautology or a stale comment is deleted.
  - An excuse is deleted and the hack behind it is fixed properly in the same change, with no issue filed for later. If the proper fix turns out to be the workaround, because a browser or library leaves no better option, the comment was a decision record.
  - A decision record moves to an ADR in `docs/adr/`. Related comments go into one ADR, and every number and every "why not the obvious way" survives the move.
- Tool directives are code, not comments, and stay:
  - `@ts-expect-error` / `@ts-ignore` while still needed, `@ts-check`, `@ts-nocheck` and `/// <reference>`.
  - `oxlint-disable` / `eslint-disable` (and `-enable`), `#__PURE__` / `@__PURE__` and `@vite-ignore`.
  - The `# vX.Y.Z` after a GitHub Action pinned to a commit SHA, which Dependabot and Renovate read to update the version.
- JSDoc that holds only type tags (`@type`, `@param`, `@returns`, `@typedef`, `@satisfies`, `@import`, `@template`, `@property`, `@callback`, `@overload`, `@this`) stays only in `.js` / `.mjs` files whose first line is `// @ts-check`. The tsconfig does not set `checkJs`, so without that line nothing checks the tags. Prose inside such JSDoc is not allowed.
- Out of scope: `prototype/` (the frozen design record), `posts/` and `notes/` (content), and `.claude/`.

## Where the reasons go

Pick the first of these that works:

1. **The code itself.** Make the code say it, with a better name or an explicit form such as the escape `' '` instead of a literal no-break space.
2. **A guard test.** Use one when a rule could be silently broken by a tidy-up and a test can check it. The test's name states the rule, and its failure message is the ADR's path. It has to meet all of these:
   - A tidy-up would plausibly undo it, or history shows it was undone before (`git log -S`).
   - The breakage would go unnoticed: it shows only in Safari or iOS, under reduced motion, or to a screen reader, and no other check fails.
   - The test asserts the effect that matters, such as computed contrast or the list order the cascade depends on, and not the formatting.
   - It isn't a design value that may legitimately change, such as a size, spacing, duration or quality setting.
3. **An ADR pointer comment** on the line, when a tidy-up would break the line and no test can guard it.
4. **An ADR alone**, for everything else that the code doesn't make obvious.

## Consequences

The format check enforces this rule; there is no comment count to maintain. Adding a new kind of directive means changing `DIRECTIVE` in `lint/comments.js`, or the check reports it. When an ADR is reversed, its status becomes `Superseded by NNNN` and the file stays, so its pointers still resolve. Update the pointers in the same change. ADRs that only split one topic too finely can instead be merged into one: the others are deleted, their numbers are not reused, the index says where they went, and every pointer and link moves in the same change (0023 and 0024 went into 0022 this way). A pointer to a missing ADR number fails the check.

## Where

- `lint/comments.js`: finds comments in every kind of file and checks their format.
  - It covers JS and TS, CSS `/* */`, Astro frontmatter, `<script>` and `<style>`, Astro markup `<!-- -->` and `{/* */}`, JSONC, YAML, and `#` lines in `public/_headers`, `public/_redirects` and `.vite-hooks/`.
  - It parses scripts with the Vite+ parser, so a `//` inside a string or regex is not counted.
  - It runs three ways: `node lint/comments.js [files]` checks, `--list [files]` prints every comment, and pre-commit runs it on staged files (`staged` in `vite.config.ts`).
  - The parts: `SOURCE`, `SKIP`, `DIRECTIVE`, `TYPE_TAG`, `POINTER`, `isDirective`, `isTyped`, `commentsIn`, `problem`, `check`.
- `lint/comment-format.js`: the oxlint rule `marginalia/comment-format`. It applies the same check to JS, TS and Astro scripts inside `vp check` and the editor.
- `lint/comments.test.ts`: runs the check over every source file in `vp test`.
- `src/style.test.ts`, `src/platform.test.ts`: the guard tests. Each one is listed under the ADR it guards.
- `.claude/skills/delete-comment/SKILL.md`: the procedure.
