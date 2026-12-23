# 0031. Selected posts get an English translation at /en/<slug>/

Status: Accepted

## Context

The site is Chinese. A few technical posts have readers who mostly read English. antfu.me keeps its translations as ordinary posts that link to each other, with no i18n framework. overreacted.io took its reader translations off the site in its 2023 rewrite: keeping them up was the cost.

## Decision

- Only posts the author picks and keeps up to date are translated, and only into English. Notes, the home page and the notes feed stay Chinese.
- A translation is `posts/<slug>.en.mdx` (or `.md`) beside its original. Its front matter is `title` and `summary`; the rest comes from the original. It is served at `/en/<slug>/`. There is no `/en/` index and no redirect by language ([0025](0025-single-address-hosting.md)).
- It keeps the original's headings and demos in the same order and says each sentence the way English would, not word for word. A test checks the order. A change to the original updates the translation in the same commit.
- The two pages link to each other at the end of the date line ("English", "中文") and name each other with `hreflang`, `x-default` being the original.
- Translations stay out of the home list, the pager, RSS and the llms endpoints. The translation page has no pager; its back link stays "← yyh".
- Language codes come only from `src/lang.ts`. Any text a translated page shows (demo copy, code-block labels) has an English version keyed by `Lang`. Music cards, contribution graphs and photo galleries have none, so a test keeps them out of translations.

## Consequences

A translated post is two files to keep in step. `en` is a reserved name. New text on a translated page without an English version shows up in Chinese there.

## Where

- `src/lang.ts`
- `src/content.config.ts`: `translations`
- `src/content-model.ts`: `buildSite` (`translationOf`, `translated`), `shortDateEn`, `fullDateEn`, `translationHref`
- `src/content.test.ts`: `translations`
- `src/pages/[id].astro`, `src/pages/en/[id].astro`, `src/pages/og/en/[id].jpg.ts`
- `src/layouts/Base.astro`: `lang`, `alternates`, the script's `text`
- `src/markdown/code-block.mjs`: `rehypeCodeCopyLabel`
- `src/demos/DeleteDemo.tsx`, `src/demos/PopoverDemo.tsx`, `src/demos/NavigationDemo.tsx`, `src/demos/VersionTabs.tsx`: `COPY`, `LABEL`
