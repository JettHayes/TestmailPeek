<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/banner-light.png" />
    <img
      alt="TestmailPeek — Visual Email Inspector for Testmail.app"
      src="./docs/banner-light.png"
      width="100%"
    />
  </picture>
</p>

# TestmailPeek

> 轻量级、现代精密的 [Testmail.app](https://testmail.app) 第三方可视化邮件客户端

Testmail 免费版仅提供原始 JSON 查看邮件，开发与测试联调效率较低。**TestmailPeek** 专注于邮件查询、安全阅读与实时收信体验，采用 Vue 3 + Vite + TypeScript 与 Vercel Serverless Functions 架构，优先基于官方 GraphQL API 提供按需字段查询、多维筛选、安全 HTML 渲染与多格式导出能力。

---

## ✨ 功能特性

- **邮箱地址管理** — 支持自定义与随机生成 Tag、自动拼接 `{namespace}.{tag}@inbox.testmail.app` 完整邮箱地址、一键复制与常用 Tag 本地收藏
- **邮件搜索与筛选** — 基于 Testmail GraphQL API 支持按 Tag（前缀/精确）、发件人、主题、正文与时间范围筛选，并支持多字段排序与本地即时检索
- **自动收信与等待新邮件** — 支持手动刷新、可配置定时刷新（页面切入后台自动暂停以节省额度）、针对指定 Tag 的限时 `livequery` 新邮件等待与到达提醒
- **智能验证码识别** — 结合主题与正文上下文识别常见 4–8 位验证码，抑制订单号/年份等误识别，支持一键复制
- **安全邮件阅读** — 采用 `DOMPurify` + `sandbox iframe` 安全隔离渲染 HTML 邮件，默认拦截外部图片与追踪像素并支持用户按需主动加载；支持 HTML / 纯文本 / 源码 / 链接提取 / 邮件头与反垃圾诊断切换，支持桌面 / `768px` / `375px` 响应式视口预览
- **收件箱管理** — 支持分页加载、排序、骨架屏加载态、本地已读/未读标识与批量已读；刷新时按邮件 ID 去重并保持当前阅读位置，列表与详情按需分离加载
- **凭证与异常处理** — 支持连接验证、API Key 掩码隐藏、可选记住凭证与一键清除；禁止通过 URL 传递 API Key（检测到将自动清除并提示），清晰区分鉴权失败、API 限流（429）、网络异常与空收件箱（兼容 Free 1 天 / Essential 1–3 天保存期）
- **邮件本地导出** — 支持手动导出为 `HTML`、`TXT`、`JSON` 格式，避免重要测试邮件因官方保存期限而丢失
- **浅色 / 深色 / 跟随系统主题** — 基于 Stripe 金融精密配色体系（浅色 `#F6F9FC` / `#FFFFFF` / `#E3E8EE` / `#635BFF`，深色 `#0A1120` / `#111A2E` / `#1E2C45` / `#7A73FF`），统一 Element Plus 与自定义界面样式，兼顾桌面端与移动端体验

---

## 🛠️ 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | Vue 3 (Composition API) + TypeScript + Vite |
| UI 组件 | Element Plus（`unplugin-vue-components` 按需引入）+ `@element-plus/icons-vue` |
| 样式体系 | 原生 CSS 自定义属性（浅色 / 深色 / 跟随系统） |
| 字体 | Plus Jakarta Sans + Noto Sans SC + JetBrains Mono |
| 安全渲染 | DOMPurify + `sandbox` iframe + 严格 CSP 策略 |
| API 代理 | Vercel Serverless Functions (TypeScript)，优先 Testmail GraphQL API 并保留 JSON API 回退 |
| 代码规范 | ESLint (Flat Config) + Prettier + `vue-tsc` / `tsc` |

---

## 📁 项目结构

```text
TestmailPeek/
├── api/
│   ├── _testmail.ts             # Testmail GraphQL / JSON 代理客户端、校验、限时与错误分级
│   └── emails.ts                # Vercel Serverless Function (POST /api/emails)
├── docs/
│   ├── banner-light.png         # README 浅色精密主题宣传头图
│   ├── banner-dark.png          # README 深色精密主题宣传头图
│   └── logo.png                 # 品牌 Logo 高清原图
├── public/
│   ├── favicon.png              # 浏览器标签页图标 (64×64)
│   └── logo.png                 # 顶栏与移动端主图标 (256×256)
├── mock/
│   ├── mockEmails.ts            # 本地 Mock 示例邮件与 livequery 模拟生成器
│   └── viteMockPlugin.ts        # Vite 开发态 Mock API 中间件
├── src/
│   ├── components/
│   │   ├── TopCommandBar.vue        # 顶部凭证命令栏、连接验证、自动刷新与主题切换
│   │   ├── AddressManagerDialog.vue # 邮箱地址生成、复制与常用 Tag 管理
│   │   ├── WaitMailPopover.vue      # 指定 Tag 的限时 livequery 等待新邮件面板
│   │   ├── InboxSidebar.vue         # 收件箱列表、本地检索、服务端筛选与分页排序
│   │   ├── EmailReader.vue          # 邮件安全阅读器、OTP 识别、链接/诊断视图与导出
│   │   └── OnboardingCard.vue       # 首次引导与鉴权/限流/网络/空收件箱状态提示
│   ├── composables/
│   │   ├── useTheme.ts              # 浅色 / 深色 / 跟随系统主题状态
│   │   ├── useCredentials.ts        # 凭证存储、连接验证与 URL API Key 清理
│   │   ├── useSavedTags.ts          # Tag 生成与常用 Tag 持久化
│   │   ├── useReadState.ts          # 本地已读/未读状态管理
│   │   └── useInbox.ts              # 收件箱查询、详情缓存、轮询与 livequery 等待
│   ├── services/
│   │   ├── testmailApi.ts           # 前端 API 请求封装（AbortController / 超时 / 错误码）
│   │   └── mockData.ts              # 前端内置演示模式数据
│   ├── utils/
│   │   ├── sanitizeHtml.ts          # DOMPurify 清洗与外部图片拦截
│   │   ├── otpExtractor.ts          # 上下文验证码提取
│   │   ├── linkExtractor.ts         # 邮件链接提取与去重
│   │   ├── exportEmail.ts           # HTML / TXT / JSON 导出
│   │   └── formatters.ts            # 发件人、时间、文件大小与剪贴板工具
│   ├── styles/
│   │   ├── tokens.css               # 浅色 / 深色精密配色与 Element Plus 变量覆盖
│   │   └── main.css                 # 全局布局、建筑参考网格与响应式样式
│   ├── types/
│   │   └── email.ts                 # 全局 TypeScript 类型定义
│   ├── App.vue
│   └── main.ts
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tsconfig.api.json
├── eslint.config.js
├── vercel.json
├── package.json
├── package-lock.json
├── LICENSE
└── README.md
```

---

## 🚀 本地开发与部署

### 本地开发（Mock 模式，无需真实 API Key）

```bash
# 克隆仓库并安装锁定依赖
git clone https://github.com/JettHayes/TestmailPeek.git
cd TestmailPeek
npm install

# 启动带本地 Mock API 的开发服务器
npm run dev:mock
```

访问控制台输出地址后，输入任意 Namespace 与 API Key（测试特殊错误状态：API Key 填 `invalid` 模拟鉴权失败，填 `ratelimit` 模拟 429 限流），或直接点击首页「加载内置演示邮件体验」。

### 本地联调真实 Testmail API

```bash
npx vercel dev
```

### 质量检查与生产构建

```bash
npm run typecheck   # vue-tsc + api tsconfig 类型检查
npm run lint        # ESLint 检查
npm run build       # 类型检查 + Vite 生产构建（输出至 dist/）
```

### Vercel 部署（兼容 Hobby 免费版）

1. Fork 本仓库并在 [Vercel](https://vercel.com) 中导入项目
2. 无需配置任何额外环境变量（API Key 与 Namespace 由用户在浏览器端按需提供并通过 POST 请求经 `/api/emails` 代理）
3. Vercel 将依据 `vercel.json` 自动执行 `npm run build` 发布静态资源，并将 `api/emails.ts` 部署为 Serverless Function（已配置 10s 内限时保护以兼容 Hobby 套餐）

---

## 📄 许可证

本项目采用 [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](./LICENSE) 许可协议开源。

© [JettHayes](https://github.com/JettHayes) — 署名-非商业性使用-相同方式共享 4.0 国际协议
