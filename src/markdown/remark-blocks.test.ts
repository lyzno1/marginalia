import { describe, expect, test } from 'vite-plus/test'
import { remarkBlocks } from './remark-blocks.mjs'

interface MdNode {
  type: string
  value?: string
  url?: string
  alt?: string
  title?: string | null
  lang?: string
  meta?: string
  name?: string
  attributes?: { type: string; name: string; value: string }[]
  data?: { hName?: string; hProperties?: Record<string, unknown> }
  children?: MdNode[]
}

const run = async (children: MdNode[], path = 'posts/sample.md', cwd?: string) => {
  const tree: MdNode = { type: 'root', children }
  await remarkBlocks()(tree, { path, cwd })
  return tree.children!
}

const MUSIC_YAML = [
  'title: 山海',
  'artist: 草東沒有派對',
  'cover:',
  '  key: music/a1b2c3d4',
  '  w: 600',
  'source: spotify',
  'links:',
  '  spotify: https://open.spotify.com/track/123456',
].join('\n')
const musicFence = (): MdNode => ({ type: 'code', lang: 'music', value: MUSIC_YAML })

describe('remarkBlocks', () => {
  test('turns standalone HTTP(S) link paragraphs into link cards and leaves mixed or non-HTTP paragraphs alone', async () => {
    const out = await run([
      {
        type: 'paragraph',
        children: [
          {
            type: 'link',
            url: 'https://www.example.com/path',
            children: [{ type: 'text', value: '示例文章' }],
          },
        ],
      },
      {
        type: 'paragraph',
        children: [
          { type: 'text', value: '看 ' },
          {
            type: 'link',
            url: 'https://example.com',
            children: [{ type: 'text', value: '这里' }],
          },
        ],
      },
      {
        type: 'paragraph',
        children: [
          {
            type: 'link',
            url: 'mailto:a@example.com',
            children: [{ type: 'text', value: '邮件' }],
          },
        ],
      },
    ])

    expect(out[0]).toMatchObject({
      type: 'mdBlock',
      data: { hName: 'div', hProperties: { className: ['links'] } },
      children: [
        {
          data: {
            hName: 'a',
            hProperties: { className: ['link'], href: 'https://www.example.com/path' },
          },
          children: [
            { data: { hName: 'svg', hProperties: { className: ['icon'], ariaHidden: 'true' } } },
            {
              data: {
                hName: 'span',
                hProperties: { className: ['link-title'], title: '示例文章' },
              },
              children: [{ type: 'text', value: '示例文章' }],
            },
            {
              data: { hName: 'span', hProperties: { className: ['link-host'] } },
              children: [{ type: 'text', value: 'example.com' }],
            },
          ],
        },
      ],
    })
    expect(out[1].type).toBe('paragraph')
    expect(out[2].type).toBe('paragraph')
  })

  test('wraps standalone images in figure.media, prefixes bare paths with /img/, and adds figcaption only with title', async () => {
    const out = await run([
      {
        type: 'paragraph',
        children: [{ type: 'image', url: 'diagram.svg', alt: '图一', title: '说明文字' }],
      },
      {
        type: 'paragraph',
        children: [{ type: 'image', url: '/static/a.png', alt: '图二' }],
      },
      {
        type: 'paragraph',
        children: [{ type: 'image', url: 'https://cdn.example/b.png', alt: '' }],
      },
    ])

    expect(out[0]).toMatchObject({
      data: { hName: 'figure', hProperties: { className: ['media'] } },
      children: [
        {
          data: {
            hName: 'img',
            hProperties: { src: '/img/diagram.svg', alt: '图一', loading: 'lazy' },
          },
        },
        { data: { hName: 'figcaption' }, children: [{ type: 'text', value: '说明文字' }] },
      ],
    })
    expect(out[1].children).toHaveLength(1)
    expect(out[1].children![0].data?.hProperties?.src).toBe('/static/a.png')
    expect(out[2].children![0].data?.hProperties?.src).toBe('https://cdn.example/b.png')
  })

  test('groups consecutive labelled code blocks into .code-pair and splits on unlabelled blocks', async () => {
    const out = await run([
      { type: 'code', lang: 'ts', meta: 'label="之前"', value: 'a' },
      { type: 'code', lang: 'ts', meta: 'label="之后"', value: 'b' },
      { type: 'code', lang: 'ts', value: 'c' },
      { type: 'code', lang: 'ts', meta: 'label="单独"', value: 'd' },
    ])

    expect(out).toHaveLength(3)
    expect(out[0]).toMatchObject({
      type: 'mdBlock',
      data: { hName: 'div', hProperties: { className: ['code-pair'] } },
    })
    expect(out[0].children).toHaveLength(2)
    expect(out[1]).toMatchObject({ type: 'code', value: 'c' })
    expect(out[2]).toMatchObject({ type: 'code', value: 'd' })
  })

  test('wraps tables in .table-box > .table-scroll', async () => {
    const table: MdNode = { type: 'table', children: [] }
    const out = await run([table])

    expect(out[0]).toMatchObject({
      data: { hName: 'div', hProperties: { className: ['table-box'] } },
      children: [
        {
          data: { hName: 'div', hProperties: { className: ['table-scroll'] } },
          children: [table],
        },
      ],
    })
  })

  test('marks spaced inlineCode and glues trailing CJK punctuation outside links', async () => {
    const out = await run([
      {
        type: 'paragraph',
        children: [
          { type: 'inlineCode', value: 'git status' },
          { type: 'text', value: '，还有 ' },
          { type: 'inlineCode', value: 'foo' },
          { type: 'text', value: '，接着 ' },
          { type: 'inlineCode', value: 'bar' },
          { type: 'text', value: '。' },
          {
            type: 'link',
            url: 'https://example.com',
            children: [
              { type: 'inlineCode', value: 'baz' },
              { type: 'text', value: '，链接里' },
            ],
          },
        ],
      },
    ])

    const kids = out[0].children!
    expect(kids[0]).toMatchObject({
      type: 'inlineCode',
      value: 'git status',
      data: { hProperties: { className: ['spaced'] } },
    })
    expect(kids[1]).toEqual({ type: 'text', value: '，还有 ' })
    expect(kids[2]).toMatchObject({
      data: { hName: 'span', hProperties: { className: ['code-glue'] } },
      children: [
        { type: 'inlineCode', value: 'foo' },
        { type: 'text', value: '，' },
      ],
    })
    expect(kids[3]).toEqual({ type: 'text', value: '接着 ' })
    expect(kids[4]).toMatchObject({
      data: { hName: 'span', hProperties: { className: ['code-glue'] } },
      children: [
        { type: 'inlineCode', value: 'bar' },
        { type: 'text', value: '。' },
      ],
    })
    expect(kids[5]).toMatchObject({
      type: 'link',
      children: [
        { type: 'inlineCode', value: 'baz' },
        { type: 'text', value: '，链接里' },
      ],
    })
  })

  test('renders diff-from blocks for .md and .mdx, strips [!code ...] notations, and throws on missing id', async () => {
    const makeBlocks = (): MdNode[] => [
      {
        type: 'code',
        lang: 'ts',
        meta: 'id="before"',
        value: '// [!code highlight:2]\nconst x = 1 // [!code highlight]\nconst y = 2',
      },
      {
        type: 'code',
        lang: 'ts',
        meta: 'diff-from="before"',
        value: 'const x = 1\nconst y = 3 /* [!code highlight] */\n{/* [!code focus] */}',
      },
    ]

    const mdOut = await run(makeBlocks(), 'posts/a.md')
    expect(mdOut[1].type).toBe('html')
    expect(mdOut[1].value).toContain('<figure class="diff">')
    expect(mdOut[1].value).not.toContain('[!code')

    const mdxOut = await run(makeBlocks(), 'posts/a.mdx')
    expect(mdxOut[1]).toMatchObject({
      type: 'mdxJsxFlowElement',
      name: 'Fragment',
      attributes: [{ type: 'mdxJsxAttribute', name: 'set:html' }],
      children: [],
    })
    expect(mdxOut[1].attributes![0].value).toContain('<figure class="diff">')

    await expect(
      run([{ type: 'code', lang: 'ts', meta: 'diff-from="missing"', value: 'x' }], 'posts/bad.md'),
    ).rejects.toThrow(/posts\/bad\.md: diff-from="missing" names no code block with id="missing"/)
  })

  test('music block ids hash the path inside the project, so every machine builds the same HTML', async () => {
    const [mine] = await run([musicFence()], '/Users/a/site/posts/x.md', '/Users/a/site')
    const [ci] = await run([musicFence()], '/opt/build/repo/posts/x.md', '/opt/build/repo')
    expect(mine.value).toBe(ci.value)
  })

  test('rejects a photo in public/img and names the command that uploads it', async () => {
    await expect(
      run([{ type: 'paragraph', children: [{ type: 'image', url: 'desk.webp', alt: '' }] }]),
    ).rejects.toThrow(/posts\/sample\.md: desk\.webp .*vp run media -- --post/)
  })

  test('renders a gallery block for .md and .mdx, and rejects one in a note or a quote', async () => {
    const fence = (): MdNode => ({
      type: 'code',
      lang: 'gallery',
      value: 'images:\n  - key: posts/a-a1b2c3d4\n    w: 1600\n    h: 1200\ncaption: 说明',
    })
    const [md] = await run([fence()])
    expect(md.type).toBe('html')
    expect(md.value).toContain('<figcaption>说明</figcaption>')
    const [mdx] = await run([fence()], 'posts/a.mdx')
    expect(mdx.attributes![0].value).toBe(md.value)
    await expect(run([fence()], 'notes/2026-12-11-2330.md')).rejects.toThrow(/images: in its/)
    await expect(run([{ type: 'blockquote', children: [fence()] }])).rejects.toThrow(
      /inside a quote or list/,
    )
  })

  test('loads the first gallery early only when a little text comes before it', async () => {
    const fence = (): MdNode => ({
      type: 'code',
      lang: 'gallery',
      value: 'images:\n  - key: posts/a-a1b2c3d4\n    w: 1600\n    h: 1200',
    })
    const words = (length: number): MdNode => ({
      type: 'paragraph',
      children: [{ type: 'text', value: '字'.repeat(length) }],
    })
    const eager = async (children: MdNode[], path?: string) =>
      (await run(children, path))
        .map((node) => node.value ?? node.attributes?.[0].value ?? '')
        .filter((html) => html.includes('class="gallery'))
        .map((html) => html.includes('fetchpriority="high"') && !html.includes('loading="lazy"'))

    expect(await eager([words(300), fence(), fence()])).toEqual([true, false])
    expect(await eager([{ type: 'mdxjsEsm' }, words(10), fence()], 'posts/a.mdx')).toEqual([true])
    expect(await eager([words(301), fence()])).toEqual([false])
    expect(await eager([{ type: 'code', lang: 'ts', value: 'a' }, fence()])).toEqual([false])
  })

  test('rejects music blocks inside quotes or lists, and in notes', async () => {
    await expect(
      run([{ type: 'blockquote', children: [musicFence()] }], 'posts/x.md'),
    ).rejects.toThrow(/inside a quote or list/)
    await expect(
      run(
        [{ type: 'list', children: [{ type: 'listItem', children: [musicFence()] }] }],
        'posts/x.md',
      ),
    ).rejects.toThrow(/inside a quote or list/)
    await expect(run([musicFence()], 'notes/2026-12-11-2330.md')).rejects.toThrow(/frontmatter/)
  })
})
