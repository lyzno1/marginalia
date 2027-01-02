import { readFileSync } from 'node:fs'
import { expect, test } from 'vite-plus/test'
import { contentHash } from './content-hash'
import exported from './exported.json'
import { inline } from './resume'

const ADR = 'docs/adr/0033-resume-page-and-pdf.md'

test('the PDF was exported from the current text', () => {
  expect(exported.content, `run \`vp run resume\`: ${ADR}`).toBe(contentHash())
})

test('search engines are told to skip the PDF', () => {
  const headers = readFileSync('public/_headers', 'utf8')
  expect(headers, ADR).toMatch(/^\/resume\.pdf\n {2}X-Robots-Tag: noindex$/m)
})

test('inline splits links from text', () => {
  expect(inline('为 [Vite](https://vite.dev) 修复')).toEqual([
    { text: '为 ' },
    { text: 'Vite', href: 'https://vite.dev' },
    { text: ' 修复' },
  ])
})
