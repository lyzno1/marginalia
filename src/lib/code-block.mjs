// The frame around every code block, built at build time by a Shiki transformer
// (astro.config.mjs), so no script renders anything on the page. As on Base UI's docs
// (prototype/codeblock.md), only a block with a title gets a header, and the copy button
// lives in that header:
//
//   ```ts                     <div class="code-block"> <pre>
//   ```ts label="之前"        <figure class="code-block" aria-labelledby=…>
//                               <figcaption id=…>之前</figcaption> status copy button <pre>
//
// Base.astro's script copies a block's code and makes a <pre> a Tab stop only while it
// scrolls. Lines marked with `// [!code highlight]` get .highlighted
// (transformerNotationHighlight); style.css draws them.

/** A `name="value"` attribute from a code block's meta string. */
export function attr(meta, name) {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(meta ?? '')
  return m ? m[1] : undefined
}

const h = (tagName, properties = {}, children = []) => ({
  type: 'element',
  tagName,
  properties,
  children,
})

const icon = (state, id) =>
  h('svg', { className: ['icon'], dataIcon: state, ariaHidden: 'true' }, [
    h('use', { href: `#${id}` }),
  ])

// copy; a check for 2s after copying; a cross if the browser refused
const copyButton = () =>
  h('button', { type: 'button', className: ['code-copy'], ariaLabel: '复制代码' }, [
    icon('copy', 'i-copy'),
    icon('done', 'i-check'),
    icon('failed', 'i-x'),
  ])

// "已复制" or "复制失败" beside the button for the same 2s: what a reader sees is also what a
// screen reader hears, as one live region. Empty until a copy. Outside the button, whose
// children are presentational, so a region inside it isn't reliably read.
const status = () => h('span', { className: ['code-status'], role: 'status' })

// Ids for the labels: one counter for the whole build, so they never repeat on a page.
let ids = 0

/** Shiki transformer: wrap the <pre> in the code-block frame. */
export function transformerCodeBlock() {
  return {
    name: 'marginalia-code-block',
    root(root) {
      const pre = root.children.find((n) => n.type === 'element' && n.tagName === 'pre')
      if (!pre) return
      // Shiki makes every <pre> a Tab stop; only one that scrolls should be, and Base.astro's
      // script makes it one while its lines overflow.
      delete pre.properties.tabindex
      delete pre.properties.tabIndex
      const label = attr(this.options.meta?.__raw, 'label')
      if (!label) return { ...root, children: [h('div', { className: ['code-block'] }, [pre])] }
      const id = `code-label-${++ids}`
      const box = h('figure', { className: ['code-block'], ariaLabelledby: id }, [
        h('figcaption', { id }, [{ type: 'text', value: label }]),
        status(),
        copyButton(),
        pre,
      ])
      return { ...root, children: [box] }
    },
  }
}
