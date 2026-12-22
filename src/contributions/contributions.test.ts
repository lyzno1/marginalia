import { describe, expect, test } from 'vite-plus/test'
import { cleanMarkdown } from '../exports/clean-markdown'
import { forFeed } from '../exports/feed'
import {
  contributionStats,
  contributionsLabel,
  formatContributions,
  levelOf,
  parseContributions,
  renderContributionsHtml,
} from './contributions.mjs'

const fullYear = (year: number) =>
  Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(year, 0, 1 + i)))
    .filter((d) => d.getUTCFullYear() === year)
    .map((d) => ({ date: d.toISOString().slice(0, 10), count: d.getUTCMonth() * 5 }))

const source = (year: number) =>
  formatContributions(year, fullYear(year)).split('\n').slice(1, -1).join('\n')

describe('contributions', () => {
  test('levels step at 1, 10, 25 and 50', () => {
    expect([0, 1, 9, 10, 24, 25, 49, 50, 400].map(levelOf)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4])
  })

  test('formatting stops at the last day given and parses back', () => {
    const days = fullYear(2026).filter((d) => d.date <= '2026-03-05')
    const block = formatContributions(2026, days)
    expect(block.split('\n')).toHaveLength(6)
    const { months } = parseContributions(block.split('\n').slice(1, -1).join('\n'))
    expect(months.map((m) => m.length)).toEqual([31, 28, 5])
  })

  test.each([
    ['no year', '01: 1'],
    ['a short month before the last', '2026\n01: 1 1\n02: 1'],
    ['too many days', `2026\n01:${' 1'.repeat(32)}`],
    ['something other than a count', '2026\n01: x'],
    ['months out of order', '2026\n02: 1'],
  ])('rejects %s', (_, text) => {
    expect(() => parseContributions(text)).toThrow()
  })

  test.each([2023, 2024, 2026, 2028])('%s draws one cell per day', (year) => {
    const html = renderContributionsHtml(parseContributions(source(year)))
    const cells = html.slice(0, html.indexOf('<figcaption>'))
    expect(cells.match(/M\d+ \d+h4v4h-4z/g)).toHaveLength(fullYear(year).length)
  })

  test('stats count the total, the days with any, and the longest run across months', () => {
    const months = [Array.from({ length: 31 }, (_, i) => (i > 28 ? 2 : 0)), [3, 0, 1]]
    expect(contributionStats({ year: 2026, months })).toEqual({ total: 8, active: 4, streak: 3 })
  })

  test('feeds and Markdown get the label as text', () => {
    const data = parseContributions(source(2026))
    const label = `（${contributionsLabel(data)}）`
    expect(contributionsLabel(data)).toBe(
      '2026 年的 GitHub 贡献图：10,085 次贡献，活跃 334 天，最长连续 334 天',
    )
    expect(
      forFeed(renderContributionsHtml(data), { site: 'https://a.b', page: 'https://a.b/c/' }),
    ).toBe(`<p>${label}</p>`)
    expect(
      cleanMarkdown(`\`\`\`contributions\n${source(2026)}\n\`\`\``, {
        origin: new URL('https://a.b'),
        pageUrl: 'https://a.b/c/',
      }),
    ).toBe(label)
  })
})
