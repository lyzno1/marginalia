import mdx from '@astrojs/mdx'
import { rehypeHeadingIds, unified } from '@astrojs/markdown-remark'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import pierreDark from '@pierre/theme/themes/pierre-dark.json' with { type: 'json' }
import pierreLight from '@pierre/theme/themes/pierre-light.json' with { type: 'json' }
import { transformerNotationHighlight } from '@shikijs/transformers'
import { defineConfig } from 'astro/config'
import { sameStylesheets } from './src/layouts/stylesheets.mjs'
import { rehypeCodeCopyLabel, transformerCodeBlock } from './src/markdown/code-block.mjs'
import { diffStyleHashes } from './src/markdown/diff.mjs'
import { rehypeHeadingLinks } from './src/markdown/rehype-heading-links.mjs'
import { remarkBlocks } from './src/markdown/remark-blocks.mjs'

const PLAIN = {
  light: pierreLight.colors['editor.foreground'],
  dark: pierreDark.colors['editor.foreground'],
}

export default defineConfig({
  site: 'https://yyh.moe',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: https://media.yyh.moe",
        "media-src 'self' https://media.yyh.moe https://audio-ssl.itunes.apple.com",
        "base-uri 'none'",
        "form-action 'none'",
        "object-src 'none'",
      ],
      scriptDirective: {
        resources: ["'self'", 'https://static.cloudflareinsights.com'],
      },
      styleDirective: {
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
        hashes: await diffStyleHashes(),
      },
    },
  },
  integrations: [
    react(),
    mdx(),
    sitemap({ filter: (page) => !/\/(404|resume)\/$/.test(page) }),
    sameStylesheets(),
  ],
  markdown: {
    syntaxHighlight: 'shiki',
    shikiConfig: {
      themes: { light: pierreLight, dark: pierreDark },
      defaultColor: false,
      transformers: [
        {
          name: 'marginalia-site-colours',
          pre(node) {
            delete node.properties.style
          },
          span(node) {
            const style = String(node.properties.style ?? '').toLowerCase()
            if (style === `--shiki-light:${PLAIN.light};--shiki-dark:${PLAIN.dark}`.toLowerCase())
              delete node.properties.style
          },
        },
        transformerNotationHighlight(),
        transformerCodeBlock(),
      ],
    },
    processor: unified({
      remarkPlugins: [remarkBlocks],
      rehypePlugins: [rehypeHeadingIds, rehypeHeadingLinks, rehypeCodeCopyLabel],
    }),
  },
})
