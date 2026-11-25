// Bundle the Popover demo prototype into prototype/popover/ (React and Base UI included), so
// prototype/popover.html works opened straight from disk. Run from the repository root:
//   node prototype/lab/build-popover.mjs
import { build } from '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'

await build({
  entryPoints: ['prototype/lab/popover/main.tsx'],
  bundle: true,
  format: 'iife',
  jsx: 'automatic',
  loader: { '.module.css': 'local-css' },
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  // generated code: keep the repository's lint and format checks off it
  banner: { js: '/* eslint-disable */' },
  outfile: 'prototype/popover/app.js',
})
