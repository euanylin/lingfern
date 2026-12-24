---
title: "身分驗證、儲存庫同步與 MCP 環境設定"
description: "說明如何在獨立環境中驗證 GitHub 身分、私人儲存庫同步和 MCP 連線，分別列出本機開發與正式環境的設定需求。"
---

重用現有的生產環境 GitHub App 和 Worker 繫結 `https://lingfern.com`。[`wrangler.jsonc`](../../../wrangler.jsonc) 列出了繫結和公共 App 識別符號。[釋出與恢復](../../../docs/release-runbook.md) 定義了授權和 [真實提供者檢查](../../../docs/release-runbook.md#acceptance-boundaries)。為每個部署單獨記錄結果。

## 本地開發 {#local-development}

本地學習無需遠端憑證。

對於使用本地身份狀態的預覽，對模擬資料庫應用當前的遷移：

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

啟動 [本地預覽或開發伺服器](../../../docs/development.md#local-preview)。使用臨時瀏覽器檔案進行 API 測試，檢查儲存資料時保持相同的前端源地址。

本地真實登入需要一個單獨授權的GitHub App開發。其回撥地址為 `http://127.0.0.1:8787/api/auth/callback`，安裝返回值為 `/api/auth/setup`。對於已授權的真實提供者驗證，請選擇一個專用的私有倉庫，並授予後設資料讀取、內容讀取/寫入以及令牌過期許可權。將郵件、管理、工作流、倉庫建立和刪除許可權從應用中移除。

將授權的開發變數值放入忽略的 `.dev.vars.local` 中。確保伺服器值不會出現在 Git、聊天記錄、`VITE_*`、截圖和備份中。

| 變數/繫結 | 目的 |
|---|---|
| `GITHUB_CLIENT_ID` | 公共應用客戶端識別符號 |
| `GITHUB_CLIENT_SECRET` | 伺服器端程式碼/令牌操作 |
| `GITHUB_WEBHOOK_SECRET` | 原始體 Webhook 驗證 |
| `TOKEN_ENCRYPTION_KEY` | 穩定生成 32 個隨機位元組，使用標準 Base64 編碼用於 GitHub 令牌 |
| `SHARE_ENCRYPTION_KEY` | 一個不同的穩定 32 位元組 Base64 金鑰，用於臨時共享、代理請求和回覆 |
| `GITHUB_APP_SLUG` | 可選的已驗證公共 App slug；否則使用安裝設定 |
| `SYNC_ENABLED` | 必須提供 `true` 以及同步可用性的必需身份繫結/金鑰 |

## 生產環境維護 {#production-maintenance}

資源、域、憑證及遷移變更需要明確審批。檢查受影響的配置並保留生產環境 ID。將金鑰儲存在 Worker 中，且與原始碼匯出和前端資產分離。密令命令可以上傳或部署 Worker 版本，因此請遵循已批准的生產流程。

令牌和共享金鑰必須保持不同且穩定。丟失令牌金鑰將導致上游令牌無法讀取；共享金鑰輪換將使現有快照和待處理代理資料包無法讀取。應在經過審查的輪換/恢復計劃下撤銷或過期受影響的授權。伺服器管理的加密並非端到端加密；程式碼回滾無法恢復金鑰或D1資料。

| 端點 | 目的 |
|---|---|
| `/api/auth/callback` | GitHub 授權回撥 |
| `/api/auth/setup` | 已驗證賬號/安裝/倉庫配置 |
| `/api/auth/webhook` | GitHub Webhook 簽名 |
| `/mcp` | 可流式傳輸的 HTTP MCP 用於共享快照、目錄工具和代理任務 |
| `GET /api/ai/agents?discover=1` | 此瀏覽器和標籤頁的配對可用性及活躍客戶端。已登入的會話還可以發現授權的 OAuth 客戶端。 |
| `POST /api/ai/agents/pair` | 發放一次性票據，由目標客戶端兌換，或斷開配對客戶端 |
| `POST /api/ai/agents/pair/{connectionId}` | 使用瀏覽器Cookie和標籤組傳送、輪詢、確認或取消配對作業 |
| `POST /api/ai/agents/{connectionId}` | 使用網站會話和CSRF令牌管理OAuth客戶端作業 |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | 提供商授權、恢復、令牌和客戶端註冊 |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth 發現 |

Webhook 需要可訪問的授權 HTTPS 和 SSL 驗證。請選擇 `repository` 事件；GitHub 還提供 `github_app_authorization`、`installation` 和 `installation_repositories`。本地主機（localhost）無法接收交付；請勿新增訪問隧道。

## 寫作中的 MCP 連線 {#writing-mcp-connections}

同樣的連線機制也可以用於寫作、構建知識結構、輔助創作過程，以及進行閱讀或聽力評估。網站配對功能、透過OAuth授權訪問共享練習功能，以及外部工具的訪問許可權，都擁有獨立的許可權設定。有關具體的設定方法，請參考[客戶端指南](../../../docs/mcp-clients.md)。

對於 [外部代理模型](../../../docs/mcp-clients.md#answer-website-tasks)，在啟用站點之前，請對配置的 `AUTH_DB` 應用 [OAuth 代理](../../../worker/migrations/0009_mcp_agents.sql) 和 [網站配對](../../../worker/migrations/0010_agent_pairs.sql) 遷移，並將穩定的 `SHARE_ENCRYPTION_KEY` 設定為最新版本。保持 `/api/*` 和 `/mcp` 透過 Worker 路由，保留同源 Cookie 和頭資訊，並繞過快取。網站和代理連線到已部署的源伺服器。學習者無需本地中繼。僅支援靜態內容的主機無法執行這些端點。

網站透過 `/api/ai/agents/pair` 發出一次性邀請。存在一個 MCP URL，即 `/mcp`。配對憑證只能使用 `agent_next` 和 `agent_reply`。Worker 會匹配其預留字首，並驗證儲存的摘要和租約，不會回退到賬戶許可權檢查。 OAuth 客戶端使用現有的受保護資源和範圍，包括 `mcp:read` 和 `contexts:read`。兩個路由均無需配置 outbound 允許列表條目。本地預覽模式可以建立自己的獨立配對錶以及一個臨時的加密金鑰。重啟預覽後重新開始會話。在公共部署中絕不要啟用 `LOCAL_AUTH`。

將 `WRITING_MCP_ENDPOINTS` 設定為寫作、結構樹、成長藝術作品和練習評分功能的 outbound 連線所信任的 HTTPS 終端 URL 列表，使用完整 URL（包括路徑），與 **MCP 伺服器 → 外部工具** 或寫作擴充套件程式中輸入的完全一致。省略查詢引數、片段、憑證和顯式埠。空的允許列表將禁用外出介面卡。使用者在自己的連線控制中輸入任意承載令牌。[終端使用者設定](../../../docs/writing.md#imported-extensions)

本地測試時，請使用 `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp`，並將可信的公共服務 URL 替換進去。切勿在命令列中傳遞憑證。代理會精確檢查 URL 並拒絕重定向。保持僅公開訪問的獲取路由以及同源 CSP。無法連線到學習者的迴環或啟動本地可執行檔案。一個 stdio 服務需要一個獨立管理且已認證的 Streamable HTTP 代理。切勿暴露通用 shell、檔案系統或開放的轉發代理。

模型和工具請求使用獨立的同源路由。僅批准的工具請求可以攜帶其伺服器的短期承載令牌。Worker必須看到所選提供商的金鑰，以構建上行認證。將請求體和授權頭從日誌、快取和分析中排除。代理路徑使用已認證的網站會話、CSRF保護以及單獨的OAuth授權碼。它在取消、確認或過期清理前，會加密儲存作業資料。兩條路徑不交換憑據。

## 相關路徑變更後的驗證 {#verification-when-these-paths-change}

使用 `npm run test:sync` 和 `npm run test:mcp` 配合獨立的合成身份。單獨記錄任何授權的真實提供商證據。[接受邊界](../../../docs/release-runbook.md#acceptance-boundaries)

允許五分鐘進行可選的加速過期測試（`npm run test:mcp -- --check-share-expiry`）。[MCP 和生命週期檢查](../../../tests/mcp-worker.mjs)
