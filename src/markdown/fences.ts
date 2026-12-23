const FENCE_OPEN = /^[ ]{0,3}(`{3,}|~{3,})([^\n]*)$/

export const EMBEDS = ['music', 'contributions', 'gallery'] as const
export type Embed = (typeof EMBEDS)[number]

export const isEmbed = (lang: string): lang is Embed => (EMBEDS as readonly string[]).includes(lang)

export const fenceLang = (info: string) => info.trim().split(/\s+/)[0] ?? ''

export function isFenceOpen(line: string) {
  const m = FENCE_OPEN.exec(line)
  if (!m) return undefined
  if (m[1][0] === '`' && m[2].includes('`')) return undefined
  return { char: m[1][0], len: m[1].length, marker: m[1], info: m[2] }
}

export function isFenceClose(line: string, char: string, len: number) {
  return new RegExp(`^[ ]{0,3}${char}{${len},}[ \\t]*$`).test(line)
}

export function embedsIn(markdown: string): Set<Embed> {
  const found = new Set<Embed>()
  let open: ReturnType<typeof isFenceOpen>
  for (const line of markdown.replace(/^---\n[\s\S]*?\n---\n?/, '').split('\n')) {
    if (open) {
      if (isFenceClose(line, open.char, open.len)) open = undefined
      continue
    }
    open = isFenceOpen(line)
    const lang = open && fenceLang(open.info)
    if (lang && isEmbed(lang)) found.add(lang)
  }
  return found
}
