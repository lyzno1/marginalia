# 第二个演示换成 Popover（2026-11-25）

作者定了：“换成 Popover”。场景也定了：每张卡片上加一个“详情”按钮，浮层在右侧（`side="right" sideOffset={8}`），就是下面的场景 A；场景 B 留作对照。这一轮只出设计和能操作的原型，不改正式代码。

- 原型：`popover.html`（直接用浏览器打开）。场景 A 的 Positioner 照文章写 `side="right" sideOffset={8}`。源码在 `lab/popover/`，用 `node prototype/lab/build-popover.mjs` 打包到 `popover/`。
- 原型直接用网站的 `src/style.css`、演示的 `Frame` 和 `demo.module.css`，外观和删除那个演示一致。
- 截图在 `img/popover/`。

## 为什么换

PreviewCard 在三种情况下都有问题，这是它本来的设计，不是写错了。Base UI 文档原话：“preview card content is not touch, keyboard or screen reader navigable”。
- 键盘：Tab 到标题时卡片会打开，但进不到卡片里面。
- 手机：没有悬停，点标题只会跳到锚点，卡片不出来。
- Popover 是点击打开的，键盘、触摸、读屏都能用；桌面上再加 `openOnHover`，悬停也能打开。

## 参照

- Base UI 文档 · Popover（https://base-ui.com/react/components/popover ，读的是 `.md` 版，和本地装的 1.9.0 对过）：
  - “Detached triggers”：`Popover.createHandle()`，Trigger 放在 Root 外面，靠 `handle` 连起来，`payload` 传数据。
  - “Opening on hover”：Trigger 的 `openOnHover`。`delay` 默认 300ms，原型没改。
  - “Animating the Popover”（Notifications / Activity / Profile 那个例子）：
    - Positioner 给 `top`、`left` 加 transition，换位置。
    - Popup 给 `width`、`height` 加 transition，换尺寸。
    - `Popover.Viewport` 里旧内容是 `data-previous`、新内容是 `data-current`，按 `data-activation-direction` 往对应方向滑；透明度的时长是滑动的一半。
  - Popup 的 `initialFocus` 默认：打开后焦点移到浮层里第一个能 Tab 到的元素；触摸打开时只聚焦浮层本身，免得弹出软键盘。
- Base UI 源码（1.9.0）：
  - 用 Enter 或空格打开时，浮层带 `data-instant="click"`；按 Esc 关闭时带 `data-instant="dismiss"`。
  - `useTriggerSwitchTransition`：在两个 Trigger 之间切换时，先清掉 `data-instant` 让它滑过去，滑完再标回 `trigger-change`。
- Emil Kowalski 的设计原则（本机的 `emil-design-eng` skill）：
  - 浮层从触发器的位置展开：`transform-origin: var(--transform-origin)`。
  - 小浮层进场 125 到 200ms，用 ease-out；不要从 `scale(0)` 开始；退场比进场快。
  - 键盘触发的动作不加动画。
  - 悬停效果放进 `@media (hover: hover) and (pointer: fine)`。
  - 开了“减弱动态效果”就只保留淡入淡出。

## 动效（数值都是站里已有的，或者来自 Base UI 的例子）

| 什么时候 | 怎么动 | 数值从哪来 |
| --- | --- | --- |
| 打开 | 透明度 0→1，缩放 0.96→1，从按钮的位置展开，150ms `var(--ease)` | 菜单和弹窗用的就是这组；Emil：125 到 200ms、ease-out、不从 0 开始缩放 |
| 关闭 | 同上反过来，100ms | 菜单的退场；Emil：退场比进场快 |
| 换到相邻按钮 | 不重播进场动画；位置和尺寸 200ms `var(--ease)` 滑过去；内容往新按钮的方向滑 30%，滑 200ms、淡 100ms | 实测定的，见下面“滑动用多长” |
| 用键盘打开、按 Esc 关闭 | 不动画，直接出现、直接消失 | Base UI 标了 `data-instant`；Emil：键盘动作不加动画 |
| 减弱动态效果 | 只淡入淡出（150ms / 100ms），不缩放、不滑动 | Emil |

- `var(--ease)` 是网站的 `cubic-bezier(0.22, 1, 0.36, 1)`，就是一条强 ease-out，Base UI 的例子用的也是这条。
- Emil 的建议是元素在屏幕上移动时用 ease-in-out。这里没有采用，因为滑动是在回应鼠标或手指：ease-out 一开始就动，跟手。站里的 Tabs 指示条用的也是这条曲线。

## 滑动用多长：200ms，不用文章原来写的 350ms

文章原来的 CSS 写的是 350ms、透明度 175ms，和 Base UI 例子一样。在原型里实测：桌面 1440，鼠标顺着四个“详情”按钮往下扫，相邻两张卡片隔 58px（量的时候还是四张；改成三张后卡片间距不变，结论不变）。

| 滑动时长 | 鼠标停下后，浮层多久到位 | 扫的过程中，浮层最多落后鼠标所在按钮多远 |
| --- | --- | --- |
| 200ms | 约 130ms | 68px，比一张卡片多一点 |
| 350ms | 约 230ms | 85px，差不多一张半卡片 |

- 结论用 200ms：
  - 滑动是在回应鼠标或手指，要跟得上。Emil 的原则：界面动画不超过 300ms，系统回应用户时要快。
  - 350ms 时，鼠标已经停在新按钮上，浮层还要再走 0.2 秒多，而且扫的时候落后一张半卡片。
  - Base UI 例子里三个按钮横着排、隔得远，用 350ms 合适；这里每次只挪 58px。
  - 站里另外两处滑动（Tabs 的指示条、现在的预览卡）也是 200ms。
- 透明度照 Base UI 的比例，用滑动时长的一半：100ms。
- 内容滑多远：用 30%（文章原来写的就是这个）。三张卡片的浮层高 157、218、126px，在 126 到 218px 之间，30% 是 38 到 65px，和浮层自己挪的一张卡片（58px）差不多，看起来内容是跟着浮层一起走的。50%（Base UI 例子）是 63 到 109px，比浮层自己走得还远。
- 曲线都是网站的 `var(--ease)`（`cubic-bezier(0.22, 1, 0.36, 1)`）。文章里的 CSS 要把曲线写上，不写就是浏览器默认的 `ease`，和演示不一样。

## openOnHover 不用按设备开关

- Base UI 1.9.0 的 `PopoverTrigger` 给悬停逻辑传的是 `mouseOnly: true`：只有鼠标、触控笔会触发悬停打开，触摸不会。
- 实测：手机宽度、触摸模拟下，`openOnHover` 一直开和按设备开关的行为完全一样：点一下打开、再点一下关上、点另一个滑过去、点外面关上。
- 所以照文章写 `<Popover.Trigger openOnHover>`，不用自己判断设备。这是 Base UI 已经做好的事，不重复写（见 `media-query-review.md`）。

## 实测（Chrome；鼠标、键盘、触摸都试过）

- 鼠标（桌面 1440）：
  - 停 150ms 时还没打开，到默认的 300ms 才打开。悬停打开时焦点不动。
  - 从第一个“详情”移到第二个时，是同一个浮层元素。Positioner 的 top 在约 120ms 里从 225 滑到 253，没有关掉再重开。
  - 点浮层里的“打开”能用；点外面会关上。
- 键盘：
  - Tab 到“详情”，回车：浮层直接出现（`data-instant="click"`），焦点落在浮层里的“打开”上，带网站的焦点环。
  - 按 Esc 关闭，焦点回到“详情”。
  - Shift+Tab 回到按钮时浮层不关，因为不是模态的。
- 触摸（手机 390，`hasTouch`）：
  - 点一下打开，浮层整个在屏幕里，焦点在浮层本身，没有弹软键盘。
  - 打开时点另一张卡片的“详情”：top 在约 200ms 里从 256 滑到 387。
  - 点外面会关上。手机上不开 `openOnHover`。
- 减弱动态效果：Popup、Positioner、内容的 transition 都只剩 `opacity 150ms`。

## 两个场景

**A · 卡片上的“详情”按钮（作者已选）**
- 还是删除那个演示的卡片（改成三张，见 `demo-count.md`），每张多一个“详情”按钮。三个按钮共用列表上的一个 Root，`payload` 是卡片本身。
- 好处：
  - 接着上一节讲：同一列卡片，Root 挂在列表上，用 handle 连起来，正文和代码几乎可以照搬上一节。
  - `payload` 是数据，和前面讲的 `ItemList` 一个思路。
- 浮层在按钮右边（`side="right" sideOffset={8}`）。桌面 1440 上右边有地方；窗口窄（比如 1024）或者手机上右边放不下时，Base UI 自动翻到左边。实测：1280、1440 在右边；1024 和 390 翻到左边；都整个在屏幕里。
- 代价：三张卡片的内容是同一种格式，只是长短不同（两行、三行、一行），“换尺寸”没有 B 的面板之间那么明显。

**B · 列表顶上的工具栏（排序、筛选、分享）**
- 和 Base UI 文档的例子一样：三个按钮横着排，各自弹出不一样的面板，`payload` 是要显示的组件。
- 好处：左右滑和换尺寸都很明显。
- 代价：
  - 和前面的卡片、删除没有关系，正文要换一个场景来讲。
  - `payload` 从数据变成了组件，又多一个新概念。

## 顺带：文章里的代码块都能被 Tab 选中，要不要处理

- 实测（线上文章，Chrome）：
  - 7 个代码块都带 `tabindex="0"`。这是 Astro 的 Shiki 自己加的。
  - 桌面 1440：7 个都不需要横向滚动。
  - 手机 390：有 5 个需要横向滚动；diff 也需要，但它没有 `tabindex`。diff 的滚动区域在 shadow DOM 里，是 `@pierre/diffs` 画的。
  - 从页面顶上按 Tab，第 6 下才进到第一个演示。
- 依据：
  - WCAG 2.1.1 键盘（A 级）：所有功能都要能用键盘操作，看代码时横向滚动也算。
  - 只用键盘的人，要能把焦点放到可以滚动的区域上，再用方向键滚动。axe 的 `scrollable-region-focusable` 规则查的就是这个，引用的是 2.1.1 和 2.1.3。
  - 所以手机上那 5 个代码块的 `tabindex` 是必须的；桌面上它们不滚动，这些 Tab 停留就是多余的。
- 建议（这一轮不改）：
  1. 代码块的 `tabindex` 留着。去掉的话手机上违反 2.1.1；多出来的只是桌面上最多 7 次 Tab。
  2. diff 的滚动区域补上 `tabindex="0"`。现在手机上用键盘滚不动它，这是真的缺口。
  3. 要更讲究的话，可以用一小段脚本只给真的需要滚动的代码块加 `tabindex`，宽度变了再重新算。这要在页面上跑脚本，等真有人嫌 Tab 太多再说。

## 还没定的小事

- 网站现在开了“减弱动态效果”就把所有 transition 都关掉（`style.css` 最后那条 `* { transition: none !important; }`）。按 Emil 的原则应该保留淡入淡出，原型里是用更高的优先级盖过去的。正式做的时候，要么改全站那条规则，要么在演示里也这样盖。
- 现有的 `.Button:hover` 没有放进 `@media (hover: hover) and (pointer: fine)`，手机上点过之后会一直停在悬停的颜色。原型里的触发按钮也是这个 `.Button`，正式做时一起改。
