import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vite-plus/test'

const SHEETS = ['src/style.css', 'src/components/demos/demo.module.css'] as const

interface Block {
  header: string
  body: string
  ancestors: string[]
}

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

function blocks(css: string): Block[] {
  const out: Block[] = []
  const stack: { header: string; start: number }[] = []
  let cursor = 0
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]
    if (ch === '{') {
      const header = css.slice(cursor, i).replace(/\s+/g, ' ').trim()
      stack.push({ header, start: i + 1 })
      cursor = i + 1
    } else if (ch === '}') {
      const top = stack.pop()
      if (top) {
        out.push({
          header: top.header,
          body: css.slice(top.start, i),
          ancestors: stack.map((s) => s.header),
        })
      }
      cursor = i + 1
    } else if (ch === ';') {
      cursor = i + 1
    }
  }
  return out
}

const isHoverGate = (header: string) =>
  header.startsWith('@media') &&
  /\(\s*hover:\s*hover\s*\)/.test(header) &&
  /\(\s*pointer:\s*fine\s*\)/.test(header)

describe('CSS invariants', () => {
  for (const path of SHEETS) {
    const css = stripComments(readFileSync(path, 'utf8'))
    const all = blocks(css)

    test(`${path}: every :hover is gated by (hover: hover) and (pointer: fine)`, () => {
      const ungated = all
        .filter((b) => /:hover\b/.test(b.header) && !b.ancestors.some(isHoverGate))
        .map((b) => b.header)
      expect(ungated).toEqual([])
    })

    test(`${path}: every rule with :hover also defines :active`, () => {
      const missing = all
        .filter((b) => {
          if (b.header.startsWith('@') || /:hover\b/.test(b.header)) return false
          return /:hover\b/.test(b.body) && !/:active\b/.test(b.body)
        })
        .map((b) => b.header)
      expect(missing).toEqual([])
    })

    test(`${path}: no transition: all or !important`, () => {
      expect(css).not.toMatch(/transition\s*:\s*all\b/i)
      expect(css).not.toMatch(/!important\b/i)
    })

    test(`${path}: :focus-visible rules stay out of @layer components`, () => {
      const leaked = all
        .filter(
          (b) =>
            /:focus-visible\b/.test(b.header) && b.ancestors.some((a) => a === '@layer components'),
        )
        .map((b) => b.header)
      expect(leaked).toEqual([])
    })
  }
})

const site = readFileSync('src/style.css', 'utf8')
const demo = readFileSync('src/components/demos/demo.module.css', 'utf8')
const tokens = new Map<string, string>()
for (const [, name, value] of site.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)) {
  if (!tokens.has(name)) tokens.set(name, value.trim())
}

type Rgb = [number, number, number]

function oklchToLinear(l: number, c: number, h: number): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const lms = [
    (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
  ]
  return [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ]
}

function colour(name: string, scheme: 0 | 1): Rgb {
  const value = tokens.get(name)
  if (!value) throw new Error(`${name} is not a token in src/style.css`)
  if (value.startsWith('var(')) return colour(value.slice(4, -1), scheme)
  const sides = [...value.matchAll(/oklch\(([\d.]+)% ([\d.]+) var\(--hue\)\)/g)]
  const [, l, c] = sides[sides.length === 2 ? scheme : 0]
  return oklchToLinear(Number(l) / 100, Number(c), Number(tokens.get('--hue')))
}

const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const contrast = (x: Rgb, y: Rgb) => {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p)
  return (hi + 0.05) / (lo + 0.05)
}
const hex = (rgb: Rgb) =>
  `#${rgb
    .map((x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))
    .map((x) =>
      Math.round(Math.min(1, Math.max(0, x)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`

describe('colour guards', () => {
  const ADR = 'docs/adr/0003-colour-tokens-and-contrast.md'
  const surfaces = ['--bg', '--inline', '--hover', '--float']
  const schemes = [
    [0, 'light'],
    [1, 'dark'],
  ] as const
  for (const [scheme, label] of schemes) {
    for (const surface of surfaces) {
      test.each(['--tx', '--tx-2', '--tx-3'])(
        `${label}: %s on ${surface} reaches 4.5:1 (WCAG 1.4.3)`,
        (text) => {
          expect(contrast(colour(text, scheme), colour(surface, scheme))).toBeGreaterThanOrEqual(
            4.5,
          )
        },
      )
      test.each(['--control-border', '--scrollbar-thumb'])(
        `${label}: %s on ${surface} reaches 3:1 (WCAG 1.4.11)`,
        (edge) => {
          expect(
            contrast(colour(edge, scheme), colour(surface, scheme)),
            ADR,
          ).toBeGreaterThanOrEqual(3)
        },
      )
    }
  }

  const demoBlocks = blocks(stripComments(demo))
  const tokenOf = (selector: string, prop: string) => {
    const body = demoBlocks
      .filter((b) => b.header === selector)
      .map((b) => b.body)
      .join(';')
    return body.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*var\\((--[\\w-]+)\\)`))?.[1]
  }
  const HIGHLIGHT = '.Item:is([data-highlighted], :active)'
  const menuPopupBg = tokenOf('.MenuPopup', 'background')
  const menuHighlightBg = tokenOf(HIGHLIGHT, 'background')
  const menuHighlightTx = tokenOf(HIGHLIGHT, 'color') ?? tokenOf('.MenuPopup', 'color')
  for (const [scheme, label] of schemes) {
    test(`${label}: highlighted menu item clears 3:1 on popup (WCAG 1.4.11) and 4.5:1 text (WCAG 1.4.3)`, () => {
      const DEMO_ADR = 'docs/adr/0021-demo-styling.md'
      if (!menuPopupBg || !menuHighlightBg || !menuHighlightTx) {
        throw new Error(
          `${DEMO_ADR}: .MenuPopup and ${HIGHLIGHT} must set background and color as tokens`,
        )
      }
      expect(
        contrast(colour(menuHighlightBg, scheme), colour(menuPopupBg, scheme)),
        DEMO_ADR,
      ).toBeGreaterThanOrEqual(3)
      expect(
        contrast(colour(menuHighlightTx, scheme), colour(menuHighlightBg, scheme)),
        DEMO_ADR,
      ).toBeGreaterThanOrEqual(4.5)
    })
  }

  test('src/site.ts pageColor is --bg, for theme-color and the build-time icons', async () => {
    const { pageColor } = await import('./site.ts')
    expect(
      [pageColor.light, pageColor.dark],
      'docs/adr/0009-content-files-dates-and-site-data.md',
    ).toEqual([hex(colour('--bg', 0)), hex(colour('--bg', 1))])
  })
})

describe('guards against tidying', () => {
  test.each([
    ['src/style.css', site],
    ['src/components/demos/demo.module.css', demo],
  ])('%s: opacity comes first in any transition list', (_, css) => {
    const lists = [...stripComments(css).matchAll(/transition(?:-property)?\s*:\s*([^;]+);/g)]
      .map((m) => m[1].split(',').map((part) => part.trim().split(/\s+/)[0]))
      .filter((names) => names.includes('opacity'))
    expect(
      lists.filter((names) => names[0] !== 'opacity'),
      'docs/adr/0019-reduced-motion-in-the-motion-layer.md',
    ).toEqual([])
  })

  test('allow-discrete stays in its own transition-behavior declaration', () => {
    expect(
      [site, demo].join('\n'),
      'docs/adr/0019-reduced-motion-in-the-motion-layer.md',
    ).not.toMatch(/transition\s*:[^;]*allow-discrete/)
  })

  test('the lightbox fades with plain ease', () => {
    const fade = blocks(stripComments(site)).find(
      (b) => b.header === 'dialog.lightbox, dialog.lightbox::backdrop',
    )
    expect(fade?.body, 'docs/adr/0018-note-photos-and-lightbox.md').toMatch(
      /transition-timing-function:\s*ease;/,
    )
  })

  test('nothing locks page scrolling behind the lightbox', () => {
    const locks = blocks(stripComments(site))
      .filter((b) => /(^|[\s,(])(html|body|:root)\b/.test(b.header))
      .filter((b) => /(^|[;\s])overflow(-[xy])?\s*:\s*(hidden|clip)/.test(b.body))
      .map((b) => b.header)
    expect(locks, 'docs/adr/0018-note-photos-and-lightbox.md').toEqual([])
  })

  test('every title the post-title morph pairs wraps the same way', () => {
    const rule = blocks(stripComments(site)).find(
      (b) =>
        b.header ===
        ':is(.article > h1, .post-list-title, .post-title, .sources li.grown p:first-child)',
    )
    const adr = 'docs/adr/0020-cross-document-view-transitions-and-prerendering.md'
    expect(rule?.body, adr).toMatch(/text-wrap\s*:\s*balance;/)
    expect(rule?.body, adr).toMatch(/overflow-wrap\s*:\s*anywhere;/)
    expect(stripComments(site), adr).not.toMatch(/word-break\s*:\s*keep-all/)
  })

  test('running text is neither justified nor text-wrap: pretty', () => {
    const css = stripComments([site, demo].join('\n'))
    expect(css, 'docs/adr/0007-long-word-wrapping.md').not.toMatch(
      /text-wrap(-style)?\s*:\s*pretty/,
    )
    expect(css, 'docs/adr/0007-long-word-wrapping.md').not.toMatch(/text-align\s*:\s*justify/)
  })
})
