import { expect, test } from 'vite-plus/test'
import { embedsIn } from './fences'

test('embedsIn finds top-level embeds and skips front matter, inline code and other fences', () => {
  expect([...embedsIn('```music\ntitle: A\n```\n\n```gallery\nimages:\n```')]).toEqual([
    'music',
    'gallery',
  ])
  expect([...embedsIn('```ts\nconst x = 1\n```')]).toEqual([])
  expect([...embedsIn('````md\n```gallery\n```\n````')]).toEqual([])
  expect([...embedsIn('```` ```music ```` 代码块\n\n```music\ntitle: A\n```')]).toEqual(['music'])
})
