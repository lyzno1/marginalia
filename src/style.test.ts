// Guardrails for site-wide CSS invariants: keeps interactive states, hover gating and focus
// rules from drifting as new components are added.

import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vite-plus/test'

const SHEETS = ['src/style.css', 'src/components/demos/demo.module.css'] as const

interface Block {
  header: string
  body: string
  ancestors: string[]
}

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Walk every `{ ... }` block in a stylesheet, recording its normalised header and ancestors. */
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
      // With -webkit-tap-highlight-color: transparent on html, any element styled for hover
      // must also define :active so touch taps always get immediate feedback.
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
