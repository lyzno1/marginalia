---
title: 用 CSS 变量做深浅色
summary: 把颜色收成几个变量，深色模式只重新定义这几个变量，组件本身不用关心当前是哪种主题。
date: "2026-11-21 21:00"
---
<p class="sample-note">示例文章，只用来展示排版，内容不代表作者观点。</p>

这篇记录一种常见做法：把颜色收成几个 CSS 变量，深色模式只重新定义这几个变量，组件本身不用关心当前是哪种主题。

## 颜色收成变量

先在 `:root` 上定义浅色的值。组件里只写 `var(--tx)` 这样的名字，不写具体颜色。

### 改之前和改之后

```css label="之前：颜色写死在组件里"
.card {
  color: #1f1e1c;
  background: #fbfaf8;
}
```

```css label="之后：组件只引用变量"
:root {
  --tx: #1f1e1c;
  --bg: #fbfaf8;
}
.card {
  color: var(--tx);
  background: var(--bg);
}
```

## 跟随系统

深色模式用媒体查询 `prefers-color-scheme` 判断，只覆盖变量的值：

```css
@media (prefers-color-scheme: dark) {
  :root {
    --tx: #ecebe8;
    --bg: #161615;
  }
}
```

关系可以画成这样：

<figure class="media">
  <svg viewBox="0 0 560 200" role="img" aria-label="组件读取变量，变量在浅色和深色下取不同的值">
    <g font-family="-apple-system, PingFang SC, sans-serif" font-size="15" text-anchor="middle">
      <rect x="24" y="76" width="132" height="48" rx="10" fill="none" stroke="var(--tx-3)"/>
      <text x="90" y="105" fill="var(--tx)">组件</text>
      <rect x="214" y="76" width="132" height="48" rx="10" fill="none" stroke="var(--tx-3)"/>
      <text x="280" y="105" fill="var(--tx)" font-family="ui-monospace, SF Mono, Menlo, monospace" font-size="14">--tx / --bg</text>
      <rect x="404" y="28" width="132" height="48" rx="10" fill="none" stroke="var(--tx-3)"/>
      <text x="470" y="57" fill="var(--tx-2)">浅色的值</text>
      <rect x="404" y="124" width="132" height="48" rx="10" fill="none" stroke="var(--tx-3)"/>
      <text x="470" y="153" fill="var(--tx-2)">深色的值</text>
      <path d="M156 100 H214 M346 100 C376 100 374 52 404 52 M346 100 C376 100 374 148 404 148" fill="none" stroke="var(--tx-3)"/>
    </g>
  </svg>
  <figcaption>示意图：组件只认变量，变量的值由主题决定</figcaption>
</figure>

## 要注意的地方

- 给 `body` 设一个明确的背景色，不要依赖浏览器默认的白色。
- 加上 `color-scheme: light dark`，滚动条和表单控件才会跟着变。

> 引用长这样：左边一条细线，文字变灰。

更多细节见 [MDN 上的 prefers-color-scheme](https://developer.mozilla.org/docs/Web/CSS/@media/prefers-color-scheme)。重要的外部链接也可以用卡片：

[Using CSS custom properties](https://developer.mozilla.org/docs/Web/CSS/Using_CSS_custom_properties)
