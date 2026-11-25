# 两个演示的卡片改成网格（2026-11-25）

作者的问题：两个演示都是三行占满宽度的长条（flex 竖排，680px 宽），看起来是列表，不是代码和正文里说的“卡片”。Popover 那个更明显：三个“详情”按钮挤在最右边，上下隔 58px，一个浮层在离得远的按钮之间滑，整块像一张表单。分离的触发器讲的是“一个浮层在相邻的几个入口之间移动”，入口应该挨在一起。这一轮只出设计和能操作的原型，不改正式代码，也不改文章。

- 原型：`grid.html`（直接用浏览器打开）。每个演示上面是“现在”（直接 import `src/components/demos/` 里的正式组件），下面是“改成网格”。
- 源码在 `lab/grid/`，用 `node prototype/lab/build-grid.mjs` 打包到 `grid/`。和 popover 原型一样直接用 `src/style.css`、`Frame`、`demo.module.css`、`useFocusLabel`；网格自己的样式只有 `lab/grid/grid.module.css` 一个文件。
- 截图在 `img/grid/`（桌面 1024、手机 375，深浅色各一套）。

## 改了什么

**两个演示共用的网格**
- 三张卡片排成一行三列，`gap: 0.5rem`，在舞台里居中。
- 每列最宽 8rem（128px），整个网格最宽 3 × 128 + 2 × 8 = 400px。窄的时候三列一起缩，不换行。
- 卡片：`--border`、`--radius-sm`、底色 `--bg`，内边距 0.625rem。高度固定成“一行字 + 0.5rem + 2rem 按钮”，93px，两个演示的卡片一样大。
- 只有一种字号，没有强调色；悬停、按下、打开时的底色是站里已有的 `--hover`、`--line`。

**删一张（DeleteDemo）**
- 卡片上面是名字，下面是“更多”按钮。菜单、编辑弹窗、删除确认、两个写法的 Tabs、“焦点：…”状态栏、“重来”都和现在一样，组件逻辑是正式代码原样搬过来的，只换了布局。
- 删掉以后焦点去哪，规则不变（`items[at + 1] ?? items[at - 1]`），只是方向变成横着的：删中间那张 → 右边那张的“更多”；删最后一张 → 左边那张的“更多”；全删了 → 网格本身（`ul`，状态栏还叫“列表”，因为它在语义上还是 list）。
- 全删以后网格保留一张卡片的高度（93px），焦点环圈住的是网格原来的宽度，框不会跳。

**详情（PopoverDemo）**
- 整张卡片就是 `Popover.Trigger`（`handle` + `payload` + `openOnHover`），不再有单独的“详情”按钮。
- 浮层在卡片下面：`side="bottom" sideOffset={8}`，默认居中对齐，所以移到相邻卡片时浮层正好挪一列。
- 内容和现在一样：卡片名（`Popover.Title`）加一句话（`Popover.Description`），三段文字原样沿用（两行、三行、一行）。
- 动效数值不变：位置 `top/left` 和尺寸 `width/height` 200ms，内容滑 200ms、淡 100ms，打开 150ms、关闭 100ms，键盘打开和 Esc 关闭不动画（`data-instant`）。只把内容的滑动方向从上下换成左右：`data-activation-direction` 的 `left`、`right` 两组规则，照现在 `up`、`down` 那两组写，位移 30%。

## 量出来的数（Chrome，headless）

**触发器之间的距离**

| | 现在（详情按钮） | 改成网格（整张卡片） |
| --- | --- | --- |
| 触发器大小 | 60 × 32 | 128 × 93（桌面）／ 109 × 93（手机，见下） |
| 相邻两个的边到边 | 26px（竖着） | 8px（横着） |
| 中心到中心 | 58px | 136px（桌面）／ 117px（手机） |
| 在舞台里的位置 | 贴着右边（x 762–822，舞台 193–831） | 居中 |

- 指针从一个触发器到下一个只要跨过 8px 的缝，现在要跨 26px，而且是在一条 60px 宽的竖条里上下找。
- 中心距离反而变大了，因为触发器本身大了很多。浮层每次挪的距离也从 58px 变成 136px。

**滑动跟不跟得上（桌面 1024，鼠标从一个触发器直接移到下一个，浮层位置每帧读一次）**

| | 浮层挪了 | 多久到位（差 1px 以内） |
| --- | --- | --- |
| 现在，第 1 → 2 个 | 43px | 109ms |
| 现在，第 2 → 3 个 | 88px | 135ms |
| 网格，第 1 → 2 张 | 136px | 127ms |
| 网格，第 2 → 3 张 | 151px（宽度也变了） | 132ms |

- 距离翻倍，到位时间几乎不变：`var(--ease)` 是强 ease-out，大部分路程在前几十毫秒走完。200ms 不用改。
- （“现在”的 43px、88px 不是 58px：1024 宽时浮层右边放不下，翻到了左边，又被挤着贴边，所以每次挪的距离不一样。）

**卡片大小**

| 视口 | 舞台内容宽 | 每张卡片 | 网格总宽 |
| --- | --- | --- | --- |
| 桌面（文章栏 680px） | 638px | 128 × 93 | 400px，居中 |
| 手机 375，文章里 | 343px（演示贴屏幕两边，内边距 16px） | 109 × 93 | 343px |
| 手机 375，原型页里 | 311px（原型页的演示不贴边） | 98 × 93 | 311px |

- 手机上最长的内容是四个字的名字（68px）和“更多”按钮（60px），卡片里能放 109 − 2 × 10 − 2 = 87px，原型页的 98px 卡片里也有 76px，都放得下。
- 8rem 是看着定的：再宽（比如 10rem）卡片就扁成了 160 × 93，又像一行；再窄名字就要贴边。

**浮层在手机上（375，点按）**

- 宽 242px（三行那段）、212px（一行那段），比一列宽，所以左右两张卡片的浮层会被屏幕边挤进来（离边 5px）。
- 相邻两张之间浮层实际挪 61–100px。内容的 30% 位移是 64–73px，桌面上小于浮层自己走的 136px，手机上和它差不多。50%（106–121px）在手机上就比浮层走得还远，所以还是 30%。

**删一张，Root 挂在列表上（两种布局都试了）**

- 删中间：焦点：「旅行清单」的“更多”（右边那张）
- 再删最后一张：焦点：「周报草稿」的“更多”（左边那张）
- 再删最后剩下的：焦点：列表
- “弹窗写在卡片里”那个写法删完焦点掉到 body，和现在一样。

## “更多”放哪：选下面

原型里两种都有：

- **下面**：名字在上、“更多”在下，都靠左。
- **右上角**：“更多”在右上角，名字在左下角（卡片 109px 宽放不下名字和按钮并排，所以名字只能挪到下面）。

选“下面”：
- 看的顺序和读屏、Tab 的顺序一致：先名字，再按钮。右上角那种看起来按钮在前，DOM 里名字在前（名字不能聚焦，Tab 顺序不受影响，但看起来是反的）。
- 菜单从按钮下面往右展开（`align="start"`），不会盖住旁边的卡片名字。
- 代价：文章第 38 行说“挪进了右上角的‘更多’菜单”，要改一个词（见下）。
- 两种差别不大，作者如果更想保留“右上角”这个说法，就用右上角那种，代码只差一个 class 和菜单的 `align="end"`。

## 详情卡片要不要矮一点（待定）

详情网格的卡片里只有名字，下半截是空的（见 `desktop-light-popover-open.png`）。现在和删除演示的卡片一样高（93px），好处是两个演示看起来是同一组卡片。也可以把它改成只有一行字的高度（约 53px），更紧凑，但就成了“按钮”而不是“卡片”。原型用的是一样高。

## 规则对照（CONTENT.md）

- 没有解释性文字：卡片里只有名字和“更多”；状态栏仍是一个值；原型页的小标题只是“现在 / 改成网格”。
- 焦点环：只用 `style.css` 的；“更多”继续带 `data-focus-ring="always"`；网格的卡片触发器用默认的 `--focus-offset`（2px，卡片间缝 8px，不会碰到邻居）。
- 减弱动态效果：不用处理。`style.css` 最后那条规则已经把 `[data-activation-direction] > [data-starting-style]` 的 translate 清掉，左右滑和上下滑一样只剩淡入淡出。
- 悬停：卡片触发器的 `:hover` 底色放进了 `@media (hover: hover) and (pointer: fine)`；`openOnHover` 照旧直接写，Base UI 只认鼠标和触控笔。
- 渲染时不读 window、document：没有；焦点逻辑都在事件和 `finalFocus` 回调里，`useFocusLabel` 是正式的那个。
- Base UI 都从子路径 import（`@base-ui/react/popover` 等）。
- APG：
  - 网格只是排版，语义还是 `ul role="list"` + `li`，不用 `role="grid"`（grid 模式要方向键导航，这里不需要）。
  - 卡片触发器是 `button`，可见文字就是名字，没有 `aria-label`，所以名字和看到的字一致（WCAG 2.5.3）；Base UI 加了 `aria-haspopup="dialog"`、`aria-expanded`，读屏会说它能展开。浮层的名字来自 `Popover.Title`。
  - “更多”按钮照旧 `aria-label="周报草稿：更多"`，含可见文字“更多”。

## 文章要改的地方（这一轮不改）

1. 第 17 行，不用改：“一列卡片，每张卡片上有个"编辑"按钮，点了弹一个编辑弹窗。”——“一列”可以改成“一排”或“几张”，看作者。
2. 第 38 行：“后来卡片上的操作多了，"编辑"挪进了右上角的"更多"菜单，菜单里还多了一个"删除"。”——选“下面”的话，“右上角的”去掉或改成“卡片上的”。
3. 第 203 行：“还是这列卡片，现在每张卡片上加一个"详情"按钮，点一下就在旁边浮出这一项的详情，桌面上鼠标悬停也能打开。同样只挂一个 Root：”——没有“详情”按钮了。比如改成：“还是这几张卡片，现在点一张卡片，就在它下面浮出这一项的详情，桌面上鼠标悬停也能打开。同样只挂一个 Root：”
4. 紧接着的代码：
   - `// 每张卡片上` 下面的 `<Popover.Trigger handle={detail} payload={item} openOnHover>详情</Popover.Trigger>`，里面的“详情”换成 `{item.name}`，注释可以改成 `// 每张卡片就是 Trigger`。
   - `<Popover.Positioner side="right" sideOffset={8}>` 改成 `side="bottom"`。
5. 第 229 行：“只有一个 popup，从一张卡片的"详情"移到下一张时，它不会关掉再重新打开……”——“的"详情"”去掉。
6. 第 231 行：“popup 就会移到新的卡片旁边”——“旁边”改成“下面”（可改可不改）。
7. 第 233 行：“`data-activation-direction` 告诉你新 Trigger 在旧 Trigger 的哪个方向，比如 `down`，可以用来做往上或往下的滑动。”——改成 `right`，“往左或往右”。
8. 后面的 CSS 示例：`[data-activation-direction~='down'] [data-current][data-starting-style] { translate: 0 30%; }` 改成 `~='right'` 和 `translate: 30% 0;`。

## 顺带发现：原型打包时类名撞车

- `build-popover.mjs`（`popover.html`、`demo-count.html` 用的）开了 `minify: true`，esbuild 会把 CSS Modules 的类名压成 `t`、`j` 这种一两个字母。`style.css` 里正好有全局的 `.t { margin-top: 3.5rem }`（首页的条目），撞上以后原型页里的“更多”按钮多了 56px 的上边距，卡片从 50px 变成 106px 高。
- 正式站点用 Vite 打包，类名带哈希，不受影响（线上实测卡片 50px）。
- `build-grid.mjs` 改成只压缩语法和空白、不压缩名字（`minifySyntax` + `minifyWhitespace`），类名是 `grid_Tile` 这样，不会撞。`build-popover.mjs` 没动；它还在找 DeleteDemo 里第四张卡片，那张已经删了，现在直接跑会报错。

## 截图（`img/grid/`）

- `desktop-light-delete.png`、`desktop-dark-delete.png`：删一张，现在 / 网格（下面）/ 网格（右上角）。
- `desktop-light-below-menu.png`：网格（下面），打开中间那张的菜单。
- `desktop-light-below-after-delete.png`、`desktop-light-corner-after-delete.png`：删掉中间那张，焦点在右边那张的“更多”上。
- `desktop-light-below-empty.png`、`desktop-light-corner-empty.png`：全删以后焦点在网格上。
- `desktop-light-corner-menu.png`：网格（右上角）的菜单。
- `desktop-light-popover.png`、`desktop-dark-popover.png`：详情，现在 / 网格。
- `desktop-light-popover-open.png`、`desktop-dark-popover-open.png`：悬停在中间那张。
- `desktop-light-popover-sliding.png`：从中间移到右边以后。本来想截 70ms 时滑到一半的样子，但 headless 截图本身有延迟，截到的已经到位了；滑动过程只有上面那张逐帧量的表。
- `mobile-light-delete.png`、`mobile-dark-delete.png`：手机上的两种网格。
- `mobile-light-popover-open.png`、`mobile-dark-popover-open.png`、`mobile-light-popover-right.png`：手机上点中间那张、再点右边那张。

## 没验证的

- 真机触摸、读屏软件没试；手机是 Chrome 的触摸模拟。
- `vp check` 不查 `prototype/`（配置里忽略了），原型的 TypeScript 只经过了 esbuild 打包（esbuild 不做类型检查）。
- 键盘：Tab 顺序和删除后的焦点用鼠标点出来的流程验证了，没有逐键走一遍 Enter/Esc。
