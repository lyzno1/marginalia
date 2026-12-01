import { ogImage } from '../og/icons'

export const GET = async () =>
  new Response(await ogImage(), { headers: { 'Content-Type': 'image/jpeg' } })
