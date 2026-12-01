import type { APIContext } from 'astro'
import { loadSite } from '../content'
import { llmsIndex } from '../exports/llms'

export async function GET(context: APIContext) {
  const { items } = await loadSite()
  return new Response(llmsIndex(items, context.site!), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
