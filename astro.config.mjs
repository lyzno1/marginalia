import mdx from '@astrojs/mdx'
import { rehypeHeadingIds, unified } from '@astrojs/markdown-remark'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import pierreDark from '@pierre/theme/themes/pierre-dark.json' with { type: 'json' }
import pierreLight from '@pierre/theme/themes/pierre-light.json' with { type: 'json' }
import { transformerNotationHighlight } from '@shikijs/transformers'
import { defineConfig } from 'astro/config'
import { transformerCodeBlock } from './src/lib/code-block.mjs'
import { rehypeHeadingLinks } from './src/lib/rehype-heading-links.mjs'
import { remarkBlocks } from './src/lib/remark-blocks.mjs'

// Plain text in a code block takes the site's own text colour, so only real syntax colours stay.
const PLAIN = {
  light: pierreLight.colors['editor.foreground'],
  dark: pierreDark.colors['editor.foreground'],
}

export default defineConfig({
  site: 'https://yyh.moe',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // React only for the interactive demos inside .mdx posts; MDX inherits the markdown settings below.
  // The sitemap lists every page but the 404 (public/robots.txt points at it).
  integrations: [react(), mdx(), sitemap({ filter: (page) => !page.endsWith('/404/') })],
  markdown: {
    // Code blocks are the one place colour is allowed: Pierre's light and dark themes, emitted
    // as CSS variables and picked in style.css by the reader's colour scheme.
    syntaxHighlight: 'shiki',
    shikiConfig: {
      themes: { light: pierreLight, dark: pierreDark },
      defaultColor: false,
      transformers: [
        {
          name: 'marginalia-site-colours',
          // the block's background and border come from the site, not the theme
          pre(node) {
            delete node.properties.style
          },
          span(node) {
            const style = String(node.properties.style ?? '').toLowerCase()
            if (style === `--shiki-light:${PLAIN.light};--shiki-dark:${PLAIN.dark}`.toLowerCase())
              delete node.properties.style
          },
        },
        // `// [!code highlight]` marks a line (CONTENT.md); the comment itself is removed
        transformerNotationHighlight(),
        // the frame: an optional label header and a copy button (src/lib/code-block.mjs)
        transformerCodeBlock(),
      ],
    },
    // remark, not the default Sätteri, so the post conventions in remark-blocks.mjs can run.
    // Astro adds heading ids after the user's rehype plugins, so they run here first, for the
    // heading links to point at (it keeps an id that is already set).
    processor: unified({
      remarkPlugins: [remarkBlocks],
      rehypePlugins: [rehypeHeadingIds, rehypeHeadingLinks],
    }),
  },
})
