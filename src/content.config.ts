import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { defineCollection } from 'astro:content'

const noteId = z.string().regex(/^\d{4}-\d{2}-\d{2}-\d{4}$/, 'a note id looks like 2026-11-24-2340')

// A link is a bare URL, or a URL with the title to show on its card.
const link = z.union([z.url(), z.object({ url: z.url(), title: z.string().min(1) })])
// notes/2026-11-24-2340.md: the file name is the time, to the minute.
const notes = defineCollection({
  loader: glob({ pattern: '*.md', base: './notes' }),
  schema: ({ image }) => {
    // An image is a file name under notes/img/, or that plus a description for screen readers.
    // image() makes it an import, so the build resizes it (NoteExtras.astro) and a missing file
    // fails the build.
    const file = z.preprocess(
      (name) => (typeof name === 'string' ? `./img/${name}` : name),
      image(),
    )
    return z.object({
      reply_to: noteId.optional(),
      links: z.array(link).default([]),
      images: z.array(z.union([file, z.object({ src: file, alt: z.string() })])).default([]),
    })
  },
})

// posts/css-theme.md: the file name is the address, /css-theme/ (at the root, so some names are reserved: see RESERVED_NAMES).
// A post that needs interactive demos is .mdx and imports them from src/components/demos/.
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
