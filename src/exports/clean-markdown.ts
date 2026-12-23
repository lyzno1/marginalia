import { contributionsLabel, parseContributions } from '../contributions/contributions.mjs'
import { parseGalleryYaml, renderGalleryMarkdown } from '../gallery/gallery'
import { fenceLang, isEmbed, isFenceClose, isFenceOpen, type Embed } from '../markdown/fences'
import { parseMusicYaml, renderMusicMarkdown } from '../music/music.mjs'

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
  const label = /\blabel=(?:"([^"]*)"|'([^']*)')/.exec(info)
  return { lang: fenceLang(info), label: label?.[1] ?? label?.[2] }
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

const EMBED_MARKDOWN: Record<Embed, (source: string, label: string) => string> = {
  music: (source, label) => renderMusicMarkdown(parseMusicYaml(source, label)),
  contributions: (source, label) => `（${contributionsLabel(parseContributions(source, label))}）`,
  gallery: (source, label) => renderGalleryMarkdown(parseGalleryYaml(source, label)),
}

const embedMarkdown = ({ lang, lines }: { lang: Embed; lines: string[] }, pageUrl: string) =>
  EMBED_MARKDOWN[lang](lines.join('\n'), pageUrl)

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
  let embed: { lang: Embed; lines: string[] } | undefined
  let anchor = ''
  let headingIndex = 0

  for (const line of lines) {
    if (fenceChar) {
      if (isFenceClose(line, fenceChar, fenceLen)) {
        fenceChar = ''
        fenceLen = 0
        if (embed) {
          out.push(embedMarkdown(embed, pageUrl))
          embed = undefined
        } else {
          out.push(line)
        }
        continue
      }
      if (embed) {
        embed.lines.push(line)
        continue
      }
      if (STANDALONE_NOTATION.test(line)) continue
      out.push(line.replace(INLINE_NOTATION, ''))
      continue
    }

    const open = isFenceOpen(line)
    if (open) {
      fenceChar = open.char
      fenceLen = open.len
      const { lang, label } = parseFenceMeta(open.info)
      if (isEmbed(lang)) {
        embed = { lang, lines: [] }
        continue
      }
      if (label) out.push(`**${label}**`, '')
      out.push(`${open.marker}${lang}`)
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

  if (embed) out.push(embedMarkdown(embed, pageUrl))

  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
