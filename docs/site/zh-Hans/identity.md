---
title: "身份认证、仓库同步与 MCP 的环境配置"
description: "说明如何在独立环境验证 GitHub 身份认证、私有仓库同步和 MCP 连接，区分本地开发与生产环境的配置要求。"
---

重用现有的生产环境 GitHub App 和 Worker 绑定 `https://lingfern.com`。[`wrangler.jsonc`](../../../wrangler.jsonc) 列出了绑定和公共 App 标识符。[发布与恢复](../../../docs/release-runbook.md) 定义了授权和 [真实提供者检查](../../../docs/release-runbook.md#acceptance-boundaries)。为每个部署单独记录结果。

## 本地开发 {#local-development}

本地学习无需远程凭证。

对于使用本地身份状态的预览，对模拟数据库应用当前的迁移：

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

启动 [本地预览或开发服务器](../../../docs/development.md#local-preview)。使用临时浏览器档案进行 API 测试，检查保存数据时保持相同的前端源地址。

本地真实登录需要一个单独授权的GitHub App开发。其回调地址为 `http://127.0.0.1:8787/api/auth/callback`，安装返回值为 `/api/auth/setup`。对于已授权的真实提供者验证，请选择一个专用的私有仓库，并授予元数据读取、内容读取/写入以及令牌过期权限。将邮件、管理、工作流、仓库创建和删除权限从应用中移除。

将授权的开发变量值放入忽略的 `.dev.vars.local` 中。确保服务器值不会出现在 Git、聊天记录、`VITE_*`、截图和备份中。

| 变量/绑定 | 目的 |
|---|---|
| `GITHUB_CLIENT_ID` | 公共应用客户端标识符 |
| `GITHUB_CLIENT_SECRET` | 服务器端代码/令牌操作 |
| `GITHUB_WEBHOOK_SECRET` | 原始体 Webhook 验证 |
| `TOKEN_ENCRYPTION_KEY` | 稳定生成 32 个随机字节，使用标准 Base64 编码用于 GitHub 令牌 |
| `SHARE_ENCRYPTION_KEY` | 一个不同的稳定 32 字节 Base64 密钥，用于临时共享、代理请求和回复 |
| `GITHUB_APP_SLUG` | 可选的已验证公共 App slug；否则使用安装设置 |
| `SYNC_ENABLED` | 必须提供 `true` 以及同步可用性的必需身份绑定/密钥 |

## 生产环境维护 {#production-maintenance}

资源、域、凭证及迁移变更需要明确审批。检查受影响的配置并保留生产环境 ID。将密钥存储在 Worker 中，且与源代码导出和前端资产分离。密令命令可以上传或部署 Worker 版本，因此请遵循已批准的生产流程。

令牌和共享密钥必须保持不同且稳定。丢失令牌密钥将导致上游令牌无法读取；共享密钥轮换将使现有快照和待处理代理数据包无法读取。应在经过审查的轮换/恢复计划下撤销或过期受影响的授权。服务器管理的加密并非端到端加密；代码回滚无法恢复密钥或D1数据。

| 端点 | 目的 |
|---|---|
| `/api/auth/callback` | GitHub 授权回调 |
| `/api/auth/setup` | 已验证账号/安装/仓库配置 |
| `/api/auth/webhook` | GitHub Webhook 签名 |
| `/mcp` | 可流式传输的 HTTP MCP 用于共享快照、目录工具和代理任务 |
| `GET /api/ai/agents?discover=1` | 此浏览器和标签页的配对可用性及活跃客户端。已登录的会话还可以发现授权的 OAuth 客户端。 |
| `POST /api/ai/agents/pair` | 发放一次性票据，由目标客户端兑换，或断开配对客户端 |
| `POST /api/ai/agents/pair/{connectionId}` | 使用浏览器Cookie和标签组发送、轮询、确认或取消配对作业 |
| `POST /api/ai/agents/{connectionId}` | 使用网站会话和CSRF令牌管理OAuth客户端作业 |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | 提供商授权、恢复、令牌和客户端注册 |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth 发现 |

Webhook 需要可访问的授权 HTTPS 和 SSL 验证。请选择 `repository` 事件；GitHub 还提供 `github_app_authorization`、`installation` 和 `installation_repositories`。本地主机（localhost）无法接收交付；请勿添加访问隧道。

## 写作中的 MCP 连接 {#writing-mcp-connections}

同样的连接机制也可以用于写作、构建知识结构、辅助创作过程，以及进行阅读或听力评估。网站配对功能、通过OAuth授权访问共享练习功能，以及外部工具的访问权限，都拥有独立的权限设置。有关具体的设置方法，请参考[客户端指南](../../../docs/mcp-clients.md)。

对于 [外部代理模型](../../../docs/mcp-clients.md#answer-website-tasks)，在启用站点之前，请对配置的 `AUTH_DB` 应用 [OAuth 代理](../../../worker/migrations/0009_mcp_agents.sql) 和 [网站配对](../../../worker/migrations/0010_agent_pairs.sql) 迁移，并将稳定的 `SHARE_ENCRYPTION_KEY` 设置为最新版本。保持 `/api/*` 和 `/mcp` 通过 Worker 路由，保留同源 Cookie 和头信息，并绕过缓存。网站和代理连接到已部署的源服务器。学习者无需本地中继。仅支持静态内容的主机无法运行这些端点。

网站通过 `/api/ai/agents/pair` 发出一次性邀请。存在一个 MCP URL，即 `/mcp`。配对凭证只能使用 `agent_next` 和 `agent_reply`。Worker 会匹配其预留前缀，并验证存储的摘要和租约，不会回退到账户权限检查。 OAuth 客户端使用现有的受保护资源和范围，包括 `mcp:read` 和 `contexts:read`。两个路由均无需配置 outbound 允许列表条目。本地预览模式可以创建自己的独立配对表以及一个临时的加密密钥。重启预览后重新开始会话。在公共部署中绝不要启用 `LOCAL_AUTH`。

将 `WRITING_MCP_ENDPOINTS` 设置为写作、结构树、成长艺术作品和练习评分功能的 outbound 连接所信任的 HTTPS 终端 URL 列表，使用完整 URL（包括路径），与 **MCP 服务器 → 外部工具** 或写作扩展程序中输入的完全一致。省略查询参数、片段、凭证和显式端口。空的允许列表将禁用外出适配器。用户在自己的连接控制中输入任意承载令牌。[终端用户设置](../../../docs/writing.md#imported-extensions)

本地测试时，请使用 `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp`，并将可信的公共服务 URL 替换进去。切勿在命令行中传递凭证。代理会精确检查 URL 并拒绝重定向。保持仅公开访问的获取路由以及同源 CSP。无法连接到学习者的回环或启动本地可执行文件。一个 stdio 服务需要一个独立管理且已认证的 Streamable HTTP 代理。切勿暴露通用 shell、文件系统或开放的转发代理。

模型和工具请求使用独立的同源路由。仅批准的工具请求可以携带其服务器的短期承载令牌。Worker必须看到所选提供商的密钥，以构建上行认证。将请求体和授权头从日志、缓存和分析中排除。代理路径使用已认证的网站会话、CSRF保护以及单独的OAuth授权码。它在取消、确认或过期清理前，会加密存储作业数据。两条路径不交换凭据。

## 相关路径变更后的验证 {#verification-when-these-paths-change}

使用 `npm run test:sync` 和 `npm run test:mcp` 配合独立的合成身份。单独记录任何授权的真实提供商证据。[接受边界](../../../docs/release-runbook.md#acceptance-boundaries)

允许五分钟进行可选的加速过期测试（`npm run test:mcp -- --check-share-expiry`）。[MCP 和生命周期检查](../../../tests/mcp-worker.mjs)
