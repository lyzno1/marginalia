import type { APIContext } from 'astro'
import { loadSite } from '../lib/content'
import { llmsFull } from '../lib/llms'

export async function GET(context: APIContext) {
  const { items, noteById } = await loadSite()
  return new Response(await llmsFull(items, { origin: context.site!, noteById }), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
