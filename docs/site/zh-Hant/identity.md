---
title: "身分驗證、儲存庫同步與 MCP 環境設定"
description: "說明如何在獨立環境中驗證 GitHub 身分、私人儲存庫同步和 MCP 連線，分別列出本機開發與正式環境的設定需求。"
---

`https://lingfern.com` 沿用現有的正式環境 GitHub App 和 Worker 繫結。[`wrangler.jsonc`](../../../wrangler.jsonc) 列出各項繫結與 App 的公開識別碼。[發佈與復原](../../../docs/release-runbook.md)說明授權要求和[實際服務驗收範圍](../../../docs/release-runbook.md#acceptance-boundaries)。每次部署的結果分開記錄。

## 本機開發 {#local-development}

在本機學習無須遠端憑證。

若要在預覽中使用本機身分驗證資料，請將現有的移轉套用至模擬資料庫。

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

啟動[本機預覽或開發伺服器](../../../docs/development.md#local-preview)。使用暫時的瀏覽器設定檔測試 API。核對已儲存的資料時，前端的通訊協定、主機名稱和連接埠須與儲存時一致。

在本機使用 GitHub 登入，需要另行核准的開發用 GitHub App。回呼網址為 `http://127.0.0.1:8787/api/auth/callback`，安裝後的返回路徑為 `/api/auth/setup`。獲准驗證實際服務時，請使用專屬的私人儲存庫，只授予 Metadata 讀取權限與 Contents 讀寫權限，並啟用權杖到期機制。請勿授予電子郵件、管理、工作流程、建立或刪除儲存庫的權限。

將核准的開發環境設定寫入 Git 忽略的 `.dev.vars.local`。請勿將伺服器憑證放入 Git、聊天、`VITE_*` 變數、螢幕截圖或備份。

| 變數/繫結 | 目的 |
|---|---|
| `GITHUB_CLIENT_ID` | GitHub App 的公開用戶端 ID |
| `GITHUB_CLIENT_SECRET` | 在伺服器端交換授權碼、處理權杖 |
| `GITHUB_WEBHOOK_SECRET` | 根據原始請求本文驗證 Webhook 簽章 |
| `TOKEN_ENCRYPTION_KEY` | 用於 GitHub 權杖的固定金鑰。將 32 個隨機位元組以標準 Base64 編碼 |
| `SHARE_ENCRYPTION_KEY` | 用於暫時分享、Agent 請求及回覆的另一把固定金鑰。將另外 32 個隨機位元組以標準 Base64 編碼 |
| `GITHUB_APP_SLUG` | 選填的 GitHub App 公開短名稱（slug），須經過驗證。未設定時使用安裝設定 |
| `SYNC_ENABLED` | 設為 `true` 並備齊身分驗證所需的繫結與金鑰，才能啟用同步 |

## 正式環境維護 {#production-maintenance}

變更資源、網域、憑證或資料庫遷移前，須針對具體操作取得授權。核對相關設定，保留正式環境的資源 ID。金鑰只保存在 Worker 端，請勿寫入原始碼匯出檔或前端資源。設定金鑰的命令可能上傳或部署 Worker，須遵循核准的正式環境作業流程。

兩把金鑰須彼此獨立且保持穩定。遺失權杖金鑰後，已儲存的 GitHub 權杖將無法解密。更換分享金鑰後，現有快照與待處理的 Agent 任務資料將無法解密。請依審核過的復原方案撤銷相關授權或讓它到期。伺服器管理金鑰，可以解密資料。此處不提供端對端加密。回復程式碼無法還原金鑰或 D1 資料。

| 端點 | 目的 |
|---|---|
| `/api/auth/callback` | GitHub 授權回呼 |
| `GET /api/auth/setup` | 核對帳戶和 GitHub App 的安裝授權範圍，然後返回設定 |
| `POST /api/sync/inspect` | 確認所選儲存庫為私有儲存庫，核驗存取權限、儲存庫內容和既有的檔案標記 |
| `POST /api/sync/bind` | 確認後再次核驗儲存庫，若缺少 `profile.json` 則建立該檔案，再儲存綁定關係 |
| `/api/auth/webhook` | 接收已簽署的 GitHub Webhook |
| `/mcp` | 透過 Streamable HTTP 提供分享快照、目錄工具及 Agent 任務 |
| `GET /api/ai/agents?discover=1` | 查詢目前瀏覽器和分頁群組能否配對及有哪些使用中的用戶端。登入後也可查詢已授權的 OAuth 用戶端 |
| `POST /api/ai/agents/pair` | 簽發一次性票據、由指定用戶端兌換票據，或中斷用戶端配對 |
| `POST /api/ai/agents/pair/{connectionId}` | 使用瀏覽器 Cookie 和分頁群組傳送、輪詢、確認接收或取消配對任務 |
| `POST /api/ai/agents/{connectionId}` | 使用網站登入工作階段和 CSRF 權杖管理 OAuth 用戶端任務 |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | 啟動授權、登入後繼續授權、簽發權杖與註冊用戶端 |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth 發現 |

Webhook 須使用已獲核准且 GitHub 能連線的 HTTPS 網址，並啟用 SSL 驗證。勾選 `repository` 事件。GitHub 也會傳送 `github_app_authorization`、`installation` 和 `installation_repositories`。GitHub 無法直接將事件推送至 localhost。請勿為此建立連線通道。

## 寫作中的 MCP 連線 {#writing-mcp-connections}

寫作、結構樹、成長作品創作及閱讀或聽力評分可以使用同一個連線。網站配對、透過 OAuth 讀取已分享的練習、呼叫外部工具須分別授權。設定方式見[用戶端指南](../../../docs/mcp-clients.md)。

啟用[外部 Agent 模型](../../../docs/mcp-clients.md#answer-website-tasks)前，經授權對設定的 `AUTH_DB` 套用 [OAuth Agent](../../../worker/migrations/0009_mcp_agents.sql) 及[網站配對](../../../worker/migrations/0010_agent_pairs.sql)遷移，設定上文的固定 `SHARE_ENCRYPTION_KEY`。讓 Worker 處理 `/api/*` 及 `/mcp`，保留同源 Cookie 與請求標頭，並略過快取。網站與 Agent 連線到相同的部署網址，學習者無需本機中繼服務。純靜態託管無法執行這些端點。

網站透過 `/api/ai/agents/pair` 簽發一次性邀請。用戶端一律連線至 `/mcp`。配對權杖只允許呼叫 `agent_next` 和 `agent_reply`。Worker 檢查專用前綴、已存摘要及有效期限，驗證失敗時不會改用帳戶權限。OAuth 使用受保護資源及 `mcp:read`、`contexts:read` 權限範圍。這兩種方式都無須加入外部工具允許清單。僅限本機的預覽可建立獨立配對資料表與暫時金鑰。預覽重新啟動後須重建工作階段。公開部署嚴禁啟用 `LOCAL_AUTH`。

在 `WRITING_MCP_ENDPOINTS` 填入允許寫作、結構樹、成長作品和練習評分呼叫的 HTTPS 網址，多個網址以逗號分隔。完整網址和路徑須與**MCP 伺服器 → 外部工具**或寫作擴充功能中的設定完全一致。請勿包含查詢參數、片段、登入憑證或明示的連接埠。留空會停用外部工具。若需權杖，由使用者自行在連線設定中填入。[使用者設定](../../../docs/writing.md#imported-extensions)

在本機測試時，將 `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` 的範例網址換成可信服務的公開網址。請勿透過命令列傳遞憑證。代理只接受完全相符的網址，並拒絕重新導向。保留僅允許連線至公用網路的請求路由與同源 CSP。代理無法存取學習者電腦的迴送位址，也不能啟動本機程式。連接 stdio 服務需要獨立管理且經過驗證的 Streamable HTTP 橋接服務。請勿開放通用命令介面、檔案系統存取或任意轉送代理。

模型與工具分別使用同源的獨立路由。Worker 使用所選服務商的金鑰驗證模型請求。工具的短期權杖只傳給獲准的對應伺服器。請勿將請求本文和授權標頭寫入記錄、快取或分析系統。網站配對以瀏覽器 Cookie 和分頁群組識別任務。OAuth 任務需要網站登入工作階段、CSRF 防護和獨立的用戶端授權。兩種方式不共用憑證。任務資料會加密儲存，取消、確認接收或到期清理後移除。

## 相關路徑變更後的驗證 {#verification-when-these-paths-change}

使用隔離的模擬身分執行 `npm run test:sync` 和 `npm run test:mcp`。另行記錄經核准的實際服務驗證結果。請參閱[驗收範圍](../../../docs/release-runbook.md#acceptance-boundaries)。

選用測試 `npm run test:mcp -- --check-share-expiry` 會將一份模擬快照的有效期限縮短至 5 分鐘。另須預留環境準備與其餘 [MCP 和分享生命週期檢查](../../../tests/mcp-worker.mjs)的時間。
