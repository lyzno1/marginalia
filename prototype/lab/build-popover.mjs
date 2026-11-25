// Bundle the demo prototypes into prototype/popover/ and prototype/compare/ (React and Base UI
// included), so prototype/popover.html and prototype/demo-count.html work opened from disk.
// Run from the repository root:
//   node prototype/lab/build-popover.mjs
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'

const demos = resolve('src/components/demos')

// "virtual:delete-demo-four" and "virtual:delete-demo-three": the real DeleteDemo.tsx with only
// its card list swapped for the prototype's own, so the comparison keeps both counts whatever
// the post's demo ships with, and the rest can't drift from it.
const CARDS = ['周报草稿', '读书笔记', '旅行清单', '待回的邮件']
const cardList = (n) =>
  `const ITEMS: Item[] = [\n${CARDS.slice(0, n)
    .map((name, i) => `  { id: '${'abcd'[i]}', name: '${name}' },\n`)
    .join('')}]`
const deleteDemoCounts = {
  name: 'delete-demo-counts',
  setup(b) {
    b.onResolve({ filter: /^virtual:delete-demo-(three|four)$/ }, (args) => ({ path: args.path, namespace: 'v' }))
    b.onLoad({ filter: /.*/, namespace: 'v' }, (args) => {
      const src = readFileSync(`${demos}/DeleteDemo.tsx`, 'utf8')
      const list = /const ITEMS: Item\[\] = \[[\s\S]*?\n\]/
      if (!list.test(src)) throw new Error('DeleteDemo.tsx: the ITEMS card list is not where expected')
      const n = args.path.endsWith('four') ? 4 : 3
      return { contents: src.replace(list, cardList(n)), loader: 'tsx', resolveDir: demos }
    })
  },
}

const common = {
  bundle: true,
  format: 'iife',
  jsx: 'automatic',
  loader: { '.module.css': 'local-css' },
  define: { 'process.env.NODE_ENV': '"production"' },
  // no minifyIdentifiers: minified CSS Module names ("t", "j") collide with style.css's own
  // short global classes such as .t
  minifySyntax: true,
  minifyWhitespace: true,
  // generated code: keep the repository's lint and format checks off it
  banner: { js: '/* eslint-disable */' },
}
await build({ ...common, entryPoints: ['prototype/lab/popover/main.tsx'], outfile: 'prototype/popover/app.js' })
await build({
  ...common,
  entryPoints: ['prototype/lab/compare/main.tsx'],
  outfile: 'prototype/compare/app.js',
  plugins: [deleteDemoCounts],
})
