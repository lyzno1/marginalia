import { defineConfig } from 'vite-plus'
import { playwright } from 'vite-plus/test/browser-playwright'
import type { BrowserCommand } from 'vite-plus/test/node'

const serveMedia: BrowserCommand<[]> = async ({ context }) => {
  await context.route('https://media.yyh.moe/**', async (route) => {
    const [, name, file] = /\/([^/]+)\/([^/]+)\.webp$/.exec(route.request().url()) ?? []
    if (!file) return route.abort()
    const width = file === 'full' ? 2000 : Number(file.slice(1))
    const height = name.startsWith('tall') ? width * 3 : (width * 3) / 4
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
    })
  })
}

export default defineConfig({
  staged: {
    '*': ['vp check --fix', 'node lint/comments.js'],
  },
  fmt: {
    ignorePatterns: ['notes/**', 'posts/**', '.claude/**'],
    singleQuote: true,
    semi: false,
  },
  test: {
    projects: [
      {
        test: {
          name: 'node',
          include: ['scripts/**/*.test.ts', 'src/**/*.test.ts', 'lint/**/*.test.ts'],
          exclude: ['**/*.browser.test.ts'],
        },
      },
      {
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            viewport: { width: 1000, height: 800 },
            commands: { serveMedia },
            instances: [{ browser: 'chromium' }, { browser: 'webkit' }],
          },
        },
      },
    ],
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
