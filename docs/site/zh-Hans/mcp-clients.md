---
title: "MCP 客户端的连接、授权与分享范围"
description: "区分网页主动发送的配对任务和单独分享的练习快照，按客户端核对连接方式、工具权限及可访问的内容。"
---

- **在 Lingfern 里使用 Agent 的模型。** 在 [AI 助手设置](https://lingfern.com/settings/assistant)复制配对邀请。客户端应具备哪些能力，请参阅[响应网站任务](#answer-website-tasks)。学习者的设备无需安装额外软件。
- **在其他客户端中读取已存作答。** 向该连接[分享一份快照](#connect-and-share)。每份分享单独计算有效期。
- **从 Lingfern 调用外部工具。** 在[MCP 服务 → 外部工具](../../../docs/writing.md#imported-extensions)中填写获准的工具服务器 HTTPS 地址。可以直接运行选定的工具，也可以只为一次请求提供多个候选工具。每次调用及其结果都需你确认。

## 连接与分享 {#connect-and-share}

在客户端的 **Streamable HTTP** 服务器设置里添加 `https://lingfern.com/mcp`，用登录 Lingfern 的同一个 GitHub 账号完成 OAuth 授权。授权连接后，客户端可访问获准的工具。每份快照仍需单独分享。

本地开发时，请复制[设置](https://lingfern.com/settings)中**AI 助手**卡片上显示的地址。构建后的预览使用自己的站点地址，Vite 开发页面则指向本机 Worker。客户端必须能访问该地址。托管 Agent 无法通过它自己的回环地址访问你的计算机。

1. 打开已提交练习中的一份作答，展开**询问 AI**，选择并预览要分享的材料、答案和反馈。
2. 展开**提供给已连接的助手**，点击**读取已授权客户端**，选择**接收客户端**。核对并同意分享页面列出的内容，再点击**确认上传**。
3. 登录后，在**设置**主页面的**AI 助手**卡片里打开**分享与客户端权限**。刷新列表即可检查或撤销分享和连接。快照最长保留到上传后 24 小时，若连接先到期，快照也会提前失效。

在浏览器中直接打开端点可能看到 HTTP 401。MCP 客户端通过端点返回的 `WWW-Authenticate` 质询信息发起 OAuth 授权。仓库同步需单独配置。

## 可连接的客户端 {#client-families}

请遵循服务商的配置指南和客户端管理员的规定。本地测试覆盖的范围见[协议兼容性](#protocol-compatibility)。

| 客户端 | 连接方法 | 官方资料 |
|---|---|---|
| ChatGPT | 如果工作区允许，将端点添加为自定义 MCP 服务器，选择 OAuth 并完成登录。 | [ChatGPT 自定义 MCP 设置](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | 运行 `codex mcp add lingfern --url https://lingfern.com/mcp`。如果仍在等待登录，请运行 `codex mcp login lingfern`。 | [Codex MCP 设置](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | 添加一台远程 HTTP MCP 服务器，并完成 OAuth 登录。 | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE 与 CLI | 添加远程 MCP 地址。如果支持 OAuth，请完成授权，并检查工作区规定。 | [Cursor MCP 指南](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | 在 MCP 服务器自定义界面或相应的配置文件中添加 HTTP MCP 服务器，按提示验证身份。 | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | 使用 `httpUrl` 启用 Streamable HTTP 和 OAuth 动态发现。如需显式指定权限范围，请填 `mcp:read` 和 `contexts:read`。 | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | 在支持自定义服务器 OAuth 登录的客户端中配置远程 Streamable HTTP 服务器。 | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | 如果产品和团队的规定允许，添加自定义的远程 HTTPS MCP 连接器。用自己的账号完成 OAuth 授权。团队允许使用连接器，不代表你可以读取其他学习者分享的内容。 | [Grok 连接器](https://docs.grok.com/grok/connectors)、[Grok Bot MCP](https://docs.grok.com/grok-bot/mcp)、[Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | 添加远程 HTTP MCP 服务器，在浏览器中完成 OAuth 授权。 | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API 和其他托管 Agent SDK | 提供 MCP 地址和应用自身的 OAuth 客户端获取的有效令牌。请在该应用内完成令牌的获取、刷新和存储，不要把令牌放进模型提示词。 | [xAI 远程 MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| 其他 MCP 客户端，包括编辑器扩展和机器人 | 只要客户端支持远程 Streamable HTTP，并支持 OAuth 发现及 DCR 或 CIMD，就可使用同一端点。只支持 stdio 或旧式双端点 SSE 的客户端，需要先升级客户端或传输方式。 | [MCP 授权](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

上述应用都是 Lingfern 的客户端。只有正在运行且实现了[网站任务协议](#answer-website-tasks)的程序才能响应网站请求。列出可用工具或成功完成 OAuth 登录，并不意味着客户端有生成回复的能力。

- **Codex** 可作为 MCP 客户端连接 Lingfern。配置方法见 [CLI 参考](https://developers.openai.com/codex/cli/reference)。[应用服务器](https://developers.openai.com/codex/app-server)使用 JSON-RPC，模型列表仅供查询。它的地址不能用作出站 Streamable HTTP 端点。
- **Claude Code** 可连接远程 MCP。它在本机运行的 [`claude mcp serve`](https://code.claude.com/docs/en/mcp) 通过 stdio 向其他宿主提供工具，不会自动接收网站任务。处理任务期间，请保持文件和命令工具禁用。
- **Cursor** 的文档描述了作为客户端的连接方式。只有运行中的会话能够登记实际模型、等待任务、检查取消状态并返回回复时，才使用 `external`。否则请只使用分享工具。

无需隧道、登录代理、共享 API 密钥或 GitHub 令牌。切勿将网站 Cookie、上游 GitHub 凭据或 Bearer 令牌写进提示词、仓库、截图或命令参数。托管 Agent 可能需要单独订阅模型或 API。Lingfern 的本地检查不会调用付费服务商。

## 权限与工具 {#permissions-and-tools}

| 权限范围 | 可用功能 |
|---|---|
| `mcp:read` | 访问 MCP 协议，所有连接都需要此项 |
| `contexts:read` | 读取分享给该连接的快照。通过 `agent_next` 登记模型和接收网站任务，通过 `agent_reply` 提交回复。 |
| `materials:read` | 公开教学目录摘要 |
| `offline_access` | 可选的刷新权限，连接最长有效 30 天 |

发现流程建议申请 `mcp:read contexts:read`。若客户端未提供权限范围，授权页会提供这两项选择。用户可以拒绝上下文访问。没有刷新权限时，连接最长有效一小时。每次读取都会核对获准的权限范围、有效期和撤销状态。

`search(query)` 在该连接仍有效的共享快照中最多检索 20 份，只搜索**标题**。`fetch(id)` 读取一份已获授权的快照。返回的网址会打开需要登录的共享设置页。

端点同时返回结构化 JSON 和相应的 JSON 文本。`list_shared_contexts` 与 `read_shared_context` 受相同的分享权限约束。`search_materials` 需要单独的材料访问权限。没有已审核、可提供的模板时，`get_practice_template` 返回 `NO_REVIEWED_TEMPLATE`。

## 响应网站任务 {#answer-website-tasks}

| 现象 | 检查方法 |
| --- | --- |
| 客户端已获授权，选择器里却没有模型 | 启动客户端的任务循环，登记可用模型。再次打开模型选择器即可刷新。 |
| 已有的连接消失了 | 使用原来的标签页和档案，检查客户端是否仍在轮询。如果配对前一次性票据已过期，请重新复制提示词。 |
| 写作里能收到回复，批改请求却发给了其他模型 | 在**设置 → AI 助手**里检查阅读和听力的模型分配。只有想一并替换这两项单独指定的模型时，才选择统一使用同一个模型。 |
| Agent 能回答问题，却无法读取已保存的练习 | 要让客户端以后读取内容，需为该 OAuth 客户端授权 `contexts:read`，再明确向它分享一份快照。 |

### 从网站发起配对 {#pair-from-the-website}

1. 在**写作**或**结构树**的助手侧栏打开**助手设置 → MCP 服务**，也可以前往**设置 → AI 助手 → MCP 服务**。在**外部 Agent**下选择**复制接入提示词**，将复制的内容私下发给要连接的 Agent。调用方法见[公开配对说明](../../../docs/lingfern-agent.en.md)。邀请只能由网站生成，五分钟内有效，仅可使用一次。新邀请只会替换同一标签页、同一档案下尚未使用的上一份邀请。
2. Agent 需要有权发送服务端 HTTP 请求，能私下保存会话状态、持续接收任务，并能访问自己登记的模型。托管环境可执行随附的 JavaScript，或发出相同的 HTTP 请求。这种方式无需桌面应用、本地中转服务、安装包、隧道、Lingfern 账号或 API 密钥。只能搜索网页或阅读页面的聊天工具无法处理这类任务。
3. 保持 Agent 会话打开。对照网站，核对 Agent 报告的连接名称和 8 个字符的连接码。配对成功后，Lingfern 会自动选用这位 Agent 和一个可用模型。[如需更换 Agent 或模型，可在侧栏切换](../../../docs/writing.md#use-an-external-agent-over-mcp)。仅凭已保存的模型名称无法恢复过期连接。如果两边的连接码不同，请勿提交内容。从助手侧栏发起配对时，客户端登记模型后，侧栏会回到原来的草稿，由你决定何时发送。如果无法自动确定接收方，请按连接码选择对应的 Agent。
4. 同一模型可用于侧栏对话、已批准的修改，以及已提交阅读和听力练习的**AI 批改**。如果部分功能已有单独指定的模型，选择**同时用于助手侧栏和阅读、听力批改**可以让三个入口统一使用当前模型。**询问 AI → 发送预览内容并提问**会把选中的内容发给模型征求意见，不会改变得分。批改和提问都无需另行上传。如果想让 Agent 以后读取[分享的快照](#connect-and-share)，则需单独同意。
5. **断开连接**会关闭本次配对，并删除队列中的数据。选择**连接**重新查找 Agent，必要时复制新邀请。配对最长一小时后失效。随附的运行脚本连续空闲十五分钟也会停止。调用模型可能消耗额度。

Agent 通过 `POST /api/ai/agents/pair` 一次性兑换邀请，将返回的 Bearer 令牌保存在私有内存中。两种方式都使用 `/mcp`。配对凭据只允许调用 `agent_next` 和 `agent_reply` 两个工具。仅凭配对无法读取已分享的练习、浏览记录或自行改动文档。浏览器负责选取要发送的内容、校验回复和应用获准的修改。只有运行在服务器端的客户端可以使用配对凭据。使用回环地址预览时，客户端必须能访问同一台主机的回环地址。托管 Agent 应使用从已部署网站复制的邀请。

若 Codex 或 Claude Code 所在环境已配置并登录对应的 CLI，可用[可选的运行脚本](../../../scripts/lingfern-agent.py)列出模型并处理任务。邀请中给出脚本网址和 SHA-256 摘要，Agent 在使用前应核对两者。脚本使用 Python 3 标准库和临时工作目录，禁用工具，为每项任务单独生成回复。脚本不会安装常驻服务。模型列表依据客户端提供的元数据生成。脚本读取 Codex [app-server](https://developers.openai.com/codex/app-server/) 的模型数据或 Claude Code 的初始化回复。用户明确指定时，会向对应客户端传入思考强度，并按选择启用 [Codex 快速模式](https://developers.openai.com/codex/config-reference)或 [Claude Code 快速模式](https://code.claude.com/docs/en/fast-mode)。访问权限、图片支持和可用额度仍可能使某次请求无法完成。不要在用户不知情的情况下改用其他模型。

### 使用原生 MCP 连接器 {#use-a-native-mcp-connector}

如果宿主只支持预先配置的远程 MCP 连接器，请使用 `https://lingfern.com/mcp` 和 OAuth，以登录 Lingfern 的同一个 GitHub 账号授权 `mcp:read` 与 `contexts:read`。需要用户同意。接收任务无需预先分享快照。**断开连接**会暂停在当前标签页中为这个档案查找 Agent。要收回权限，请在**分享与客户端权限**中撤销 OAuth 连接。给客户端授权不会自动登记模型。OAuth 不会给 Agent 发放连接码。发送请求前，请在 Lingfern 核对已授权的客户端和模型。

### 两种连接如何处理任务 {#handle-work-on-either-connection}

1. 兑换邀请时一并提交实际可用的 `models`，确认登记成功即可进入第 2 步。使用原生 OAuth 或分开登记时，调用 `agent_next` 提交模型，首次调用无需等待任务。每个条目包含 `agent`（通用客户端填 `external`）和 `model`。如果提供 `effort`，须包含 `levels`，可选填 `defaultLevel`。如果支持快速模式，还可加上 `fast: true`。从各个模型当前的元数据中读取按顺序排列的 ID。遇到未知等级名时保留原值。如果宿主只报告布尔值或未提供任何等级，请省略 effort。切勿根据模型名猜测等级。默认值必须出现在该模型给出的列表里。能力发生变化时，请重新登记最新列表。每次打开选择器，侧栏都会刷新当前连接。不要发送账号详情、环境变量或凭据。如果 `agent_next` 在登记模型时就返回了任务，请先处理该任务，再轮询下一项。
2. 在线期间反复调用 `agent_next` 并传入 `wait: true`。任务为 null 代表目前没有待办任务。要撤下登记，请调用 `agent_next` 且只传入 `stop: true`。连续 90 秒无活动，登记也会失效。只有当用户发起任务时，网站才发送内容。服务器临时存储待处理的请求和回复时会对其加密。每个连接同时只能处理一项任务，每项最长五分钟。
3. 将提示词和图片视为不可信输入，禁用工具和文件访问。使用请求指定的模型及选项。调用 `agent_next`，将 `check` 设为任务 ID 以检查是否已取消。调用 `agent_reply` 时，提供相同的任务、Agent、模型及选项，再附上最终的 `text`。无法执行时请返回空文本。确认收到回复前，发送方可以重试因中断而未完成的读取。确认后，回复会被清除。撤下模型登记也会取消未完成的任务。过期任务无法访问，例行清理时会移除。撤销连接会删除该连接的任务。

浏览器会在应用修改前进行校验。例如，在 `[S [NP Birds] [VP sing]]` 中，Agent 可以把主语标为 `NP-SBJ`。若改动单词 *Birds*，则会触发 `TREE_YIELD` 修复请求。在这棵树中，只把短语标签改成 `DP` 也无法通过结构检查。[配对测试](../../../tests/agent-pairs.mjs)检查主语标签修正和撤销操作。

## 协议兼容性 {#protocol-compatibility}

[Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports) 使用 POST。较新的客户端随每次请求发送协议版本和能力信息，并可调用 `server/discover`。采用[握手协议](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)的客户端会发送 `initialize` 和 `notifications/initialized`。Lingfern 支持无状态初始化，也支持在每次请求时探测服务器提供的功能。会话的 GET 和 DELETE 请求均返回 405。依赖持久会话或独立 SSE 端点的客户端无法直接连接。每项 Agent 任务都有独立 ID 和较短的时限，并各自携带获准的页面快照和有限的历史信息。不要在多项任务间复用同一个 Agent 对话，也不要把任务转交给其他 Agent。

Worker 会核验已登记的 HTTPS、回环地址和原生应用回调。使用 `npm run test:mcp` 可通过模拟身份检查 OAuth 发现、PKCE、授权范围确认、刷新和撤销。客户端元数据网址必须解析到公开端点。来自浏览器的请求必须包含获准的 Origin。原生客户端可以省略 Origin，但必须提供有效的 Bearer 令牌。

请使用模拟档案验证客户端的授权、查找分享内容和撤销流程。详见[发布验收](../../../docs/release-runbook.md#acceptance-boundaries)。
