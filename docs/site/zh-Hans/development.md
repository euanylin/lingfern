---
title: "Lingfern 本地开发与构建检查"
description: "面向开发者说明本地预览的启动方式、构建产物的验证步骤，以及排查站点加载与文档转换问题的方法。"
---

## 本地预览 {#local-preview}

按照[启动步骤](../../../README.md#readme-development)构建网站并打开[「今日」预览](http://127.0.0.1:8787/today)。使用 [`.nvmrc`](../../../.nvmrc) 指定的 Node.js，在仓库根目录运行命令。测试时请使用虚构的学习档案。

要实时预览改动，请在第二个终端运行 `npm run dev`。Vite 会把 API、MCP 和 OAuth 请求转发给 `127.0.0.1:8787` 上的 Worker。各端口的本地档案相互独立。若已配置 GitHub 登录，登录后会回到 8787 端口。

测试 AI 请求或 Agent 配对时，请通过 `127.0.0.1` 的 8787 或 5173 端口打开应用。运行 Playwright 时，请将 5173 留给测试数据服务器。此时可用 `npm run dev -- --port 5197 --strictPort` 单独预览界面。

默认本地预览的 `/api/session` 会返回 HTTP 503 和 `AUTH_NOT_CONFIGURED`。[Worker 检查](../../../scripts/check-worker.mjs)会核对这一响应。此时仍可使用本地档案、「今日」和「关于」。运行 `npm run test:mcp` 可在隔离环境中测试客户端与配对流程。

## 检查项目 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[检查范围](../../../scripts/local-check.mjs)由尚未提交的文件决定。使用 `--full` 检查整个项目，使用 `--browser` 加入浏览器交互测试，使用 `--serial` 将 Vitest 和 Playwright 分别限制为一个工作进程。Node 内置测试仍按自身的并发设置运行。完整检查包括静态分析、不依赖私有原始材料的测试、源码导出校验、构建、资源检查、部署预演和隔离 Worker 验证，全程不会发布网站。

资料准备测试使用 Python 标准库。找不到 `python3` 时，测试程序会跳过依赖 Python 的检查。请用 `python3 -E` 运行校验脚本，不加 `-O` 或 `-OO`，这样即使设置了 `PYTHONOPTIMIZE`，断言也会生效。

| 独立检查 | 何时使用 |
| --- | --- |
| `npm run check:repo` | 检查文档中的链接、命令和界面标签。可在 `npm ci` 前运行 |
| `npm run check:workflow` | 先用 `npm ci` 安装依赖，再测试备份、检查和发布流程的改动 |
| `npm run test:source-evidence` | 对照公开仓库之外保留的原始材料，核验语料准备结果 |
| `npm run test:worker -- --isolated` | 用构建产物启动临时 Worker，检查公开和受限路由以及资源 ZIP，不占用预览端口 |
| `npm run test:worker` · `npm run test:first-screen` | 对照 `dist` 核验 8787 端口的预览，并在独立的 Chrome 环境中测量 14 种语言的「今日」首屏 |
| `npm run test:sync` · `npm run test:mcp` | 使用本地 Worker、临时 D1 数据库和模拟服务测试同步及 MCP。给 MCP 测试追加 `-- --check-share-expiry` 可检查分享过期行为 |
| `npm run worker:types -- --check` | 调整 Worker 配置或 Wrangler 后校验类型 |
| `npm run test:e2e -- tests/browser/writing` | 使用 8787 端口的构建预览和 5173 端口的测试数据服务器验证写作功能 |
| `npm run test:offline` · `npm run test:update` | 检查离线数据和更新恢复。可用 `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` 与先前的构建产物比较 |

完整的浏览器测试需要 Chrome 和 Playwright 的 WebKit 引擎。运行 `npx playwright install webkit` 安装后者。先构建网站，再运行 `npm run test:e2e`。测试可以复用 8787 端口的预览和 5173 端口的 **test-fixtures** 服务器。普通 Vite 服务器提供的数据不同。测试期间请保持构建产物不变。另行运行 `npm run test:offline` 时，请确保 8788 端口空闲。每个项目副本的浏览器测试和离线测试数据都保存在各自的 `output/test-fixtures` 目录中。

运行 `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` 时，请指定另一份较早的构建产物，其中应包含共享模型和 MCP 设置。测试会在临时浏览器档案中触发真实的 Service Worker 更新，离线检查加密密钥、全局和阅读模型选择及 MCP 端点，并用模拟响应验证恢复后的密钥。

### 生产环境的构建文件 {#production-bundles}

依次运行 `npm run build` 和 `npm run check:dist`。[资源检查](../../../scripts/check-dist.mjs)会校验 Service Worker 和公开文件。`dist/assets` 中每个 JavaScript 文件都不得超过 500,000 字节，包括模块 Worker 和图表分块。[分块规则](../../../scripts/build-chunks.ts)让功能数据和编辑器代码按需加载。[引擎拆分脚本](../../../scripts/bundle-modules.ts)处理预打包的 ESM 依赖。更换这些依赖后，请在构建后的预览中验证 Word 编辑、PDF 导入和离线恢复。

下载包更新中断时，请保留 `content/resource-packs.json.retiring.tmp`，用相同的输入文件重新运行 `npm run packs:build`。如果有未登记的 ZIP 文件导致更新停止，请先核实文件来源，再决定是否移走。

### 指南与“关于”页面 {#guides-and-about}

[英文指南](../../../README.md)与 `docs/README.*.md` 中的 13 份译文共用锚点和公开链接。简体中文指南的文件名使用 `zh-CN`，[界面文案](../../../src/locales/zh-Hans/messages.json)使用 `zh-Hans`。请按各语言界面核对控件名称，运行 `npm run check:repo` 检查链接、命令和标签。

[「关于」页面](../../../src/app/About.tsx)在所有语言下都使用同一份[英文正文](../../../src/app/aboutCopy.ts)，返回链接和[元数据](../../../src/shared/seo.ts)随界面语言变化。请对照来源声明核查[署名清单](../../../content/about-credits.json)。修改此页面、署名、站点提供的许可声明或任一语言的 `seo.json` 都会影响网站。构建后运行 `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` 和 `npm run test:e2e -- tests/browser/about`，并通过[离线测试](../../../tests/offline/about.spec.ts)核验本地许可链接。

[间接依赖清单](../../../content/about-packages.json)根据浏览器构建的源码映射，以及实际打入 Service Worker 和服务端的模块生成。构建后用 `node scripts/about-packages.mjs` 核对。依赖有变时，运行 `node scripts/about-packages.mjs --write`，检查差异并重新构建。[核查脚本](../../../scripts/about-packages.mjs)会分别保留同一依赖各份副本的许可声明。嵌入的 WebAssembly、字体、数据和图标还需对照各组件声明单独检查。

### 维护文档站点 {#documentation-site}

公开文章清单保存在 `docs/site/catalogue.json` 中。为每种语言在 `docs/site/<locale>` 下添加 Markdown 教程，在文件开头的元数据中填写 `title` 和 `description`。各语言使用一致、稳定的文章路径和章节 ID，例如 `{#check}`。`public/docs-media` 中的截图请使用模拟数据。私人记录、历史笔记和限制公开的资料不列入清单。

修改参考资料时，请同步更新原文和译文。核对链接、代码和示例后，再更新源文件的 SHA-256 摘要 `digest` 和日期 `updated`。运行 `npm run build` 和 `npm run test:worker -- --isolated`。访问 `/docs`，分别检查跟随浏览器和手动选语言。关闭 JavaScript 后确认仍可打开文章，再测试刷新后的章节链接。

模型包以包内声明为 `source`，省略 `original`。包括英语在内，每种语言都有独立的阅读版。改动包内声明会改变资源包的校验值。

### 助手请求 {#assistant-requests}

写作、结构树、伙伴制作和练习批改共用[模型选择器](../../../src/app/api/AssistantModels.tsx)。使用 API 模型时，四条助手路由均由服务商决定可选的输出上限。Anthropic Messages 要求提供 `max_tokens`。Worker 优先读取模型目录中的值，缺失时再查询该模型，两处都没有时才使用 8192。连续五分钟没有数据时客户端会停止请求。持续传输的响应没有总时长上限，但单次缓冲响应、事件和工具参数仍有内存限制。提供商因长度限制停止输出时，需手动重试。

在仓库根目录运行 `node tests/assistant-worker.mjs`。[本地 Worker 测试](../../../tests/assistant-worker.mjs)会拦截全部上游请求，覆盖四条助手路由、Responses 协议、SDK 工具服务器、精确匹配的允许列表、JSON 和流式回复、跨数据块的 Unicode 字符、提供商错误、工具回退和并发请求。无需密钥或正在运行的预览。文档、结构树、伙伴和批改的交互另由浏览器测试覆盖。

[网站配对](../../../worker/agentPairs.ts)与 [OAuth 客户端](../../../docs/mcp-clients.md#use-a-native-mcp-connector)共用[任务队列实现](../../../worker/agents.ts)，各自使用独立的数据表和授权。一次性代码仅用于绑定任务接收方。浏览器访问需要同源 HttpOnly Cookie 以及当前标签页和档案对应的分组。Worker 对邀请码、客户端令牌和浏览器凭据计算摘要后再存储。待处理的任务正文和回复使用 AES-GCM 加密，并将接收方、任务和传输方向绑定为附加数据。每个队列只接收一个未过期的任务。领取任务时原子更新状态。[D1 批处理](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)一起提交队列状态和加密分块，确认接收后清除加密分块。[部署前提](../../../worker/identity-setup.md#writing-mcp-connections)

构建网站后，运行 `npm run test:mcp` 测试 OAuth、网站配对、选项校验、回复传递和取消。[隔离浏览器测试](../../../tests/agent-pairs.mjs)拦截发往公开站点的全部请求，并用模拟代理执行受信任的[设置代码](../../../docs/lingfern-agent.en.md)。[命令行适配器测试](../../../tests/browser/agent-pairing.spec.ts)使用 `python3` 和独立 PATH 中的模拟程序。这两项测试均无法证明外部模型可用。[Codex 应用服务器](https://developers.openai.com/codex/app-server)提供元数据。仅当相应代理运行可选辅助程序时，才会通过 [Codex exec](https://developers.openai.com/codex/cli/reference) 或 [Claude Code 的 print 模式](https://code.claude.com/docs/en/cli-reference)生成内容。进程参数中不要包含任务或图片数据。

[请求管理](../../../src/app/api/request.ts)和[结果校验](../../../src/app/api/turn.ts)参考 Vercel 的[聊天模块](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts)与[工具解析器](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts)处理取消和修正。已取消或被替代的请求无法完成后续轮次。校验失败时可以修正一次，传输中断则结束本轮。

[共享解码器](../../../src/shared/providerStream.ts)在返回操作前确认输出是否完整。上游协议有变时，可对照 [OpenAI 选项处理](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)、[Anthropic 内容块](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts)和 [eventsource-parser 逐行解析](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)。编辑器在保存前还会检查目标和修订标识。

模型目录查询始终使用提供商的原始网址，按 [Claude 分页规则](https://platform.claude.com/docs/en/api/models/list)和 [Gemini 分页令牌](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)读取后续结果。自定义网关可返回列表、`data` 或 `models`。客户端不会访问响应中提供的其他网址。

[出站代理](../../../worker/externalMcp.ts)支持 [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http) 的部分功能，分别探测新式发现机制和[旧式初始化与会话管理](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)。浏览器不保存长期服务器令牌。[官方 SDK](https://github.com/modelcontextprotocol/typescript-sdk) 处理传入的 MCP 请求，并提供测试服务器。[浏览器校验器](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)在有时限的 Web Worker 中检查输入和结构化输出。遇到不支持的模式方言或无法解析的引用时，系统会阻止执行或共享结果。`tests/mcp-transport.test.ts` 覆盖适配器，`tests/browser/assistant-runtime.spec.ts` 使用本地 SDK 服务器和模拟模型验证构建后的界面。

[规划器](../../../src/app/api/toolLoop.ts)为每轮请求单独登记工具调用。Chat Completions、Messages、Responses 和 Gemini 按调用 ID 回传符合条件的原生工具结果。文本计划或缺少调用 ID 的结果会另起一次请求，只携带已批准的依据。推理协议需要私有状态时，适配器也会使用已审核的依据重新请求。Responses 适配器请求不存储内容，并读取完成时的输出快照。[规划器测试](../../../tests/provider-runtime.test.ts)覆盖分段参数、无效接收方、重复调用、取消和中断读取。页面操作独立执行，另行校验内容和修订标识。

### “今日”页面的学习伙伴 {#todays-companion}

运行 `node scripts/growth-resources.mjs --check`，对照运行时结构定义和内置图形核验[格式与示例](../../../docs/growth.md)。需要更新时运行 `node scripts/growth-resources.mjs --overview`。脚本使用独立的 Chrome 实例与合成数据，渲染 40 个作品各自的四个成长阶段，输出到 `output/playwright/growth/overview.html` 和三张 PNG 总览图，并提供两个可导入的 ZIP 示例与一份制作提示词。

运行 `npx vitest run tests/growth*.test.ts` 和 `npm run test:e2e -- tests/browser/growth` 检查伙伴功能。离线测试覆盖作品和配图的恢复。测试制作、取消与重试时，请使用本地模拟模型。档案备份还原、跨设备同步和单件作品的导入导出需要分别验证。

### 可重复执行的更新测试 {#repeatable-update-matrix}

从两个独立的工作目录分别构建网站，各自使用对应的依赖锁文件，并记录实际构建参数。如果较早的源码中没有[矩阵测试脚本](../../../tests/sw-update-matrix.mjs)，请使用待验证代码中的脚本。

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

如果上一份构建与待验证构建中词典、结构树、国际音标表和语法查询这四个按需加载的分块哈希全部相同，请另行记录一份至少有一个分块哈希不同的旧构建，将其路径作为第二个参数传入，用于测试一直开着的标签页。其他情况下只需传入第一个路径。同一构建中处于等待状态的 Service Worker 无法证明跨构建恢复有效。

## 在本机转换 Word 文档 {#local-word-conversion}

可选的 macOS 适配器通过 `sandbox-exec` 禁用转换器的网络访问。请将 `pandoc` 加入 `PATH`。读取 DOC 或输出 DOC、PDF 还需要 `soffice`，读取 PDF 需要 `pdftotext`。扫描版 PDF 须有文本层。输入输出格式必须不同，目标文件应使用新路径。输入和输出每个必须控制在 24 MiB 以内。[浏览器格式支持](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

若要通过 LibreOffice 测试浏览器导出 DOC，请确保 `soffice` 在 `PATH` 中，先停止常规预览，再在单独的终端中运行以下命令。请用虚构的学习档案验证转换器。

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

打开 `http://127.0.0.1:8787` 测试 DOC 导出。生成的 DOCX 文件超过 4,000,000 字节时，Lingfern 会使用内置转换器。

## 维护 {#maintenance}

新增依赖时，请更新[「关于」页的署名清单](../../../content/about-credits.json)，运行 `npm run notices` 和 `npx vitest run tests/aboutCredits.test.ts`，并在构建后的站点核查来源链接和离线许可副本。使用经过改编的资源时，也要注明来源。

[结构树语言识别](../../../src/shared/tree-language.ts)在本机使用超小型 ELD 模型。调整语言识别或[分析器选择](../../../docs/tree-analyzers.md)时，请运行 `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`。

`npm run dictionary:index` 生成词典搜索建议、词形对照表和词性索引。`npm run dictionary:check` 仅核对这些文件。

运行 `npm run tree:lexicon` 重新生成结构树词典。修改提取规则后，用 `python3 scripts/build-dictionary.py --clause-frames release.zip --check` 核对结果。存在附着歧义或无法确定词类的情况时，需结合上下文复核。[模型构建](../../../scripts/tree-neural/README.md) · [资源包](../../../community-content.md#reference-resources)

[源码恢复](../../../docs/project-backups.md) · [档案备份](../../../README.md#readme-backup) · [身份验证设置](../../../worker/identity-setup.md) · [发布与恢复](../../../docs/release-runbook.md)
