import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { site } from '../site'
import design from './card.tsx?raw'

const avatar = readFileSync('src/assets/avatar.png')

export function ogUrl(path: string, ...inputs: string[]) {
  const version = createHash('sha256')
    .update(design)
    .update(avatar)
    .update([site.name, ...inputs].join('\0'))
    .digest('hex')
    .slice(0, 8)
  return `${path}?v=${version}`
}
