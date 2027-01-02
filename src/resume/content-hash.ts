import { createHash } from 'node:crypto'
import { resume } from './resume.ts'

export function contentHash() {
  return createHash('sha256').update(JSON.stringify(resume)).digest('hex')
}
