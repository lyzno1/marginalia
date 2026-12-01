import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'

const noteId = z.string().regex(/^\d{4}-\d{2}-\d{2}-\d{4}$/, 'a note id looks like 2026-11-24-2340')

const link = z.union([z.url(), z.object({ url: z.url(), title: z.string().min(1) })])
const mediaKey = z
  .string()
  .regex(
    /^[a-z0-9]+(?:[/_-][a-z0-9]+)*$/,
    'media key looks like notes/2026-08-09-perler-beads-a1b2c3d4',
  )
const noteImage = z.object({
  key: mediaKey,
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  alt: z.string().default(''),
  live: z.boolean().optional(),
})
const notes = defineCollection({
  loader: glob({ pattern: '*.md', base: './notes' }),
  schema: z.object({
    reply_to: noteId.optional(),
    links: z.array(link).default([]),
    images: z.array(noteImage).default([]),
  }),
})

const posts = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './posts' }),
  schema: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/, 'date looks like "2026-11-21 20:00"'),
    from: z.array(noteId).min(1).optional(),
  }),
})

export const collections = { notes, posts }
