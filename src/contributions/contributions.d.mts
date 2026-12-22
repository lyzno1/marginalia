export interface Contributions {
  year: number
  months: number[][]
}

export function levelOf(count: number): number
export function formatContributions(year: number, days: { date: string; count: number }[]): string
export function parseContributions(text: string, label?: string): Contributions
export function contributionStats(data: Contributions): {
  total: number
  active: number
  streak: number
}
export function contributionsLabel(data: Contributions): string
export function renderContributionsHtml(data: Contributions): string
