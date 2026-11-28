# 第二个演示换成 Popover（2026-11-25）

## 结论

作者定了：“换成 Popover”，场景用下面的 A（卡片上的“详情”）。

**后来**：
- 卡片改成三张一排，整张卡片就是 Trigger，浮层在卡片下面（`side="bottom"`），内容左右滑。见 `grid.md`。所以下面的“详情”按钮和 `side="right"` 都不是现在的样子。
- 换内容时文字不再滑 30%，改成只滑 0.75rem 的交叉淡化：30% 是 64 到 73px，配 100ms 的淡出，新旧文字在约 40ms 里切换，看起来像闪了一下（b618cd4）。数值和理由见 [`docs/adr/0023-popover-demo-shared-popup.md`](../docs/adr/0023-popover-demo-shared-popup.md)。

## 为什么换

PreviewCard 的设计本来就不支持键盘、触摸和读屏。Base UI 文档原话：“preview card content is not touch, keyboard or screen reader navigable”。键盘 Tab 到标题时卡片会打开，但进不去；手机上没有悬停，点标题卡片不出来。Popover 是点击打开的，三种方式都能用；桌面上加 `openOnHover`，悬停也能打开。

## 动效

| 什么时候 | 怎么动 | 数值从哪来 |
| --- | --- | --- |
| 打开 | 透明度 0→1，缩放 0.96→1，从触发器的位置展开，150ms `var(--ease)` | 和菜单、弹窗一样；Emil：125 到 200ms、ease-out、不从 0 开始缩放 |
| 关闭 | 反过来，100ms | Emil：退场比进场快 |
| 换到相邻触发器 | 不重播进场；位置和尺寸 200ms 滑过去 | 实测，见下 |
| 键盘打开、Esc 关闭 | 不动画 | Base UI 标了 `data-instant`；Emil：键盘动作不加动画 |
| 减弱动态效果 | 只淡入淡出 | 全站规则，见 `media-query-review.md` |

- `var(--ease)` 是强 ease-out。Emil 建议屏幕上移动的东西用 ease-in-out，这里没用：滑动是在回应鼠标或手指，ease-out 一开始就动，跟手。

## 滑动用 200ms，不用 Base UI 例子的 350ms

鼠标顺着相邻的触发器扫过去实测：200ms 时鼠标停下后约 130ms 到位，扫的过程中最多落后 68px；350ms 时约 230ms 到位，落后约一张半卡片。Base UI 的例子里按钮隔得远，350ms 合适；这里每次只挪一张卡片。站里另外几处滑动（Tabs 的指示条）也是 200ms。

## openOnHover 不用按设备开关

Base UI 1.9.0 的 `PopoverTrigger` 给悬停逻辑传的是 `mouseOnly: true`，触摸不会触发悬停打开。实测触摸模拟下，一直开 `openOnHover` 和按设备开关行为完全一样。所以直接写 `openOnHover`，不自己判断设备（见 `media-query-review.md`）。

## 没选的场景 B：列表顶上的工具栏

排序、筛选、分享三个按钮各弹一个面板，和 Base UI 文档的例子一样，左右滑和换尺寸都更明显。没选：和前面的卡片、删除没关系，正文要换一个场景讲；`payload` 从数据变成组件，又多一个新概念。

## 原型

- `popover.html`，源码在 `lab/popover/`，`node prototype/lab/build-popover.mjs` 打包到 `popover/`（2026-11-28 重新打包过）。截图在 `img/popover/`。
- 当时顺带记下的三件事：代码块的 Tab 停靠点已处理（`codeblock.md`）；减弱动态效果保留淡入淡出已处理（`media-query-review.md`）；`demo.module.css` 的 `.Button:hover` 没放进 `@media (hover: hover) and (pointer: fine)`，手机上点过会停在悬停色。后来已改（3fcfd68），现在 `src/style.test.ts` 检查每条 `:hover` 都在这个条件里。
