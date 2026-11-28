# 演示里的媒体查询：谁负责（2026-11-25）

作者原话：“这种实现太烂了，最好结合 react 最佳实践来看，不要自己重复造轮子，明确 owner”。

## 当时的问题

同一种写法有三份，都在 JS 里读媒体查询：`Frame.tsx` 的 `usePrefersReducedMotion`、`PreviewDemo.tsx` 的 `useNoHover`、Popover 原型的 `useFinePointer`。四个用处里，三个只是决定显示哪句提示，一个是决定要不要开悬停。JS 读的值服务端不知道，第一帧总是先猜一个，是错的；外框组件顺带管系统设置，职责也不清。

## 依据

1. **能用 CSS 表达的，不放进 JS。** 媒体查询是 CSS 的东西，第一次绘制就是真实的值，设置一改立刻跟着变。演示是 Astro island，HTML 先在服务端渲染，JS 里任何读法（包括 `useSyncExternalStore` 的 `getServerSnapshot`）第一帧都只能猜。
2. **悬停不用判断设备。** Base UI 1.9.0 的 `PopoverTrigger` 只认鼠标和触控笔（`mouseOnly: true`），直接写 `openOnHover` 就行。
3. **现成的轮子不合适。** Base UI 只有带 `unstable` 的 `use-media-query`，自己也要渲染两遍；`@base-ui/utils` 不是直接依赖；Astro 的 `client:media` 是按条件加载，不是读值。不为一个 hook 加依赖。

## 归属

| 这件事 | 由谁负责 |
| --- | --- |
| 减弱动态效果时动画怎么变 | CSS：全站一条规则在 `src/style.css` 最后 |
| 悬停打开 | Base UI 的 `openOnHover` |
| 悬停样式 | CSS：`@media (hover: hover) and (pointer: fine)`，全站统一这一种写法 |
| `Frame` | 只管外框，不导出媒体查询的 hook |
| 以后真要在 JS 里读媒体查询 | 只能有一个实现，用 `useSyncExternalStore`。现在没有地方需要，所以没写 |

**后来**：
- 演示里按设备、按系统设置显示的提示文字全部删掉了（“不加解释性的文字”，见 `CONTENT.md` 的“演示怎么设计”），所以当时为它们加的 `OnlyHover`、`OnlyTouch`、`OnlyReducedMotion` 三个类也没有了。`PreviewDemo.tsx` 换成了 Popover 演示。
- 当时留给作者定的事已经定了：全站原来是 `* { transition: none !important; }`，连淡入淡出也关掉。按 Emil 的原则改成只去掉移动（973a9e1 先只留透明度，f0b984f 又放开了颜色，颜色变化不算移动）：现在减弱动态效果时只允许透明度和颜色过渡，Base UI 弹层进出时不缩放、不位移。各个演示不用自己再处理。
