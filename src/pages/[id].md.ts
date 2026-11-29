import type { APIContext } from 'astro'
import { loadSite, type Item } from '../lib/content'
import { postMarkdown } from '../lib/llms'

type PostItem = Extract<Item, { kind: 'post' }>

export async function getStaticPaths() {
  const s = await loadSite()
  return s.items
    .filter((i): i is PostItem => i.kind === 'post')
    .map((item) => ({ params: { id: item.id }, props: { item } }))
}

export async function GET(context: APIContext) {
  const { item } = context.props as { item: PostItem }
  const { noteById } = await loadSite()
  return new Response(await postMarkdown(item, { origin: context.site!, noteById }), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
}
