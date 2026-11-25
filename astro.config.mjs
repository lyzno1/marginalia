import { unified } from '@astrojs/markdown-remark'
import { defineConfig } from 'astro/config'
import { remarkBlocks } from './src/lib/remark-blocks.mjs'

// No domain yet. Set SITE_URL when deploying so RSS links are absolute and correct.
export default defineConfig({
  site: process.env.SITE_URL ?? 'http://localhost:4321',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  markdown: {
    // The design has no accent colour, so code stays monochrome.
    syntaxHighlight: false,
    // remark, not the default Sätteri, so the post conventions in remark-blocks.mjs can run.
    processor: unified({ remarkPlugins: [remarkBlocks] }),
  },
})
