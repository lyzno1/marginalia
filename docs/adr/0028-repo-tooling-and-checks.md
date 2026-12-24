# 0028. Repo tooling: Vite+ checks, formatter scope and commit-message rules

Status: Accepted

## Context

Vite+ (`vp`) runs formatting, linting, type checks and tests; Astro still builds the site (`vp run dev`, `vp run build`). Some rules about the code are easy to break in a tidy-up and easy to check by machine.

## Decision

- The formatter ignores `notes/**` and `posts/**` (the author's own words) and `.claude/**`, so no formatter rewrites them.
- Lint runs type-aware with type checking. The comment lint and the pre-commit hook are described in [0001](0001-comments-only-point-to-adrs.md).
- Commit messages are English, titled "[Scope] Imperative summary". Scopes are free: any capitalised English word, one or two of them, such as `[Feed][Post]`. The title is at most 72 characters, starts the summary with a capital and does not end with a period; merge, revert, fixup, squash and amend titles pass through. `scripts/commit-msg.ts` is run by `.vite-hooks/commit-msg` with the message file, and `vp test` covers its rules. "Not English" means Han characters, CJK punctuation (U+3000 to U+303F) and full-width forms (U+FF00 to U+FFEF). The check reads the lines git keeps: `#` lines are dropped, and nothing below a `--verbose` scissors line counts.
- CI (`.github/workflows/ci.yml`) runs on pull requests and on pushes to `main`, and only checks: Cloudflare Workers Builds deploys `main` by itself ([0025](0025-single-address-hosting.md)), so a red CI run does not stop a deploy. It runs `vp exec astro sync` before `vp check`, because the type check needs the content collection types Astro writes to `.astro/`, then installs the browsers and runs `vp test`, and finally `vp run build` so build-time guards (`sameStylesheets`, `loadSite` content validation, `diff-from` and `forFeed` checks, and OG image rendering) fail PRs before merge.
- `vp test` has two projects in `vite.config.ts`. `node` runs almost everything. `browser` runs `*.browser.test.ts` headless in Chromium and WebKit through Playwright, for what a fake DOM cannot answer: real layout, focus, CSS and animations. It is slower and needs downloaded browsers, so it holds one file, for the lightbox ([0018](0018-note-photos-and-lightbox.md)). WebKit is Safari's engine but not Safari on a phone; touch feel still needs a device. Neither Playwright package has an install script, so the Cloudflare build downloads no browser.
- Dependency updates (`.github/workflows/update.yml`) run every Monday at 01:23 in `Asia/Shanghai`, or by hand, in one job that updates, checks and pushes to `main`. Nothing is pushed unless every CI step passes.
  - `npm-check-updates` raises the exact versions in `package.json` and `packageManager`, minor and patch only, and skips releases younger than 3 days. `vp update` alone cannot, as it stays inside the exact versions; it runs last to refresh the lockfile.
  - `vp migrate` updates `vite-plus` and the `vite` alias in the pnpm `catalog`, because the two versions have to match. It moves the project to the version of the `vp` that runs it, majors included, so `setup-vp` installs `latest` here instead of the project's version.
  - `@vitest/browser-playwright` has to match the Vitest inside Vite+ exactly, so `npm-check-updates` leaves it alone and `vp migrate` sets it.
  - `vp env pin` moves `.node-version` within its current major. This job gives `setup-vp` no `node-version-file`, which would hold the later steps on the old Node.
  - `vp check --fix` applies what a new formatter changes, which would otherwise stop the update.
  - The commit is pushed with `GITHUB_TOKEN`, so it starts no CI run, which is why the job runs the same steps itself. Major versions are left in the run's summary to update by hand.
  - `GITHUB_TOKEN` cannot change files in `.github/workflows/`, so Dependabot (`.github/dependabot.yml`) opens a pull request for the pinned GitHub Actions.
  - Renovate on Mend's free hosting did this before. It needs one run to push a branch and a later one to merge it, and in December 2026 a scheduled run waited more than 7 days in Mend's queue.
- New year (`.github/workflows/new-year.yml`) pushes an empty commit to `main` at 00:00 on January 1 in the site's time zone (16:00 UTC on December 31), so Workers Builds rebuilds the site and "this year" moves on even if nothing else is pushed ([0008](0008-page-layout-back-link-and-pager.md)). An empty commit needs no Cloudflare token or deploy hook, only `contents: write` declared in the workflow; a push made with `GITHUB_TOKEN` starts no other workflow, but Workers Builds sees it, as it is a GitHub App.
- `src/style.test.ts` (over `src/style.css` and `src/demos/demo.module.css`) and `src/platform.test.ts` (HSTS and `docs/adr/` link integrity across tracked files) hold the CSS and platform guard tests. Each is listed under the ADR whose decision it guards: [0002](0002-cascade-layers-and-stacking-context.md), [0003](0003-colour-tokens-and-contrast.md), [0005](0005-focus-ring.md), [0006](0006-touch-targets-and-press-states.md), [0007](0007-long-word-wrapping.md), [0009](0009-content-files-dates-and-site-data.md), [0018](0018-note-photos-and-lightbox.md), [0019](0019-reduced-motion-in-the-motion-layer.md), [0021](0021-demo-styling.md), [0026](0026-response-headers.md).
- Rules that only the built pages show are checked in `astro:build:done` and fail the build, because only a failed build stops a deploy. `sameStylesheets` is the one so far ([0020](0020-cross-document-view-transitions-and-prerendering.md)); its logic is tested in `src/layouts/stylesheets.test.ts`.

## Consequences

Adding a formatter-managed path for `notes/` or `posts/` would rewrite the author's text.

## Where

- `vite.config.ts`: `staged`, `fmt.ignorePatterns`, `test.projects`, `serveMedia`, `lint`
- `scripts/commit-msg.ts`, `scripts/commit-msg.test.ts`: `PASS_THROUGH`, `NOT_ENGLISH`, `TITLE`, `messageLines`, `checkCommitMessage`
- `scripts/media.ts`, `scripts/media.test.ts`: note-media WebP/Live Photo upload CLI and tests ([0018](0018-note-photos-and-lightbox.md))
- `src/media.test.ts`: R2 media URL, `srcset` and OG cache-path tests ([0018](0018-note-photos-and-lightbox.md))
- `.vite-hooks/commit-msg`, `.vite-hooks/pre-commit`
- `.github/workflows/ci.yml`
- `.github/workflows/new-year.yml`
- `.github/workflows/update.yml`, `.github/dependabot.yml`
- `src/style.test.ts`, `src/platform.test.ts`
- `src/layouts/stylesheets.mjs`, `src/layouts/stylesheets.test.ts`
- `src/layouts/lightbox/*.test.ts`, `src/layouts/lightbox/lightbox.browser.test.ts` ([0018](0018-note-photos-and-lightbox.md))
- `src/content-model.ts`, `src/content.test.ts` ([0009](0009-content-files-dates-and-site-data.md), [0011](0011-reading-time.md), [0016](0016-notes-feed-threads-and-lanes.md))
- `src/exports/feed.test.ts` ([0017](0017-rss-feed-full-posts.md)), `src/exports/llms.test.ts` ([0029](0029-llms-markdown-endpoints.md))
- `src/markdown/plain-text.test.ts` ([0012](0012-icons-from-avatar.md)), `src/markdown/remark-blocks.test.ts`, `src/markdown/rehype-heading-links.test.ts` ([0010](0010-markdown-pipeline-and-post-conventions.md)), `src/markdown/code-block.test.ts` ([0013](0013-code-block-frame-and-copy-button.md))
- `lint/comments.test.ts` ([0001](0001-comments-only-point-to-adrs.md))
