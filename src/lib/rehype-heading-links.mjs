// A post's h2 and h3 become links to themselves, so a section's address can be copied from its
// heading: <h2 id="x"><a class="h-link" href="#x">…</a></h2>. No mark is added; style.css shows
// the underline on hover. Runs after rehypeHeadingIds (astro.config.mjs), which gives the ids.
// Notes are left alone, and a heading that already holds a link is skipped: links don't nest.

const hasLink = (node) =>
  (node.children ?? []).some((c) => c.type === 'element' && (c.tagName === 'a' || hasLink(c)))

const walk = (node) => {
  for (const child of node.children ?? []) {
    if (child.type !== 'element') continue
    const { tagName, properties } = child
    if ((tagName === 'h2' || tagName === 'h3') && typeof properties?.id === 'string') {
      if (!hasLink(child)) {
        child.children = [
          {
            type: 'element',
            tagName: 'a',
            properties: { className: ['h-link'], href: `#${properties.id}` },
            children: child.children,
          },
        ]
      }
      continue
    }
    walk(child)
  }
}

export function rehypeHeadingLinks() {
  return (tree, file) => {
    const path = String(file.history[0] ?? '')
    if (!/[\\/]posts[\\/]/.test(path)) return
    walk(tree)
  }
}
