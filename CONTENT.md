# 怎么写内容

一条碎念或一篇文章就是一个 Markdown 文件，写完提交、推送，网站重新构建就出来了。写错了字段，`vp run build` 会报错并指出是哪个文件。文字本身怎么写，见 [`WRITING.md`](WRITING.md)。时间都按东八区的钟面时间写。

## 碎念：`notes/`

文件名就是时间，精确到分钟，也是它的地址：`notes/2026-11-24-2340.md` → `/notes/2026-11-24-2340/`。

```md
---
reply_to: 2026-11-20-2205 # 可选：回复哪一条，写它的文件名（不带 .md）
links: # 可选
  - https://example.com/a #   只写网址
  - url: https://innei.in #   或者网址加标题
    title: Innei
images: # 可选，vp run media 输出的 YAML
  - key: notes/sky-a1b2c3d4
    w: 1920
    h: 1440
    alt: 天色更暗一些
music: # 可选，vp run music 输出的 YAML
  title: 山海
  # …
---

决定了：不写正经文章，只记页边的东西。
```

- 没有可选字段时不写 `---` 头。正文一到三句为主，不写标题、标签、分类、地点。
- `reply_to` 只写一条，而且只能是更早的。回的是哪条就写哪条：B 和 C 都写 `reply_to: A`，是并排回复 A，不是 C 接着 B。
- **图片和实况**：图片存在 R2，不放进仓库。`vp run media -- <图片路径>` 会清掉 EXIF/GPS 并上传，同目录同名的 `.mov`/`.mp4` 算实况视频；把输出的 `images:` 粘进来。参数见 `vp run media -- --help`。
- **音乐**：`vp run music -- <歌曲链接>` 解析元数据、匹配试听、上传封面，把输出的 `music:` 粘进来。想加 Spotify，就把 Spotify 的分享链接一起传进去。刷新失效的试听地址用 `vp run music -- --refresh`。

## 文章：`posts/`

文件名就是地址：`posts/css-theme.md` → `/css-theme/`。有交互演示的用 `.mdx`。站点自己用的名字（`notes`、`rss.xml` 等，见 `src/content.ts` 的 `RESERVED_NAMES`）不能当文件名。

```md
---
title: 用 CSS 变量做深浅色
summary: 一两句话的摘要，RSS 和碎念页里完整显示，别写太长。
date: '2026-11-21 21:00' # 精确到分钟，加引号
from: [2026-11-18-2340, 2026-11-20-2205] # 只有由碎念写成的文章才写
---
```

- 由碎念写成的文章用 `from` 列出原碎念，原碎念不删。一条碎念只能写成一篇文章，`date` 要晚于 `from` 里的每一条。

### 正文里能用的写法

| 写法                                                                  | 效果                                       |
| --------------------------------------------------------------------- | ------------------------------------------ |
| 一个链接单独占一段：`[标题](https://…)`                               | 链接卡片                                   |
| 一张图单独占一段：`![描述](diagram.svg "图下说明")`                   | 带说明的示意图，文件放在 `public/img/`     |
| 代码块带 `label="…"`                                                  | 标题栏和复制按钮；连着几段带标签的排成对照 |
| 行末写 `// [!code highlight]`，或 `[!code highlight:3]` 连下 3 行     | 高亮这一行                                 |
| 一段代码带 `id="…"`，后面改过的版本带 `diff-from="…"`                 | 后一段显示成 diff                          |
| Markdown 表格，分隔行写 `--:` 的列靠右                                | 带框的表格                                 |
| ` ```music ` 代码块，由 `vp run music -- <链接> --post` 生成          | 音乐卡片，要单独成段                       |
| ` ```gallery ` 代码块，由 `vp run media -- <图片路径> --post` 生成    | 照片，点开看大图，要单独成段               |
| ` ```contributions ` 代码块，由 `vp run contributions -- <年份>` 生成 | 一整年的 GitHub 贡献图                     |

- 读者可能整段拿去用的代码（完整文件、配置、命令）写 `label`，写文件名或用途。讲思路的片段和反例不写。
- `diff-from` 指向的最好就是前面最近的一段代码。找不到对应的 `id` 会报错。
- 小标题只用 `##` 和 `###`。
- 照片不放进仓库。`gallery` 里每张图写好 `alt`，图下说明在最后加一行 `caption: …`。一个代码块放几张，就排成一组。
- 示意图要跟着深浅色变，就把 `<svg>` 直接写进正文，颜色用 `var(--tx)`、`var(--tx-2)`、`var(--tx-3)`，外面套 `<figure class="media">`。

### 交互演示

演示是 `src/demos/` 里的 React 组件，用 Base UI 写，外框用 `Frame`。在 `.mdx` 里 import，加 `client:visible`：

```mdx
import { DeleteDemo } from '../src/demos/DeleteDemo.tsx'

<DeleteDemo client:visible />
```

样式写在 CSS Modules 里，用网站的颜色变量。弹层会被 Portal 到 `body` 下，不能依赖 Astro 的 scoped 样式。

- **一个演示只讲一件事**，放讲清楚它最少需要的数量，讲“几个入口之间”的用 3 个。
- **不加解释性的文字**：状态栏只显示一个值，没有值就不放；不写“试试”“点这里”这类引导；内容只写一句短话。
- **悬停、键盘、焦点用 Base UI 自带的**，不自己写。
- **样式规则**由 `src/style.test.ts` 检查：`:hover` 写在 `@media (hover: hover) and (pointer: fine)` 里，写了悬停就写 `:active`；不写 `transition: all` 和 `!important`。会停住的变换（比如按下时的 `scale`）写在 `@media (prefers-reduced-motion: no-preference)` 里。焦点框只在 `src/style.css` 里定义，组件只能改 `--focus-offset`。
- **提交前**对照 vercel-react-best-practices 和 modern-web-guidance 检查，按 WAI-ARIA APG 核对角色、名字和键盘操作。渲染时不读 window、document、时间和随机数。
