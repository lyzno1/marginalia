// Content for the home prototype (home.md). Two sets, switched with #c=now / #c=later.
// now: the site's real content as of 2026-11-27 (posts/, notes/).
// later: SAMPLE content written for the prototype only, about a year on. Not the author's words.
// Shapes follow the content collections: a post has slug, title, summary, date, minutes and
// an optional from (the notes it grew from); a note has its id (its time), html, and optional
// reply_to, links, images.

const REAL_POST = {
  slug: 'base-ui-detached-triggers',
  title: 'Base UI 的 detached triggers',
  summary:
    'detached triggers 把“打开哪个弹窗、带着什么数据”从 state 里拿了出来：入口和 Root 分开写，一个 handle 连起来，在哪都能打开。',
  date: '2026-11-25 16:00',
  minutes: 8,
}
const REAL_NOTE = { id: '2026-11-25-1533', html: '<p>现在学计算机不亚于49年入国军</p>' }

const p = (text) => `<p>${text}</p>`

export const CONTENT = {
  now: { posts: [REAL_POST], notes: [REAL_NOTE] },
  later: {
    posts: [
      { slug: 'playwright-component-tests', title: '用 Playwright 给组件写交互测试', summary: '组件库里的弹窗和菜单，单元测试测不出键盘和焦点的问题。这篇记一下我是怎么用 Playwright 的组件测试补上的。', date: '2027-11-12 21:00', minutes: 9 },
      { slug: 'stacking-context', title: '终于搞懂了 CSS 层叠上下文', summary: '弹窗被卡片盖住、z-index 怎么调都没用，查了一周才弄明白是层叠上下文的问题。', date: '2027-09-20 22:30', minutes: 6, from: ['2027-09-02-2250', '2027-09-08-2030', '2027-09-15-2340'] },
      { slug: 'webpack-to-vite', title: '从 Webpack 换到 Vite 的一些记录', summary: '一个三年的老项目换到 Vite，大部分很顺，卡住的地方都在环境变量和几个老插件上。', date: '2027-07-03 20:15', minutes: 7 },
      { slug: 'form-validation', title: '表单校验放在前端还是后端', summary: '两边都要放，但放的东西不一样。前端管提示，后端管结果。', date: '2027-05-16 16:40', minutes: 5 },
      { slug: 'first-open-source-pr', title: '第一次给开源项目提 PR', summary: '从找 issue、看贡献指南到被合并，一共花了两周，大部分时间在等和改。', date: '2027-03-28 19:00', minutes: 4 },
      { slug: 'typescript-narrowing', title: 'TypeScript 的类型收窄', summary: 'typeof、in、自己写的类型守卫，还有 satisfies 和它们的区别。', date: '2027-01-10 15:20', minutes: 8 },
      { slug: 'git-cheatsheet', title: '写给自己的 Git 速查', summary: '平时最常用的十几个命令，和每次都要查的那几个。', date: '2026-12-14 21:30', minutes: 3 },
      REAL_POST,
    ],
    notes: [
      { id: '2027-11-24-2210', html: p('今天把 React 19 的 <code>use()</code> 用到项目里了，比在 useEffect 里 fetch 清楚很多。') },
      { id: '2027-11-20-1942', html: p('工位换了一个竖着放的显示器，看长文件舒服多了。'), images: [{ src: 'img/home/ph-1.svg', alt: '竖着放的显示器（示例图）' }, { src: 'img/home/ph-2.svg', alt: '工位全貌（示例图）' }] },
      { id: '2027-11-15-0930', html: p('早上在地铁上看完了 Vite 的插件文档，hook 的顺序还是有点乱，回头画个图。') },
      { id: '2027-11-02-2305', html: p('写测试的时候才发现，自己写的组件好多地方根本没法测。') },
      { id: '2027-10-18-2120', html: p('终于把 TypeScript 的 satisfies 用明白了。') },
      { id: '2027-10-03-1400', html: p('国庆在家把旧项目的依赖全升了一遍，挂了三个地方。') },
      { id: '2027-09-15-2340', reply_to: '2027-09-08-2030', html: p('想明白了：z-index 只在同一个层叠上下文里比大小，不在一个上下文里的，比的是它们各自所在的那个上下文。') },
      { id: '2027-09-10-1215', html: p('午饭的时候看了一个讲浏览器渲染流程的视频，讲得挺清楚。') },
      { id: '2027-09-08-2030', reply_to: '2027-09-02-2250', html: p('原来 transform 也会建一个新的层叠上下文，之前完全不知道。'), links: [{ url: 'https://developer.mozilla.org/zh-CN/docs/Web/CSS/CSS_positioned_layout/Stacking_context', title: '层叠上下文 - CSS：层叠样式表 | MDN', host: 'developer.mozilla.org' }] },
      { id: '2027-09-02-2250', html: p('弹窗被下面的卡片盖住了，z-index 写到 9999 也没用，不知道为什么。') },
      { id: '2027-08-12-1830', html: p('暑假实习结束了。学到最多的是怎么看别人的代码。') },
      { id: '2027-07-20-2300', html: p('Vite 换完了，开发时热更新快到有点不习惯。') },
      { id: '2027-06-05-1050', html: p('flex 和 grid 什么时候用哪个，我现在的办法是：一行或一列用 flex，行列都要对齐用 grid。') },
      { id: '2027-05-01-2140', html: p('五一没出去，在家把《JavaScript 高级程序设计》看到了第十章。') },
      { id: '2027-04-09-2215', html: p('第一次被 review 提了二十多条意见，有点难受，不过大部分说得对。') },
      { id: '2027-03-20-1605', html: p('提的 PR 被合了，虽然只改了一行文档。') },
      { id: '2027-02-14-1730', html: p('今天写了一下午正则，写完自己都看不懂了。') },
      { id: '2027-01-03-1120', html: p('新年第一天，把 Git 的 rebase 又学了一遍。') },
      { id: '2026-12-20-2350', html: p('期末周，代码一行没写。') },
      REAL_NOTE,
    ],
  },
}
