# 演示里的媒体查询：谁负责、怎么写（2026-11-25）

作者原话：“这种实现太烂了，最好结合 react 最佳实践来看，不要自己重复造轮子，明确 owner”。

## 现状：同一种写法有三份，都在 JS 里读媒体查询

| 在哪 | 读什么 | 拿来做什么 | 毛病 |
| --- | --- | --- | --- |
| `src/components/demos/Frame.tsx` 的 `usePrefersReducedMotion` | `prefers-reduced-motion` | 删除演示、预览卡演示状态栏里的一句提示 | 外框组件顺带管一个系统设置，职责不清；先按 false 渲染，effect 里再改，第一帧是错的 |
| `src/components/demos/PreviewDemo.tsx` 的 `useNoHover` | `hover: none` | 状态栏里“手机上点不出来”的提示 | 只读一次，不跟着变化；第一帧也是错的 |
| `prototype/lab/popover/PopoverDemo.tsx` 的 `useFinePointer` | `hover: hover and pointer: fine` | 要不要传 `openOnHover`，以及提示文字 | 第三份照抄 |

四个用处里，三个只是**显示哪句话**，一个是**要不要开悬停**。

## 依据

1. **能用 CSS 表达的，不放进 JS。**
   - 媒体查询本来就是 CSS 的东西：浏览器在第一次绘制时就按真实的值算样式，系统设置一改就立刻跟着变，不用订阅，也没有“第一帧是错的”。
   - 这几个演示是 Astro 的 island（`client:visible`），HTML 先在服务端渲染出来。JS 里的任何读法，服务端都不知道真实的值，第一帧只能先猜一个：
     - React 的 `useSyncExternalStore` 要靠 `getServerSnapshot` 给服务端一个值；React 文档写明，这个值在服务端和水合时都要用。
     - Base UI 那个 hook 也一样（见下面第 3 条）。
   - 只有 CSS 能做到第一帧就对。
2. **悬停根本不用判断设备。**
   - Base UI 1.9.0 的 `PopoverTrigger` 给悬停逻辑传的是 `mouseOnly: true`，触摸不会触发悬停打开。
   - 实测：手机宽度、触摸模拟下，`openOnHover` 一直开和按设备开关的行为完全一样：点一下打开、再点关上、点另一个滑过去、点外面关上。
   - 所以照文章写 `openOnHover` 就行，不用读媒体查询。
3. **现成的轮子都不合适。**
   - React 自带的 `useSyncExternalStore` 是“订阅浏览器状态”的正确原语，React 文档的“Subscribing to a browser API”就是这个用法。但第 1、2 条之后，这里已经没有需要它的地方了。
   - Base UI：对外只有 `@base-ui/react/unstable-use-media-query`。名字带 `unstable`，文档里的工具也只有 CSPProvider、DirectionProvider、mergeProps、useRender，没有它。它自己的注释写着要渲染两遍，第一遍用默认值，第一帧照样是错的。
   - `@base-ui/utils` 不是项目的直接依赖，不能引。
   - Astro：只有 `client:media`，作用是“媒体查询满足时才加载这个组件”，不是读值。
   - 不为一个 hook 新增依赖。

## 归属

| 这件事 | 由谁负责 |
| --- | --- |
| 减弱动态效果时动画怎么变 | CSS：全站规则在 `src/style.css`，每个演示自己的在各自的 CSS Module 里 |
| 按设备、系统设置显示不同的提示文字 | CSS：`demo.module.css` 里的三个类，只在这一处定义 |
| 悬停打开 | Base UI：`openOnHover` 自己只认鼠标和触控笔 |
| `Frame` | 只管外框（上方切换、中间演示、下面状态栏），不再导出媒体查询的 hook |
| 以后真要在 JS 里读媒体查询 | 只能有一个实现：`src/lib/use-media-query.ts`，用 `useSyncExternalStore`。现在没有地方需要它，所以先不写 |

`demo.module.css` 里提示文字用的三个类：

```css
.OnlyReducedMotion { display: none; }        /* 开了减弱动态效果才显示 */
.OnlyHover { display: none; }                /* 鼠标、触控板才显示 */
@media (prefers-reduced-motion: reduce) { .OnlyReducedMotion { display: inline; } }
@media (hover: hover) and (pointer: fine) {
  .OnlyHover { display: inline; }
  .OnlyTouch { display: none; }              /* 手机、平板才显示 */
}
```

`display: none` 的文字读屏软件也不会读，所以手机上读屏读到的就是手机上那句。

“能悬停”统一用 `(hover: hover) and (pointer: fine)`，这是 Emil 的写法。原来 `PreviewDemo` 用的是 `(hover: none)`，两种写法在触控笔、二合一电脑上结果不一样，现在统一成一种。

## 三处各怎么改

- `Frame.tsx`：删掉 `usePrefersReducedMotion`。
- `DeleteDemo.tsx`：不再引 `usePrefersReducedMotion`；那句提示套上 `OnlyReducedMotion`，一直渲染出来，由 CSS 决定显示不显示。
- `PreviewDemo.tsx`：删掉 `useNoHover` 和 `usePrefersReducedMotion`；两句提示分别套上 `OnlyTouch` 和 `OnlyReducedMotion`。这个演示之后会换成 Popover，但现在线上还在用，先一起改对。
- `prototype/lab/popover/PopoverDemo.tsx`：
  - 删掉 `useFinePointer`，`openOnHover` 照文章直接写。
  - 提示文字用 `OnlyHover`、`OnlyReducedMotion`。

## 还剩一件和这个相关、但要作者定的事

全站的 `@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }`，把淡入淡出也关掉了。

- Emil 的原则是：减弱动态效果时保留透明度的变化，只去掉位移和缩放。
- Popover 原型现在是用更高的优先级把它盖过去的，这样同一件事就有两个地方在管，归属又不清楚了。
- 要改的话只改 `style.css` 这一处，把那条换成只允许透明度过渡：

  ```css
  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after { transition-property: opacity !important; }
  }
  ```

  位移、缩放、尺寸、位置的过渡就全没了，淡入淡出还在，各个演示也不用再自己去盖。
- 副作用：颜色的过渡（按钮悬停变色那种 120ms）也会被关掉，直接变色。这本来就不算动态效果，关掉没有损失。
