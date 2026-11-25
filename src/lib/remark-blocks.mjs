// Three small Markdown conventions for posts, so a post stays plain Markdown:
//
//   [Title](https://…)          a link alone in its paragraph  -> a link card
//   ![alt](file.svg "caption")   an image alone in its paragraph -> a bordered figure with a caption
//   ```css label="之前"          two or more labelled code blocks in a row -> side-by-side code pair
//
// Everything else is ordinary Markdown. Code is never colour-highlighted.

const el = (tagName, properties, children = []) => ({
  type: 'mdBlock',
  data: { hName: tagName, hProperties: properties },
  children,
})
const text = (value) => ({ type: 'text', value })

function label(meta) {
  const m = /label="([^"]*)"/.exec(meta ?? '')
  return m ? m[1] : undefined
}

const only = (node) => {
  const kids = node.children.filter((c) => !(c.type === 'text' && !c.value.trim()))
  return kids.length === 1 ? kids[0] : undefined
}

function linkCard(link) {
  let host = ''
  try {
    host = new URL(link.url).host.replace(/^www\./, '')
  } catch {}
  return el('div', { className: ['links'] }, [
    el('a', { className: ['link'], href: link.url }, [
      el('svg', { className: ['icon'], ariaHidden: 'true' }, [el('use', { href: '#i-link' })]),
      el('span', { className: ['link-title'] }, link.children),
      el('span', { className: ['link-host'] }, [text(host)]),
    ]),
  ])
}

function figure(image) {
  const src = /^(https?:)?\//.test(image.url) ? image.url : `/img/${image.url}`
  const kids = [el('img', { src, alt: image.alt ?? '', loading: 'lazy' })]
  if (image.title) kids.push(el('figcaption', {}, [text(image.title)]))
  return el('figure', { className: ['media'] }, kids)
}

function walk(parent) {
  const out = []
  const kids = parent.children ?? []
  for (let i = 0; i < kids.length; i++) {
    const node = kids[i]
    if (node.type === 'paragraph') {
      const one = only(node)
      if (one?.type === 'link' && /^https?:/.test(one.url)) {
        out.push(linkCard(one))
        continue
      }
      if (one?.type === 'image') {
        out.push(figure(one))
        continue
      }
    }
    if (node.type === 'code' && label(node.meta) !== undefined) {
      const run = []
      while (i < kids.length && kids[i].type === 'code' && label(kids[i].meta) !== undefined)
        run.push(kids[i++])
      i--
      if (run.length > 1) {
        out.push(
          el(
            'div',
            { className: ['code-pair'] },
            run.map((c) => el('figure', {}, [el('figcaption', {}, [text(label(c.meta))]), c])),
          ),
        )
        continue
      }
    }
    if (node.children && node.type !== 'paragraph') walk(node)
    out.push(node)
  }
  parent.children = out
}

export function remarkBlocks() {
  return (tree) => walk(tree)
}
