import type { APIContext } from 'astro'
import { loadSite } from '../lib/content'
import { llmsIndex } from '../lib/llms'

export async function GET(context: APIContext) {
  const { items } = await loadSite()
  return new Response(llmsIndex(items, context.site!), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
