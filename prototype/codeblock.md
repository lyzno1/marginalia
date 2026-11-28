# 代码块重做（2026-11-25，已做进正式站）

**后来（2026-11-28）**：几处和下面不一样。复制的结果不再只靠图标和全页唯一的 `role="status"`：按钮旁边多了一行看得见的“已复制”或“复制失败”，它本身就是这一块的播报区域，全页那个去掉了（modern-web-guidance `copy-button`，见 `src/lib/code-block.mjs`）；复制图标改用堆叠交叉淡化（`opacity`、`scale: 0.75` 与 `blur(2px)`）。按钮尺寸改用 `min-inline-size` / `min-block-size`，还是 24px。滚动条不再写 `scrollbar-width: thin`，只留 `:root` 上统一的 `--scrollbar-thumb`（`browser-ui-theming` 说宽度只用 `auto`）；代码块与 diff 横向溢出时增加了纯 CSS `scroll(self inline)` 驱动的首尾 `1.5rem` 边缘渐隐。

对象：普通代码块、带 `label` 的代码块（代码对照）、diff，以及共用外框规则的演示框。对照图在 `img/codeblock/`：`before-*` 是改之前，`after-*` 是改之后；`1024` / `375` 是视口宽度，`light` / `dark` 是深浅色。

## 改之前的问题

- 手机上代码块、diff、演示框贴到屏幕边：圆角 0，没有左右边框。深色下代码底色和页面底色几乎一样，代码和正文之间没有边界。
- 行高 1.7：15px 时 25.5px，13px 时 22.1px，太松，也不是整像素。
- 每个 `<pre>` 都带 Shiki 加的 `tabindex="0"`，不管滚不滚动：文章里 7 个没有内容、没有名字的 Tab 停靠点。

## 决定

| | 之前 | 之后 |
| --- | --- | --- |
| 手机上的框 | 贴屏幕边，圆角 0，无左右边框 | 留在正文栏里：1px 边框、12px 圆角，和正文左右对齐 |
| 框内左右空（`--pad`） | 桌面 20px，手机 16px | 不变 |
| 字号 / 行高 | 15/25.5，手机 13/22.1 | 15/23，手机 13/20；diff 一样 |
| 标题栏 | 无 | 只有带 `label` 的块有：40px 高，左边标签，右边复制按钮 |
| 复制按钮 | 无 | 只在标题栏里；没有标签的块和 diff 没有 |
| 高亮行 | 无 | `// [!code highlight]`，整行一条 `--code-mark` 底色，从框的左边到右边，横向滚动时跟着延伸 |
| 滚动条 | 系统默认 | 细的，滑块 `--code-scrollbar`，轨道透明 |
| Tab 停靠点 | 每个 `<pre>` | 只有正在横向滚动的块 |

### 行高为什么是长度不是比例

15 和 13 要同时是整像素，1.55 附近没有一个比例做得到（15 × 1.55 = 23.25）。所以 `--code-lh` 是长度：桌面 23px，手机 20px，和 Base UI 文档站手机上的 13/20 一样。

### 复制按钮

- 和演示里“更多”一样的幽灵图标按钮，24px；触屏上点击区放大到 44 × 44。图标用 `Base.astro` 里的 sprite（`#i-copy`、`#i-check`、`#i-x`）。
- 名字固定是“复制代码”。点了以后图标换成对勾 2 秒（失败时换成叉），页面上唯一的 `role="status"` 说一次“已复制”或“复制失败”。连着两次一样的话末尾加不换行空格，VoiceOver 才会再读（modern-web-guidance `copy-button`）。
- 复制的是 `pre > code` 的 `textContent`，就是源码原文，高亮注释在构建时已经去掉。
- 按钮在构建时生成（`src/lib/code-block.mjs`），点击由 `Base.astro` 里一个委托的 `click` 监听处理，没有框架。没用 Invoker Commands：那要给每块代码一个 id，还要一条后备路径。

### 只有真正滚动的块才是 Tab 停靠点

- WCAG 2.1.1 要求键盘能滚到看不见的内容，axe 的 `scrollable-region-focusable` 查的是“会滚动的区域”。不滚动的块做停靠点，只是一次空的 Tab。Chrome 130 的 keyboard-focusable-scrollers 和 Base UI 的 ScrollArea 也是只让溢出的容器能聚焦。
- 做法：构建时去掉 `<pre>` 的 `tabindex`；`Base.astro` 里一个 `ResizeObserver` 看每个 `<pre>`、diff 影子根里的 `[data-code]`（后来还有表格的框，见 `table.md`），只在溢出时加 `tabindex="0"`、`role="region"` 和名字（有标签用标签，没有就叫“代码”）。
- 要加 `role="region"`：`<pre>` 的角色是 generic，ARIA 1.2 不允许给它命名。
- 焦点框画在整个框外面（包括标题栏）：`.code-block:has(> pre:focus-visible)`。

## 学自 Base UI 文档站

- 只有有标题的块才有标题栏，复制按钮只在标题栏里。我们试过给没标签的块也放按钮：留出顶部像一条空标题栏，浮在代码上又会在手机上盖住第一行字。最后照 Base UI 去掉。
- figure 用标题命名（`aria-labelledby` 指向 `figcaption`）。
- `overscroll-behavior-x: contain`：滑到头不会变成浏览器的“返回”手势。
- Cmd/Ctrl+A 在聚焦的代码块里只选这一块。
- 没学的：Base UI 标题栏 36px、底色深一级，我们 40px、同一个底色；Base UI 用 JS 画滚动条，我们只用 `scrollbar-width` / `scrollbar-color`。

## 没验证的

- 真机 iOS Safari / Android Chrome：触屏点击区、`overscroll-behavior-x`、细滚动条（Safari 26.2 之前不认 `scrollbar-color`）。
- 读屏实际播报只按规范推断。
- 强制颜色模式下高亮行的底色会消失（只是强调，不承载信息）。
