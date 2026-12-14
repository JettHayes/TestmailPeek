<a id="top"></a>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/banner-light.png" />
    <img src="docs/banner-light.png" alt="TestmailPeek 项目封面" width="100%" />
  </picture>
</p>

<h1 align="center">TestmailPeek</h1>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/TestmailPeek-2.0.0-635BFF?style=flat-square" alt="TestmailPeek 2.0.0"></a>
  <a href="https://vuejs.org/"><img src="https://img.shields.io/badge/Vue-3.5-0A2540?style=flat-square&amp;logo=vuedotjs&amp;logoColor=white" alt="Vue 3.5"></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-8-635BFF?style=flat-square&amp;logo=vite&amp;logoColor=white" alt="Vite 8"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-0A2540?style=flat-square&amp;logo=typescript&amp;logoColor=white" alt="TypeScript 5.9"></a>
  <a href="https://element-plus.org/"><img src="https://img.shields.io/badge/Element_Plus-2.14-635BFF?style=flat-square&amp;logo=element&amp;logoColor=white" alt="Element Plus 2.14"></a>
  <a href="https://vercel.com/"><img src="https://img.shields.io/badge/Vercel-Serverless-0A2540?style=flat-square&amp;logo=vercel&amp;logoColor=white" alt="Vercel Serverless"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-CC_BY--NC--SA_4.0-635BFF?style=flat-square" alt="CC BY-NC-SA 4.0"></a>
</p>

<p align="center">
  <a href="#features">功能介绍</a> &nbsp;·&nbsp; <a href="#interface">界面与主题</a> &nbsp;·&nbsp; <a href="#deploy">快速部署</a> &nbsp;·&nbsp; <a href="#api">接口与安全</a>
  <br>
  <a href="#development">本地开发</a> &nbsp;·&nbsp; <a href="#scope">使用范围</a> &nbsp;·&nbsp; <a href="#license">许可协议</a>
</p>

---

TestmailPeek 是一个轻量级的 [Testmail.app](https://testmail.app) 第三方可视化邮件客户端，专注于邮件查询、安全阅读与实时收信体验，帮助开发者告别免费版仅能查看原始 JSON 的低效联调方式。

项目采用 **Vue 3 + Vite + TypeScript** 静态前端与 **Vercel Serverless Functions** 代理架构，优先基于 Testmail 官方 GraphQL API 提供按需字段裁剪、多维筛选与有界实时收信能力，无需额外数据库或环境变量，兼容 Vercel Hobby 免费套餐。

> [!IMPORTANT]
> 仓库不附带任何 Testmail 账号、API Key 或真实邮件数据。凭证仅在浏览器端由用户按需填写，并通过 POST 请求体经由 `/api/emails` 代理转发，禁止通过页面 URL 传递密钥。

<a id="features"></a>

## 📨 主要功能

| 模块 | 说明 |
| --- | --- |
| 邮箱地址管理 | 支持自定义与随机生成 Tag，自动拼接 `{namespace}.{tag}@inbox.testmail.app` 完整地址，支持一键复制与常用 Tag 本地收藏 |
| 搜索与筛选 | 优先通过 GraphQL `advanced_filters` / `advanced_sorts` 按 Tag（前缀或精确）、发件人、主题、正文与时间区间筛选排序，并辅以本地即时检索与快捷筛选 |
| 自动收信与等待 | 支持手动刷新、可配置自动轮询（标签页切入后台或触发 429 限流时自动暂停），以及面向指定 Tag 的限时 `livequery` 新邮件等待与桌面通知提醒 |
| 验证码识别 | 结合邮件主题与正文上下文自动提取常见 4–8 位验证码并抑制订单号、年份等误识别，顶部高亮展示并支持一键复制 |
| 安全邮件阅读 | 采用 `DOMPurify` 清洗配合 `sandbox` iframe 与严格 CSP 隔离渲染 HTML 邮件；默认拦截外部图片与追踪像素并允许按单封邮件主动加载 |
| 多视图与诊断 | 支持 HTML 预览（桌面 / `768px` / `375px` 视口与深色画布模拟）、纯文本、HTML 源码、链接提取、附件下载，以及 SPF / DKIM / SpamAssassin 报告与邮件头诊断 |
| 列表与状态 | 列表与详情按需分离加载并做内存缓存；支持分页、排序、骨架屏、本地已读／未读标识与批量已读；刷新时按邮件 ID 去重并保持阅读位置 |
| 凭证与导出 | 支持连接测试、密钥掩码切换、可选本地记住凭证与一键清空，明确区分鉴权失败、限流、网络异常与空收件箱；支持手动导出 `HTML`、`TXT`、`JSON` |

首次打开无凭证时可一键进入**内置演示模式**体验完整收信与调试界面；填写有效凭证并提交后自动切换至真实收件箱。主题偏好、常用 Tag、已读记录及用户主动勾选的凭证仅保存在当前浏览器本地。

<a id="interface"></a>

## 🎨 界面与主题

桌面端采用顶部统一分段式命令栏加双栏收件箱／悬浮阅读器布局，高频操作（连接校验、邮箱地址簿、等待新邮件、自动刷新与主题切换）集中在顶栏，并支持 `J` / `K` 切换邮件、`/` 聚焦搜索、`R` 刷新收件箱等键盘快捷键。移动端自动切换为可折叠凭证抽屉与列表／正文主从视图，确保窄屏下不发生溢出。

视觉采用精密金融工具风格，默认跟随系统浅色／深色模式，支持在浅色、深色与跟随系统之间无闪烁切换。浅色方案以冰蓝浅底 `#F6F9FC`、悬浮瓷白 `#FFFFFF`、蓝灰细线 `#E3E8EE` 搭配靛紫主色 `#635BFF`；配套深色方案以深海蓝底 `#0A1120`、悬浮深岩蓝 `#111A2E`、冷蓝细线 `#1E2C45` 搭配亮靛紫 `#7A73FF`。两套主题共用垂直建筑参考网格、斜切柔光渐变与等宽数字排版，并统一覆盖 Element Plus 按需组件变量，尊重“减少动态效果”系统设置。

<a id="deploy"></a>

## 🚀 部署到 Vercel

将仓库 Fork 或复制到自己的 GitHub 账号后直接导入 Vercel，或点击下方入口一键部署：

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FJettHayes%2FTestmailPeek)

框架选择 **Vite**，构建命令为 `npm run build`，输出目录为 `dist`，**无需配置任何环境变量**。Vercel 会依据 [vercel.json](vercel.json) 自动构建前端静态产物，并将 [api/emails.ts](api/emails.ts) 部署为 Node.js ESM Serverless Function（已配置 `maxDuration: 10` 以兼容 Hobby 免费版）。

<details>
<summary>⚙️ 接口代理与部署边界</summary>

- **Vercel Hobby 执行时限**：服务端默认上游超时控制在 8.5 秒内，`livequery` 单次等待封顶 8 秒并在前端分片续等，避免触发 10 秒函数中断。
- **Testmail 套餐兼容**：兼容 Free（100 封／月、1 天保留、1,000 次／小时请求上限）与 Essential（1–3 天保留）等套餐；重要测试邮件建议使用导出功能本地留存。
- **能力边界**：Testmail 官方不提供服务端删除邮件、云端已读同步与剩余收信额度查询，本项目不虚构这些能力；已读状态与常用 Tag 均采用轻量本地实现。

</details>

<a id="api"></a>

## 🔌 接口与安全

| 机制 | 实现方式 |
| --- | --- |
| GraphQL 优先代理 | [api/_testmail.ts](api/_testmail.ts) 通过 `POST https://api.testmail.app/api/graphql` 与 `Authorization: Bearer` 鉴权执行 `verify`、`list`、`detail`、`wait` 四类操作，列表响应自动剥离大体积 `html` 正文并透传 `hasHtml` 标识 |
| JSON API 自动降级 | 当 GraphQL 出现非鉴权、非限流类上游异常时，在剩余时间预算内自动回退至 `https://api.testmail.app/api/json`，保留分页游标推进、跨页排序与详情回查能力 |
| HTML 隔离渲染 | [sanitizeHtml.ts](src/utils/sanitizeHtml.ts) 使用 `DOMPurify` 移除脚本、表单与危险协议，并在 `sandbox` iframe 中注入严格 CSP；默认拦截外部图片与追踪像素，用户点击后再按单封邮件放行 |
| 凭证与错误防护 | [index.html](index.html) 与 [useCredentials.ts](src/composables/useCredentials.ts) 在启动阶段自动抹除地址栏中的 `apikey` 参数并告警；[testmailApi.ts](src/services/testmailApi.ts) 与服务端双重脱敏密钥，安全解析 Vercel 对象型错误（如 `FUNCTION_INVOCATION_FAILED`）与 `Retry-After` 限流响应 |

<a id="development"></a>

## 🛠️ 本地开发

使用 **Node.js 22+** 与 **npm**：

```bash
git clone https://github.com/JettHayes/TestmailPeek.git
cd TestmailPeek
npm install
npm run dev:mock
```

Mock 模式无需真实 API Key，启动后输入任意 Namespace 与 API Key 即可体验完整功能（API Key 填入 `invalid` 可模拟 401 鉴权失败，填入 `ratelimit` 可模拟 429 限流）。如需在本地联调真实 Testmail API，可运行 `npx vercel dev`。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务 |
| `npm run dev:mock` | 启动带本地 Mock API 中间件的开发服务 |
| `npm run build` | 执行双端类型检查与 Vite 生产构建 |
| `npm run typecheck` | 运行前端 `vue-tsc` 与服务端 `tsconfig.api.json` 检查 |
| `npm run lint` | 运行 ESLint 代码规范检查 |
| `npm run format` | 使用 Prettier 格式化代码 |
| `node --test tests/vercel-api-and-errors.test.mjs tests/fallback-sort.test.mjs tests/upstream-timeout.test.mjs` | 运行 API 与错误处理回归测试 |

Serverless 代理位于 [api/](api/)，开发态 Mock 位于 [mock/](mock/)，前端组件位于 [src/components/](src/components/)，业务逻辑与状态位于 [src/composables/](src/composables/)，API 与安全工具位于 [src/services/](src/services/) 和 [src/utils/](src/utils/)，主题变量与全局样式集中在 [tokens.css](src/styles/tokens.css) 与 [main.css](src/styles/main.css)，静态图标与文档头图分别存放于 [public/](public/) 与 [docs/](docs/)。

<a id="scope"></a>

## 📌 使用范围

本项目为独立开发的第三方可视化客户端，与 Testmail.app 官方无隶属、合作或背书关系。

使用 Testmail.app 接口及相关服务时，请遵守其服务条款、速率限制与使用规范。本仓库许可证不授予第三方商标、内容或托管服务的使用权，所引入的开源依赖仍适用各自的许可协议。

<a id="license"></a>

## 📄 许可协议

TestmailPeek © 2026 [JettHayes](https://github.com/JettHayes)。本项目采用 **[CC BY-NC-SA 4.0](LICENSE)**（署名-非商业性使用-相同方式共享 4.0 国际协议）；允许非商业使用、修改与分享，须遵守署名条件，公开分享衍生作品时须采用相同或兼容的许可证。

<p align="center"><a href="#top">↑ 回到顶部</a></p>
