# 两个演示各放几项、放什么（2026-11-25，待作者确认）

作者原话：“其实demo也不需要四个列表项吧？你分析一下最佳实践是什么，结合emil的skills还有他的blog之类的，然后这些都设计好”。

- 对照页：`demo-count.html`（直接用浏览器打开）。每个演示上面是现在的四张，下面是建议的三张。
- 三张版的删除演示，是构建时从正式的 `src/components/demos/DeleteDemo.tsx` 生成的，只删掉第四张卡片，别的一行不改（`lab/build-popover.mjs`）。
- 截图在 `img/demo-count/`。

## 依据

**Emil Kowalski 的文章**（2026-11-25 在浏览器里打开，逐节数了演示里的元素）

| 文章 | 演示怎么放 |
| --- | --- |
| Building a toast component（https://emilkowal.ski/ui/building-a-toast-component ） | 每一节只讲一件事：动画、堆叠、滑动、展开、细节。能操作的演示都只有一个“Add toast”按钮，旁边配可以直接用的代码；其余是短视频。 |
| Building a drawer component（https://emilkowal.ski/ui/building-a-drawer-component ） | 每一节一件事：拖动、滚动、背景动画、输入框、吸附点……几乎都是一段短视频配一段代码。 |
| 7 practical animation tips（https://emilkowal.ski/ui/7-practical-animation-tips ） | 大多是一坏一好两个并排，每个只有一个元素（两个“Paste”按钮、两个“Options”按钮）。讲“相邻的 tooltip 不要再等”那一条，用的是一排**三个**按钮（Bold、Italic、Underline）：要演示“在相邻的触发器之间移动”，三个就够。 |

**本机的 `emil-design-eng` skill**
- Sonner 原则：“Build a great documentation site. Let people touch the product, play with it, and understand it before they use it. Interactive examples with ready-to-use code snippets”。演示要能上手玩，而且旁边就是能照抄的代码。
- “Good defaults matter more than options”：默认就该是对的，不靠多放东西撑。
- 动画决策框架第 2 条：每个动画都要答得出“为什么动”。演示里多出来的元素，如果不让读者看到新东西，就只是噪音。

**Base UI 官方 demo**（本地装的 1.9.0 自带的文档）
- Popover 的“Animating the Popover”、PreviewCard 的“Animating the Preview Card”、Popover 的“Controlled mode with multiple triggers”：都是 **3 个**触发器。
- AlertDialog、Dialog：1 个触发器。
- Menu：6 个菜单项。那是菜单本身的内容，不是用来演示“多个入口”的。

**归纳出的规则**：一个演示只讲一件事；放的数量，是“讲清楚这件事最少需要几个”。要讲“在几个入口之间移动”的，用三个。

## 删除演示：三张

要讲的是：卡片删掉以后，焦点去哪。Root 挂在列表上时，焦点按下面的规则走：

| 删的是哪张 | 焦点去哪 | 至少要几张才看得出来 |
| --- | --- | --- |
| 中间一张 | 下面那张的“更多” | 3 张。只有 2 张时删上面那张，焦点落在唯一剩下的那张上，分不清规则是“下一张”还是“随便剩下的一张” |
| 最下面一张 | 上面那张的“更多” | 3 张。同上，要有不止一张可选，才看得出它选的是“上一张” |
| 最后剩下的一张 | 列表本身 | 1 张 |
| 弹窗写在卡片里的版本 | 掉到 body | 1 张 |

- 结论：**3 张**正好让每条规则都有一个看得出来的例子，第 4 张不带来任何新东西，只是多删一次。
- 实测三张版：删中间的“读书笔记”，焦点到“旅行清单”的“更多”；再删最下面的“旅行清单”，焦点到“周报草稿”的“更多”；再删“周报草稿”，焦点到列表本身。另一个版本删中间那张，焦点掉到 body。

## 详情演示：三张

要讲的是：一个浮层在几个入口之间移动，换位置、换尺寸、换内容。

- **数量 3**：
  - 从中间那张出发，往上、往下都是相邻的，`data-activation-direction` 的 `up` 和 `down` 在一个位置就都能看到。
  - Base UI 的三个多触发器例子都是 3 个，Emil 的相邻 tooltip 也是 3 个。
  - 第 4 张既不多一个方向，也不多一种尺寸。
- **内容**：三张的详情分别是两行、三行、一行。从上往下移，浮层先变高、再变矮，尺寸动画两个方向都看得到。
  - 实测高度：157、218、126px。
  - 原来第 4 张“待回的邮件”也是两行，和第一张一样高，移过去看不出尺寸变化。
- **卡片名字**：沿用前面删除演示的前三张“周报草稿、读书笔记、旅行清单”，文章说的“还是这列卡片”就真的是同一列。每个都是四个字，短，长度一样，不抢浮层的注意力。

## 两个演示用同一套规则

| | 删除演示 | 详情演示 |
| --- | --- | --- |
| 外框 | `Frame`：上面切换（只有删除演示需要）、中间演示、下面一行状态 | 同左 |
| 列表项 | `demo.module.css` 的 `List`、`Card`、`Button` | 同左 |
| 数量 | 3 张，同样的三个名字 | 同左 |
| 提示的语气 | 先说做什么，以“试试”结尾：“打开‘更多’，删一张试试。” | 改成同样的语气：“把鼠标停在‘详情’上，再移到上一张或下一张试试：同一个浮层滑过去，不会关掉再开。”手机上是“点开一张的‘详情’，再点另一张的试试：……” |
| 只对部分读者的话 | 用 CSS 显示和隐藏（见 `media-query-review.md`） | 同左 |

原来详情演示的提示里还写了一长串键盘操作。删除演示的提示里没有，键盘怎么用是正文要讲的事，所以去掉了。

## 改正式代码时要动的地方（这一轮不改）

- `DeleteDemo.tsx` 的 `ITEMS` 删掉第四张。
- 新的详情演示（换掉 `PreviewDemo.tsx`）照原型的 `ITEMS` 和提示写。
- 文章里如果提到“四张卡片”，要改成三张。我查过现在的正文，没有写数量。
