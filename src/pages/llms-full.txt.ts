import type { APIContext } from 'astro'
import { loadSite } from '../content'
import { llmsFull } from '../exports/llms'

export async function GET(context: APIContext) {
  const { items, noteById, postOf } = await loadSite()
  return new Response(await llmsFull(items, { origin: context.site!, noteById, postOf }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
