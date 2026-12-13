import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'
import { APPLE_PREVIEW_ORIGIN, MEDIA_KEY_RE } from './music/music.mjs'

const noteId = z.string().regex(/^\d{4}-\d{2}-\d{2}-\d{4}$/, 'a note id looks like 2026-11-24-2340')

const link = z.union([z.url(), z.object({ url: z.url(), title: z.string().min(1) })])
const mediaKey = z
  .string()
  .regex(MEDIA_KEY_RE, 'media key looks like notes/2026-08-09-perler-beads-a1b2c3d4')
const noteImage = z.object({
  key: mediaKey,
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  alt: z.string().default(''),
  live: z.boolean().optional(),
})
const musicPlatform = z.enum(['spotify', 'ytm', 'apple', 'netease', 'qq'])
const httpsUrl = z
  .url()
  .refine((u) => new URL(u).protocol === 'https:', 'URL must use https://')
  .transform((u) => new URL(u).href)
const optionalHttpsUrl = z.preprocess(
  (v) => (v === null || v === '' ? undefined : v),
  httpsUrl.optional(),
)
const noteMusic = z
  .object({
    title: z.string().trim().min(1),
    artist: z.string().trim().min(1),
    album: z.preprocess((v) => (v === null ? undefined : v), z.string().trim().optional()),
    cover: z.object({
      key: z.string().trim().pipe(mediaKey),
      w: z.number().int().positive(),
    }),
    source: musicPlatform,
    apple_id: z.preprocess(
      (v) => (v === null ? undefined : v),
      z.number().int().positive().optional(),
    ),
    preview: z.preprocess(
      (v) => (v === null || v === '' ? undefined : v),
      httpsUrl
        .refine(
          (u) => new URL(u).origin === APPLE_PREVIEW_ORIGIN,
          `preview must originate from ${APPLE_PREVIEW_ORIGIN}`,
        )
        .optional(),
    ),
    links: z
      .object({
        spotify: optionalHttpsUrl,
        ytm: optionalHttpsUrl,
        apple: optionalHttpsUrl,
        netease: optionalHttpsUrl,
        qq: optionalHttpsUrl,
      })
      .strict(),
  })
  .superRefine((data, ctx) => {
    if (!data.links[data.source]) {
      ctx.addIssue({
        code: 'custom',
        path: ['links', data.source],
        message: `links.${data.source} is required to match source`,
      })
    }
    if (data.preview && !data.links.apple) {
      ctx.addIssue({
        code: 'custom',
        path: ['links', 'apple'],
        message: 'links.apple is required whenever preview is set',
      })
    }
  })
  .transform((data) => {
    const out = { ...data }
    if (!out.album || out.album.toLowerCase() === out.title.toLowerCase()) delete out.album
    return out
  })
const notes = defineCollection({
  loader: glob({ pattern: '*.md', base: './notes' }),
  schema: z.object({
    reply_to: noteId.optional(),
    links: z.array(link).default([]),
    images: z.array(noteImage).default([]),
    music: noteMusic.optional(),
  }),
})

const posts = defineCollection({
  loader: glob({ pattern: ['*.{md,mdx}', '!*.en.{md,mdx}'], base: './posts' }),
  schema: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/, 'date looks like "2026-11-21 20:00"'),
    from: z.array(noteId).min(1).optional(),
  }),
})

const translations = defineCollection({
  loader: glob({
    pattern: '*.en.{md,mdx}',
    base: './posts',
    generateId: ({ entry }) => entry.replace(/\.en\.mdx?$/, ''),
  }),
  schema: z
    .object({
      title: z.string().min(1),
      summary: z.string().min(1),
    })
    .strict(),
})

export const collections = { notes, posts, translations }
