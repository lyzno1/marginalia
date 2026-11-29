# Cloudflare 面板上的设置

下面这些不在仓库里，是在 Cloudflare 面板上改的。当前的值以面板为准，这里只记改了什么、为什么改，和动它之前要知道的事。没列出的都是默认值。

- **www 跳到 yyh.moe**：Rules 里的一条重定向规则，301，保留路径和查询参数。`www` 的 DNS 记录指向 `192.0.2.1`，这是个假地址，只为让请求先进 Cloudflare 再被规则跳走，不能删。
- **这个域名不发邮件**：DNS 里的 `MX .`、`v=spf1 -all`、`_dmarc` 的 `p=reject` 和空的 `*._domainkey`，让别人没法冒充 `@yyh.moe` 发信。以后要用这个域名收发邮件，先改这几条。
- **DNSSEC**：开着，DS 记录填在 Porkbun。换 DNS 服务商之前，先在 Porkbun 删掉 DS 记录，不然域名会解析不了。
- **HTTPS**：SSL/TLS 用 Full (strict)，开了 Always Use HTTPS，最低 TLS 1.2。面板上的 HSTS 关着，只由 `public/_headers` 发。
- **Web Analytics**：开着。Cloudflare 往线上页面里插统计脚本，CSP 只放行这个脚本的地址（[0027](adr/0027-content-security-policy.md)）。关掉的话，同时把这个地址从 CSP 里删掉。
- **不让 Cloudflare 改页面**：关了 Email Address Obfuscation 和 Automatic HTTPS Rewrites。Browser Cache TTL 设成 Respect Existing Headers，浏览器缓存只听 `public/_headers`。
- **自动部署**：Workers Builds 连着 GitHub 的 `lyzno1/marginalia`，只构建 `main`，构建命令 `pnpm install && pnpm run build`，部署命令 `npx wrangler deploy`。

在面板上改了这些，记得同步改这里。改动历史在 Manage Account → Audit Logs，保留 18 个月（面板里只能查最近 90 天，更早的要走 API）。
