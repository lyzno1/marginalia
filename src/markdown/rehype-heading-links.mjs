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
