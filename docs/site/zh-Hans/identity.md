---
title: "身份认证、仓库同步与 MCP 的环境配置"
description: "说明如何在独立环境验证 GitHub 身份认证、私有仓库同步和 MCP 连接，区分本地开发与生产环境的配置要求。"
---

`https://lingfern.com` 沿用现有的生产 GitHub App 和 Worker 绑定。[`wrangler.jsonc`](../../../wrangler.jsonc) 列出各项绑定和 App 的公开标识。[发布与恢复](../../../docs/release-runbook.md)说明授权要求和[真实服务验收范围](../../../docs/release-runbook.md#acceptance-boundaries)。每次部署的结果单独记录。

## 本地开发 {#local-development}

本地学习无需远程凭证。

若要在预览中使用本地身份验证数据，请将现有迁移应用到模拟数据库。

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

启动[本地预览或开发服务器](../../../docs/development.md#local-preview)。用一次性浏览器配置测试 API。核对已保存的数据时，前端的协议、主机名和端口须与保存时一致。

在本地使用 GitHub 登录，需要单独获批的开发用 GitHub App。回调地址为 `http://127.0.0.1:8787/api/auth/callback`，安装完成后的返回路径为 `/api/auth/setup`。获准验证真实服务时，使用专用私有仓库，只授予 Metadata 读取权限和 Contents 读写权限，并启用令牌过期。不要授予邮箱、管理、工作流、创建仓库或删除仓库的权限。

将获准的开发环境配置写入 Git 忽略的 `.dev.vars.local`。不要将服务器凭据放入 Git、聊天、`VITE_*` 变量、截图或备份。

| 变量/绑定 | 目的 |
|---|---|
| `GITHUB_CLIENT_ID` | GitHub App 的公开客户端 ID |
| `GITHUB_CLIENT_SECRET` | 在服务器端交换授权码、处理令牌 |
| `GITHUB_WEBHOOK_SECRET` | 根据原始请求正文验证 Webhook 签名 |
| `TOKEN_ENCRYPTION_KEY` | 用于 GitHub 令牌的固定密钥。将 32 个随机字节按标准 Base64 编码 |
| `SHARE_ENCRYPTION_KEY` | 用于临时分享、Agent 请求和回复的另一把固定密钥。将另外 32 个随机字节按标准 Base64 编码 |
| `GITHUB_APP_SLUG` | 可选的 GitHub App 公开短名称（slug），须经过验证。未设置时使用安装设置 |
| `SYNC_ENABLED` | 设为 `true`，并配齐身份验证所需的绑定和密钥，才能启用同步 |

## 生产环境维护 {#production-maintenance}

变更资源、域名、凭据或数据库迁移前，须就具体操作取得授权。核对相关配置，保留生产环境的资源 ID。密钥只保存在 Worker 端，不能写入源码导出包或前端资源。设置密钥的命令可能上传或部署 Worker，须遵循获批的生产操作流程。

两把密钥须彼此独立且保持稳定。丢失令牌密钥后，已保存的 GitHub 令牌将无法解密。更换分享密钥后，现有快照和待处理的 Agent 任务数据将无法解密。按审核过的恢复方案撤销相关授权或让其过期。服务端管理密钥，可以解密数据。这里不提供端到端加密。回滚代码无法恢复密钥或 D1 数据。

| 端点 | 目的 |
|---|---|
| `/api/auth/callback` | GitHub 授权回调 |
| `GET /api/auth/setup` | 核对账户和 GitHub App 的安装授权范围，然后返回设置 |
| `POST /api/sync/inspect` | 确认所选仓库为私有仓库，核验访问权限、仓库内容和已有的档案标记 |
| `POST /api/sync/bind` | 确认后再次核验仓库，若缺少 `profile.json` 则创建该文件，再保存绑定关系 |
| `/api/auth/webhook` | 接收带签名的 GitHub Webhook |
| `/mcp` | 通过 Streamable HTTP 提供共享快照、目录工具和 Agent 任务 |
| `GET /api/ai/agents?discover=1` | 查询当前浏览器和标签页组的配对可用性及活跃客户端。登录后还可查询已授权的 OAuth 客户端 |
| `POST /api/ai/agents/pair` | 签发一次性票据、由目标客户端兑换票据，或断开已配对的客户端 |
| `POST /api/ai/agents/pair/{connectionId}` | 使用浏览器 Cookie 和标签页组发送、轮询、确认接收或取消配对任务 |
| `POST /api/ai/agents/{connectionId}` | 使用网站登录会话和 CSRF 令牌管理 OAuth 客户端任务 |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | 发起授权、登录后继续授权、签发令牌和注册客户端 |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth 发现 |

Webhook 须使用已获批准且 GitHub 能访问的 HTTPS 地址，并启用 SSL 验证。勾选 `repository` 事件。GitHub 还会发送 `github_app_authorization`、`installation` 和 `installation_repositories`。GitHub 无法直接向 localhost 推送事件。不要为此开通访问隧道。

## 写作中的 MCP 连接 {#writing-mcp-connections}

写作、结构树、成长作品创作和阅读或听力评分可以使用同一个连接。网站配对、通过 OAuth 读取已分享的练习、调用外部工具分别授权。具体设置见[客户端指南](../../../docs/mcp-clients.md)。

启用[外部 Agent 模型](../../../docs/mcp-clients.md#answer-website-tasks)前，经授权向配置的 `AUTH_DB` 应用 [OAuth Agent](../../../worker/migrations/0009_mcp_agents.sql) 和[网站配对](../../../worker/migrations/0010_agent_pairs.sql)迁移，设置上文的固定 `SHARE_ENCRYPTION_KEY`。让 Worker 处理 `/api/*` 和 `/mcp`，保留同源 Cookie 与请求头，并绕过缓存。网站和 Agent 连接同一部署地址，学习者无需本地中转。纯静态托管无法运行这些接口。

网站通过 `/api/ai/agents/pair` 签发一次性邀请。客户端统一连接 `/mcp`。配对令牌只允许调用 `agent_next` 和 `agent_reply`。Worker 检查专用前缀、已存摘要和有效期，验证失败时不会改用账户权限。OAuth 使用受保护资源及 `mcp:read`、`contexts:read` 权限范围。这两种方式均无需加入外部工具允许列表。仅限本机的预览可创建独立配对表和临时密钥。预览重启后须重新建立会话。公开部署严禁启用 `LOCAL_AUTH`。

在 `WRITING_MCP_ENDPOINTS` 中填写允许写作、结构树、成长作品和练习评分调用的 HTTPS 地址，多个地址用逗号隔开。完整地址和路径须与**MCP 服务 → 外部工具**或写作扩展中的设置完全一致。不要包含查询参数、片段、登录凭据或显式端口。留空会禁用外部工具。需要令牌时，由用户在自己的连接设置里填写。[用户设置](../../../docs/writing.md#imported-extensions)

本地测试时，把 `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` 中的示例地址换成可信服务的公网地址。不要通过命令行传递凭据。代理只接受完全匹配的地址，并拒绝重定向。保留仅允许访问公网的请求路由和同源 CSP。代理无法访问学习者本机的回环地址，也不能启动本地程序。接入 stdio 服务需要单独管理且经过身份验证的 Streamable HTTP 桥接服务。切勿开放通用命令行、文件系统访问或任意转发代理。

模型与工具分别使用同源的独立路由。Worker 用所选服务商的密钥验证模型请求。工具的短期令牌只发给获准的对应服务器。请求正文和授权头不得写入日志、缓存或分析系统。网站配对通过浏览器 Cookie 和标签页组识别任务。OAuth 任务要求网站登录会话、CSRF 防护和单独的客户端授权。两种方式不共用凭据。任务数据加密保存，取消、确认接收或过期清理后移除。

## 相关路径变更后的验证 {#verification-when-these-paths-change}

使用隔离的合成身份运行 `npm run test:sync` 和 `npm run test:mcp`。另行记录获准开展的真实服务验证结果。参见[验收范围](../../../docs/release-runbook.md#acceptance-boundaries)。

可选测试 `npm run test:mcp -- --check-share-expiry` 将一份合成快照的有效期缩短至 5 分钟。另需预留环境准备和其余 [MCP 与分享生命周期检查](../../../tests/mcp-worker.mjs)的时间。
