# 代码块重做（2026-11-25，待作者确认）

对象：普通代码块、带 `label` 的代码块（代码对照）、diff，以及共用外框规则的演示框。对照图在 `img/codeblock/`：`before-*` 是改之前，`after-*` 是改之后；`1024` / `375` 是视口宽度，`light` / `dark` 是深浅色，`-hover` 是鼠标停在复制按钮上。实测页面是 `/posts/base-ui-detached-triggers/`（代码对照和高亮用的是一篇临时测试文章，测完已删）。

## 改之前的问题（375 实测）

- 手机上代码块、diff、演示框都贴到屏幕边：圆角 0，没有左右边框。深色下代码底色（`#1d1c1b`）和页面底色（`#161615`）几乎一样，代码和正文之间没有边界。
- 行高 1.7：15px 时 25.5px，13px 时 22.1px，代码太松，也不是整像素。
- 每个 `<pre>` 都带 Shiki 加的 `tabindex="0"`，不管滚不滚动：文章里 7 个空的、没有名字的 Tab 停靠点。

## 决定

| | 之前 | 之后 |
| --- | --- | --- |
| 手机上的框 | 贴屏幕边，圆角 0，无左右边框 | 留在正文栏里：1px 边框、12px 圆角，和正文左右对齐（375 下都是 16 到 359） |
| 框内左右空（`--pad`） | 桌面 20px，手机 16px | 不变（手机改写成 `1rem`，不再借 `--gutter`） |
| 字号 / 行高 | 15/25.5，手机 13/22.1 | 15/23，手机 13/20 |
| diff 的行高 | 同上 | 和代码块一样：实测每行 23px / 20px |
| 标题栏 | 无，标签是框上面的一行小字 | 只有带 `label` 的块有：框里 40px 高，左边标签（`--fs-small`，`--tx-2`），右边复制按钮，下面一条 `--border` |
| 复制按钮 | 无 | 只在标题栏里；没有标签的块和 diff 没有 |
| 高亮行 | 无 | `// [!code highlight]`，整行一条 `--code-mark` 底色，从框的左边框到右边框，横向滚动时跟着延伸 |
| 滚动条 | 系统默认 | `scrollbar-width: thin`，滑块 `--code-scrollbar`（`--tx-2`），轨道透明；diff 同样 |
| Tab 停靠点 | 每个 `<pre>` | 只有正在横向滚动的块 |

### 行高为什么是长度不是比例

15 和 13 互质，要同时整像素，比例只能是整数；1.55 附近没有一个比例能让两种字号都是整像素（15 × 1.55 = 23.25）。所以 `--code-lh` 改成长度：桌面 23px（1.533），手机 20px（1.538），和 Base UI 文档站手机上的 13/20 一样。diff 的影子 CSS 直接用 `var(--code-lh)`。

### 复制按钮

- 和演示里“更多”按钮一样的幽灵图标按钮：24px，1px 透明边框（强制颜色模式下能画出来），鼠标悬停 `--hover` 底；触屏上用透明 `::before` 把点击区放大到 44 × 44，右边到框的内边。图标用 `Base.astro` 里的 SVG sprite（`#i-copy`、`#i-check`、`#i-x`），`currentColor`，`aria-hidden`。
- 名字固定是“复制代码”。点了以后图标换成对勾 2 秒（浏览器拒绝时换成叉），同时页面上唯一的 `role="status"`（`.sr`，在 `Base.astro`）说一次“已复制”或“复制失败”，2 秒后清空。连着两次一样的话末尾加不换行空格，VoiceOver 才会再读（modern-web-guidance `copy-button`）。按钮不禁用，重复点就是重新计时。
- 复制的是 `pre > code` 的 `textContent`，就是源码原文；高亮注释已经在构建时去掉了，不会被复制进去。
- 按钮在构建时由 Shiki transformer 生成（`src/lib/code-block.mjs`），点击由 `Base.astro` 里一个委托的 `click` 监听处理，没有框架、没有 hydration。没用 Invoker Commands（`command="--copy"`）：那要给每块代码一个 id，还要一条 click 后备，两条路径；一个委托监听更少。

### 只有真正滚动的块才是 Tab 停靠点

- WCAG 2.1.1 要求键盘能滚到看不见的内容，axe 的 `scrollable-region-focusable` 查的也是“会滚动的区域”。不滚动的块做停靠点，只是一次没内容、没名字的 Tab。Chrome 130 起的 keyboard-focusable-scrollers（https://developer.chrome.com/blog/keyboard-focusable-scrollers）也是这个思路：只有溢出的滚动容器才能聚焦。Base UI 的 ScrollArea 同样：`tabIndex: hidden.x && hidden.y ? -1 : 0`。
- 做法：构建时去掉每个 `<pre>` 的 `tabindex`；`Base.astro` 里一个 `ResizeObserver` 看每个 `<pre>` 和 diff 影子根里的 `[data-code]`（声明式影子 DOM 是 open 的，脚本够得到），只在 `scrollWidth > clientWidth` 时加 `tabindex="0"`、`role="region"` 和名字：有标签就 `aria-labelledby` 标签，没有就 `aria-label="代码"`。不溢出了就去掉这三样；正好有焦点时等失焦再去。
- 有标签时也加 `role="region"`：`<pre>` 的角色是 generic，ARIA 1.2 不允许给 generic 命名，只加 `aria-labelledby` 会被忽略（axe `aria-prohibited-attr`）。
- 焦点框画在整个框外面（包括标题栏），不画在里面的 `<pre>` 上：`.code-block:has(> pre:focus-visible)`。只有键盘焦点有框。

## 学自 Base UI 文档站源码

读的是 `~/repos/mui/base-ui/docs/src/components/CodeBlock/CodeBlock.tsx`、`CodeBlock.css`、`CodeBlockPreComputedContent.tsx` 和 `components/ScrollArea.*`：

- **只有有标题的块才有标题栏，复制按钮只在标题栏里**（`{title ? <CodeBlock.Panel>… : null}`）。我们一开始给没标签的块也放了浮在右上角的按钮：先是给它在顶部留 2rem，单行的块看起来像有个空标题栏；再改成浮在代码上，手机上又会盖住第一行的字（375 下文章里 4 个块被盖 12 到 24px）。最后照 Base UI 去掉。
- **figure 用标题命名**：`<figure aria-labelledby={titleId}>`。我们是 `<figure aria-labelledby>` 指向 `<figcaption id>`，id 在构建时生成。
- **只在溢出时可聚焦**（见上）。
- **`overscroll-behavior-x: contain`** 放在代码的滚动容器上，滑到头时不会变成浏览器的“返回”手势。我们 `<pre>` 和 diff 的 `[data-code]` 都加了。
- **Cmd/Ctrl+A 只选这一块的代码**：聚焦在代码块上时按全选，`getSelection().selectAllChildren(…)` 并阻止默认行为。我们放在同一段脚本的委托 `keydown` 里。
- 复制取 `pre code` 的 `textContent`，对勾 2 秒，和 Base UI 一样。Base UI 没有读屏播报；我们按 copy-button 指南加了一个共用的 status。
- 没学的：Base UI 标题栏是 36px、底色比内容深一级，我们是 40px（24px 按钮上下各 8px）、和框同一个底色；Base UI 用 JS 的 ScrollArea 画滚动条，我们只用 `scrollbar-width` / `scrollbar-color`。

## 实测（构建产物，Chrome headless）

| | 1024 | 375 |
| --- | --- | --- |
| 正文 / 代码框左右 | 172–852 / 172–852 | 16–359 / 16–359 |
| 框的圆角 / 左右边框 | 12px / 1px | 12px / 1px（之前 0 / 0） |
| 代码第一个字 | 193（框 + 1 + 20） | 33（之前 16） |
| 代码字号 / 行高 | 15 / 23 | 13 / 20 |
| diff 字号 / 行高 / 第一个字 | 15 / 23 / 193 | 13 / 20 / 33 |
| 演示框 | 172–852，圆角 12，边框 1 | 16–359，圆角 12，边框 1 |
| 标题栏高度 | 41（40 + 1px 底线） | 41 |
| 文章里溢出的块 | 0 / 8 | 8 / 8（含 diff） |

### Tab 顺序（文章页）

- **之前**：1024 和 375 都是每个 `<pre>` 一站（7 个），375 下 diff 溢出，Chrome 自己再给它一站。
- **之后，1024**：返回链接 → 两个正文链接 → 演示里的按钮。代码块一个都不停。
- **之后，375**：返回链接 → 两个正文链接 → 代码块 0、1（`region`“代码”）→ 演示按钮 → 代码块 2、diff、代码块 4 到 7 → 演示按钮。
- 测试页（带标签）：只有那块放不下的“之后”停，名字是“之后”（`aria-labelledby`），放得下的不停；复制按钮都能 Tab 到。

### 其他检查

- 375 下 Tab 到第一个代码块：框外 2px 实线、偏移 2px，`<pre>` 自己没有框（`after-focus-375-light.png`）；右箭头两下，`scrollLeft` 0 → 22。
- Ctrl+A：选中的文字等于这块 `code` 的全文。
- 复制：用 CDP 授权剪贴板后点按钮，`navigator.clipboard.readText()` 和 `pre > code` 的 `textContent` 完全相等；按钮 `data-copied="done"`，status 是“已复制”；2 秒后都清空。把 `writeText` 换成会失败的版本，显示叉，status 是“复制失败”。
- 高亮：`// [!code highlight]`、`/* [!code highlight] */`（CSS）、单独一行的 `// [!code highlight:2]` 都生效，输出里不留注释；高亮行的复制文本是 `const b = 2`。

## 没验证的

- 真机 iOS Safari / Android Chrome：触屏点击区、`overscroll-behavior-x`、薄滚动条的样子（Safari 26.2 之前不认 `scrollbar-color`，会是系统默认颜色）。
- 读屏实际播报（VoiceOver、NVDA）只按规范推断，没有真机听过。
- 强制颜色模式下高亮行的底色会消失（只是强调，不承载信息）。
