// Bundle the grid prototype into prototype/grid/ (React and Base UI included), so
// prototype/grid.html works opened from disk. Run from the repository root:
//   node prototype/lab/build-grid.mjs
import { build } from '../../node_modules/.pnpm/esbuild@0.28.2/node_modules/esbuild/lib/main.js'

await build({
  entryPoints: ['prototype/lab/grid/main.tsx'],
  outfile: 'prototype/grid/app.js',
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
})
