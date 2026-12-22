import { execFileSync } from 'node:child_process'
import { formatContributions } from '../src/contributions/contributions.mjs'
import { site } from '../src/site.ts'

const QUERY = `query($from: DateTime!, $to: DateTime!) {
  viewer { contributionsCollection(from: $from, to: $to) { contributionCalendar {
    weeks { contributionDays { date contributionCount } }
  } } }
}`

interface Reply {
  data: {
    viewer: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: { contributionDays: { date: string; contributionCount: number }[] }[]
        }
      }
    }
  }
}

function main() {
  const today = new Date(Date.now() + parseOffset(site.utcOffset)).toISOString().slice(0, 10)
  const arg = process.argv.slice(2).find((a) => a !== '--') ?? today.slice(0, 4)
  if (!/^\d{4}$/.test(arg)) throw new Error('Usage: vp run contributions -- [year]')
  const reply = JSON.parse(
    execFileSync(
      'gh',
      [
        'api',
        'graphql',
        '-f',
        `query=${QUERY}`,
        '-f',
        `from=${arg}-01-01T00:00:00Z`,
        '-f',
        `to=${arg}-12-31T23:59:59Z`,
      ],
      { encoding: 'utf8' },
    ),
  ) as Reply
  const days = reply.data.viewer.contributionsCollection.contributionCalendar.weeks
    .flatMap((week) => week.contributionDays)
    .filter((day) => day.date <= today)
    .map((day) => ({ date: day.date, count: day.contributionCount }))
  console.log(formatContributions(Number(arg), days))
}

function parseOffset(offset: string) {
  const m = /^([+-])(\d{2}):(\d{2})$/.exec(offset)
  if (!m) throw new Error(`Bad utcOffset: ${offset}`)
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000
}

main()
