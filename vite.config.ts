import { defineConfig } from 'vite-plus'

export default defineConfig({
  staged: {
    '*': ['vp check --fix', 'node lint/comments.js'],
  },
  fmt: {
    ignorePatterns: ['prototype/**', 'notes/**', 'posts/**', '.claude/**'],
    singleQuote: true,
    semi: false,
  },
  test: {
    include: ['scripts/**/*.test.ts', 'src/**/*.test.ts', 'lint/**/*.test.ts'],
  },
  lint: {
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      './lint/comment-format.js',
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'marginalia/comment-format': 'error',
    },
    options: { typeAware: true, typeCheck: true },
  },
})
