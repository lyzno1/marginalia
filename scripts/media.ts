import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, parse, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import {
  MEDIA_BUCKET,
  MEDIA_CACHE_CONTROL,
  MEDIA_FULL_MAX_WIDTH,
  MEDIA_ORIGIN,
  MEDIA_QUALITY,
  mediaThumbWidths,
  ogCachePath,
  type NoteMedia,
} from '../src/media.ts'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const WRANGLER = fileURLToPath(new URL('../node_modules/.bin/wrangler', import.meta.url))
const PHOTO_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'])
const HEIF_EXTS = new Set(['.heic', '.heif'])
const SAFE_FORMAT_TAGS = new Set(['major_brand', 'minor_version', 'compatible_brands', 'encoder'])
const SAFE_STREAM_TAGS = new Set(['language', 'handler_name', 'vendor_id', 'encoder'])
const PREFIX_RE = /^[a-z0-9]+(?:[/_-][a-z0-9]+)*$/
const KNOWN_FLAGS = new Set([
  '-h',
  '--help',
  '--live',
  '--no-live',
  '--slug',
  '--alt',
  '--prefix',
  '--dry-run',
  '--post',
])

export interface CliOptions {
  photos: string[]
  live?: string
  noLive: boolean
  slug?: string
  alt: string
  dryRun: boolean
  prefix: string
  post: boolean
  help: boolean
}

export const USAGE = [
  'Usage:',
  '  vp run media -- <photo...> [options]',
  '',
  'Options:',
  '  --live <video>   Attach a Live Photo video (single photo only)',
  '  --no-live        Disable sibling .mov/.mp4 Live Photo auto-detection',
  '  --slug <name>    Custom key slug (single photo only)',
  '  --alt <text>     Alt text for the generated YAML snippet',
  '  --prefix <path>  R2 key prefix (default: notes, or posts with --post)',
  '  --post           Print a gallery block for a post instead of note YAML',
  '  --dry-run        Process locally without uploading to R2 or writing cache',
  '  -h, --help       Show this help message',
].join('\n')

export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'photo'
}

export function buildKey(prefix: string, slug: string, buffers: readonly Uint8Array[]): string {
  const hash = createHash('sha256')
  for (const buf of buffers) hash.update(buf)
  const hash8 = hash.digest('hex').slice(0, 8)
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, '')
  return `${cleanPrefix}/${slugify(slug)}-${hash8}`
}

export function findSiblingVideo(photoPath: string): string | undefined {
  const dir = dirname(photoPath)
  if (!existsSync(dir)) return undefined
  const { name: stem } = parse(photoPath)
  const entries = readdirSync(dir)
  for (const ext of ['.mov', '.MOV', '.mp4', '.MP4']) {
    const candidate = `${stem}${ext}`
    if (entries.includes(candidate)) return join(dir, candidate)
  }
  const lowerStem = stem.toLowerCase()
  for (const targetExt of ['.mov', '.mp4']) {
    const match = entries.find((entry) => {
      const parsed = parse(entry)
      return parsed.name.toLowerCase() === lowerStem && parsed.ext.toLowerCase() === targetExt
    })
    if (match) return join(dir, match)
  }
  return undefined
}

export function parseArgs(argv: readonly string[]): CliOptions {
  const args = argv[0] === '--' ? argv.slice(1) : argv
  const opts: CliOptions = {
    photos: [],
    noLive: false,
    alt: '',
    dryRun: false,
    prefix: '',
    post: false,
    help: false,
  }

  let positionalOnly = false
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!positionalOnly && arg === '--') {
      positionalOnly = true
      continue
    }
    if (!positionalOnly && (arg === '-h' || arg === '--help')) {
      opts.help = true
      continue
    }
    if (!positionalOnly && arg === '--no-live') {
      opts.noLive = true
      continue
    }
    if (!positionalOnly && arg === '--post') {
      opts.post = true
      continue
    }
    if (!positionalOnly && arg === '--dry-run') {
      opts.dryRun = true
      continue
    }
    if (!positionalOnly && arg.startsWith('--')) {
      const eq = arg.indexOf('=')
      const flag = eq === -1 ? arg : arg.slice(0, eq)
      const nextValue = () => {
        if (eq !== -1) return arg.slice(eq + 1)
        const val = args[++i]
        if (val === undefined || val === '--' || KNOWN_FLAGS.has(val.split('=')[0])) {
          throw new Error(`Missing value for ${flag}`)
        }
        return val
      }
      if (flag === '--live') {
        opts.live = nextValue()
        continue
      }
      if (flag === '--slug') {
        opts.slug = nextValue()
        continue
      }
      if (flag === '--alt') {
        opts.alt = nextValue()
        continue
      }
      if (flag === '--prefix') {
        opts.prefix = nextValue()
        continue
      }
      throw new Error(`Unknown option: ${flag}`)
    }
    if (!positionalOnly && arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`)
    }
    opts.photos.push(arg)
  }

  if (opts.help) return opts
  if (opts.photos.length === 0) throw new Error('At least one photo path is required')
  if (opts.live && opts.noLive) throw new Error('Cannot combine --live and --no-live')
  if (opts.live && opts.photos.length > 1) {
    throw new Error('--live can only be used with a single photo')
  }
  if (opts.slug && opts.photos.length > 1) {
    throw new Error('--slug can only be used with a single photo')
  }

  const cleanPrefix = (opts.prefix || (opts.post ? 'posts' : 'notes')).replace(/^\/+|\/+$/g, '')
  if (!PREFIX_RE.test(cleanPrefix)) {
    throw new Error(`Invalid --prefix "${opts.prefix}": use lowercase letters, digits, /, _ or -`)
  }
  opts.prefix = cleanPrefix
  return opts
}

export function formatYaml(items: readonly NoteMedia[]): string {
  const lines = ['images:']
  for (const item of items) {
    lines.push(`  - key: ${item.key}`)
    lines.push(`    w: ${item.w}`)
    lines.push(`    h: ${item.h}`)
    if (item.live) lines.push('    live: true')
    lines.push(`    alt: ${JSON.stringify(item.alt)}`)
  }
  return lines.join('\n')
}

export const formatGallery = (items: readonly NoteMedia[]) =>
  ['```gallery', formatYaml(items), '```'].join('\n')

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`
}

function convertHeifToPng(inputPath: string, outPng: string): string {
  try {
    execFileSync('magick', [`${inputPath}[0]`, '-auto-orient', outPng], {
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    return outPng
  } catch (magickError) {
    try {
      execFileSync('sips', ['-s', 'format', 'png', inputPath, '--out', outPng], {
        stdio: ['ignore', 'ignore', 'pipe'],
      })
      return outPng
    } catch (sipsError) {
      const mCode = (magickError as NodeJS.ErrnoException).code
      const sCode = (sipsError as NodeJS.ErrnoException).code
      if (mCode === 'ENOENT' && sCode === 'ENOENT') {
        throw new Error('ImageMagick (`magick`) or macOS `sips` is required to decode HEIC/HEIF')
      }
      throw mCode === 'ENOENT' ? sipsError : magickError
    }
  }
}

async function encodeWebp(source: string | Buffer, width: number) {
  return sharp(source)
    .rotate()
    .keepIccProfile()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: MEDIA_QUALITY, effort: 5 })
    .toBuffer({ resolveWithObject: true })
}

export function assertCleanVideoMetadata(probeJson: string, label = 'live.mp4'): void {
  const parsed = JSON.parse(probeJson) as {
    format?: { tags?: Record<string, unknown> }
    streams?: { tags?: Record<string, unknown> }[]
  }
  const unexpected: string[] = []
  for (const key of Object.keys(parsed.format?.tags ?? {})) {
    if (!SAFE_FORMAT_TAGS.has(key.toLowerCase())) unexpected.push(`format:${key}`)
  }
  for (const [index, stream] of (parsed.streams ?? []).entries()) {
    for (const key of Object.keys(stream.tags ?? {})) {
      if (!SAFE_STREAM_TAGS.has(key.toLowerCase())) unexpected.push(`stream[${index}]:${key}`)
    }
  }
  if (unexpected.length > 0) {
    throw new Error(
      `Refusing to upload ${label}: video metadata was not stripped (${unexpected.join(', ')})`,
    )
  }
}

function verifyCleanVideo(outputPath: string, label: string): void {
  let probe: string
  try {
    probe = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format_tags:stream_tags', '-of', 'json', outputPath],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: Buffer | string }
    if (err.code === 'ENOENT') {
      throw new Error('ffprobe is required to verify stripped Live Photo video metadata')
    }
    const detail = err.stderr ? String(err.stderr).trim().split('\n').slice(-4).join('\n') : ''
    throw new Error(`ffprobe failed for ${label}${detail ? `:\n${detail}` : ''}`)
  }
  assertCleanVideoMetadata(probe, label)
}

function transcodeLiveVideo(inputPath: string, outputPath: string): Buffer {
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        inputPath,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-map_metadata',
        '-1',
        '-map_chapters',
        '-1',
        '-vf',
        "scale='if(gte(iw,ih),trunc(min(1440,iw)/2)*2,-2)':'if(gte(iw,ih),-2,trunc(min(1440,ih)/2)*2)'",
        '-c:v',
        'libx264',
        '-profile:v',
        'high',
        '-level',
        '4.1',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '23',
        '-preset',
        'medium',
        '-c:a',
        'aac',
        '-b:a',
        '96k',
        '-movflags',
        '+faststart',
        outputPath,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    )
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: Buffer | string }
    if (err.code === 'ENOENT') {
      throw new Error('ffmpeg is required to transcode Live Photo videos')
    }
    const detail = err.stderr ? String(err.stderr).trim().split('\n').slice(-4).join('\n') : ''
    throw new Error(`ffmpeg failed for ${inputPath}${detail ? `:\n${detail}` : ''}`)
  }
  verifyCleanVideo(outputPath, inputPath)
  return readFileSync(outputPath)
}

function uploadObject(key: string, filename: string, filePath: string, contentType: string): void {
  const bin = existsSync(WRANGLER) ? WRANGLER : 'wrangler'
  execFileSync(
    bin,
    [
      'r2',
      'object',
      'put',
      `${MEDIA_BUCKET}/${key}/${filename}`,
      '--file',
      filePath,
      '--content-type',
      contentType,
      '--cache-control',
      MEDIA_CACHE_CONTROL,
      '--remote',
    ],
    { stdio: 'inherit' },
  )
}

interface ProcessedVariant {
  filename: string
  contentType: string
  data: Buffer
}

export async function uploadImageBuffer(
  source: Buffer,
  { key, dryRun = false, square = false }: { key: string; dryRun?: boolean; square?: boolean },
): Promise<{ key: string; w: number; h: number }> {
  const workDir = mkdtempSync(join(tmpdir(), 'marginalia-media-'))
  try {
    let input = source
    if (square) {
      const meta = await sharp(source).rotate().metadata()
      if (meta.width && meta.height && meta.width !== meta.height) {
        const side = Math.min(meta.width, meta.height)
        input = await sharp(source)
          .rotate()
          .keepIccProfile()
          .resize({ width: side, height: side, fit: 'cover', position: 'centre' })
          .toBuffer()
      }
    }
    const fullResult = await encodeWebp(input, MEDIA_FULL_MAX_WIDTH)
    const w = fullResult.info.width
    const h = fullResult.info.height
    const fullMeta = await sharp(fullResult.data).metadata()
    if (fullMeta.exif || fullMeta.xmp || fullMeta.iptc) {
      throw new Error(`Refusing to upload ${key}: metadata was not stripped`)
    }
    const thumbWidths = mediaThumbWidths(w)
    const thumbs = await Promise.all(
      thumbWidths.map(async (tw) => {
        const { data } = await encodeWebp(input, tw)
        return { filename: `w${tw}.webp`, contentType: 'image/webp', data }
      }),
    )
    const variants: ProcessedVariant[] = [
      { filename: 'full.webp', contentType: 'image/webp', data: fullResult.data },
      ...thumbs,
    ]
    if (!dryRun) {
      for (const variant of variants) {
        const outPath = join(workDir, variant.filename)
        writeFileSync(outPath, variant.data)
        uploadObject(key, variant.filename, outPath, variant.contentType)
      }
      const ogFile = w > 1080 ? 'w1080.webp' : 'full.webp'
      const ogBuf = variants.find((v) => v.filename === ogFile)!.data
      const cachePath = join(REPO_ROOT, ogCachePath(key))
      mkdirSync(dirname(cachePath), { recursive: true })
      writeFileSync(cachePath, ogBuf)
    }
    return { key, w, h }
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }
}

async function processPhoto(photoArg: string, opts: CliOptions): Promise<NoteMedia> {
  const photoPath = resolve(photoArg)
  if (!existsSync(photoPath)) throw new Error(`Photo not found: ${photoArg}`)

  const ext = extname(photoPath).toLowerCase()
  if (!PHOTO_EXTS.has(ext)) {
    throw new Error(`Unsupported photo format "${ext || '(none)'}" for ${photoArg}`)
  }

  const livePath = opts.live
    ? resolve(opts.live)
    : opts.noLive
      ? undefined
      : findSiblingVideo(photoPath)
  if (opts.live && livePath && !existsSync(livePath)) {
    throw new Error(`Live video not found: ${opts.live}`)
  }

  const workDir = mkdtempSync(join(tmpdir(), 'marginalia-media-'))
  try {
    let sourcePath = photoPath
    let fullResult: Awaited<ReturnType<typeof encodeWebp>>
    try {
      fullResult = await encodeWebp(sourcePath, MEDIA_FULL_MAX_WIDTH)
    } catch (error) {
      if (!HEIF_EXTS.has(ext)) throw error
      sourcePath = convertHeifToPng(photoPath, join(workDir, 'decoded.png'))
      fullResult = await encodeWebp(sourcePath, MEDIA_FULL_MAX_WIDTH)
    }

    const w = fullResult.info.width
    const h = fullResult.info.height
    const fullMeta = await sharp(fullResult.data).metadata()
    if (fullMeta.exif || fullMeta.xmp || fullMeta.iptc) {
      throw new Error(`Refusing to upload ${photoArg}: metadata was not stripped`)
    }

    const thumbWidths = mediaThumbWidths(w)
    const thumbs = await Promise.all(
      thumbWidths.map(async (tw) => {
        const { data } = await encodeWebp(sourcePath, tw)
        return { filename: `w${tw}.webp`, contentType: 'image/webp', data }
      }),
    )

    const variants: ProcessedVariant[] = [
      { filename: 'full.webp', contentType: 'image/webp', data: fullResult.data },
      ...thumbs,
    ]

    let liveBuf: Buffer | undefined
    if (livePath) {
      liveBuf = transcodeLiveVideo(livePath, join(workDir, 'live.mp4'))
      variants.push({ filename: 'live.mp4', contentType: 'video/mp4', data: liveBuf })
    }

    const slug = opts.slug ?? parse(photoPath).name
    const hashInputs = liveBuf ? [fullResult.data, liveBuf] : [fullResult.data]
    const key = buildKey(opts.prefix, slug, hashInputs)

    if (!opts.dryRun) {
      for (const variant of variants) {
        const outPath = join(workDir, variant.filename)
        writeFileSync(outPath, variant.data)
        uploadObject(key, variant.filename, outPath, variant.contentType)
      }
      const ogFile = w > 1080 ? 'w1080.webp' : 'full.webp'
      const ogBuf = variants.find((v) => v.filename === ogFile)!.data
      const cachePath = join(REPO_ROOT, ogCachePath(key))
      mkdirSync(dirname(cachePath), { recursive: true })
      writeFileSync(cachePath, ogBuf)
    }

    const sizes = variants.map((v) => `${v.filename} (${formatKb(v.data.length)})`).join(', ')
    const iccStatus = fullMeta.icc ? `preserved (${fullMeta.icc.length} B)` : 'none (sRGB)'
    const mode = opts.dryRun ? '[dry-run] ' : ''
    console.log(`${mode}${key}  ${w}x${h}`)
    console.log(`  url:   ${MEDIA_ORIGIN}/${key}/full.webp`)
    console.log(`  files: ${sizes}`)
    console.log(`  icc:   ${iccStatus} | exif: stripped`)
    if (livePath) console.log(`  live:  ${livePath}`)

    const item: NoteMedia = { key, w, h, alt: opts.alt }
    if (liveBuf) item.live = true
    return item
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }
}

async function main(argv: readonly string[]): Promise<void> {
  const opts = parseArgs(argv)
  if (opts.help) {
    console.log(USAGE)
    return
  }
  const results: NoteMedia[] = []
  for (const photo of opts.photos) {
    results.push(await processPhoto(photo, opts))
  }
  console.log('')
  console.log(opts.post ? formatGallery(results) : formatYaml(results))
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`media: ${message}`)
    process.exit(1)
  })
}
