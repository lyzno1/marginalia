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

const copyButton = () =>
  h('button', { type: 'button', className: ['code-copy'], ariaLabel: '复制代码' }, [
    icon('copy', 'i-copy'),
    icon('done', 'i-check'),
    icon('failed', 'i-x'),
  ])

const status = () => h('span', { className: ['code-status'], role: 'status' })

let ids = 0

export function transformerCodeBlock() {
  return {
    name: 'marginalia-code-block',
    root(root) {
      const pre = root.children.find((n) => n.type === 'element' && n.tagName === 'pre')
      if (!pre) return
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
