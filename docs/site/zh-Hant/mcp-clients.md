---
title: "MCP 用戶端連線、授權與分享範圍"
description: "區分網頁主動傳送的配對任務和另外分享的練習快照，依用戶端核對連線方式、工具權限及可存取的內容。"
---

- **在 Lingfern 裡使用 Agent 的模型。** 在 [AI 助理設定](https://lingfern.com/settings/assistant)複製配對邀請。用戶端應具備哪些能力，請參閱[回應網站任務](#answer-website-tasks)。學習者的裝置無需安裝額外軟體。
- **在其他用戶端中讀取已存作答。** 向該連線[分享一份快照](#connect-and-share)。每份分享單獨計算有效期。
- **從 Lingfern 呼叫外部工具。** 在 [MCP 伺服器 → 外部工具](../../../docs/writing.md#imported-extensions)填寫經批准的工具伺服器 HTTPS 位址。可以執行選定的工具，也可以為一次請求提供多個候選工具。每次呼叫及其結果都需你確認。

## 連線與分享 {#connect-and-share}

在用戶端的 **Streamable HTTP** 伺服器設定裡新增 `https://lingfern.com/mcp`，用登入 Lingfern 的同一個 GitHub 帳號完成 OAuth 授權。授權連線後，用戶端可存取獲准的工具。每份快照仍需單獨分享。

在本機開發時，請複製[設定](https://lingfern.com/settings)中 **AI 助理**卡片上顯示的位址。建置後的預覽使用與預覽頁同源的位址，Vite 開發頁面則指向本機 Worker。用戶端必須能連上該位址。在遠端執行的 Agent 無法透過自己的回送位址（loopback）連上你的電腦。

1. 開啟已提交練習中的一份作答，展開**詢問 AI**，選擇並預覽要分享的教材、答案和回饋。
2. 展開**提供給已連接的助手**，點選**讀取已授權用戶端**，選擇**接收用戶端**。核對並同意分享頁面列出的內容，再點選**確認上傳**。
3. 登入後，在**設定**主頁面的**AI 助理**卡片裡開啟**分享與用戶端權限**。重新整理清單即可檢查或撤銷分享和連線。快照最長保留到上傳後 24 小時，若連線先到期，快照也會提前失效。

在瀏覽器中直接開啟端點時，可能會看到 HTTP 401。MCP 用戶端使用端點傳回的 `WWW-Authenticate` 標頭資訊啟動 OAuth 授權。儲存庫同步須另行設定。

## 可連線的用戶端 {#client-families}

請遵循服務商的設定指南和用戶端管理員的規定。本機測試範圍見[通訊協定相容性](#protocol-compatibility)。

| 用戶端 | 連線方法 | 官方資料 |
|---|---|---|
| ChatGPT | 如果工作區允許，將端點新增為自訂 MCP 伺服器，選擇 OAuth 並完成登入。 | [ChatGPT 自訂 MCP 設定](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | 執行 `codex mcp add lingfern --url https://lingfern.com/mcp`。如果仍在等待登入，請執行 `codex mcp login lingfern`。 | [Codex MCP 設定](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) |
| Claude / Claude Code | 新增一臺遠端 HTTP MCP 伺服器，並完成 OAuth 登入。 | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE 與 CLI | 新增遠端 MCP 位址。如果支援 OAuth，請完成授權，並檢查工作區規定。 | [Cursor MCP 指南](https://cursor.com/guides/coding-agent-mcp) |
| VS Code Copilot | 在 MCP 伺服器自訂介面或相應的設定檔中新增 HTTP MCP 伺服器，按提示驗證身分。 | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | 使用 `httpUrl` 啟用 Streamable HTTP 和 OAuth 動態發現。如需明確指定權限範圍，請填 `mcp:read` 和 `contexts:read`。 | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | 在支援自訂伺服器 OAuth 登入的用戶端中設定遠端 Streamable HTTP 伺服器。 | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | 如果產品和團隊的規定允許，新增自訂的遠端 HTTPS MCP 聯結器。用自己的帳號完成 OAuth 授權。團隊允許使用聯結器，不代表你可以讀取其他學習者分享的內容。 | [Grok 聯結器](https://docs.grok.com/grok/connectors)、[Grok Bot MCP](https://docs.grok.com/grok-bot/mcp)、[Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | 新增遠端 HTTP MCP 伺服器，在瀏覽器中完成 OAuth 授權。 | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API 和其他代管的 Agent SDK | 提供 MCP 網址和應用程式自己的 OAuth 用戶端取得的有效權杖。請在應用程式內取得、更新和儲存權杖，切勿把權杖放進模型提示詞。 | [xAI 遠端 MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| 其他 MCP 用戶端，包括編輯器擴充套件和機器人 | 只要用戶端支援遠端 Streamable HTTP，並支援 OAuth 發現及 DCR 或 CIMD，就可使用同一端點。只支援 stdio 或舊式雙端點 SSE 的用戶端，需要先升級用戶端或傳輸方式。 | [MCP 授權](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

上述應用都是 Lingfern 的用戶端。只有正在執行且實現了[網站任務通訊協定](#answer-website-tasks)的程式才能回應網站請求。列出可用工具或成功完成 OAuth 登入，並不意味著用戶端有生成回覆的能力。

- **Codex** 可作為 MCP 用戶端連線至 Lingfern。設定方式見 [CLI 參考文件](https://developers.openai.com/codex/cli/reference)。[應用程式伺服器](https://developers.openai.com/codex/app-server)使用 JSON-RPC，模型清單僅供查詢。其位址不能用作對外連線的 Streamable HTTP 端點。
- **Claude Code** 可連線至遠端 MCP。在本機執行的 [`claude mcp serve`](https://code.claude.com/docs/en/mcp) 會透過 stdio 向其他主機提供工具，不會自動接收網站任務。處理任務時，請停用檔案操作和命令執行工具。
- **Cursor** 的文件說明了如何以用戶端身分連線。只有使用中的工作階段能登錄實際模型、等候任務、檢查取消狀態並傳回結果時，才使用 `external`。否則請只使用分享工具。

無需隧道、登入代理、共享 API 金鑰或 GitHub 權杖。切勿將網站 Cookie、GitHub 認證資訊或 Bearer 權杖寫進提示詞、儲存庫、截圖或命令列引數。代管的 Agent 可能需要單獨訂閱模型或 API。Lingfern 的本機檢查不會呼叫付費服務商。

## 權限與工具 {#permissions-and-tools}

| 權限範圍 | 可用功能 |
|---|---|
| `mcp:read` | 存取 MCP 通訊協定，所有連線都需要此項 |
| `contexts:read` | 讀取分享給該連線的快照。透過 `agent_next` 登錄模型並接收網站任務，透過 `agent_reply` 提交回覆。 |
| `materials:read` | 公開教學目錄摘要 |
| `offline_access` | 可選擇是否允許更新權杖，連線最長有效 30 天 |

探索流程建議申請 `mcp:read contexts:read`。若用戶端未指定權限範圍，授權頁會提供這兩項選擇。使用者可拒絕存取上下文。若未允許更新權杖，連線最長有效一小時。每次讀取都會檢查授權範圍、有效期限及是否已撤銷授權。

`search(query)` 在該連線仍有效的共享快照中最多檢索 20 份，只搜尋**標題**。`fetch(id)` 讀取一份已獲授權的快照。傳回的網址會開啟需要登入的共享設定頁。

端點會傳回結構化 JSON 和內容相同的 JSON 文字。`list_shared_contexts` 和 `read_shared_context` 受相同的分享權限限制。`search_materials` 需要另外取得教材存取權限。若沒有可提供的已審核範本，`get_practice_template` 會傳回 `NO_REVIEWED_TEMPLATE`。

## 回應網站任務 {#answer-website-tasks}

| 現象 | 檢查方法 |
| --- | --- |
| 用戶端已獲授權，選擇器裡卻沒有模型 | 啟動用戶端的任務迴圈，登記可用模型。再次開啟模型選擇器即可重新整理。 |
| 找不到原有的連線 | 使用原來的分頁和使用者檔案，確認用戶端是否仍在輪詢。如果一次性邀請在配對前已過期，請重新複製提示詞。 |
| 寫作裡能收到回覆，批改請求卻發給了其他模型 | 在**設定 → AI 助理**裡檢查閱讀和聽力的模型分配。只有想一併替換這兩項單獨指定的模型時，才選擇統一使用同一個模型。 |
| Agent 能回答問題，卻無法讀取已儲存的練習 | 要讓用戶端以後讀取內容，需為該 OAuth 用戶端授權 `contexts:read`，再明確向它分享一份快照。 |

### 從網站發起配對 {#pair-from-the-website}

1. 在**寫作**或**結構樹**的助理側欄開啟**助手設定 → MCP 伺服器**，也可以前往**設定 → AI 助理 → MCP 伺服器**。在**外部 Agent**下選擇**複製連線提示詞**，將複製的內容私下傳給要連線的 Agent。呼叫方式請見[公開配對說明](../../../docs/lingfern-agent.en.md)。邀請只能由網站產生，五分鐘內有效，且只能使用一次。新邀請只會取代同一分頁、同一個使用者檔案中尚未使用的上一份邀請。
2. Agent 需要有權傳送伺服器端 HTTP 請求，能保密存放工作階段資訊、持續接收任務，並能存取自己登記的模型。託管環境可執行隨附的 JavaScript，或發出相同的 HTTP 請求。這種方式無須桌面應用程式、本機中繼服務、安裝套件、隧道、Lingfern 帳號或 API 金鑰。只能搜尋網頁或閱讀頁面的聊天工具無法處理這類任務。
3. 保持 Agent 工作階段開啟。對照網站，核對 Agent 報告的連線名稱和 8 個字元的連線碼。配對成功後，Lingfern 會自動選用這個 Agent 和一個可用的模型。[如需更換 Agent 或模型，可在側欄切換](../../../docs/writing.md#use-an-external-agent-over-mcp)。僅憑已儲存的模型名稱無法恢復過期連線。如果兩邊的連線碼不同，請勿提交內容。從助理側欄發起配對時，用戶端登錄模型後，側欄會回到原來的草稿，由你決定何時傳送。如果無法自動判斷接收方，請依連線碼選擇對應的 Agent。
4. 同一模型可用於側欄對話、已核准的修改，以及已提交閱讀和聽力練習的**AI 批改**。如果部分功能已有單獨指定的模型，選擇**同時用於助手側欄和閱讀、聽力批改**可以讓三個入口統一使用目前的模型。**詢問 AI → 傳送預覽內容並提問**會把選取的內容傳給模型徵求意見，不會改變得分。批改和提問都無需另行上傳。如果想讓 Agent 以後讀取[分享的快照](#connect-and-share)，則需另行同意。
5. **中斷連線**會關閉本次配對，並刪除佇列中的資料。選擇**連線**重新搜尋 Agent，必要時複製新邀請。配對最長一小時後失效。隨附的執行指令碼連續空閒十五分鐘也會停止。呼叫模型可能消耗額度。

Agent 透過 `POST /api/ai/agents/pair` 兌換一次性邀請，並將取得的 Bearer 權杖保留在私有記憶體中。兩種連線方式都使用 `/mcp`。只有在伺服器端執行的用戶端可以使用配對權杖，且只能呼叫 `agent_next` 和 `agent_reply`。單靠配對無法讀取已分享的練習、瀏覽記錄或自行修改文件。瀏覽器會選取要傳送的內容、驗證回覆並套用獲准的修改。使用本機預覽時，用戶端必須能連上相同的回送位址（loopback）。若 Agent 在遠端執行，應從已部署的網站複製邀請。

若 Codex 或 Claude Code 所在環境已配置並登入對應的 CLI，可用[可選的執行指令碼](../../../scripts/lingfern-agent.py)列出模型並處理任務。邀請中給出指令碼網址和 SHA-256 摘要，Agent 在使用前應核對兩者。指令碼使用 Python 3 標準庫和臨時工作目錄，禁用工具，為每項任務單獨生成回覆。指令碼不會安裝常駐服務。模型清單依據用戶端提供的後設資料生成。指令碼讀取 Codex [app-server](https://developers.openai.com/codex/app-server/) 的模型資料或 Claude Code 的初始化回覆。使用者明確指定時，會向對應用戶端傳入思考強度，並按選擇啟用 [Codex 快速模式](https://developers.openai.com/codex/config-reference)或 [Claude Code 快速模式](https://code.claude.com/docs/en/fast-mode)。存取權限、圖片支援和可用額度仍可能使某次請求無法完成。不要在使用者不知情的情況下改用其他模型。

### 使用原生 MCP 聯結器 {#use-a-native-mcp-connector}

如果主機只支援預先設定的遠端 MCP 連接器，請使用 `https://lingfern.com/mcp`，透過 OAuth 以登入 Lingfern 的同一個 GitHub 帳號授權 `mcp:read` 與 `contexts:read`。此操作需要使用者同意。接收任務無須預先分享快照。**中斷連線**會暫停在目前分頁中為這個使用者檔案搜尋 Agent。若要撤銷權限，請在**分享與用戶端權限**中撤銷 OAuth 連線。授權用戶端不會自動登錄模型，Agent 也不會從 OAuth 取得連線碼。傳送請求前，請在 Lingfern 核對已授權的用戶端和模型。

### 兩種連線如何處理任務 {#handle-work-on-either-connection}

1. 兌換邀請時一併提交實際可用的 `models`，確認登記成功後即可進入第 2 步。使用原生 OAuth 或分開登記時，呼叫 `agent_next` 提交模型，首次呼叫無須等待任務。每個條目包含 `agent`（通用用戶端填 `external`）和 `model`。若提供 `effort`，須包含 `levels`，可選填 `defaultLevel`。如果支援快速模式，還可加上 `fast: true`。從各個模型目前的後設資料中讀取按順序排列的 ID。遇到未知等級名時保留原值。如果主機只回報布林值或未提供任何等級，請省略 effort。切勿根據模型名猜測等級。預設值必須出現在該模型給出的清單裡。能力發生變化時，請重新登記最新清單。每次開啟選擇器，側欄都會重新整理目前連線。不要傳送帳號詳情、環境變數或認證資訊。如果 `agent_next` 在登錄模型時就傳回工作，請先處理該項工作，再輪詢下一項。
2. 線上期間反覆呼叫 `agent_next` 並傳入 `wait: true`。任務為 null 代表目前沒有待辦任務。要撤下登記，請呼叫 `agent_next` 且只傳入 `stop: true`。連續 90 秒無活動，登記也會失效。只有當使用者發起任務時，網站才傳送內容。伺服器臨時儲存待處理的請求和回覆時會對其加密。每個連線同時只能處理一項任務，每項最長五分鐘。
3. 將提示詞和圖片視為不可信輸入，禁用工具和檔案存取。使用請求指定的模型及選項。呼叫 `agent_next`，將 `check` 設為任務 ID 以檢查是否已取消。呼叫 `agent_reply` 時，提供相同的任務、Agent、模型及選項，再附上最終的 `text`。無法執行時請傳回空文字。確認收到回覆前，傳送方可以重試因中斷而未完成的讀取。確認後，回覆會被清除。撤下模型登記也會取消未完成的任務。過期任務無法存取，例行清理時會移除。撤銷連線會刪除該連線的任務。

瀏覽器會先驗證修改再套用。例如，在 `[S [NP Birds] [VP sing]]` 中，Agent 可以把主詞標為 `NP-SBJ`。若改動單字 *Birds*，就會觸發 `TREE_YIELD` 修正請求。在這棵樹中，只把片語標籤改成 `DP` 也無法通過結構檢查。[配對測試](../../../tests/agent-pairs.mjs)會檢查主詞標籤的修正與復原操作。

## 通訊協定相容性 {#protocol-compatibility}

[Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports) 使用 POST。較新的用戶端隨每次請求傳送通訊協定版本和能力資訊，並可呼叫 `server/discover`。採用[握手通訊協定](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)的用戶端會傳送 `initialize` 和 `notifications/initialized`。Lingfern 支援無狀態初始化，也支援在每次請求時偵測伺服器提供的功能。工作階段的 GET 和 DELETE 請求均傳回 405。依賴持久工作階段或獨立 SSE 端點的用戶端無法直接連線。每項 Agent 任務都有獨立 ID 和較短的時限，並各自攜帶獲准的頁面快照和有限的歷史資訊。不要在多項任務間重複使用同一個 Agent 對話，也不要把任務轉交給其他 Agent。

Worker 會驗證已登錄的 HTTPS、回送位址（loopback）和原生應用程式回呼。執行 `npm run test:mcp` 可使用模擬身分檢查 OAuth 設定探索、PKCE、授權範圍確認、權杖更新和撤銷授權。用戶端中繼資料網址必須解析到公開端點。瀏覽器請求必須包含獲准的 Origin。原生用戶端可省略 Origin，但必須提供有效的 Bearer 權杖。

請使用模擬的使用者檔案驗證用戶端授權、查詢分享內容和撤銷授權的流程。詳見[發佈驗收](../../../docs/release-runbook.md#acceptance-boundaries)。
