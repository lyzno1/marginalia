import type { APIContext } from 'astro'
import { fullDate, loadSite, type Item } from '../../../content'
import { plainText } from '../../../markdown/plain-text'
import { musicCoverMedia, musicLabel } from '../../../music/music.mjs'
import { noteOgImage } from '../../../og/card'

type NoteItem = Extract<Item, { kind: 'note' }>

export async function getStaticPaths() {
  const s = await loadSite()
  return s.items
    .filter((i): i is NoteItem => i.kind === 'note')
    .map((item) => ({ params: { id: item.id }, props: { item } }))
}

export async function GET(context: APIContext) {
  const { item } = context.props as { item: NoteItem }
  const music = item.entry.data.music
  const text = plainText(item.entry.body ?? '') || (music ? musicLabel(music) : '')
  const photo = item.entry.data.images[0] ?? (music ? musicCoverMedia(music) : undefined)
  const jpg = await noteOgImage({
    text,
    date: fullDate(item.stamp),
    photo,
  })
  return new Response(Buffer.from(jpg), { headers: { 'Content-Type': 'image/jpeg' } })
}
