// Commit messages are English, titled "[Scope] Imperative summary".
// Scopes are free: any capitalised English word, one or two of them, e.g. [Feed][Post].
// Run by .vite-hooks/commit-msg with the message file; `vp test` covers the rules.

import { readFileSync } from 'node:fs'

const PASS_THROUGH = ['Merge ', 'Revert "', 'fixup! ', 'squash! ', 'amend! ']
// Han characters, CJK punctuation and full-width forms.
const NOT_ENGLISH = /[\p{Script=Han}　-〿＀-￯]/u
const TITLE = /^((?:\[[A-Z][A-Za-z0-9]*\]){1,2}) (.+)$/

/** The lines git keeps: no comments, nothing below a `--verbose` scissors line. */
function messageLines(raw: string) {
  const lines: string[] = []
  for (const line of raw.split('\n')) {
    if (/^# -+ >8 -+$/.test(line)) break
    if (!line.startsWith('#')) lines.push(line)
  }
  return lines
}

/** Returns why the message is rejected, or null when it is fine. */
export function checkCommitMessage(raw: string): string | null {
  const lines = messageLines(raw)
  const title = lines.find((l) => l.trim() !== '') ?? ''
  if (PASS_THROUGH.some((p) => title.startsWith(p))) return null
  if (!title) return 'empty commit title'

  const foreign = lines.find((l) => NOT_ENGLISH.test(l))
  if (foreign) return `the commit message must be in English; this line is not:\n  ${foreign}`

  const m = TITLE.exec(title)
  if (!m)
    return 'title must start with one or two [Scope] tags (capitalised English words) and a space'
  if (title.length > 72) return `title is ${title.length} characters, max is 72`
  if (!/^[A-Z]/.test(m[2])) return 'summary must start with a capital letter'
  if (title.endsWith('.')) return 'title must not end with a period'
  return null
}

if (import.meta.main) {
  const raw = readFileSync(process.argv[2], 'utf8')
  const problem = checkCommitMessage(raw)
  if (problem) {
    const title = messageLines(raw).find((l) => l.trim() !== '') ?? ''
    console.error(`commit-msg: ${problem}`)
    console.error(`  title: ${title}`)
    console.error('  expected: [Scope] Imperative summary, e.g. [Feed] Draw the thread lane')
    process.exit(1)
  }
}
