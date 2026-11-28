# marginalia

yyh 的个人网站：<https://yyh.moe>

首页是一张小名片，下面是全部文章（按年分组，新的在上）和最近 3 条碎念。碎念是页边随手记的一两句，文章是写完整的长文。全部碎念在 `/notes/`，按时间排成一条流，接着说的几条用线连起来，一直连到它们长成的文章。

## 里面有什么

- **碎念**（`notes/`）：一条一个 Markdown 文件，文件名就是时间。可以带链接卡片和图片，也可以接着上一条说，连成一条线。
- **文章**（`posts/`）：Markdown 或 MDX。代码块用 Shiki 配 Pierre 主题高亮，可以标重点行；同一段代码的改前改后画成 diff；需要动手试的地方放交互演示。
- **交互演示**（`src/components/demos/`）：React 加 [Base UI](https://base-ui.com) 写的小组件，滚到那里才加载。别的页面不加载任何框架代码。
- **RSS**：`/rss.xml`，文章和碎念都是全文。

怎么写内容、每种写法的效果，见 [`CONTENT.md`](CONTENT.md)。文字本身怎么写，见 [`WRITING.md`](WRITING.md)。

## 设计

- 一栏 40 个字宽（17px × 40 = 680px），全站共用这一栏。
- 正文和小标题一种字号，层级靠字重和灰度。例外只有：灰色小字（日期、说明）、代码，和文章页的标题（正文的 1.25 倍）。返回链接是导航，和正文一样大，只是灰色。
- 不用强调色，彩色只出现在代码里。跟着系统深浅色走，不放切换按钮。
- 首页的东西都在这一栏里，不往页边伸。只有 `/notes/` 在宽屏上把日期和线挂在左边页边。
- 名片上的链接只放图标（GitHub、X、Telegram、邮箱、RSS），图标都是同一种线稿，名字给读屏软件和鼠标悬停看。返回链接和“全部碎念”的箭头也是这套线稿，不用字体里的 ← →。
- 换页时整页淡入淡出；文章标题从列表移到文章页的标题，碎念从流移到它自己的页（浏览器自带的跨页 view transition，[0020](docs/adr/0020-cross-document-view-transitions-and-prerendering.md)）。上一篇 / 下一篇之间只淡入淡出，标题不动。
- 正文左对齐，不两端对齐，也不用 `text-wrap: pretty`（[0007](docs/adr/0007-long-word-wrapping.md)）。
- 长网址、长单词在行内断开，320px 宽的屏幕也不会左右滚动。代码块和表格放不下时在框里横向滚动，还有内容的那一侧边缘渐隐，滚到头就没有。
- 手机上不用系统的点按灰块：能点的东西都有自己的按下效果（链接的下划线变清楚，按钮底色加重、稍微缩小），手指一碰就出现。悬停效果只给鼠标，手机上点过不会停在悬停色。页面四周和看大图时的关闭按钮避开刘海和底部横条。
- 碎念的图片点开看大图：淡入淡出，照片稍微放大一点。不锁住大图背后的页面滚动（[0018](docs/adr/0018-note-photos-and-lightbox.md)）。
- 焦点框只在键盘操作时出现；系统开了减弱动态效果时，什么都不移动，只保留淡入淡出。

上面每条为什么这样做，记在 [`docs/adr/`](docs/adr/)（代码里的注释只能指向 ADR，见 [0001](docs/adr/0001-comments-only-point-to-adrs.md)）。设计稿和当时的讨论记在 [`prototype/`](prototype/)：[`proposal.md`](prototype/proposal.md) 是最初的总体设计，其余 `*.md` 是之后每次改动的依据，`*.html` 是能打开操作的原型。记录里和现在不一样的地方，开头都注明了。

## 目录

```text
notes/              碎念
posts/              文章
public/img/         文章里的图（碎念的图在 notes/img/）
src/site.ts         站点信息：名字、简介、名片上的链接
src/pages/          首页、碎念页（/notes/）、每条碎念和每篇文章的页、RSS、图标和分享图
src/layouts/        页面外壳：<head>、图标、复制按钮和代码块滚动的脚本
src/components/     碎念的流、链接卡片和图片、上一篇 / 下一篇、交互演示
src/lib/            内容读取、代码块和 diff、RSS 全文、换页动画
src/style.css       全站样式和设计变量
docs/adr/           实现上的决定（ADR）
prototype/          设计记录和原型
scripts/            提交信息检查
lint/               注释检查
```

## 开发

用 [Astro](https://astro.build) 生成纯静态页面，工具链是 [Vite+](https://viteplus.dev)（`vp`）和 pnpm：

```bash
vp install      # 装依赖，顺带装好 git 钩子
vp run dev      # http://localhost:4321
vp run build    # 输出到 dist/
vp check        # 格式化、lint、类型检查
vp test
```

看构建出来的结果用 `pnpm exec astro preview --port 4329`（和 dev 分开端口，`.claude/launch.json` 里的 `marginalia-preview`）。

提交前会自动跑 `vp staged`；提交信息要用英文，标题写成 `[Scope] Imperative summary`（scope 随意，最多两个），规则在 `scripts/commit-msg.ts`。

注释的规则和检查见 [0001](docs/adr/0001-comments-only-point-to-adrs.md)；检查失败时用 `/delete-comment`。

## 部署

推送到 `main` 后，Cloudflare Workers Builds 会自动构建并部署到 <https://yyh.moe>。配置在 [`wrangler.jsonc`](wrangler.jsonc)，网站地址在 [`astro.config.mjs`](astro.config.mjs) 的 `site`。手动部署用 `vp run deploy`。

文章以前在 `/posts/<名字>/`，现在在 `/<名字>/`，旧地址由 `public/_redirects` 跳转。

域名在 Porkbun 注册，DNS 在 Cloudflare。

### Cloudflare 面板上的设置

下面这些不在仓库里，是在 Cloudflare 面板上改的。当前的值以面板为准，这里只记改了什么、为什么改，和动它之前要知道的事。没列出的都是默认值。

- **www 跳到 yyh.moe**：Rules 里的一条重定向规则，301，保留路径和查询参数。`www` 的 DNS 记录指向 `192.0.2.1`，这是个假地址，只为让请求先进 Cloudflare 再被规则跳走，不能删。
- **这个域名不发邮件**：DNS 里的 `MX .`、`v=spf1 -all`、`_dmarc` 的 `p=reject` 和空的 `*._domainkey`，让别人没法冒充 `@yyh.moe` 发信。以后要用这个域名收发邮件，先改这几条。
- **DNSSEC**：开着，DS 记录填在 Porkbun。换 DNS 服务商之前，先在 Porkbun 删掉 DS 记录，不然域名会解析不了。
- **HTTPS**：SSL/TLS 用 Full (strict)，开了 Always Use HTTPS，最低 TLS 1.2。面板上的 HSTS 关着，只由 `public/_headers` 发。
- **Web Analytics**：开着。Cloudflare 往线上页面里插统计脚本，CSP 只放行它用的两个地址（[0027](docs/adr/0027-content-security-policy.md)）。关掉的话，同时把这两个地址从 CSP 里删掉。
- **不让 Cloudflare 改页面**：关了 Email Address Obfuscation 和 Automatic HTTPS Rewrites。Browser Cache TTL 设成 Respect Existing Headers，浏览器缓存只听 `public/_headers`。
- **自动部署**：Workers Builds 连着 GitHub 的 `lyzno1/marginalia`，只构建 `main`，构建命令 `pnpm install && pnpm run build`，部署命令 `npx wrangler deploy`。

在面板上改了这些，记得同步改这里。改动历史在 Manage Account → Audit Logs，保留 18 个月（面板里只能查最近 90 天，更早的要走 API）。
