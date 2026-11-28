# diff 样式复核（2026-11-25，已采用）

复核当天直接上线、没经过设计的 diff 样式（`src/lib/diff.mjs` 的 `CSS`）。对照图在 `img/diff-review/`。

## 问题（@pierre/diffs 1.7.1，线上实测）

- diff 里代码的起点和普通代码块不一样：桌面上往左偏 1.9px，+/- 和代码之间只剩 1px。当时手机上框贴着屏幕边，+/- 正好压在正文的左边线上，看起来贴着代码。
- 上下的空不一样：上 12px 是交接时随手定的，下面多出来的 8px 是库给 `[data-code]` 加的。普通代码块上下都是 16px。

## 决定

- **代码对齐代码。** diff 也是代码块，它前面就是同一段代码的“改前”，代码起点应该一样（从 `--pad` 开始），未改的行才能和上一段对得上。
- **+/- 放在左内边距里、居中。** GitHub 的 diff 就是这样：+/- 挂在内边距里，不占代码的位置。
- **去掉行号和 gutter。** unified diff 的行号把新旧两套编号混在一栏，读者不会按行号引用；普通代码块也没有行号。库关掉行号后 gutter 只剩一条 4px 的红绿细条，我们用的是 +/- 字符，不需要它。
- **上下空和普通代码块一样，1rem。**

```css
[data-diffs-header] { display: none; }
[data-gutter] { display: none; }
[data-diff] { padding-block: 0; }
[data-line] { padding-inline: var(--pad); }
[data-line]::before { left: calc((var(--pad) - 1ch) / 2); }
```

`--pad` 从页面继承进 shadow DOM，手机上自动变小。**后来**（f73c0b7）：底部不再给滚动条留位置，上下都是 1rem，和 `<pre>` 一样；现在的写法以 `src/lib/diff.mjs` 为准。

## 没采用的

- 只把 +/- 的 `left: 8px` 改回库的默认：+/- 和代码之间有空了，但代码还是比普通代码块偏左。
- 保持库的 1ch 间距、代码对齐 `--pad`（+/- 放在 `--pad - 2ch`）：当时手机上 +/- 离屏幕边只剩 0.3px。
