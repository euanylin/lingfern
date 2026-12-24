---
title: "Lingfern 本機開發與建置檢查"
description: "供開發人員查閱本機預覽的啟動方式、建置結果的驗證步驟，以及排除網站載入和文件轉換問題的方法。"
---

## 本地預覽 {#local-preview}

請按照[安裝命令](../../../README.md#readme-development)來安裝已構建的[今日](http://127.0.0.1:8787/today)。使用[`.nvmrc`](../../../.nvmrc)中的Node.js，在倉庫的根目錄下執行這些命令。建議使用合成化配置檔案。

對於實時編輯，可在第二個終端中執行 `npm run dev`。Vite 會將 API、MCP 和 OAuth 請求代理到位於 `127.0.0.1:8787` 的 Worker。每個埠擁有獨立的瀏覽器儲存。若需與 Playwright 一起編輯，請使用 `npm run dev -- --port 5197 --strictPort`，以便固定伺服器可以使用 5173。

在預設的本地預覽中，對 `/api/session` 的請求返回 HTTP 503 及 `AUTH_NOT_CONFIGURED`。[工作程序檢查](../../../scripts/check-worker.mjs) 驗證了此響應。本地檔案、今日和關於頁面仍正常工作。使用 `npm run test:mcp` 用於獨立客戶端及配對流程。

## 檢查專案 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[選擇](../../../scripts/local-check.mjs) 使用了未提交的路徑。使用 `--full` 包含已提交的工作，使用 `--browser` 用於互動覆蓋率，使用 `--serial` 限制 Vitest 和 Playwright 每個任務僅使用一個工作程序。Node 的內建測試執行器保留其自身的併發設定。完整的本地檢查會執行語法檢查、行動式測試、原始檔匯出驗證、構建、資源檢查、部署預演以及獨立的Worker。它不會發布構建版本。

| 獨立檢查 | 何時使用 |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | 安裝依賴之前或對工作流本身進行更改前的文件 |
| `npm run test:source-evidence` | 使用保留原始檔案的外部公共檢出版本進行原始碼準備 |
| `npm run test:worker -- --isolated` | 使用內建版本啟動一個臨時的本地 Worker，檢查公共和私有路由，並驗證資源 ZIP 檔案，無需使用預覽埠。 |
| `npm run test:worker` · `npm run test:first-screen` | 對比 8787 的執行預覽與 `dist`，並在新鮮的 Chrome 環境中測量所有 14 語言環境的今日資料。 |
| `npm run test:sync` · `npm run test:mcp` | 練習本地 Worker、臨時 D1 資料庫以及模擬提供者。將 `-- --check-share-expiry` 新增到 MCP 測試中以檢查過期情況。 |
| `npm run worker:types -- --check` | 在 Worker 配置或 Wrangler 修改之後 |
| `npm run test:e2e -- tests/browser/writing` | 寫作與當前構建版本相反。保留 5173 用於測試固定件 |
| `npm run test:offline` · `npm run test:update` | 離線固定資料和更新恢復。要比較早期版本，請使用 `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

完整的本地瀏覽器套件需要 Chrome 和 Playwright WebKit 引擎。使用 `npx playwright install webkit` 安裝後者。構建後再執行 `npm run test:e2e`。該套件可以複用 8787 上執行的預覽和 5173 上的 **測試資料** 伺服器。5173 上的常規 Vite 伺服器提供不同的資料。在測試期間保持構建的穩定性。單獨執行 `npm run test:offline`，並確保埠 8788 空閒。

使用 `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` 配合一個包含共享模型和 MCP 設定的獨立構建版本。這將啟用可丟棄瀏覽器檔案中的真實服務工作程式更新，檢查加密金鑰、全域性和閱讀模型選擇以及 MCP 端點的離線狀態，然後將恢復的金鑰與合成響應進行比對。

### 生產環境的構建檔案 {#production-bundles}

執行 `npm run build` 再執行 `npm run check:dist`。[資產檢查](../../../scripts/check-dist.mjs) 會驗證服務工作執行緒和公共檔案。預設的 JavaScript 檔案大小限制為 500,000 位元組，位於 `dist/assets` 中，包括模組工作執行緒。圖表佈局、分析器和Graphviz部分的大小限制分別為 600,000, 680,000 和 850,000 位元組。[Chunk組](../../../scripts/build-chunks.ts) 將特徵資料和編輯器程式碼延遲載入。[引擎拆分](../../../scripts/bundle-modules.ts) 處理預先捆綁的ESM依賴項。在更改這些依賴項後，進行單詞編輯、PDF匯入及離線恢復測試，針對構建的預覽版本進行驗證。

### 指南與“關於”頁面 {#guides-and-about}

[英文指南](../../../README.md)與13翻譯後的指南在`docs/README.*.md`部分中共享了相同的錨點及公共目的地資訊。簡體中文指南在檔名中使用 `zh-CN`，在 [介面字串](../../../src/locales/zh-Hans/messages.json) 中使用 `zh-Hans`。將控制元件名稱與每個本地化版本對應。執行 `npm run check:repo` 來檢查連結、命令和標籤。

[關於](../../../src/app/About.tsx) 在每個語言環境均顯示相同的 [英文版本](../../../src/app/aboutCopy.ts)。返回連結和[後設資料](../../../src/shared/seo.ts) 會遵循介面語言。請一併查閱[致謝目錄](../../../content/about-credits.json)和原始檔說明。對關於頁面、其致謝內容、服務通知或某語言環境的 `seo.json` 修改，會影響生成的網站。生成後，請執行 `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` 和 `npm run test:e2e -- tests/browser/about`。包含 [離線檢查](../../../tests/offline/about.spec.ts) 以驗證本地許可連結。

[間接包索引](../../../content/about-packages.json) 來自瀏覽器構建的源對映以及貢獻程式碼給服務工作者和伺服器的模組輸入。構建後執行 `node scripts/about-packages.mjs` 以對比索引。當依賴項發生變化時，執行 `node scripts/about-packages.mjs --write`，檢視差異並重新構建。 [審計指令碼](../../../scripts/about-packages.mjs) 為同一包的捆綁副本保留了獨立的說明。請使用元件說明分別檢視嵌入的 WebAssembly、字型、資料和圖示。

### 維護文件站點 {#documentation-site}

公開文章清單儲存在 `docs/site/catalogue.json` 中。為每種語言在 `docs/site/<locale>` 下新增 Markdown 教程，在檔案開頭的後設資料中填寫 `title` 和 `description`。各語言使用一致、穩定的文章路徑和章節 ID，例如 `{#check}`。`public/docs-media` 中的截圖請使用模擬資料。私人記錄、歷史筆記和限制公開的資料不列入清單。

修改參考資料時，請同步更新原文和譯文。核對連結、程式碼和示例後，再更新原始檔的 SHA-256 摘要 `digest` 和日期 `updated`。執行 `npm run build` 和 `npm run test:worker -- --isolated`。訪問 `/docs`，分別檢查跟隨瀏覽器和手動選語言。關閉 JavaScript 後確認仍可開啟文章，再測試重新整理後的章節連結。

### 助手請求 {#assistant-requests}

寫作、結構樹、配套建立和練習評分共享 [模型選擇器](../../../src/app/api/AssistantModels.tsx)。對於API模型，四個助手路由將輸出限制交由提供商決定。Anthropic Messages需要`max_tokens`。 Worker 使用模型目錄值，需要時查詢模型，只有在目錄和 8192 均未提供值時才回退。客戶端在請求五分鐘後無資料時將中止請求。活躍流沒有總體時間限制。單個緩衝響應、事件和工具引數仍具有記憶體保護。提供者長度停止需要手動重試。

從專案根目錄執行 `node tests/assistant-worker.mjs`。[本地 Worker 測試](../../../tests/assistant-worker.mjs) 會攔截每個上游請求。涵蓋四種AI路線，包括響應功能，以及一個SDK工具伺服器，精確的允許列表，JSON和流式回覆，Unicode拆分，提供商錯誤處理，工具降級和併發請求。無需金鑰或預覽執行。使用瀏覽器套件進行文件、樹狀結構、配套材料和評分行為的操作。

[網站配對](../../../worker/agentPairs.ts) 和 [OAuth 客戶端](../../../docs/mcp-clients.md#use-a-native-mcp-connector) 共享 [任務佇列實現](../../../worker/agents.ts)，並使用獨立的表和授權機制。一次性程式碼僅用於指定任務接收方。瀏覽器訪問需要同源 HttpOnly Cookie 以及每個標籤頁、每個檔案的分組許可權。 Worker 對邀請、客戶端憑據和瀏覽器證明進行雜湊處理後再儲存。待處理任務體和回覆使用 AES-GCM 加密，其中接收方、作業和方向作為附加資料繫結。每個佇列僅接受一個未過期的任務。每次宣告都會原子性地更新其狀態。一個[D1批次](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)會一起提交佇列狀態和加密部分。確認會清除其加密塊。[部署先決條件](../../../worker/identity-setup.md#writing-mcp-connections)

執行 `npm run test:mcp` 以測試 OAuth、網站配對、選項驗證、回覆傳遞和取消。[隔離瀏覽器測試](../../../tests/agent-pairs.mjs) 會攔截所有對公共源的請求，並使用模擬代理執行受信任的[設定程式碼](../../../docs/lingfern-agent.en.md)。 [CLI介面卡測試](../../../tests/browser/agent-pairing.spec.ts) 使用 Python 3 和私有PATH上的合成可執行檔案，無法證明對外部模型的訪問。[Codex應用伺服器](https://developers.openai.com/codex/app-server) 提供後設資料。生成僅在相應的代理執行可選輔助工具時使用 [Codex exec](https://developers.openai.com/codex/cli/reference) 或 [Claude Code print mode](https://code.claude.com/docs/en/cli-reference)。任務和影象資料不得出現在程序引數中。

[請求所有權](../../../src/app/api/request.ts) 和 [驗證](../../../src/app/api/turn.ts) 遵循 Vercel 的 [聊天](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) 和 [工具分析器](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts) 中的取消與修復模式。被取消或被取代的請求無法完成後續回合。驗證失敗可觸發一次修正。傳輸中斷將結束當前回合。

[共享解碼器](../../../src/shared/providerStream.ts) 在返回操作前會檢查完成狀態。對於上游協議變更，可參考 [OpenAI 選擇處理](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)、[Anthropic 內容塊](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) 和 [eventsource-parser 行處理](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)。編輯器在儲存前仍會檢查目標和修訂版本。

目錄發現遵循原始提供商URL中的[Claude分頁](https://platform.claude.com/docs/en/api/models/list)和[Gemini頁面令牌](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)。自定義閘道器可以提供列表，`data` 或 `models`。發現過程永遠不會跟隨伺服器提供的URL。

[outbound proxy](../../../worker/externalMcp.ts) 實現了 [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http) 的一個有界的子集。它獨立於 [legacy initialization and session management](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) 進行現代發現探測。瀏覽器不使用持久的伺服器令牌。 [官方SDK](https://github.com/modelcontextprotocol/typescript-sdk)負責處理來自MCP的流量，併為測試伺服器提供所需資源。其[瀏覽器驗證工具](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)能夠檢測輸入資料的正確性，並透過限時的Web Worker執行緒來處理輸出資料。所有未知的語言格式或未解決的引用問題都會導致執行失敗或結果無法共享。 `tests/mcp-transport.test.ts` 包含介面卡部分，`tests/browser/assistant-runtime.spec.ts` 使用本地 SDK 伺服器和合成模型來測試構建的 UI。

[計劃器](../../../src/app/api/toolLoop.ts) 每回合都有序號產生器制。聊天完成、訊息、響應以及 Gemini 重放的原生工具結果將透過呼叫 ID 進行記錄。文字計劃和省略的提供商 ID 會使用獨立的驗證流程，並需提供批准的證據。對於需要私有狀態的推理協議，介面卡會再次遍歷並使用稽核後的證據。響應介面卡不需儲存，並讀取已完成的輸出快照。 [規劃測試](../../../tests/provider-runtime.test.ts) 包含了引數拆分、無效收件人、重複呼叫、取消以及中斷讀取的情況。頁面操作與規劃分離，會經過自己獨立的驗證和修訂檢查。

### “今日”頁面的學習夥伴 {#todays-companion}

使用 `node scripts/growth-resources.mjs --check` 將 [格式和示例](../../../docs/growth.md) 與執行時模式和內建圖紙進行對比。要更新它們，請執行 `node scripts/growth-resources.mjs --overview`。此操作還會在四個生長點渲染 40 設計，並輸出到 `output/playwright/growth/overview.html`，同時生成三個 PNG 圖片頁，包含兩個可匯入的 ZIP 示例以及一個示例生產提示。它使用隔離的 Chrome 和合成資料。

對於針對性檢查，執行 `npx vitest run tests/growth*.test.ts` 和 `npm run test:e2e -- tests/browser/growth`。離線套件用於測試藝術作品和影象恢復功能。建立、取消和重試測試使用本地模型佔位符。分別檢查檔案檔案和同步往返操作，與行動式工作格式分開處理。

### 可重複執行的更新測試 {#repeatable-update-matrix}

記錄兩個構建的實際輸入，每個構建來自獨立的檢出版本，並具有自己的鎖定檔案。如果舊版本檢出缺少 [矩陣執行器](../../../tests/sw-update-matrix.mjs)，則使用候選人的版本。

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

僅當先前版本在字典、樹狀圖、IPA圖表和語法查詢四個懶載入塊上均與候選版本共享時，才提供單獨的保留標籤頁前驅。僅憑相同版本的等待工作者無法證明跨版本恢復。

## 在本機轉換 Word 文件 {#local-word-conversion}

可選的 macOS 介面卡透過 `sandbox-exec` 禁用轉換器的網路訪問。請將 `pandoc` 加入 `PATH`。讀取 DOC 或輸出 DOC、PDF 還需要 `soffice`，讀取 PDF 需要 `pdftotext`。掃描版 PDF 須有文字層。輸入輸出格式必須不同，目標檔案應使用新路徑。輸入和輸出每個必須控制在 24 MiB 以內。[瀏覽器格式支援](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

在透過LibreOffice進行瀏覽器DOC匯出時，將 `soffice` 放在 `PATH` 處，並停止常規預覽。在單獨的終端中執行這些命令。驗證介面卡時使用合成檔案。

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## 維護 {#maintenance}

對於新依賴項，更新 [關於信用](../../../content/about-credits.json)，執行 `npm run notices` 並檢查 `npx vitest run tests/aboutCredits.test.ts`。驗證構建站點中的源連結和離線許可副本。同時記錄任何修改過的資源以及已安裝的包。

[語言檢測](../../../src/shared/tree-language.ts) 使用本地的超小規模 ELD 模型。切換檢測或[分析器選擇](../../../docs/tree-analyzers.md) 時，請檢查 `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`。

使用 `npm run tree:lexicon` 重新生成詞法詞典。使用 `scripts/build-dictionary.py --clause-frames <source-zip> --check` 檢查提取變化。存在歧義附著和未解析類別時需進行上下文審查。[模型重建](../../../scripts/tree-neural/README.md) · [資源包](../../../community-content.md#reference-resources)

[原始碼恢復](../../../docs/project-backups.md) · [檔案備份](../../../README.md#readme-backup) · [身份設定](../../../worker/identity-setup.md) · [版本釋出與恢復](../../../docs/release-runbook.md)
