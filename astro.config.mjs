import { unified } from '@astrojs/markdown-remark'
import { defineConfig } from 'astro/config'
import { remarkBlocks } from './src/lib/remark-blocks.mjs'

export default defineConfig({
  site: 'https://marginalia.yyh-labs.workers.dev',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  markdown: {
    // The design has no accent colour, so code stays monochrome.
    syntaxHighlight: false,
    // remark, not the default Sätteri, so the post conventions in remark-blocks.mjs can run.
    processor: unified({ remarkPlugins: [remarkBlocks] }),
  },
})
