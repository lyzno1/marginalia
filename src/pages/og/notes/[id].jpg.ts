import type { APIContext } from 'astro'
import { fullDate, loadSite, type Item } from '../../../content'
import { plainText } from '../../../markdown/plain-text'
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
  const jpg = await noteOgImage({
    text: plainText(item.entry.body ?? ''),
    date: fullDate(item.stamp),
    photo: item.entry.data.images[0],
  })
  return new Response(Buffer.from(jpg), { headers: { 'Content-Type': 'image/jpeg' } })
}
