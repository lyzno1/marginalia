import { describe, expect, test } from 'vite-plus/test'
import { attr, rehypeCodeCopyLabel, transformerCodeBlock } from './code-block.mjs'

interface HastEl {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastEl[]
}

const runTransformer = (rawMeta?: string, preProps: Record<string, unknown> = {}) => {
  const transformer = transformerCodeBlock()
  const pre: HastEl = {
    type: 'element',
    tagName: 'pre',
    properties: { ...preProps },
    children: [{ type: 'element', tagName: 'code', properties: {}, children: [] }],
  }
  const root: HastEl = { type: 'root', children: [pre] }
  return transformer.root.call(
    { options: { meta: rawMeta ? { __raw: rawMeta } : undefined } },
    root,
  ) as HastEl
}

describe('attr', () => {
  test('extracts quoted attributes, ignores suffix collisions, and handles empty or missing meta', () => {
    expect(attr('id="a" label="之前"', 'label')).toBe('之前')
    expect(attr('label="开头"', 'label')).toBe('开头')
    expect(attr('my-label="wrong"', 'label')).toBeUndefined()
    expect(attr('my-label="wrong" label="right"', 'label')).toBe('right')
    expect(attr('', 'label')).toBeUndefined()
    expect(attr(undefined, 'label')).toBeUndefined()
  })
})

describe('transformerCodeBlock', () => {
  test('strips tabindex/tabIndex and wraps unlabelled blocks in div.code-block', () => {
    const out = runTransformer(undefined, { tabindex: '0', tabIndex: 0, className: ['astro-code'] })
    const box = out.children![0]
    expect(box.tagName).toBe('div')
    expect(box.properties).toEqual({ className: ['code-block'] })
    expect(box.children).toHaveLength(1)
    expect(box.children![0].tagName).toBe('pre')
    expect(box.children![0].properties).toEqual({ className: ['astro-code'] })
  })

  test('wraps labelled blocks in figure.code-block with figcaption, sibling status, copy button, and unique incrementing IDs', () => {
    const first = runTransformer('label="之前"', { tabindex: '0' }).children![0]
    const second = runTransformer('label="之后"').children![0]

    expect(first.tagName).toBe('figure')
    expect(first.properties?.className).toEqual(['code-block'])
    const firstId = first.properties?.ariaLabelledby as string
    const secondId = second.properties?.ariaLabelledby as string
    expect(firstId).toMatch(/^code-label-\d+$/)
    expect(secondId).toMatch(/^code-label-\d+$/)
    expect(secondId).not.toBe(firstId)

    const [caption, status, button, pre] = first.children!
    expect(caption).toEqual({
      type: 'element',
      tagName: 'figcaption',
      properties: { id: firstId },
      children: [{ type: 'text', value: '之前' }],
    })
    expect(status).toEqual({
      type: 'element',
      tagName: 'span',
      properties: { className: ['code-status'], role: 'status' },
      children: [],
    })
    expect(button.tagName).toBe('button')
    expect(button.properties).toEqual({
      type: 'button',
      className: ['code-copy'],
      ariaLabel: '复制代码',
    })
    expect(button.children?.some((c) => c.properties?.role === 'status')).toBe(false)
    expect(pre.tagName).toBe('pre')
    expect(pre.properties).toEqual({})
  })
})

describe('rehypeCodeCopyLabel', () => {
  const tree = () => ({
    type: 'root',
    children: [
      {
        type: 'element',
        tagName: 'figure',
        properties: {},
        children: [
          {
            type: 'element',
            tagName: 'button',
            properties: { className: ['code-copy'], ariaLabel: '复制代码' },
            children: [],
          },
        ],
      },
    ],
  })
  const label = (path: string) => {
    const t = tree()
    rehypeCodeCopyLabel()(t, { history: [path] })
    return t.children[0].children[0].properties.ariaLabel
  }

  test('names the copy button in English only in a translation', () => {
    expect(label('/repo/posts/a.en.mdx')).toBe('Copy code')
    expect(label('/repo/posts/a.mdx')).toBe('复制代码')
  })
})
