import { describe, expect, test } from 'vite-plus/test'
import { plainText } from './plain-text'

describe('plainText', () => {
  test('removes Markdown syntax', () => {
    expect(
      plainText(
        '# 标题\n> 引用 **粗体** 和 *斜体*、_强调_、`code`\n![图](a.png)[链接](https://x.com)&nbsp;完',
      ),
    ).toBe('标题 引用 粗体 和 斜体、强调、code 链接 完')
  })

  test('keeps underscores, hashes and asterisks that are plain text', () => {
    expect(plainText('学了 C# 的 snake_case，2 * 3 = 6，#tag')).toBe(
      '学了 C# 的 snake_case，2 * 3 = 6，#tag',
    )
  })
})
