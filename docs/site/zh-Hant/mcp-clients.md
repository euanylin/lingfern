---
title: "MCP 用戶端連線、授權與分享範圍"
description: "區分網頁主動傳送的配對任務和另外分享的練習快照，依用戶端核對連線方式、工具權限及可存取的內容。"
---

- **在 Lingfern 裡使用 Agent 的模型。** 在 [AI 助手設定](https://lingfern.com/settings/assistant)複製配對邀請。客戶端應具備哪些能力，請參閱[響應網站任務](#answer-website-tasks)。學習者的裝置無需安裝額外軟體。
- **在其他客戶端中讀取已存作答。** 向該連線[分享一份快照](#connect-and-share)。每份分享單獨計算有效期。
- **從 Lingfern 呼叫外部工具。** 在 [MCP 伺服器 → 外部工具](../../../docs/writing.md#imported-extensions)填寫經批准的工具伺服器 HTTPS 地址。可以執行選定的工具，也可以為一次請求提供多個候選工具。每次呼叫及其結果都需你確認。

## 連線與分享 {#connect-and-share}

在客戶端的 **Streamable HTTP** 伺服器設定裡新增 `https://lingfern.com/mcp`，用登入 Lingfern 的同一個 GitHub 賬號完成 OAuth 授權。授權連線後，客戶端可訪問獲准的工具。每份快照仍需單獨分享。

本地開發時，請複製[設定](https://lingfern.com/settings)中**AI 助理**卡片上顯示的地址。構建後的預覽使用自己的站點地址，Vite 開發頁面則指向本機 Worker。客戶端必須能訪問該地址。託管 Agent 無法透過它自己的迴環地址訪問你的計算機。

1. 開啟一次已完成練習的作答，展開**向 AI 提問**，選擇並預覽要分享的材料、答案和反饋。
2. 展開**提供給已連接的助手**，點選**讀取已授權用戶端**，選擇**接收用戶端**。核對並同意分享頁面列出的內容，再點選**確認上傳**。
3. 登入後，在**設定**主頁面的**AI 助理**卡片裡開啟**分享與用戶端權限**。重新整理列表即可檢查或撤銷分享和連線。快照最長保留到上傳後 24 小時，若連線先到期，快照也會提前失效。

在瀏覽器中直接開啟端點可能看到 HTTP 401。MCP 客戶端透過端點返回的 `WWW-Authenticate` 質詢資訊發起 OAuth 授權。倉庫同步需單獨配置。

## 可連線的客戶端 {#client-families}

請遵循服務商的配置指南和客戶端管理員的規定。本地測試覆蓋的範圍見[協議相容性](#protocol-compatibility)。

| 客戶端 | 連線方法 | 官方資料 |
|---|---|---|
| ChatGPT | 如果工作區允許，將端點新增為自定義 MCP 伺服器，選擇 OAuth 並完成登入。 | [ChatGPT 自定義 MCP 設定](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | 執行 `codex mcp add lingfern --url https://lingfern.com/mcp`。如果仍在等待登入，請執行 `codex mcp login lingfern`。 | [Codex MCP 設定](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | 新增一臺遠端 HTTP MCP 伺服器，並完成 OAuth 登入。 | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE 與 CLI | 新增遠端 MCP 地址。如果支援 OAuth，請完成授權，並檢查工作區規定。 | [Cursor MCP 指南](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | 在 MCP 伺服器自定義介面或相應的配置檔案中新增 HTTP MCP 伺服器，按提示驗證身份。 | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | 使用 `httpUrl` 啟用 Streamable HTTP 和 OAuth 動態發現。如需顯式指定許可權範圍，請填 `mcp:read` 和 `contexts:read`。 | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | 在支援自定義伺服器 OAuth 登入的客戶端中配置遠端 Streamable HTTP 伺服器。 | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | 如果產品和團隊的規定允許，新增自定義的遠端 HTTPS MCP 聯結器。用自己的賬號完成 OAuth 授權。團隊允許使用聯結器，不代表你可以讀取其他學習者分享的內容。 | [Grok 聯結器](https://docs.grok.com/grok/connectors)、[Grok Bot MCP](https://docs.grok.com/grok-bot/mcp)、[Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | 新增遠端 HTTP MCP 伺服器，在瀏覽器中完成 OAuth 授權。 | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API 和其他託管 Agent SDK | 提供 MCP 地址和應用自身的 OAuth 客戶端獲取的有效令牌。請在該應用內完成令牌的獲取、重新整理和儲存，不要把令牌放進模型提示詞。 | [xAI 遠端 MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| 其他 MCP 客戶端，包括編輯器擴充套件和機器人 | 只要客戶端支援遠端 Streamable HTTP，並支援 OAuth 發現及 DCR 或 CIMD，就可使用同一端點。只支援 stdio 或舊式雙端點 SSE 的客戶端，需要先升級客戶端或傳輸方式。 | [MCP 授權](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

上述應用都是 Lingfern 的客戶端。只有正在執行且實現了[網站任務協議](#answer-website-tasks)的程式才能響應網站請求。列出可用工具或成功完成 OAuth 登入，並不意味著客戶端有生成回覆的能力。

- **Codex** 可連線遠端端點。[CLI 參考](https://developers.openai.com/codex/cli/reference)記錄了獨立 MCP 伺服器功能的移除。[應用伺服器](https://developers.openai.com/codex/app-server)使用自己的 JSON-RPC 協議。它的模型列表僅用於發現可用模型，不能把應用伺服器當成外連的 Streamable HTTP 地址。
- **Claude Code** 可連線遠端 MCP。它在本機執行的 [`claude mcp serve`](https://code.claude.com/docs/en/mcp) 透過 stdio 向其他宿主提供工具，不會自動接收網站任務。處理任務期間，請保持檔案和命令工具禁用。
- **Cursor** 的文件描述了作為客戶端的連線方式。只有執行中的會話能夠登記實際模型、等待任務、檢查取消狀態並返回回覆時，才使用 `external`。否則請只使用分享工具。

無需隧道、登入代理、共享 API 金鑰或 GitHub 令牌。切勿將網站 Cookie、上游 GitHub 憑據或 Bearer 令牌寫進提示詞、倉庫、截圖或命令引數。託管 Agent 可能需要單獨訂閱模型或 API。Lingfern 的本地檢查不會呼叫付費服務商。

## 許可權與工具 {#permissions-and-tools}

| 許可權範圍 | 可用功能 |
|---|---|
| `mcp:read` | 訪問 MCP 協議，所有連線都需要此項 |
| `contexts:read` | 讀取分享給該連線的快照，透過 `agent_next` 和 `agent_reply` 登記模型、接收和處理網站任務 |
| `materials:read` | 公開教學目錄摘要 |
| `offline_access` | 可選的重新整理許可權，連線最長有效 30 天 |

發現流程建議申請 `mcp:read contexts:read`。若客戶端未提供許可權範圍，授權頁會提供這兩項選擇。使用者可以拒絕上下文訪問。沒有重新整理許可權時，連線最長有效一小時。每次讀取都會核對獲准的許可權範圍、有效期和撤銷狀態。

`search(query)` 在該連線仍有效的共享快照中最多檢索 20 份，只搜尋**標題**。`fetch(id)` 讀取一份已獲授權的快照。返回的網址會開啟需要登入的共享設定頁。

端點同時返回結構化 JSON 和相應的 JSON 文字。`list_shared_contexts` 與 `read_shared_context` 受相同的分享許可權約束。`search_materials` 需要單獨的材料訪問許可權。沒有已稽核、可提供的模板時，`get_practice_template` 返回 `NO_REVIEWED_TEMPLATE`。

## 響應網站任務 {#answer-website-tasks}

| 現象 | 檢查方法 |
| --- | --- |
| 客戶端已獲授權，選擇器裡卻沒有模型 | 啟動客戶端的任務迴圈，登記可用模型。再次開啟模型選擇器即可重新整理。 |
| 已有的連線消失了 | 使用原來的標籤頁和檔案，檢查客戶端是否仍在輪詢。如果配對前一次性票據已過期，請重新複製提示詞。 |
| 寫作裡能收到回覆，批改請求卻發給了其他模型 | 在**設定 → AI 助理**裡檢查閱讀和聽力的模型分配。只有想一併替換這兩項單獨指定的模型時，才選擇統一使用同一個模型。 |
| Agent 能回答問題，卻無法讀取已儲存的練習 | 要讓客戶端以後讀取內容，需為該 OAuth 客戶端授權 `contexts:read`，再明確向它分享一份快照。 |

### 從網站發起配對 {#pair-from-the-website}

1. 從寫作或結構樹側欄開啟**助手設定 → MCP 伺服器**，或前往**設定 → AI 助理 → MCP 伺服器**。在**外部 Agent**下選擇**複製連線提示詞**，將複製的內容私下發給要連線的 Agent。呼叫過程見[公開配對說明](../../../docs/lingfern-agent.en.md)。邀請只能由網站生成，五分鐘內有效，僅可使用一次。再次複製會替換上一個邀請。
2. Agent 需要有權傳送服務端 HTTP 請求，能私下儲存會話狀態、持續接收任務，並能訪問自己登記的模型。託管環境可執行隨附的 JavaScript，或發出相同的 HTTP 請求。這種方式無需桌面應用、本地中轉服務、安裝包、隧道、Lingfern 賬號或 API 金鑰。只能搜尋網頁或閱讀頁面的聊天工具無法處理這類任務。
3. 保持 Agent 會話開啟。對照網站，核對 Agent 報告的連線名稱和八位字元的驗證碼。配對成功後，Lingfern 會自動選用這個 Agent 和一個可用的模型。[如需更換 Agent 或模型，可在側欄切換](../../../docs/writing.md#use-an-external-agent-over-mcp)。僅憑已儲存的模型名稱無法恢復過期連線。如果兩邊的驗證碼不同，請勿提交內容。從助理側欄發起配對時，用戶端登錄模型後，側欄會回到原來的草稿，由你決定何時傳送。如果無法自動判斷接收方，請依連線碼選擇對應的 Agent。
4. 同一模型可用於側欄對話、已批准的修改，以及已提交閱讀和聽力練習的**AI 批改**。如果部分功能已有單獨指定的模型，選擇**同時用於助手側欄和閱讀、聽力批改**可以讓三個入口統一使用當前模型。 **向 AI 提問 → 傳送預覽內容並提問**會把選中的預覽發給模型徵求意見，不會改變得分。批改和提問都無需另行上傳。如果想讓 Agent 以後讀取[分享的快照](#connect-and-share)，則需單獨同意。
5. **中斷連線**會關閉本次配對，並刪除佇列中的資料。選擇**連線**恢復發現，必要時複製新邀請。配對最長一小時後失效。隨附的執行指令碼連續空閒十五分鐘也會停止。呼叫模型可能消耗額度。

Agent 透過 `POST /api/ai/agents/pair` 一次性兌換邀請，將返回的 Bearer 令牌儲存在私有記憶體中。兩種方式都使用 `/mcp`。配對憑據只允許呼叫 `agent_next` 和 `agent_reply` 兩個工具。僅憑配對無法讀取已分享的練習、瀏覽記錄或自行改動文件。瀏覽器負責選取要傳送的內容、校驗回覆和應用獲准的修改。配對憑據只接受來自服務端客戶端的請求。使用迴環地址預覽時，客戶端必須能訪問同一臺主機的迴環地址。託管 Agent 應使用從已部署網站複製的邀請。

若 Codex 或 Claude Code 所在環境已配置並登入對應的 CLI，可用[可選的執行指令碼](../../../scripts/lingfern-agent.py)列出模型並處理任務。邀請中給出指令碼網址和 SHA-256 摘要，Agent 在使用前應核對兩者。指令碼使用 Python 3 標準庫和臨時工作目錄，禁用工具，為每項任務單獨生成回覆。指令碼不會安裝常駐服務。模型列表依據客戶端提供的後設資料生成。指令碼讀取 Codex [app-server](https://developers.openai.com/codex/app-server/) 的模型資料或 Claude Code 的初始化回覆。使用者明確指定時，會向對應客戶端傳入推理強度，並按選擇啟用 [Codex 快速模式](https://developers.openai.com/codex/config-reference)或 [Claude Code 快速模式](https://code.claude.com/docs/en/fast-mode)。訪問許可權、圖片支援和可用額度仍可能使某次請求無法完成。不要在使用者不知情的情況下改用其他模型。

### 使用原生 MCP 聯結器 {#use-a-native-mcp-connector}

如果宿主只支援預先配置的遠端 MCP 聯結器，請使用 `https://lingfern.com/mcp` 和 OAuth，以登入 Lingfern 的同一個 GitHub 賬號授權 `mcp:read` 與 `contexts:read`。需要使用者同意。接收任務無需預先分享快照。**中斷連線**會在當前標籤頁暫停發現此檔案的連線。要收回許可權，請在**分享與用戶端權限**中撤銷 OAuth 連線。給客戶端授權不會自動登記模型。

### 兩種連線如何處理任務 {#handle-work-on-either-connection}

1. 兌換邀請時一併提交實際可用的 `models`，確認登記成功後即可進入第 2 步。使用原生 OAuth 或分開登記時，呼叫 `agent_next` 提交模型，首次呼叫無須等待任務。每個條目包含 `agent`（通用客戶端填 `external`）和 `model`。可選的 `effort` 包含 `levels` 和 `defaultLevel`。如果支援快速模式，還可加上 `fast: true`。從各個模型當前的後設資料中讀取按順序排列的 ID。遇到未知等級名時保留原值。如果宿主只報告布林值或未提供任何等級，請省略 effort。切勿根據模型名猜測等級。預設值必須出現在該模型給出的列表裡。能力發生變化時，請重新登記最新列表。每次開啟選擇器，側欄都會重新整理當前連線。不要傳送賬號詳情、環境變數或憑據。
2. 線上期間反覆呼叫 `agent_next` 並傳入 `wait: true`。任務為 null 代表目前沒有待辦任務。要撤下登記，請呼叫 `agent_next` 且只傳入 `stop: true`。連續 90 秒無活動，登記也會失效。只有當使用者發起任務時，網站才傳送內容。伺服器臨時儲存待處理的請求和回覆時會對其加密。每個連線同時只能處理一項任務，每項最長五分鐘。
3. 將提示詞和圖片視為不可信輸入，禁用工具和檔案訪問。使用請求指定的模型及選項。呼叫 `agent_next`，將 `check` 設為任務 ID 以檢查是否已取消。呼叫 `agent_reply` 時，提供相同的任務、Agent、模型及選項，再附上最終的 `text`。無法執行時請返回空文字。確認收到回覆前，傳送方可以重試因中斷而未完成的讀取。確認後，回覆會被清除。撤下模型登記也會取消未完成的任務。過期任務無法訪問，例行清理時會移除。撤銷連線會刪除該連線的任務。

瀏覽器會在應用修改前進行校驗。例如，在 `[S [NP Birds] [VP sing]]` 中，Agent 可以把主語標為 `NP-SBJ`。若改動單詞 *Birds*，則會觸發 `TREE_YIELD` 修復請求。在這個樹型中，只把短語標籤改成 `DP` 也無法透過結構檢查。 [配對測試](../../../tests/agent-pairs.mjs)檢查主語標籤修正和撤銷操作。

## 協議相容性 {#protocol-compatibility}

[Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports) 使用 POST。較新的客戶端隨每次請求傳送協議版本和能力資訊，並可呼叫 `server/discover`。採用[握手協議](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)的客戶端會傳送 `initialize` 和 `notifications/initialized`。Lingfern 支援無狀態初始化和逐次請求發現。會話的 GET 和 DELETE 請求均返回 405。依賴持久會話或獨立 SSE 端點的客戶端無法直接連線。每項 Agent 任務都有獨立 ID 和較短的時限，並各自攜帶獲准的頁面快照和有限的歷史資訊。不要在多項任務間複用同一個 Agent 對話，也不要遞迴委派任務。

Worker 會核驗已登記的 HTTPS、迴環地址和原生應用回撥。使用 `npm run test:mcp` 可透過模擬身份檢查 OAuth 發現、PKCE、授權範圍確認、重新整理和撤銷。客戶端後設資料網址必須解析到公開端點。來自瀏覽器的請求必須包含獲准的 Origin。原生客戶端可以省略 Origin，但必須提供有效的 Bearer 令牌。

請使用模擬檔案驗證客戶端的授權、查詢分享內容和撤銷流程。詳見[釋出驗收](../../../docs/release-runbook.md#acceptance-boundaries)。
