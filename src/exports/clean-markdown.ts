const FENCE_OPEN = /^(`{3,}|~{3,})([^\n]*)$/
const ESM_LINE = /^(import|export)\s.*$/
const DEMO_LINE = /^[ \t]*<[A-Z]\w*Demo\b[^>]*\/>[ \t]*$/
const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/
const NOTATION = String.raw`(?:\/\/|\/\*|\{\/\*)\s*\[!code [^\]]*\]\s*(?:\*\/\}?)?`
const STANDALONE_NOTATION = new RegExp(`^\\s*${NOTATION}\\s*$`)
const INLINE_NOTATION = new RegExp(`\\s*${NOTATION}\\s*$`)
const STANDALONE_IMAGE = /^!\[([^\]]*)\]\((\S+?)(\s+"[^"]*")?\)$/
const ROOT_RELATIVE_LINK = /(!?\[[^\]]*\]\()(\/(?!\/)[^)\s]+)((?:\s+"[^"]*")?\))/g

function fallbackSlug(text: string): string {
  return text
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
}

function parseFenceMeta(info: string) {
  const trimmed = info.trim()
  const lang = trimmed.split(/\s+/)[0] ?? ''
  const label = /\blabel=(?:"([^"]*)"|'([^']*)')/.exec(trimmed)
  return { lang, label: label?.[1] ?? label?.[2] }
}

function rewriteUrls(line: string, origin: URL): string {
  const img = STANDALONE_IMAGE.exec(line.trim())
  if (img) {
    const [, alt, rawUrl, title = ''] = img
    const src = /^(https?:)?\//.test(rawUrl) ? rawUrl : `/img/${rawUrl}`
    const abs = src.startsWith('/') && !src.startsWith('//') ? new URL(src, origin).href : src
    return `![${alt}](${abs}${title})`
  }
  return line.replace(
    ROOT_RELATIVE_LINK,
    (_, open: string, path: string, close: string) =>
      `${open}${new URL(path, origin).href}${close}`,
  )
}

export function cleanMarkdown(
  body: string,
  {
    origin,
    pageUrl,
    headingSlugs,
  }: {
    origin: URL
    pageUrl: string
    headingSlugs?: readonly string[]
  },
): string {
  const lines = body.replace(/^---\n[\s\S]*?\n---\n?/, '').split('\n')
  const out: string[] = []
  let fenceChar = ''
  let fenceLen = 0
  let anchor = ''
  let headingIndex = 0

  for (const line of lines) {
    if (fenceChar) {
      const close = new RegExp(`^${fenceChar}{${fenceLen},}[ \\t]*$`)
      if (close.test(line)) {
        fenceChar = ''
        fenceLen = 0
        out.push(line)
        continue
      }
      if (STANDALONE_NOTATION.test(line)) continue
      out.push(line.replace(INLINE_NOTATION, ''))
      continue
    }

    const open = FENCE_OPEN.exec(line)
    if (open) {
      fenceChar = open[1][0]
      fenceLen = open[1].length
      const { lang, label } = parseFenceMeta(open[2])
      if (label) out.push(`**${label}**`, '')
      out.push(`${open[1]}${lang}`)
      continue
    }

    if (ESM_LINE.test(line)) continue

    const heading = HEADING.exec(line)
    if (heading) {
      anchor = headingSlugs?.[headingIndex] ?? fallbackSlug(heading[2])
      headingIndex += 1
      out.push(rewriteUrls(line.replaceAll('&nbsp;', ' '), origin))
      continue
    }

    if (DEMO_LINE.test(line)) {
      const href = anchor ? `${pageUrl}#${encodeURIComponent(anchor)}` : pageUrl
      out.push(`> 这里有一个可以动手试的演示，[到网页上看](${href})。`)
      continue
    }

    out.push(rewriteUrls(line.replaceAll('&nbsp;', ' '), origin))
  }

  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
