import type { APIContext } from 'astro'
import { fullDate, loadSite, type Item } from '../../lib/content'
import { postOgImage } from '../../lib/og'

type PostItem = Extract<Item, { kind: 'post' }>

export async function getStaticPaths() {
  const s = await loadSite()
  return s.items
    .filter((i): i is PostItem => i.kind === 'post')
    .map((item) => ({ params: { id: item.id }, props: { item } }))
}

export async function GET(context: APIContext) {
  const { item } = context.props as { item: PostItem }
  const { data } = item.entry
  const jpg = await postOgImage({
    title: data.title,
    date: fullDate(item.stamp),
  })
  return new Response(Buffer.from(jpg), { headers: { 'Content-Type': 'image/jpeg' } })
}
