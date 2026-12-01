import { appleTouchIcon } from '../og/icons'

export const GET = async () =>
  new Response(await appleTouchIcon(), { headers: { 'Content-Type': 'image/png' } })
