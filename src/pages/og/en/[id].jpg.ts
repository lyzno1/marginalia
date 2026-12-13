import type { APIContext } from 'astro'
import { fullDateEn, loadSite } from '../../../content'
import { postOgImage } from '../../../og/card'

type Pair = Awaited<ReturnType<typeof loadSite>>['translated'][number]

export async function getStaticPaths() {
  const s = await loadSite()
  return s.translated.map((pair) => ({ params: { id: pair.item.id }, props: pair }))
}

export async function GET(context: APIContext) {
  const { item, translation } = context.props as Pair
  const jpg = await postOgImage({
    title: translation.data.title,
    date: fullDateEn(item.stamp),
    lang: 'en',
  })
  return new Response(Buffer.from(jpg), { headers: { 'Content-Type': 'image/jpeg' } })
}
