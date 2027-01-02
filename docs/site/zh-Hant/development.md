---
title: "Lingfern 本機開發與建置檢查"
description: "供開發人員查閱本機預覽的啟動方式、建置結果的驗證步驟，以及排除網站載入和文件轉換問題的方法。"
---

## 本地預覽 {#local-preview}

按照[啟動步驟](../../../README.md#readme-development)建置網站並打開[「今日」預覽](http://127.0.0.1:8787/today)。使用 [`.nvmrc`](../../../.nvmrc) 指定的 Node.js，在儲存庫根目錄執行指令。測試時請使用虛構的學習檔案。

要即時預覽變更，請在第二個終端機執行 `npm run dev`。Vite 會將 API、MCP 和 OAuth 請求轉送至 `127.0.0.1:8787` 上的 Worker。各連接埠分別儲存本機個人檔案。若已設定 GitHub 登入，登入後會回到 8787 連接埠。

測試 AI 請求或 Agent 配對時，請透過 `127.0.0.1` 的 8787 或 5173 連接埠開啟應用程式。執行 Playwright 時，請將 5173 留給測試資料伺服器。此時可用 `npm run dev -- --port 5197 --strictPort` 單獨預覽介面。

預設本機預覽的 `/api/session` 會返回 HTTP 503 和 `AUTH_NOT_CONFIGURED`。[Worker 檢查](../../../scripts/check-worker.mjs)會核對這一回應。此時仍可使用本機檔案、「今日」和「關於」。執行 `npm run test:mcp` 可在隔離環境中測試用戶端與配對流程。

## 檢查項目 {#checks}

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[檢查範圍](../../../scripts/local-check.mjs)由尚未提交的檔案決定。使用 `--full` 檢查整個專案，使用 `--browser` 加入瀏覽器互動測試，使用 `--serial` 將 Vitest 和 Playwright 分別限制為一個工作程序。Node 內建測試仍按自身的並行設定執行。完整檢查包括靜態分析、不依賴私人原始資料的測試、原始碼匯出驗證、建置、資源檢查、部署預演和隔離 Worker 驗證，全程不會發佈網站。

資料準備測試使用 Python 標準函式庫。找不到 `python3` 時，測試程式會略過需要 Python 的檢查。請用 `python3 -E` 執行驗證指令碼，不加 `-O` 或 `-OO`，這樣即使設定了 `PYTHONOPTIMIZE`，斷言仍會生效。

| 獨立檢查 | 何時使用 |
| --- | --- |
| `npm run check:repo` | 檢查文件中的連結、指令和介面標籤。可在 `npm ci` 前執行 |
| `npm run check:workflow` | 先用 `npm ci` 安裝相依套件，再測試備份、檢查和發布流程的變更 |
| `npm run test:source-evidence` | 對照公開儲存庫之外保留的原始材料，驗證語料準備結果 |
| `npm run test:worker -- --isolated` | 用建置結果啟動臨時 Worker，檢查公開和受限路由以及資源 ZIP，不占用預覽連接埠 |
| `npm run test:worker` · `npm run test:first-screen` | 對照 `dist` 驗證 8787 連接埠的預覽，並在獨立的 Chrome 環境中測量 14 種語言的「今日」首屏 |
| `npm run test:sync` · `npm run test:mcp` | 使用本機 Worker、臨時 D1 資料庫和模擬服務測試同步及 MCP。給 MCP 測試追加 `-- --check-share-expiry` 可檢查分享過期行為 |
| `npm run worker:types -- --check` | 調整 Worker 設定或 Wrangler 後驗證類型 |
| `npm run test:e2e -- tests/browser/writing` | 使用 8787 連接埠的建置預覽和 5173 連接埠的測試資料伺服器驗證寫作功能 |
| `npm run test:offline` · `npm run test:update` | 檢查離線資料和更新還原。可用 `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` 與先前的建置結果比較 |

完整的瀏覽器測試需要 Chrome 和 Playwright 的 WebKit 引擎。執行 `npx playwright install webkit` 安裝後者。先建置網站，再執行 `npm run test:e2e`。測試可沿用 8787 連接埠的預覽和 5173 連接埠的 **test-fixtures** 伺服器。普通 Vite 伺服器提供的資料不同。測試期間請保持建置結果不變。另行執行 `npm run test:offline` 時，請確保 8788 連接埠空閒。每個專案副本的瀏覽器測試和離線測試資料都儲存在各自的 `output/test-fixtures` 目錄中。

執行 `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` 時，請指定另一份較早的建置結果，其中應包含共用模型和 MCP 設定。測試會在臨時瀏覽器設定檔中觸發真實的 Service Worker 更新，離線檢查加密金鑰、全局和閱讀模型選擇及 MCP 端點，並用模擬回應驗證還原後的金鑰。

### 正式環境的建置結果 {#production-bundles}

依次執行 `npm run build` 和 `npm run check:dist`。[資源檢查](../../../scripts/check-dist.mjs)會驗證 Service Worker 和公開檔案。`dist/assets` 中每個 JavaScript 檔案都不得超過 500,000 位元組，包括模組 Worker 和圖表分塊。[分塊規則](../../../scripts/build-chunks.ts)讓功能資料和編輯器程式碼按需載入。[引擎拆分指令碼](../../../scripts/bundle-modules.ts)處理預打包的 ESM 相依套件。更換這些相依套件後，請在建置後的預覽中驗證 Word 編輯、PDF 匯入和離線還原。

下載套件更新中斷時，請保留 `content/resource-packs.json.retiring.tmp`，以相同的輸入檔重新執行 `npm run packs:build`。如果未列入清單的 ZIP 檔阻礙更新，請先確認檔案來源，再決定是否移走。

### 指南與「關於」頁面 {#guides-and-about}

[英文指南](../../../README.md)與 `docs/README.*.md` 中的 13 份譯文共用錨點和公開連結。簡體中文指南的檔名使用 `zh-CN`，[介面文案](../../../src/locales/zh-Hans/messages.json)使用 `zh-Hans`。請按各語言介面核對控制項名稱，執行 `npm run check:repo` 檢查連結、指令和標籤。

[「關於」頁面](../../../src/app/About.tsx)在所有語言下都使用同一份[英文正文](../../../src/app/aboutCopy.ts)，返回連結和[元資料](../../../src/shared/seo.ts)隨介面語言變化。請對照來源聲明核查[署名清單](../../../content/about-credits.json)。修改此頁面、署名、站點提供的許可聲明或任一語言的 `seo.json` 都會影響網站。建置後執行 `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` 和 `npm run test:e2e -- tests/browser/about`，並透過[離線測試](../../../tests/offline/about.spec.ts)驗證本機許可連結。

[間接相依套件清單](../../../content/about-packages.json)根據瀏覽器建置的原始碼對應，以及實際打入 Service Worker 和伺服器端的模組產生。建置後用 `node scripts/about-packages.mjs` 核對。相依套件有變時，執行 `node scripts/about-packages.mjs --write`，檢查差異並重新建置。[核查指令碼](../../../scripts/about-packages.mjs)會分別保留同一相依套件各份副本的許可聲明。嵌入的 WebAssembly、字體、資料和圖標還需對照各組件聲明單獨檢查。

### 維護文件站點 {#documentation-site}

公開文章清單儲存在 `docs/site/catalogue.json` 中。為每種語言在 `docs/site/<locale>` 下新增 Markdown 教程，在檔案開頭的後設資料中填寫 `title` 和 `description`。各語言使用一致、穩定的文章路徑和章節 ID，例如 `{#check}`。`public/docs-media` 中的截圖請使用模擬資料。私人記錄、歷史筆記和限制公開的資料不列入清單。

修改參考資料時，請同步更新原文和譯文。核對連結、程式碼和示例後，再更新原始檔的 SHA-256 摘要 `digest` 和日期 `updated`。執行 `npm run build` 和 `npm run test:worker -- --isolated`。訪問 `/docs`，分別檢查跟隨瀏覽器和手動選語言。關閉 JavaScript 後確認仍可開啟文章，再測試重新整理後的章節連結。

模型套件以隨附聲明為 `source`，省略 `original`。包括英語在內，每種語言都有獨立的閱讀版。改動隨附聲明會改變套件的驗證值。

### 助手請求 {#assistant-requests}

寫作、結構樹、夥伴製作和練習批改共用[模型選擇器](../../../src/app/api/AssistantModels.tsx)。使用 API 模型時，四條助手路由都把可選的輸出上限交給提供商決定。Anthropic Messages 要求提供 `max_tokens`。Worker 優先讀取模型目錄中的值，缺失時再查詢該模型，兩處都沒有時才使用 8192。連續五分鐘沒有資料時用戶端會停止請求。持續傳輸的回應沒有總時長上限，但單次緩衝回應、事件和工具參數仍有記憶體限制。提供商因長度限制停止輸出時，需手動重試。

在儲存庫根目錄執行 `node tests/assistant-worker.mjs`。[本機 Worker 測試](../../../tests/assistant-worker.mjs)會攔截全部上游請求，覆蓋四條助手路由、Responses 協議、SDK 工具伺服器、精確匹配的允許列表、JSON 和串流回覆、跨資料塊的 Unicode 字元、提供商錯誤、工具回退和並行請求。無需金鑰或正在執行的預覽。文件、結構樹、夥伴和批改的互動另由瀏覽器測試覆蓋。

[網站配對](../../../worker/agentPairs.ts)與 [OAuth 用戶端](../../../docs/mcp-clients.md#use-a-native-mcp-connector)共用[工作佇列實作](../../../worker/agents.ts)，各自使用獨立的資料表和授權。一次性程式碼僅用於綁定任務接收方。瀏覽器存取需要同源 HttpOnly Cookie 以及目前分頁和個人檔案對應的分組。Worker 對邀請碼、用戶端權杖和瀏覽器憑據計算摘要後再儲存。待處理的任務正文和回覆使用 AES-GCM 加密，並將接收方、任務和傳輸方向綁定為附加資料。每個佇列只接收一個未過期的任務。領取任務時原子更新狀態。[D1 批處理](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)一起提交佇列狀態和加密分塊，確認接收後清除加密分塊。[部署前提](../../../worker/identity-setup.md#writing-mcp-connections)

建置網站後，執行 `npm run test:mcp` 測試 OAuth、網站配對、選項驗證、回覆傳遞和取消。[隔離瀏覽器測試](../../../tests/agent-pairs.mjs)攔截發往公開站點的全部請求，並用模擬代理執行受信任的[設定程式碼](../../../docs/lingfern-agent.en.md)。[指令列轉接器測試](../../../tests/browser/agent-pairing.spec.ts)使用 `python3` 和獨立 PATH 中的模擬程序。這兩項測試均無法證明外部模型可用。[Codex 應用伺服器](https://developers.openai.com/codex/app-server)提供元資料。僅當相應代理執行可選輔助程序時，才會透過 [Codex exec](https://developers.openai.com/codex/cli/reference) 或 [Claude Code 的 print 模式](https://code.claude.com/docs/en/cli-reference)產生內容。程序參數中不要包含任務或圖片資料。

[請求管理](../../../src/app/api/request.ts)和[結果驗證](../../../src/app/api/turn.ts)參考 Vercel 的[聊天模組](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts)與[工具解析器](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts)處理取消和修正。已取消或被替代的請求無法完成後續輪次。驗證失敗時可以修正一次，傳輸中斷則結束本輪。

[共用解碼器](../../../src/shared/providerStream.ts)在返回操作前確認輸出是否完整。上游協議有變時，可對照 [OpenAI 選項處理](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)、[Anthropic 內容塊](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts)和 [eventsource-parser 逐行解析](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts)。編輯器在保存前還會檢查目標和修訂標識。

模型目錄查詢始終使用提供商的原始網址，按 [Claude 分頁規則](https://platform.claude.com/docs/en/api/models/list)和 [Gemini 分頁權杖](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto)讀取後續結果。自訂網關可返回列表、`data` 或 `models`。用戶端不會存取回應中提供的其他網址。

[出站代理](../../../worker/externalMcp.ts)支援 [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http) 的部分功能，分別探測新式發現機制和[舊式初始化與會話管理](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)。瀏覽器不保存長期伺服器權杖。[官方 SDK](https://github.com/modelcontextprotocol/typescript-sdk) 處理傳入的 MCP 請求，並提供測試伺服器。[瀏覽器驗證器](https://github.com/cfworker/cfworker/tree/main/packages/json-schema)在有時限的 Web Worker 中檢查輸入和結構化輸出。遇到不支援的模式方言或無法解析的引用時，系統會阻止執行或共用結果。`tests/mcp-transport.test.ts` 覆蓋轉接器，`tests/browser/assistant-runtime.spec.ts` 使用本機 SDK 伺服器和模擬模型驗證建置後的介面。

[規劃器](../../../src/app/api/toolLoop.ts)為每輪請求單獨登記工具呼叫。Chat Completions、Messages、Responses 和 Gemini 按呼叫 ID 回傳符合條件的原生工具結果。文字計劃或缺少呼叫 ID 的結果會另起一次請求，只攜帶已批准的依據。推理協議需要私有狀態時，轉接器也會使用已審核的依據重新請求。Responses 轉接器請求不儲存內容，並讀取完成時的輸出快照。[規劃器測試](../../../tests/provider-runtime.test.ts)覆蓋分段參數、無效接收方、重複呼叫、取消和中斷讀取。頁面操作獨立執行，另行驗證內容和修訂標識。

### 「今日」頁面的學習夥伴 {#todays-companion}

執行 `node scripts/growth-resources.mjs --check`，對照執行時結構定義和內建圖形驗證[格式與示例](../../../docs/growth.md)。需要更新時執行 `node scripts/growth-resources.mjs --overview`。指令碼使用獨立的 Chrome 實例與合成資料，渲染 40 個作品各自的四個成長階段，輸出到 `output/playwright/growth/overview.html` 和三張 PNG 總覽圖，並提供兩個可匯入的 ZIP 示例與一份製作提示詞。

執行 `npx vitest run tests/growth*.test.ts` 和 `npm run test:e2e -- tests/browser/growth` 檢查夥伴功能。離線測試覆蓋作品和配圖的還原。測試製作、取消與重試時，請使用本機模擬模型。檔案備份還原、跨裝置同步和單件作品的匯入匯出需要分別驗證。

### 可重複執行的更新測試 {#repeatable-update-matrix}

從兩個獨立的工作目錄分別建置網站，各自使用對應的相依套件鎖定檔，並記錄實際建置參數。如果較早的原始碼中沒有[矩陣測試指令碼](../../../tests/sw-update-matrix.mjs)，請使用待驗證程式碼中的指令碼。

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

如果前一份建置與待驗證建置中詞典、結構樹、國際音標表和語法查詢這四個按需載入的分塊雜湊值全部相同，請另行記錄一份至少有一個分塊雜湊值不同的舊建置，將其路徑當作第二個引數傳入，用來測試持續開啟的分頁。其他情況只需傳入第一個路徑。同一建置中處於等待狀態的 Service Worker 無法證明跨建置復原有效。

## 在本機轉換 Word 文件 {#local-word-conversion}

選用的 macOS 轉接器透過 `sandbox-exec` 禁用轉換器的網路存取。請將 `pandoc` 加入 `PATH`。讀取 DOC 或輸出 DOC、PDF 還需要 `soffice`，讀取 PDF 需要 `pdftotext`。掃描版 PDF 須有文字層。輸入輸出格式必須不同，目標檔案應使用新路徑。輸入和輸出每個必須控制在 24 MiB 以內。[瀏覽器格式支援](../../../docs/writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

若要透過 LibreOffice 測試瀏覽器匯出 DOC，請確保 `soffice` 在 `PATH` 中，先停止常規預覽，再在單獨的終端機中執行以下指令。請用虛構的學習檔案驗證轉換器。

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

開啟 `http://127.0.0.1:8787` 測試 DOC 匯出。產生的 DOCX 檔案超過 4,000,000 位元組時，Lingfern 會使用內建轉換器。

## 維護 {#maintenance}

新增相依套件時，請更新[「關於」頁的署名清單](../../../content/about-credits.json)，執行 `npm run notices` 和 `npx vitest run tests/aboutCredits.test.ts`，並在建置後的站點核查來源連結和離線許可副本。使用經過改編的資源時，也要注明來源。

[結構樹語言識別](../../../src/shared/tree-language.ts)在本機使用超小型 ELD 模型。調整語言識別或[分析器選擇](../../../docs/tree-analyzers.md)時，請執行 `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts`。

`npm run dictionary:index` 會產生詞典搜尋建議、詞形對照表和詞性索引。`npm run dictionary:check` 只會核對這些檔案。

執行 `npm run tree:lexicon` 重新產生結構樹詞典。修改提取規則後，用 `python3 scripts/build-dictionary.py --clause-frames release.zip --check` 核對結果。存在附著歧義或無法確定詞類的情況時，需結合上下文復核。[模型建置](../../../scripts/tree-neural/README.md) · [資源套件](../../../community-content.md#reference-resources)

[原始碼還原](../../../docs/project-backups.md) · [檔案備份](../../../README.md#readme-backup) · [身分驗證設定](../../../worker/identity-setup.md) · [發布與還原](../../../docs/release-runbook.md)
