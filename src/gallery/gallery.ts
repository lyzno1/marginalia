import { z } from 'astro/zod'
import { parse } from 'yaml'
import { escapeHtml } from '../markdown/escape-html.ts'
import {
  MEDIA_KEY_RE,
  MEDIA_TALL_RATIO,
  mediaFullUrl,
  mediaSrcset,
  mediaThumbUrl,
  mediaVideoUrl,
  type NoteMedia,
} from '../media.ts'

export const mediaKey = z
  .string()
  .regex(MEDIA_KEY_RE, 'media key looks like notes/2026-08-09-perler-beads-a1b2c3d4')

export const galleryImage = z.object({
  key: mediaKey,
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  alt: z.string().default(''),
  live: z.boolean().optional(),
})

const galleryBlock = z
  .object({
    images: z.array(galleryImage.strict()).min(1),
    caption: z.string().trim().min(1).optional(),
  })
  .strict()

export type GalleryBlock = z.infer<typeof galleryBlock>
export type GalleryVariant = 'note' | 'compact' | 'post'

export function parseGalleryYaml(text: string, label = 'gallery'): GalleryBlock {
  const result = galleryBlock.safeParse(parse(text))
  if (!result.success) throw new Error(`${label}: ${z.prettifyError(result.error)}`)
  return result.data
}

const COL = 42.5
const FULL_COL = `(width < 40rem) calc(100vw - 2rem), (width < 45.5rem) calc(100vw - 3rem), ${COL}rem`
const HALF_COL =
  '(width < 40rem) calc((100vw - 2.375rem) / 2), (width < 45.5rem) calc((100vw - 3.375rem) / 2), 21.06rem'
const upTo = (rem: number) => `(width < ${+(rem + 2).toFixed(2)}rem) calc(100vw - 2rem), ${rem}rem`

interface Layout {
  name: string
  style?: string
  sizes: (index: number) => string
}

function singleLayout({ w, h }: NoteMedia, ratio: number, variant: GalleryVariant): Layout {
  const wide = w / h >= 1.15
  const natural = +(w / 16).toFixed(2)
  const [maxW, maxH] =
    variant === 'compact' ? [10, 8.5] : wide ? [COL, variant === 'post' ? Infinity : 27] : [24, 26]
  const width = Math.min(maxW, +(maxH * ratio).toFixed(2), natural)
  const style = `--n1-w: ${width}rem; --n1-ratio: ${ratio}`

  if (variant === 'compact') return { name: 'single', style, sizes: () => upTo(width) }
  if (wide)
    return { name: 'single-wide', style, sizes: () => (width >= COL ? FULL_COL : upTo(width)) }

  const mobile = Math.min(28, natural)
  const sizes =
    natural <= width
      ? upTo(width)
      : mobile < 28
        ? `(width < ${+(mobile + 2).toFixed(2)}rem) calc(100vw - 2rem), (width < 30rem) ${mobile}rem, ${width}rem`
        : `(width < 30rem) calc(100vw - 2rem), ${width}rem`
  return { name: 'single-tall', style: `${style}; --n1-natural: ${natural}rem`, sizes: () => sizes }
}

function multiLayout(images: readonly NoteMedia[], variant: GalleryVariant): Layout {
  if (variant === 'compact') return { name: 'compact-multi', sizes: () => '4.5rem' }
  if (images.length === 2) {
    const tall = images.every((img) => img.h > img.w)
    return { name: tall ? 'pair-tall' : 'pair-wide', sizes: () => HALF_COL }
  }
  if (images.length === 3) {
    if (images[0].w / images[0].h >= 1.4)
      return { name: 'trio-top', sizes: (i) => (i === 0 ? FULL_COL : HALF_COL) }
    return {
      name: 'trio-side',
      sizes: (i) =>
        i === 0
          ? '(width < 40rem) calc((100vw - 2.375rem) * 0.574), (width < 45.5rem) calc((100vw - 3.375rem) * 0.574), 24.2rem'
          : '(width < 40rem) calc((100vw - 2.375rem) * 0.426), (width < 45.5rem) calc((100vw - 3.375rem) * 0.426), 17.93rem',
    }
  }
  if (images.length === 4) return { name: 'quad', sizes: () => HALF_COL }
  return {
    name: 'grid',
    sizes: () =>
      '(width < 40rem) calc((100vw - 2.75rem) / 3), (width < 45.5rem) calc((100vw - 3.75rem) / 3), 13.92rem',
  }
}

const attrs = (values: Record<string, string | number | boolean | undefined>) =>
  Object.entries(values)
    .filter(([, value]) => value !== undefined && value !== false)
    .map(([name, value]) => ` ${name}="${escapeHtml(String(value))}"`)
    .join('')

export function renderGalleryHtml(
  images: readonly NoteMedia[],
  { variant = 'note', eager = false }: { variant?: GalleryVariant; eager?: boolean } = {},
) {
  const n = images.length
  const ratio = n === 1 ? Math.min(2, Math.max(2 / 3, images[0].w / images[0].h)) : 1
  const layout = n === 1 ? singleLayout(images[0], ratio, variant) : multiLayout(images, variant)
  const buttons = images.map((img, i) => {
    const live = mediaVideoUrl(img)
    const first = eager && i === 0
    const label = img.live ? '看实况大图' : '看大图'
    const width = n === 1 ? Math.min(img.w, 1080) : img.w
    const button = attrs({
      type: 'button',
      command: 'show-modal',
      commandfor: 'lightbox',
      'aria-label': img.alt ? `${label}：${img.alt}` : label,
      'data-key': img.key,
      'data-full': mediaFullUrl(img),
      'data-width': img.w,
      'data-height': img.h,
      'data-live': live,
      'data-tall': img.h / img.w > MEDIA_TALL_RATIO,
    })
    const image = attrs({
      src: mediaThumbUrl(img),
      srcset: mediaSrcset(img),
      sizes: layout.sizes(i),
      alt: img.alt,
      width,
      height: n === 1 ? Math.round(width / ratio) : img.h,
      loading: first ? undefined : 'lazy',
      fetchpriority: first ? 'high' : undefined,
      decoding: 'async',
    })
    const badge = live
      ? '<span class="live-badge" aria-hidden="true"><svg class="icon"><use href="#i-live"></use></svg></span>'
      : ''
    return `<button${button}><img${image}>${badge}</button>`
  })
  const box = attrs({
    class: `gallery n${n}${variant === 'compact' ? ' compact' : ''}`,
    'data-layout': layout.name,
    style: layout.style,
  })
  return `<div${box}>${buttons.join('')}</div>`
}

export function renderGalleryFigure(
  { images, caption }: GalleryBlock,
  { eager = false }: { eager?: boolean } = {},
) {
  const text = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ''
  return `<figure class="media">${renderGalleryHtml(images, { variant: 'post', eager })}${text}</figure>`
}

export function renderGalleryMarkdown({ images, caption }: GalleryBlock) {
  const lines = images.map(
    (img) => `![${img.alt.replace(/([[\]\\])/g, '\\$1')}](${mediaFullUrl(img)})`,
  )
  return [...lines, ...(caption ? [caption] : [])].join('\n\n')
}
