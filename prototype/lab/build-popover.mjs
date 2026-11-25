// Bundle the demo prototypes into prototype/popover/ and prototype/compare/ (React and Base UI
// included), so prototype/popover.html and prototype/demo-count.html work opened from disk.
// Run from the repository root:
//   node prototype/lab/build-popover.mjs
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'

const demos = resolve('src/components/demos')

// "virtual:delete-demo-three": the real DeleteDemo.tsx with its card list cut from four to three,
// so the comparison can't drift from the demo in the post.
const deleteDemoThree = {
  name: 'delete-demo-three',
  setup(b) {
    b.onResolve({ filter: /^virtual:delete-demo-three$/ }, () => ({ path: 'delete-demo-three', namespace: 'v' }))
    b.onLoad({ filter: /.*/, namespace: 'v' }, () => {
      const src = readFileSync(`${demos}/DeleteDemo.tsx`, 'utf8')
      const four = "  { id: 'd', name: '待回的邮件' },\n"
      if (!src.includes(four)) throw new Error('DeleteDemo.tsx: the fourth card is not where expected')
      return { contents: src.replace(four, ''), loader: 'tsx', resolveDir: demos }
    })
  },
}

const common = {
  bundle: true,
  format: 'iife',
  jsx: 'automatic',
  loader: { '.module.css': 'local-css' },
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  // generated code: keep the repository's lint and format checks off it
  banner: { js: '/* eslint-disable */' },
}
await build({ ...common, entryPoints: ['prototype/lab/popover/main.tsx'], outfile: 'prototype/popover/app.js' })
await build({
  ...common,
  entryPoints: ['prototype/lab/compare/main.tsx'],
  outfile: 'prototype/compare/app.js',
  plugins: [deleteDemoThree],
})
