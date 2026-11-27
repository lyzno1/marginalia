import { favicon } from '../lib/icons'

export const GET = async () =>
  new Response(await favicon(), { headers: { 'Content-Type': 'image/x-icon' } })
