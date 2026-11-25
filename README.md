# marginalia

yyh 的个人网站。一张小名片，下面是一条按时间排的流，碎念和文章混在一起。

- 设计：[`prototype/proposal.md`](prototype/proposal.md)，原型在 `prototype/`（`index.html`、`index-split.html`、`card-v0.html` 是否掉的旧版，只留作记录）
- 怎么写内容：[`CONTENT.md`](CONTENT.md)
- 站点信息（名字、链接、页脚数字）：[`src/site.ts`](src/site.ts)

用 [Astro](https://astro.build) 生成纯静态页面：

```bash
pnpm install
pnpm dev
pnpm build   # dist/；部署时设 SITE_URL，RSS 里的链接才是对的
```

提交信息用英文，标题写成 `[Scope] Imperative summary`（scope 随意，最多两个）。克隆后启用检查：

```bash
git config core.hooksPath scripts/git-hooks
```
