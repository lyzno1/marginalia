const STEPS = [1, 10, 25, 50]
const PITCH = 10
const DAY = 86_400_000

const daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate()

export const levelOf = (count) => STEPS.filter((step) => count >= step).length

export function formatContributions(year, days) {
  const months = Array.from({ length: 12 }, () => [])
  for (const { date, count } of days.toSorted((a, b) => (a.date < b.date ? -1 : 1)))
    if (date.startsWith(`${year}-`)) months[Number(date.slice(5, 7)) - 1].push(count)
  while (months.length && !months.at(-1).length) months.pop()
  const rows = months.map((counts, i) => `${String(i + 1).padStart(2, '0')}: ${counts.join(' ')}`)
  return ['```contributions', String(year), ...rows, '```'].join('\n')
}

export function parseContributions(text, label = 'contributions') {
  const [head = '', ...rows] = text.trim().split('\n')
  if (!/^\d{4}$/.test(head.trim())) throw new Error(`${label}: the first line must be a year`)
  const year = Number(head)
  if (!rows.length || rows.length > 12) throw new Error(`${label}: expected 1 to 12 month lines`)
  const months = rows.map((row, i) => {
    const m = /^(\d{2}):((?: \d+)+)$/.exec(row.trim())
    if (!m || Number(m[1]) !== i + 1)
      throw new Error(`${label}: line ${i + 2} must be month ${i + 1} and one count per day`)
    const counts = m[2].trim().split(' ').map(Number)
    const size = daysIn(year, i + 1)
    if (counts.length > size || (i < rows.length - 1 && counts.length < size))
      throw new Error(`${label}: month ${i + 1} has ${counts.length} days, expected ${size}`)
    return counts
  })
  return { year, months }
}

export function contributionStats({ months }) {
  let total = 0
  let active = 0
  let streak = 0
  let run = 0
  for (const count of months.flat()) {
    total += count
    if (count) active++
    run = count ? run + 1 : 0
    streak = Math.max(streak, run)
  }
  return { total, active, streak }
}

const number = (n) => n.toLocaleString('en-US')

export function contributionsLabel(data) {
  const { total, active, streak } = contributionStats(data)
  return `${data.year} 年的 GitHub 贡献图：${number(total)} 次贡献，${active} 天有贡献，最长连续 ${streak} 天`
}

function half({ year, months }, from, to) {
  const start = Date.UTC(year, 0, 1)
  const offset = new Date(start).getUTCDay()
  const cell = (month, day) => {
    const n = (Date.UTC(year, month, day) - start) / DAY + offset
    return { col: Math.floor(n / 7), row: n % 7 }
  }
  const first = cell(from, 1).col
  const cols = cell(to, daysIn(year, to + 1)).col - first + 1
  const paths = ['', '', '', '', '']
  let labels = ''
  for (let month = from; month <= to; month++) {
    labels += `<span style="grid-column-start:${cell(month, 1).col - first + 1}">${month + 1}月</span>`
    months[month]?.forEach((count, i) => {
      const { col, row } = cell(month, i + 1)
      paths[levelOf(count)] += `M${(col - first) * PITCH + 3} ${row * PITCH + 3}h4v4h-4z`
    })
  }
  const cells = paths
    .map((d, level) => (d ? `<path data-level="${level}" d="${d}"/>` : ''))
    .join('')
  return {
    first,
    cols,
    html: `<div class="contributions-half" style="--from:${first + 1};--cols:${cols}">${labels}<svg viewBox="0 0 ${cols * PITCH} ${7 * PITCH}">${cells}</svg></div>`,
  }
}

export function renderContributionsHtml(data) {
  const a = half(data, 0, 5)
  const b = half(data, 6, 11)
  const { total, active, streak } = contributionStats(data)
  const stats = [
    [number(total), '次', '贡献'],
    [active, '天', '有贡献'],
    [streak, '天', '最长连续'],
  ]
  const scale = [0, 1, 2, 3, 4].map(
    (level) => `<path data-level="${level}" d="M${level * PITCH + 3} 3h4v4h-4z"/>`,
  )
  return [
    `<figure class="contributions" data-label="${contributionsLabel(data)}">`,
    `<dl class="contributions-stats">${stats.map(([value, unit, name]) => `<div><dt>${name}</dt><dd>${value}<span>${unit}</span></dd></div>`).join('')}</dl>`,
    `<div class="contributions-year" role="img" aria-label="${contributionsLabel(data)}" style="--weeks:${b.first + b.cols};--half:${Math.max(a.cols, b.cols)}">${a.html}${b.html}</div>`,
    `<figcaption><span>${data.year} 年的 GitHub 贡献图</span><span class="contributions-scale" aria-hidden="true">少<svg viewBox="0 0 ${5 * PITCH} ${PITCH}">${scale.join('')}</svg>多</span></figcaption>`,
    '</figure>',
  ].join('')
}
