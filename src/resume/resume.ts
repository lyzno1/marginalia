interface Entry {
  name: string
  text: string
}

interface Section {
  title: string
  job?: { name: string; about: string; period: string; lead: string }
  text?: string
  entries?: Entry[]
}

export const resume = {
  name: '刘亦州',
  role: '前端工程师',
  education: '北京交通大学 · 硕士 · 2028 届',
  contact: [
    { label: 'yuanyouhuilyz@gmail.com', href: 'mailto:yuanyouhuilyz@gmail.com' },
    { label: 'github.com/lyzno1', href: 'https://github.com/lyzno1' },
    { label: 'yyh.moe', href: 'https://yyh.moe/' },
  ],
  sections: [
    {
      title: '工作经历',
      job: {
        name: 'Dify',
        about: '前端工程师（实习） · 16 万+ Star 开源 LLM 应用平台',
        period: '2025.09 – 2027.03',
        lead: '负责组件库 dify-ui、控制台首屏性能，以及 Workflow / Agent 核心交互；[GitHub 贡献者排名第一](https://github.com/langgenius/dify/graphs/contributors)。',
      },
      entries: [
        {
          name: '组件库 dify-ui',
          text: '从零搭建基于 Base UI 的组件库，沉淀 50+ 组件，[发布至 npm](https://www.npmjs.com/package/@langgenius/dify-ui) 并上线[文档站](https://ui.langgenius.app)；统一浮层层级、焦点管理、表单与无障碍行为，主导旧组件迁移，现已接入 1,700+ 个前端文件。',
        },
        {
          name: 'AI Coding Harness',
          text: '与团队共建由自定义 lint 规则、Agent 指南和 CI 组成的约束体系，将组件选型、状态归属等架构决策固化为自动检查，让 AI 生成的代码也遵循同一套架构；在业务持续迭代、代码量近乎翻倍的同时，完成多次跨数百文件的架构迁移。',
        },
        {
          name: '控制台首屏',
          text: '拆除阻塞全局渲染的初始化层，将鉴权前移至服务端路由边界，结合服务端预取与 TanStack Query hydration 消除首屏等待，LCP 从 1.6s 降至 0.4s（本地生产构建）。',
        },
        {
          name: 'Workflow',
          text: 'Dify 可视化 AI 工作流的主要前端开发者，覆盖搭建、协作到运行排查的核心体验。打造统一的节点选择器，集中查找和添加节点、工具、触发器与插件；实现画布实时评论与多人协作界面，支持团队在流程图上直接讨论；提供缺失插件检查与一键安装，以及节点级运行记录。',
        },
        {
          name: 'Agent',
          text: '新一代 Agent 产品的主要前端开发者之一，参与从创建、配置、调试到发布、监控的完整链路。实现边配置边对话调试的搭建体验，支持在 Workflow 中直接创建和引用 Agent；串联运行记录、工具调用与外部观测平台的 Trace，让每次运行都可追溯。',
        },
      ],
    },
    {
      title: '开源贡献',
      entries: [
        {
          name: 'Base UI',
          text: '[合并 28 个 PR](https://github.com/mui/base-ui/pulls?q=is%3Apr+is%3Amerged+author%3Alyzno1)，涉及焦点恢复、浮层关闭、Toast 计时和 Shadow DOM；定位 Escape 连续关闭多层弹窗的事件传播问题，与维护者[共同完成修复](https://github.com/mui/base-ui/pull/5992)。',
        },
        {
          name: '前端工具链',
          text: '为 [Vite](https://github.com/vitejs/vite/pull/22357) 修复 esbuild 插件在 Rolldown 下的兼容问题；用 Rust 为 [Oxc](https://github.com/oxc-project/oxc/pulls?q=is%3Apr+is%3Amerged+author%3Alyzno1) 的两条 lint 规则实现自动修复；为 [Vite+](https://github.com/voidzero-dev/vite-plus/pull/2631) 修复嵌套调用包管理器时的版本环境传递异常；为 [vinext](https://github.com/cloudflare/vinext/pull/2905) 修复 RSC 数据流字节丢失导致的解析错误。',
        },
      ],
    },
    {
      title: '技能',
      text: 'TypeScript、React、Next.js、TanStack Query、Tailwind CSS、Base UI、Vitest、Playwright；能用 Python、Rust 完成实际开发。',
    },
  ] satisfies Section[] as Section[],
}

export function inline(text: string): { text: string; href?: string }[] {
  return text
    .split(/(\[[^\]]+\]\([^)]+\))/)
    .filter(Boolean)
    .map((part) => {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
      return link ? { text: link[1], href: link[2] } : { text: part }
    })
}
