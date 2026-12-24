# marginalia

yyh 的个人网站：<https://yyh.moe>

碎念是页边随手记的一两句，文章是写完整的长文。怎么写内容见 [`CONTENT.md`](CONTENT.md)，文字怎么写见 [`WRITING.md`](WRITING.md)。

## 设计

- 一栏 40 个字宽，全站共用这一栏。
- 正文和小标题一种字号，层级靠字重和灰度。
- 不用强调色，彩色只出现在代码里。跟着系统深浅色走，不放切换按钮。
- 系统开了减弱动态效果时，什么都不移动，只保留淡入淡出。

每个实现上的决定和原因记在 [`docs/adr/`](docs/adr/)。`src/` 按功能分目录，不建 `components/` 或 `lib/`。

## 开发

用 [Astro](https://astro.build) 生成纯静态页面，工具链是 [Vite+](https://viteplus.dev)（`vp`）和 pnpm：

```bash
vp install      # 装依赖，顺带装好 git 钩子
vp run dev
vp run build
vp check
vp test
```

`vp test` 里有一部分在真实的 Chromium 和 WebKit 里跑。第一次跑之前，以及 `playwright` 升级之后，要先装浏览器：

```bash
vp exec playwright install chromium webkit
```

提交信息用英文，标题写成 `[Scope] Imperative summary`，规则在 `scripts/commit-msg.ts`。

## 部署

推送到 `main` 后，Cloudflare Workers Builds 自动构建并部署。Cloudflare 面板上的设置记在 [`docs/cloudflare.md`](docs/cloudflare.md)。

## 许可

代码用 [MIT](LICENSE)，文字和图片用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)。
