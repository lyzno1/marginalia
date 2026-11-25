# 两个演示的卡片改成网格（2026-11-25，第二版）

作者的问题：两个演示都是三行占满宽度的长条（flex 竖排，680px 宽），看起来是列表，不是代码和正文里说的“卡片”。Popover 那个更明显：三个“详情”按钮挤在最右边，上下隔 58px，一个浮层在离得远的按钮之间滑，整块像一张表单。分离的触发器讲的是“一个浮层在相邻的几个入口之间移动”，入口应该挨在一起。

第一版是三张 128 × 93 的方块，名字在上，“更多”文字按钮在下面或右上角。作者的意见：“不好看呀，为什么更多不能做成一个 IconButton 呢？”这一版改成：

- 一行的小卡片：名字在左，“更多”是右边一个只有三个点的图标按钮。
- 卡片高 48px（3rem），两个演示一样高。
- 只留“现在”和这一个新版本，第一版的两种布局都删了。

这一轮只出设计和能操作的原型，不改正式代码，也不改文章。

- 原型：`grid.html`（直接用浏览器打开）。每个演示上面是“现在”（直接 import `src/components/demos/` 里的正式组件），下面是“改成网格”。
- 演示外面包的是 `<astro-island>`，和文章里一样，所以手机上演示也贴着屏幕两边，量出来的宽度就是文章里的宽度。
- 源码在 `lab/grid/`，用 `node prototype/lab/build-grid.mjs` 打包到 `grid/`。直接用 `src/style.css`、`Frame`、`demo.module.css`、`useFocusLabel`，网格自己的样式只有 `lab/grid/grid.module.css`。
- 截图在 `img/grid/`。

## 设计

**网格（两个演示共用）**
- 三列一行，`gap: 0.375rem`（6px），每列最宽 8rem，网格最宽 396px，在舞台里居中。
- 卡片：`--border`、`--radius-sm`、底色 `--bg`；`min-height: 3rem`，内容竖直居中。
- 只有一种字号，没有强调色；名字的行高收到 1.4，窄屏换行时两行不会撑得太开。

**删一张：“更多”做成图标按钮**
- 图标：水平的三个点，内联 SVG，16 × 16，`fill="currentColor"`，`aria-hidden="true"`。没有 Tooltip。
- 名字还是 `aria-label={`${item.name}：更多`}`：
  - 状态栏照旧显示「周报草稿」的“更多”。
  - 读屏念出来的还是“更多”，所以文章可以继续说“"更多"按钮”。
  - 按钮上没有可见文字，不涉及 Label in Name（2.5.3）。
- 按钮 24 × 24（1.5rem），透明的“幽灵”样式：
  - 平时只有三个点，颜色 `--tx-2`。
  - 悬停（只在 `hover: hover` 且 `pointer: fine` 时）或菜单打开时，显示 `--hover` 底色，点变成 `--tx`；按下时底色是 `--line`。
  - 圆角 `--radius-xs`，和菜单项一样。
  - 边框是 1px 透明，强制颜色模式下还能画出按钮的轮廓。
  - `--focus-offset: 0px`：焦点环贴着按钮外面，落在卡片 4px 的内边距里。
  - 菜单 `align="end"`，和按钮右边对齐。
- 为什么不用带边框的按钮（对照图：`compare-bordered.png` 和 `compare-ghost.png`）：
  - 卡片本身已经是一个框，里面再放一个有边框、有底色的方块，是框套框，三张卡片就有六个框，比现在的长条还挤。
  - 带边框的要 1.75rem（28px）才不显得局促，这样手机上放不下（见下面的算式）。
  - 幽灵按钮平时只是三个点，卡片读起来就是“一个名字”；一悬停或一打开就有底色，看得出能点。
  - 1.5rem 正好是 WCAG 2.5.8 要求的最小点击区域 24px。
- 删掉以后焦点去哪不变（`items[at + 1] ?? items[at - 1]`），方向变成横的：
  - 删中间那张 → 右边那张的“更多”。
  - 删最后一张 → 左边那张。
  - 全删 → 网格本身（`ul`，状态栏仍叫“列表”）。
  - 全删以后网格保留 3rem 高。

**详情：整张卡片就是 Trigger**
- 和删除演示的卡片一样大，只有名字，竖直居中，下面不再空半截。
- `Popover.Trigger`（`handle` + `payload` + `openOnHover`），没有 `aria-label`，名字就是可见的卡片名。Base UI 会加上 `aria-haspopup="dialog"` 和 `aria-expanded`。
- 浮层在卡片下面：`side="bottom" sideOffset={8}`，居中对齐。
- 动效数值都沿用现在的：位置和尺寸 200ms，内容滑 200ms、淡 100ms，打开 150ms、关闭 100ms，键盘操作不动画。
- 内容改成左右滑：`data-activation-direction` 的 `left`、`right` 两组规则，照 `up`、`down` 那两组写，位移 30%。

## 量出来的数（Chrome headless）

**卡片放不放得下**

一张卡片最少要 1 边框 + 8 左内边距 + 68 名字（四个 17px 的字）+ 4 间距 + 24 按钮 + 4 右内边距 + 1 边框 = **110px**。

| 视口 | 舞台内容宽 | 每张卡片 | 名字 |
| --- | --- | --- | --- |
| 1024（文章栏 680） | 638px | 128 × 48 | 一行，68px 放在 86px 里 |
| 375 | 343px（演示贴边，内边距 16） | 110.3 × 48 | 一行，68px 放在 68.3px 里，只余 0.3px |
| 360 | 328px | 105.3 × 57.6 | 换成两行（“周报 / 草稿”），不截断 |
| 320 | 288px | 92 × 57.6 | 两行 |

- 375 能放下，是按它倒推的：
  - 列间距从第一版的 0.5rem 改成 0.375rem，卡片从 109px 变成 110.3px。
  - 卡片右内边距 0.25rem。
  - 按钮 1.5rem。
  - 这三样少任何一样，375 上的名字都会折行。
- 带边框的 1.75rem 按钮要 114px，375 上放不下。
- 比 375 窄的手机上名字会折成两行，卡片变高到 57.6px，不会截断，也不会盖住按钮。要在 360 上也一行，可以选：
  1. 网格在手机上吃掉舞台的内边距；
  2. 名字改成三个字；
  3. 按钮改成 20px（低于 24px 的点击区域，不建议）。
  - 这一版没做，先给作者看 375 的样子。
- 详情的卡片里没有按钮，320 宽的时候名字也是一行（68px 放在 92px 里）。

**卡片高度**：两个演示在 1024 和 375 都是 48px（3rem）。第一版是 93px，现在的长条是 50px。

**触发器之间的距离**

| | 现在 | 第二版 |
| --- | --- | --- |
| 详情的触发器 | “详情”按钮 60 × 32 | 整张卡片 128 × 48（手机 110 × 48） |
| 相邻两个，边到边 | 26px（竖着） | 6px（横着） |
| 中心到中心 | 58px | 134px（手机 116px） |
| 在舞台里的位置 | 贴着右边 | 居中 |
| “更多”按钮，中心到中心 | 58px（竖着） | 134px（横着，手机 116px） |

**滑动跟不跟得上**（1024，鼠标直接从一张卡片移到下一张，每帧读一次浮层位置）

| | 浮层挪了 | 多久到位（差 1px 以内） |
| --- | --- | --- |
| 现在，第 1 → 2 个 | 43px | 109ms |
| 现在，第 2 → 3 个 | 88px | 135ms |
| 网格，第 1 → 2 张 | 134px | 142ms |
| 网格，第 2 → 3 张 | 149px（宽度也变了） | 136ms |

- 距离翻了一两倍，到位时间差不多：`var(--ease)` 是强 ease-out，大部分路程在前几十毫秒走完。200ms 不用改。
- 现在的演示在 1024 上浮层右边放不下，翻到左边又贴着边，所以挪的距离不是 58px。
- 内容位移 30%，是 212–242px 浮层的 64–73px。手机上左右两张的浮层会被屏幕边挤进来，挪得比 116px 少。50%（106–121px）会比浮层自己走得还远，所以还是 30%。

## 实测的操作

- 鼠标，Root 挂在列表上：
  - 删中间 → 焦点：「旅行清单」的“更多”。
  - 删最后一张 → 焦点：「周报草稿」的“更多”。
  - 全删 → 焦点：列表。
- 键盘（CDP 发的真实按键）：
  1. 选中的 Tab 上按 Tab → 周报草稿：更多。
  2. 再按 Tab → 读书笔记：更多。
  3. Enter → 菜单打开，焦点在“编辑”上（状态栏：菜单里的“编辑”）。
  4. Esc → 菜单关闭，焦点回到「读书笔记」的“更多”。
  5. Enter、↓ → “删除”；Enter → 确认弹窗，焦点在“取消”上。
  6. Tab → “删除”；Enter → 删掉，焦点到「旅行清单」的“更多”。
- 手机 375（触摸模拟）：
  - 点中间那张，浮层在卡片下面，242px 宽，整个在屏幕里。
  - 点右边那张的“更多”，菜单靠右对齐，没有出屏幕。

## 规则对照（CONTENT.md）

- 没有解释性文字：卡片里只有名字和三个点；状态栏一个值。
- 焦点环：只有 `style.css` 那一套。图标按钮只改了 `--focus-offset`，“更多”照旧带 `data-focus-ring="always"`。
- 减弱动态效果：`style.css` 最后那条规则已经清掉 `[data-activation-direction] > [data-starting-style]` 的 translate，左右滑也只剩淡入淡出。
- 悬停样式都放在 `@media (hover: hover) and (pointer: fine)` 里；`openOnHover` 照旧直接写。
- 渲染时不读 window、document；焦点逻辑在事件和 `finalFocus` 里。
- Base UI 都从子路径 import。
- APG：
  - 网格只是排版，语义还是 `ul role="list"` + `li`，不用 `role="grid"`，那要配方向键导航。
  - Menu Button 模式：Base UI 给按钮加了 `aria-haspopup="menu"` 和 `aria-expanded`，名字来自 `aria-label`。
  - 详情触发器的名字就是可见文字。

## 文章要改的地方（这一轮不改）

“"更多"按钮”的说法都可以留着：按钮的可访问名字就是“…：更多”，读屏念的也是“更多”。

1. 第 17 行：“一列卡片，每张卡片上有个"编辑"按钮，点了弹一个编辑弹窗。”——“一列”可以改成“几张”或“一排”。
2. 第 38 行：“后来卡片上的操作多了，"编辑"挪进了右上角的"更多"菜单，菜单里还多了一个"删除"。”——按钮现在在卡片右边，竖直居中。“右上角的”改成“右边的”，或者干脆去掉。
3. 第 203 行：“还是这列卡片，现在每张卡片上加一个"详情"按钮，点一下就在旁边浮出这一项的详情，桌面上鼠标悬停也能打开。同样只挂一个 Root：”——没有“详情”按钮了。比如改成：“还是这几张卡片，现在点一张卡片，就在它下面浮出这一项的详情，桌面上鼠标悬停也能打开。同样只挂一个 Root：”
4. 紧接着的代码：
   - `// 每张卡片上` 下面 `<Popover.Trigger handle={detail} payload={item} openOnHover>` 里的“详情”，改成 `{item.name}`。注释可以改成 `// 每张卡片就是 Trigger`。
   - `<Popover.Positioner side="right" sideOffset={8}>` 改成 `side="bottom"`。
5. 第 229 行：“只有一个 popup，从一张卡片的"详情"移到下一张时……”——去掉“的"详情"”。
6. 第 231 行：“popup 就会移到新的卡片旁边”——“旁边”可以改成“下面”。
7. 第 233 行：“……比如 `down`，可以用来做往上或往下的滑动。”——改成 `right`，“往左或往右”。
8. 后面的 CSS 示例：`[data-activation-direction~='down']` 和 `translate: 0 30%;`，改成 `~='right'` 和 `translate: 30% 0;`。

## 顺带发现：原型打包时类名撞车

- `build-popover.mjs` 开了 `minify: true`，esbuild 会把 CSS Modules 的类名压成 `t` 这种。`style.css` 里正好有全局的 `.t { margin-top: 3.5rem }`，撞上以后，`popover.html`、`demo-count.html` 里的卡片从 50px 变成 106px 高。
- 正式站点用 Vite，类名带哈希，不受影响。
- `build-grid.mjs` 只压语法和空白，不压类名。
- `build-popover.mjs` 没动；它还在找 DeleteDemo 的第四张卡片，现在直接跑会报错。

## 截图（`img/grid/`）

- `desktop-light-delete.png`、`desktop-dark-delete.png`：删一张，现在 / 网格。
- `desktop-light-popover.png`、`desktop-dark-popover.png`：详情，现在 / 网格。
- `desktop-light-popover-open.png`、`desktop-dark-popover-open.png`：悬停在中间那张。
- `desktop-light-icon-hover.png`：悬停在第一张的三个点上。
- `compare-ghost.png`、`compare-bordered.png`：幽灵按钮和带边框按钮的对照，带边框的是临时注入的样式，原型里没有。
- `desktop-light-menu.png`、`desktop-light-after-delete.png`、`desktop-light-empty.png`：鼠标打开菜单、删中间那张后、全删后。
- `desktop-light-keyboard-menu.png`、`desktop-light-keyboard-after-delete.png`：键盘打开菜单、键盘删掉中间那张后。
- `mobile-light-delete.png`、`mobile-dark-delete.png`：手机 375，删一张，现在 / 网格。
- `mobile-light-popover-open.png`、`mobile-dark-popover-open.png`：手机上点开中间那张的详情。
- `mobile-light-menu.png`：手机上点开右边那张的菜单。

## 没验证的

- 真机触摸、读屏软件没试；手机是 Chrome 的触摸模拟。
- 375 上只余 0.3px，换了字体的系统（比如安卓）上，四个字的宽度如果超过 17px 一个，名字就会折行。这个没在真机上量。
- `vp check` 不查 `prototype/`，原型的 TypeScript 只经过了 esbuild 打包，没有做类型检查。
