# marginalia

yyh 的个人网站：<https://yyh.moe>

首页是一张小名片，下面是全部文章（按年分组，新的在上）和最近 3 条碎念。碎念是页边随手记的一两句，文章是写完整的长文。全部碎念在 `/notes/`，按时间排成一条流，接着说的几条用线连起来，一直连到它们长成的文章。

## 里面有什么

- **碎念**（`notes/`）：一条一个 Markdown 文件，文件名就是时间。可以带链接卡片和图片，也可以接着上一条说，连成一条线。
- **文章**（`posts/`）：Markdown 或 MDX。代码块用 Shiki 配 Pierre 主题高亮，可以标重点行；同一段代码的改前改后画成 diff；需要动手试的地方放交互演示。
- **交互演示**（`src/components/demos/`）：React 加 [Base UI](https://base-ui.com) 写的小组件，滚到那里才加载。别的页面不加载任何框架代码。
- **RSS**：`/rss.xml`。

怎么写内容、每种写法的效果，见 [`CONTENT.md`](CONTENT.md)。文字本身怎么写，见 [`WRITING.md`](WRITING.md)。

## 设计

- 正文一种字号，一栏 40 个字宽；不用强调色，彩色只出现在代码里。
- 跟着系统深浅色走。
- 焦点框只在键盘操作时出现；系统开了减弱动态效果时，只保留淡入淡出。
- 演示提交前对照 WAI-ARIA 的写法核对角色、名字和键盘操作。

每个决定的来由和量出来的数，记在 [`prototype/`](prototype/)：[`proposal.md`](prototype/proposal.md) 是总的设计，其余 `*.md` 是每次改动的依据，`*.html` 是能打开操作的原型。

## 目录

```text
notes/            碎念
posts/            文章
src/site.ts       站点信息：名字、链接、邮箱
src/pages/        首页、碎念页（/notes/）、每条碎念和每篇文章的页、RSS
src/components/   碎念的流、链接卡片、图片、diff、交互演示
src/lib/          内容读取、代码块和 diff 的处理
src/style.css     全站样式和设计变量
prototype/        设计记录和原型
```

## 开发

用 [Astro](https://astro.build) 生成纯静态页面，工具链是 [Vite+](https://viteplus.dev)（`vp`）和 pnpm：

```bash
vp install      # 装依赖，顺带装好 git 钩子
vp run dev
vp run build    # 输出到 dist/
vp check        # 格式化、lint、类型检查
vp test
```

提交前会自动跑 `vp staged`；提交信息要用英文，标题写成 `[Scope] Imperative summary`（scope 随意，最多两个），规则在 `scripts/commit-msg.ts`。

## 部署

推送到 `main` 后，Cloudflare Workers Builds 会自动构建并部署到 <https://yyh.moe>。配置在 [`wrangler.jsonc`](wrangler.jsonc)，网站地址在 [`astro.config.mjs`](astro.config.mjs) 的 `site`。手动部署用 `vp run deploy`。

域名在 Porkbun 注册，DNS 在 Cloudflare。
