import { describe, expect, test } from 'vite-plus/test'
import { cleanMarkdown } from './clean-markdown'

const origin = new URL('https://yyh.moe')

describe('cleanMarkdown', () => {
  test('strips imports, highlight comments, fence metadata, nbsp and replaces demos', () => {
    const input = [
      'import { DeleteDemo } from "../src/demos/DeleteDemo.tsx"',
      '',
      '## 删一张试试',
      '',
      '维护者 [Michał&nbsp;Dudak](https://x.com/michaldudak) 提了一个 POC。',
      '',
      '<DeleteDemo client:visible={{ rootMargin: "250px" }} />',
      '',
      '```tsx id="a" label="示例"',
      '// [!code highlight:2]',
      'const x = 1 // [!code highlight]',
      'const y = 2 /* [!code highlight] */',
      '```',
    ].join('\n')

    expect(
      cleanMarkdown(input, {
        origin,
        pageUrl: 'https://yyh.moe/demo/',
        headingSlugs: ['删一张试试'],
      }),
    ).toBe(
      [
        '## 删一张试试',
        '',
        '维护者 [Michał Dudak](https://x.com/michaldudak) 提了一个 POC。',
        '',
        `> 这里有一个可以动手试的演示，[到网页上看](https://yyh.moe/demo/#${encodeURIComponent('删一张试试')})。`,
        '',
        '**示例**',
        '',
        '```tsx',
        'const x = 1',
        'const y = 2',
        '```',
      ].join('\n'),
    )
  })

  test('uses Astro heading slugs for repeated headings and resolves site-relative URLs', () => {
    const input = [
      '## 例子',
      '',
      '看[另一篇](/other/)和[外部](https://example.com)。',
      '',
      '![示意图](diagram.svg "说明")',
      '',
      '## 例子',
      '',
      '<SecondDemo client:visible />',
      '',
      '```md',
      '[代码里的相对链接](/keep-as-is/)',
      '```',
    ].join('\n')

    expect(
      cleanMarkdown(input, {
        origin,
        pageUrl: 'https://yyh.moe/post/',
        headingSlugs: ['例子', '例子-1'],
      }),
    ).toBe(
      [
        '## 例子',
        '',
        '看[另一篇](https://yyh.moe/other/)和[外部](https://example.com)。',
        '',
        '![示意图](https://yyh.moe/img/diagram.svg "说明")',
        '',
        '## 例子',
        '',
        `> 这里有一个可以动手试的演示，[到网页上看](https://yyh.moe/post/#${encodeURIComponent('例子-1')})。`,
        '',
        '```md',
        '[代码里的相对链接](/keep-as-is/)',
        '```',
      ].join('\n'),
    )
  })

  test('handles frontmatter, tilde/nested fences, JSX highlight comments, single-quoted labels, bare demo links, fallbackSlug, and // URLs', () => {
    const input = [
      '---',
      'title: 测试',
      '---',
      '<IntroDemo client:load />',
      '',
      '看[协议相对](//cdn.example/a)和 ![图](//cdn.example/b.png)',
      '',
      '## Use `foo` with [Bar](https://example.com)!',
      '',
      '<DetailDemo client:visible />',
      '',
      "~~~tsx label='单引号标签'",
      'const jsx = <div /> {/* [!code highlight] */}',
      '~~~',
      '',
      '````md',
      '```js',
      '// [!code highlight]',
      'const inner = 1',
      '```',
      '````',
    ].join('\n')

    expect(
      cleanMarkdown(input, {
        origin,
        pageUrl: 'https://yyh.moe/post/',
      }),
    ).toBe(
      [
        '> 这里有一个可以动手试的演示，[到网页上看](https://yyh.moe/post/)。',
        '',
        '看[协议相对](//cdn.example/a)和 ![图](//cdn.example/b.png)',
        '',
        '## Use `foo` with [Bar](https://example.com)!',
        '',
        '> 这里有一个可以动手试的演示，[到网页上看](https://yyh.moe/post/#use-foo-with-bar)。',
        '',
        '**单引号标签**',
        '',
        '~~~tsx',
        'const jsx = <div />',
        '~~~',
        '',
        '````md',
        '```js',
        'const inner = 1',
        '```',
        '````',
      ].join('\n'),
    )
  })
})
