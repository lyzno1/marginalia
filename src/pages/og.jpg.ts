import { ogImage } from '../lib/icons'

export const GET = async () =>
  new Response(await ogImage(), { headers: { 'Content-Type': 'image/jpeg' } })
