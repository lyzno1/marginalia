import { defineConfig } from 'vite-plus'

// Vite+ runs the checks; Astro still builds the site (`vp run dev`, `vp run build`).
export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    // The prototype is a record of the agreed design, and notes/ and posts/ are the
    // author's own words: no formatter rewrites them.
    ignorePatterns: ['prototype/**', 'notes/**', 'posts/**', '.claude/**'],
    singleQuote: true,
    semi: false,
  },
  test: {
    include: ['scripts/**/*.test.ts', 'src/**/*.test.ts'],
  },
  lint: {
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: { 'vite-plus/prefer-vite-plus-imports': 'error' },
    options: { typeAware: true, typeCheck: true },
  },
})
