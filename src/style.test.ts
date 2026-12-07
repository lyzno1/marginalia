import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vite-plus/test'

const SHEETS = ['src/style.css', 'src/demos/demo.module.css'] as const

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

const sheets = SHEETS.map((path) => {
  const raw = readFileSync(path, 'utf8')
  const css = stripComments(raw)
  return { path, raw, css, blocks: blocks(css) }
})

const site = sheets[0]
const demo = sheets[1]

describe('CSS invariants', () => {
  test('every :hover is gated by (hover: hover) and (pointer: fine)', () => {
    const ungated = sheets.flatMap(({ path, blocks: all }) =>
      all
        .filter((b) => /:hover\b/.test(b.header) && !b.ancestors.some(isHoverGate))
        .map((b) => `${path}: ${b.header}`),
    )
    expect(ungated, 'docs/adr/0006-touch-targets-and-press-states.md').toEqual([])
  })

  test('every rule with :hover also defines :active', () => {
    const missing = sheets.flatMap(({ path, blocks: all }) =>
      all
        .filter((b) => {
          if (b.header.startsWith('@') || /:hover\b/.test(b.header)) return false
          return /:hover\b/.test(b.body) && !/:active\b/.test(b.body)
        })
        .map((b) => `${path}: ${b.header}`),
    )
    expect(missing, 'docs/adr/0006-touch-targets-and-press-states.md').toEqual([])
  })

  test('no transition: all or !important', () => {
    const violations = sheets.flatMap(({ path, css }) =>
      [...css.matchAll(/transition\s*:\s*all\b|!important\b/gi)].map((m) => `${path}: ${m[0]}`),
    )
    expect(violations, 'docs/adr/0002-cascade-layers-and-stacking-context.md').toEqual([])
  })

  test(':focus-visible rules stay out of @layer components', () => {
    const leaked = sheets.flatMap(({ path, blocks: all }) =>
      all
        .filter(
          (b) =>
            /:focus-visible\b/.test(b.header) && b.ancestors.some((a) => a === '@layer components'),
        )
        .map((b) => `${path}: ${b.header}`),
    )
    expect(leaked, 'docs/adr/0005-focus-ring.md').toEqual([])
  })

  test('opacity comes first in any transition list', () => {
    const violations = sheets.flatMap(({ path, css }) =>
      [...css.matchAll(/transition(?:-property)?\s*:\s*([^;]+);/g)]
        .map((m) => m[1].split(',').map((part) => part.trim().split(/\s+/)[0]))
        .filter((names) => names.includes('opacity') && names[0] !== 'opacity')
        .map((names) => `${path}: ${names.join(', ')}`),
    )
    expect(violations, 'docs/adr/0019-reduced-motion-in-the-motion-layer.md').toEqual([])
  })

  test('allow-discrete stays in its own transition-behavior declaration', () => {
    const violations = sheets.flatMap(({ path, css }) =>
      [...css.matchAll(/transition\s*:[^;]*allow-discrete/g)].map((m) => `${path}: ${m[0]}`),
    )
    expect(violations, 'docs/adr/0019-reduced-motion-in-the-motion-layer.md').toEqual([])
  })

  test('stylesheets do not lock root scrolling behind the lightbox', () => {
    const locks = sheets.flatMap(({ path, blocks: all }) =>
      all
        .filter((b) => /(^|[\s,(])(html|body|:root)\b/.test(b.header))
        .filter((b) => /(^|[;\s])overflow(-[xy])?\s*:\s*(hidden|clip)/.test(b.body))
        .map((b) => `${path}: ${b.header}`),
    )
    expect(locks, 'docs/adr/0018-note-photos-and-lightbox.md').toEqual([])
  })

  test('running text is neither justified nor text-wrap: pretty', () => {
    const violations = sheets.flatMap(({ path, css }) =>
      [...css.matchAll(/text-wrap(?:-style)?\s*:\s*pretty|text-align\s*:\s*justify/g)].map(
        (m) => `${path}: ${m[0]}`,
      ),
    )
    expect(violations, 'docs/adr/0007-long-word-wrapping.md').toEqual([])
  })
})

const tokens = new Map<string, string>()
for (const [, name, value] of site.raw.matchAll(/^\s*(--[\w-]+):\s*([^;]+);/gm)) {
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
  const surfaces = ['--bg', '--inline', '--hover', '--float'] as const
  const schemes = [
    [0, 'light'],
    [1, 'dark'],
  ] as const

  const checkMatrix = (fgTokens: readonly string[], minRatio: number) => {
    const violations: string[] = []
    for (const [scheme, label] of schemes) {
      for (const surface of surfaces) {
        for (const fg of fgTokens) {
          const ratio = contrast(colour(fg, scheme), colour(surface, scheme))
          if (ratio < minRatio) {
            violations.push(`${label} ${fg} on ${surface}: ${ratio.toFixed(2)}:1 < ${minRatio}:1`)
          }
        }
      }
    }
    return violations
  }

  test('text tokens reach 4.5:1 on every surface in light and dark (WCAG 1.4.3)', () => {
    expect(checkMatrix(['--tx', '--tx-2', '--tx-3'], 4.5), ADR).toEqual([])
  })

  test('non-text tokens reach 3:1 on every surface in light and dark (WCAG 1.4.11)', () => {
    expect(checkMatrix(['--control-border', '--scrollbar-thumb'], 3), ADR).toEqual([])
  })

  test('highlighted menu item clears 3:1 on popup (WCAG 1.4.11) and 4.5:1 text (WCAG 1.4.3)', () => {
    const DEMO_ADR = 'docs/adr/0021-demo-styling.md'
    const tokenOf = (match: (b: Block) => boolean, prop: string) => {
      const body = demo.blocks
        .filter((b) => !b.ancestors.some((a) => a.includes('forced-colors')) && match(b))
        .map((b) => b.body)
        .join(';')
      return body.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*var\\((--[\\w-]+)\\)`))?.[1]
    }
    const isMenuPopup = (b: Block) => b.header.split(',').some((s) => s.trim() === '.MenuPopup')
    const isHighlightedItem = (b: Block) =>
      /\.Item\b/.test(b.header) && b.header.includes('[data-highlighted]')

    const menuPopupBg = tokenOf(isMenuPopup, 'background')
    const menuHighlightBg = tokenOf(isHighlightedItem, 'background')
    const menuHighlightTx = tokenOf(isHighlightedItem, 'color') ?? tokenOf(isMenuPopup, 'color')
    if (!menuPopupBg || !menuHighlightBg || !menuHighlightTx) {
      throw new Error(
        `${DEMO_ADR}: .MenuPopup and highlighted .Item must set background and color as tokens`,
      )
    }

    const violations: string[] = []
    for (const [scheme, label] of schemes) {
      const bgRatio = contrast(colour(menuHighlightBg, scheme), colour(menuPopupBg, scheme))
      if (bgRatio < 3) violations.push(`${label} highlight on popup: ${bgRatio.toFixed(2)}:1 < 3:1`)
      const txRatio = contrast(colour(menuHighlightTx, scheme), colour(menuHighlightBg, scheme))
      if (txRatio < 4.5) violations.push(`${label} highlight text: ${txRatio.toFixed(2)}:1 < 4.5:1`)
    }
    expect(violations, DEMO_ADR).toEqual([])
  })

  test('src/site.ts pageColor is --bg, for theme-color and the build-time icons', async () => {
    const { pageColor } = await import('./site.ts')
    expect(
      [pageColor.light, pageColor.dark],
      'docs/adr/0009-content-files-dates-and-site-data.md',
    ).toEqual([hex(colour('--bg', 0)), hex(colour('--bg', 1))])
  })
})
