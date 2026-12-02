# marginalia

yyh 的个人网站：<https://yyh.moe>

首页是一张小名片，下面是全部文章（按年分组，新的在上）和最近 3 条碎念（碎念里的图片缩成小图，点开看大图）。碎念是页边随手记的一两句，文章是写完整的长文。全部碎念在 `/notes/`，按时间从新到旧排。回复别的碎念的，正文上方有一条引用原文与日期的链接条；写成了文章的，时间后面写着是哪篇文章。

## 里面有什么

- **碎念**（`notes/`）：一条一个 Markdown 文件，文件名就是时间。可以带链接卡片、图片和实况图片，也可以回复更早的一条。
- **文章**（`posts/`）：Markdown 或 MDX。代码块用 Shiki 配 Pierre 主题高亮，可以标重点行；同一段代码的改前改后画成 diff；需要动手试的地方放交互演示。
- **交互演示**（`src/demos/`）：React 加 [Base UI](https://base-ui.com) 写的小组件，滚到那里才加载。别的页面不加载任何框架代码。
- **RSS**：`/rss.xml`，文章和碎念都是全文。

怎么写内容、每种写法的效果，见 [`CONTENT.md`](CONTENT.md)。文字本身怎么写，见 [`WRITING.md`](WRITING.md)。

## 设计

- 一栏 40 个字宽（17px × 40 = 680px），全站共用这一栏。
- 正文和小标题一种字号，层级靠字重和灰度。例外只有：灰色小字（日期、说明）、代码，和页面标题（正文的 1.25 倍）。返回链接是导航，和正文一样大，只是灰色：文章页和碎念页顶上是“← yyh”，单条碎念的页在两层下面，顶上是“yyh / 碎念”两级路径。都回到那一页的顶上，想回到刚才的位置用浏览器的返回。
- 不用强调色，彩色只出现在代码里。跟着系统深浅色走，不放切换按钮。
- 首页的东西都在这一栏里，不往页边伸。只有 `/notes/` 在宽屏上把日期挂在左边页边。
- 名片上的链接只放图标（GitHub、X、Telegram、邮箱、RSS），图标都是同一种线稿，名字给读屏软件和鼠标悬停看。返回链接和“全部碎念”的箭头也是这套线稿，不用字体里的 ← →。
- 换页时整页淡入淡出；文章标题从列表移到文章页的标题，碎念从流移到它自己的页（浏览器自带的跨页 view transition，[0020](docs/adr/0020-cross-document-view-transitions-and-prerendering.md)）。上一篇 / 下一篇之间只淡入淡出，标题不动。要移去的地方不在屏幕上时也只淡入淡出。
- 正文左对齐，不两端对齐，也不用 `text-wrap: pretty`（[0007](docs/adr/0007-long-word-wrapping.md)）。
- 长网址、长单词在行内断开，320px 宽的屏幕也不会左右滚动。代码块和表格放不下时在框里横向滚动，还有内容的那一侧边缘渐隐，滚到头就没有。
- 手机上不用系统的点按灰块：能点的东西都有自己的按下效果（链接的下划线变清楚，按钮底色加重、稍微缩小），手指一碰就出现。悬停效果只给鼠标，手机上点过不会停在悬停色。页面四周和看大图时的关闭按钮避开刘海和底部横条。
- 碎念的图片点开看大图：淡入淡出，同一条碎念的几张图可以左右切换；截图缩小显示时可以点开放大，长截图可以上下滚着看；实况图片支持长按预览和点开播放；电脑上看大图时背后的页面不会跟着滚（[0018](docs/adr/0018-note-photos-and-lightbox.md)）。
- 焦点框只在键盘操作时出现；系统开了减弱动态效果时，什么都不移动，只保留淡入淡出。

上面每条为什么这样做，记在 [`docs/adr/`](docs/adr/)（代码里的注释只能指向 ADR，见 [0001](docs/adr/0001-comments-only-point-to-adrs.md)）。设计稿和当时的讨论记在 [`prototype/`](prototype/)：[`proposal.md`](prototype/proposal.md) 是最初的总体设计，其余 `*.md` 是之后每次改动的依据，`*.html` 是能打开操作的原型。记录里和现在不一样的地方，开头都注明了。

## 目录

```text
notes/              碎念
posts/              文章
public/img/         文章里的图
src/site.ts         站点信息：名字、简介、名片上的链接
src/content.ts      内容读取、日期、链接与关联
src/media.ts        碎念图片和实况视频的地址与尺寸
src/pages/          首页、碎念页（/notes/）、每条碎念和每篇文章的页、RSS、图标和分享图
src/layouts/        页面外壳、看大图灯箱、上一篇 / 下一篇、换页动画和样式表检查
src/notes/          碎念的流、链接卡片和图片、回复与文章关联
src/markdown/       Markdown 管线、纯文本提取、标题链接、代码块和 diff
src/exports/        RSS 全文、llms.txt 和 Markdown 导出
src/og/             图标和分享图生成
src/demos/          文章里的交互演示
src/style.css       全站样式和设计变量
docs/adr/           实现上的决定（ADR）
docs/cloudflare.md  Cloudflare 面板上的设置
prototype/          设计记录和原型
scripts/            提交信息检查、碎念图片与实况上传（R2）
lint/               注释检查
```

`src/` 下按功能分目录，不建 `components/` 或 `lib/`：同一个功能的组件、脚本、样式和测试放在一起，多处共用的内容和配置放根目录（`src/site.ts`、`src/content.ts`、`src/media.ts`、`src/style.css`）。

## 开发

用 [Astro](https://astro.build) 生成纯静态页面，工具链是 [Vite+](https://viteplus.dev)（`vp`）和 pnpm：

```bash
vp install      # 装依赖，顺带装好 git 钩子
vp run dev      # http://localhost:4321
vp run build    # 输出到 dist/
vp run media -- <图片...>  # 转码并上传碎念图片/实况到 R2（见 CONTENT.md）
vp check        # 格式化、lint、类型检查
vp test
```

看构建出来的结果用 `pnpm exec astro preview --port 4329`（和 dev 分开端口，`.claude/launch.json` 里的 `marginalia-preview`）。

提交前会自动跑 `vp staged`；提交信息要用英文，标题写成 `[Scope] Imperative summary`（scope 随意，最多两个），规则在 `scripts/commit-msg.ts`。

注释的规则和检查见 [0001](docs/adr/0001-comments-only-point-to-adrs.md)；检查失败时用 `/delete-comment`。

## 部署

推送到 `main` 后，Cloudflare Workers Builds 会自动构建并部署到 <https://yyh.moe>。配置在 [`wrangler.jsonc`](wrangler.jsonc)，网站地址在 [`astro.config.mjs`](astro.config.mjs) 的 `site`。手动部署用 `vp run deploy`。

文章以前在 `/posts/<名字>/`，现在在 `/<名字>/`，旧地址由 `public/_redirects` 跳转。

域名在 Porkbun 注册，DNS 在 Cloudflare。面板上的设置和动之前要知道的事记在 [`docs/cloudflare.md`](docs/cloudflare.md)。
