---
title: "Lingfern 本地开发与构建检查"
description: "面向开发者说明本地预览的启动方式、构建产物的验证步骤，以及排查站点加载与文档转换问题的方法。"
---

## 本地预览 {#local-preview}

请按照[安装命令](../../../README.md#readme-development)来安装已构建的[今日](http://127.0.0.1:8787/today)。使用[`.nvmrc`](../../../.nvmrc)中的Node.js，在仓库的根目录下执行这些命令。建议使用合成化配置文件。

对于实时编辑，可在第二个终端中运行 `npm run dev`。Vite 会将 API、MCP 和 OAuth 请求代理到位于 `127.0.0.1:8787` 的 Worker。每个端口拥有独立的浏览器存储。若需与 Playwright 一起编辑，请使用 `npm run dev -- --port 5197 --strictPort`，以便固定服务器可以使用 5173。

在默认的本地预览中，对 `/api/session` 的请求返回 HTTP 503 及 `AUTH_NOT_CONFIGURED`。[工作进程检查](../../../scripts/check-worker.mjs) 验证了此响应。本地档案、今日和关于页面仍正常工作。使用 `npm run test:mcp` 用于独立客户端及配对流程。

## 检查项目 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[选择](../../../scripts/local-check.mjs) 使用了未提交的路径。使用 `--full` 包含已提交的工作，使用 `--browser` 用于交互覆盖率，使用 `--serial` 限制 Vitest 和 Playwright 每个任务仅使用一个工作进程。Node 的内置测试运行器保留其自身的并发设置。完整的本地检查会运行语法检查、便携式测试、源文件导出验证、构建、资源检查、部署预演以及独立的Worker。它不会发布构建版本。

| 独立检查 | 何时使用 |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | 安装依赖之前或对工作流本身进行更改前的文档 |
| `npm run test:source-evidence` | 使用保留原始文件的外部公共检出版本进行源码准备 |
| `npm run test:worker -- --isolated` | 使用内置版本启动一个临时的本地 Worker，检查公共和私有路由，并验证资源 ZIP 文件，无需使用预览端口。 |
| `npm run test:worker` · `npm run test:first-screen` | 对比 8787 的运行预览与 `dist`，并在新鲜的 Chrome 环境中测量所有 14 语言环境的今日数据。 |
| `npm run test:sync` · `npm run test:mcp` | 练习本地 Worker、临时 D1 数据库以及模拟提供者。将 `-- --check-share-expiry` 添加到 MCP 测试中以检查过期情况。 |
| `npm run worker:types -- --check` | 在 Worker 配置或 Wrangler 修改之后 |
| `npm run test:e2e -- tests/browser/writing` | 写作与当前构建版本相反。保留 5173 用于测试固定件 |
| `npm run test:offline` · `npm run test:update` | 离线固定数据和更新恢复。要比较早期版本，请使用 `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

完整的本地浏览器套件需要 Chrome 和 Playwright WebKit 引擎。使用 `npx playwright install webkit` 安装后者。构建后再运行 `npm run test:e2e`。该套件可以复用 8787 上运行的预览和 5173 上的 **测试数据** 服务器。5173 上的常规 Vite 服务器提供不同的数据。在测试期间保持构建的稳定性。单独运行 `npm run test:offline`，并确保端口 8788 空闲。

使用 `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` 配合一个包含共享模型和 MCP 设置的独立构建版本。这将激活可丢弃浏览器档案中的真实服务工作程序更新，检查加密密钥、全局和阅读模型选择以及 MCP 端点的离线状态，然后将恢复的密钥与合成响应进行比对。

### 生产环境的构建文件 {#production-bundles}

运行 `npm run build` 再运行 `npm run check:dist`。[资产检查](../../../scripts/check-dist.mjs) 会验证服务工作线程和公共文件。默认的 JavaScript 文件大小限制为 500,000 字节，位于 `dist/assets` 中，包括模块工作线程。图表布局、分析器和Graphviz部分的大小限制分别为 600,000, 680,000 和 850,000 字节。[Chunk组](../../../scripts/build-chunks.ts) 将特征数据和编辑器代码延迟加载。[引擎拆分](../../../scripts/bundle-modules.ts) 处理预先捆绑的ESM依赖项。在更改这些依赖项后，进行单词编辑、PDF导入及离线恢复测试，针对构建的预览版本进行验证。

### 指南与“关于”页面 {#guides-and-about}

[英文指南](../../../README.md)与13翻译后的指南在`docs/README.*.md`部分中共享了相同的锚点及公共目的地信息。简体中文指南在文件名中使用 `zh-CN`，在 [界面字符串](../../../src/locales/zh-Hans/messages.json) 中使用 `zh-Hans`。将控件名称与每个本地化版本对应。运行 `npm run check:repo` 来检查链接、命令和标签。

[关于](../../../src/app/About.tsx) 在每个语言环境均显示相同的 [英文版本](../../../src/app/aboutCopy.ts)。返回链接和[元数据](../../../src/shared/seo.ts) 会遵循界面语言。请一并查阅[致谢目录](../../../content/about-credits.json)和源文件说明。对关于页面、其致谢内容、服务通知或某语言环境的 `seo.json` 修改，会影响生成的网站。生成后，请运行 `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` 和 `npm run test:e2e -- tests/browser/about`。包含 [离线检查](../../../tests/offline/about.spec.ts) 以验证本地许可链接。

[间接包索引](../../../content/about-packages.json) 来自浏览器构建的源映射以及贡献代码给服务工作者和服务器的模块输入。构建后运行 `node scripts/about-packages.mjs` 以对比索引。当依赖项发生变化时，运行 `node scripts/about-packages.mjs --write`，查看差异并重新构建。 [审计脚本](../../../scripts/about-packages.mjs) 为同一包的捆绑副本保留了独立的说明。请使用组件说明分别查看嵌入的 WebAssembly、字体、数据和图标。

### 维护文档站点 {#documentation-site}

公开文章清单保存在 `docs/site/catalogue.json` 中。为每种语言在 `docs/site/<locale>` 下添加 Markdown 教程，在文件开头的元数据中填写 `title` 和 `description`。各语言使用一致、稳定的文章路径和章节 ID，例如 `{#check}`。`public/docs-media` 中的截图请使用模拟数据。私人记录、历史笔记和限制公开的资料不列入清单。

修改参考资料时，请同步更新原文和译文。核对链接、代码和示例后，再更新源文件的 SHA-256 摘要 `digest` 和日期 `updated`。运行 `npm run build` 和 `npm run test:worker -- --isolated`。访问 `/docs`，分别检查跟随浏览器和手动选语言。关闭 JavaScript 后确认仍可打开文章，再测试刷新后的章节链接。

### 助手请求 {#assistant-requests}

写作、结构树、配套创建和练习评分共享 [模型选择器](../../../src/app/api/AssistantModels.tsx)。对于API模型，四个助手路由将输出限制交由提供商决定。Anthropic Messages需要`max_tokens`。 Worker 使用模型目录值，需要时查找模型，只有在目录和 8192 均未提供值时才回退。客户端在请求五分钟后无数据时将中止请求。活跃流没有总体时间限制。单个缓冲响应、事件和工具参数仍具有内存保护。提供者长度停止需要手动重试。

从项目根目录运行 `node tests/assistant-worker.mjs`。[本地 Worker 测试](../../../tests/assistant-worker.mjs) 会拦截每个上游请求。涵盖四种AI路线，包括响应功能，以及一个SDK工具服务器，精确的允许列表，JSON和流式回复，Unicode拆分，提供商错误处理，工具降级和并发请求。无需密钥或预览运行。使用浏览器套件进行文档、树状结构、配套材料和评分行为的操作。

[网站配对](../../../worker/agentPairs.ts) 和 [OAuth 客户端](../../../docs/mcp-clients.md#use-a-native-mcp-connector) 共享 [任务队列实现](../../../worker/agents.ts)，并使用独立的表和授权机制。一次性代码仅用于指定任务接收方。浏览器访问需要同源 HttpOnly Cookie 以及每个标签页、每个档案的分组权限。 Worker 对邀请、客户端凭据和浏览器证明进行哈希处理后再存储。待处理任务体和回复使用 AES-GCM 加密，其中接收方、作业和方向作为附加数据绑定。每个队列仅接受一个未过期的任务。每次声明都会原子性地更新其状态。一个[D1批次](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)会一起提交队列状态和加密部分。确认会清除其加密块。[部署先决条件](../../../worker/identity-setup.md#writing-mcp-connections)

运行 `npm run test:mcp` 以测试 OAuth、网站配对、选项验证、回复传递和取消。[隔离浏览器测试](../../../tests/agent-pairs.mjs) 会拦截所有对公共源的请求，并使用模拟代理执行受信任的[设置代码](../../../docs/lingfern-agent.en.md)。 [CLI适配器测试](../../../tests/browser/agent-pairing.spec.ts) 使用 Python 3 和私有PATH上的合成可执行文件，无法证明对外部模型的访问。[Codex应用服务器](https://developers.openai.com/codex/app-server) 提供元数据。生成仅在相应的代理运行可选辅助工具时使用 [Codex exec](https://developers.openai.com/codex/cli/reference) 或 [Claude Code print mode](https://code.claude.com/docs/en/cli-reference)。任务和图像数据不得出现在进程参数中。

[请求所有权](../../../src/app/api/request.ts) 和 [验证](../../../src/app/api/turn.ts) 遵循 Vercel 的 [聊天](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) 和 [工具分析器](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts) 中的取消与修复模式。被取消或被取代的请求无法完成后续回合。验证失败可触发一次修正。传输中断将结束当前回合。

[共享解码器](../../../src/shared/providerStream.ts) 在返回操作前会检查完成状态。对于上游协议变更，可参考 [OpenAI 选择处理](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)、[Anthropic 内容块](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) 和 [eventsource-parser 行处理](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)。编辑器在保存前仍会检查目标和修订版本。

目录发现遵循原始提供商URL中的[Claude分页](https://platform.claude.com/docs/en/api/models/list)和[Gemini页面令牌](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)。自定义网关可以提供列表，`data` 或 `models`。发现过程永远不会跟随服务器提供的URL。

[outbound proxy](../../../worker/externalMcp.ts) 实现了 [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http) 的一个有界的子集。它独立于 [legacy initialization and session management](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) 进行现代发现探测。浏览器不使用持久的服务器令牌。 [官方SDK](https://github.com/modelcontextprotocol/typescript-sdk)负责处理来自MCP的流量，并为测试服务器提供所需资源。其[浏览器验证工具](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)能够检测输入数据的正确性，并通过限时的Web Worker线程来处理输出数据。所有未知的语言格式或未解决的引用问题都会导致执行失败或结果无法共享。 `tests/mcp-transport.test.ts` 包含适配器部分，`tests/browser/assistant-runtime.spec.ts` 使用本地 SDK 服务器和合成模型来测试构建的 UI。

[计划器](../../../src/app/api/toolLoop.ts) 每回合都有注册机制。聊天完成、消息、响应以及 Gemini 重放的原生工具结果将通过调用 ID 进行记录。文本计划和省略的提供商 ID 会使用独立的验证流程，并需提供批准的证据。对于需要私有状态的推理协议，适配器会再次遍历并使用审核后的证据。响应适配器不需存储，并读取已完成的输出快照。 [规划测试](../../../tests/provider-runtime.test.ts) 包含了参数拆分、无效收件人、重复调用、取消以及中断读取的情况。页面操作与规划分离，会经过自己独立的验证和修订检查。

### “今日”页面的学习伙伴 {#todays-companion}

使用 `node scripts/growth-resources.mjs --check` 将 [格式和示例](../../../docs/growth.md) 与运行时模式和内置图纸进行对比。要更新它们，请运行 `node scripts/growth-resources.mjs --overview`。此操作还会在四个生长点渲染 40 设计，并输出到 `output/playwright/growth/overview.html`，同时生成三个 PNG 图片页，包含两个可导入的 ZIP 示例以及一个示例生产提示。它使用隔离的 Chrome 和合成数据。

对于针对性检查，运行 `npx vitest run tests/growth*.test.ts` 和 `npm run test:e2e -- tests/browser/growth`。离线套件用于测试艺术作品和图像恢复功能。创建、取消和重试测试使用本地模型占位符。分别检查档案档案和同步往返操作，与便携式工作格式分开处理。

### 可重复执行的更新测试 {#repeatable-update-matrix}

记录两个构建的实际输入，每个构建来自独立的检出版本，并具有自己的锁定文件。如果旧版本检出缺少 [矩阵运行器](../../../tests/sw-update-matrix.mjs)，则使用候选人的版本。

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

仅当先前版本在字典、树状图、IPA图表和语法查找四个懒加载块上均与候选版本共享时，才提供单独的保留标签页前驱。仅凭相同版本的等待工作者无法证明跨版本恢复。

## 在本机转换 Word 文档 {#local-word-conversion}

可选的 macOS 适配器通过 `sandbox-exec` 禁用转换器的网络访问。请将 `pandoc` 加入 `PATH`。读取 DOC 或输出 DOC、PDF 还需要 `soffice`，读取 PDF 需要 `pdftotext`。扫描版 PDF 须有文本层。输入输出格式必须不同，目标文件应使用新路径。输入和输出每个必须控制在 24 MiB 以内。[浏览器格式支持](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

在通过LibreOffice进行浏览器DOC导出时，将 `soffice` 放在 `PATH` 处，并停止常规预览。在单独的终端中执行这些命令。验证适配器时使用合成档案。

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## 维护 {#maintenance}

对于新依赖项，更新 [关于信用](../../../content/about-credits.json)，运行 `npm run notices` 并检查 `npx vitest run tests/aboutCredits.test.ts`。验证构建站点中的源链接和离线许可副本。同时记录任何修改过的资源以及已安装的包。

[语言检测](../../../src/shared/tree-language.ts) 使用本地的超小规模 ELD 模型。切换检测或[分析器选择](../../../docs/tree-analyzers.md) 时，请检查 `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`。

使用 `npm run tree:lexicon` 重新生成词法词典。使用 `scripts/build-dictionary.py --clause-frames <source-zip> --check` 检查提取变化。存在歧义附着和未解析类别时需进行上下文审查。[模型重建](../../../scripts/tree-neural/README.md) · [资源包](../../../community-content.md#reference-resources)

[源码恢复](../../../docs/project-backups.md) · [档案备份](../../../README.md#readme-backup) · [身份设置](../../../worker/identity-setup.md) · [版本发布与恢复](../../../docs/release-runbook.md)
