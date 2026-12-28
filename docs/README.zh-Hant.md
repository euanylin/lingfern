<a id="readme-top"></a>

# Lingfern

**[網站 ↗](https://lingfern.com)** · **[說明文件 ↗](https://lingfern.com/docs)**<br>
[本機開發](#readme-development) · [授權與致謝](#readme-license)

<a id="readme-languages"></a>

<details>
<summary>語言</summary>

<table>
<tbody>
<tr><td><a href="../README.md">English</a></td><td><a href="README.zh-CN.md">简体中文</a></td></tr>
<tr><td><a href="README.zh-Hant.md">繁體中文</a></td><td><a href="README.ja.md">日本語</a></td></tr>
<tr><td><a href="README.ko.md">한국어</a></td><td><a href="README.fr.md">Français</a></td></tr>
<tr><td><a href="README.es.md">Español</a></td><td><a href="README.de.md">Deutsch</a></td></tr>
<tr><td><a href="README.pt.md">Português</a></td><td><a href="README.it.md">Italiano</a></td></tr>
<tr><td><a href="README.ru.md">Русский</a></td><td><a href="README.ar.md">العربية</a></td></tr>
<tr><td><a href="README.hi.md">हिन्दी</a></td><td><a href="README.id.md">Bahasa Indonesia</a></td></tr>
</tbody>
</table>

</details>

Lingfern 是一款在瀏覽器中使用的英語練習、語言分析與寫作工具。閱讀與聽力練習適合 16 歲以上、學習目標為 A1–C2 的學習者，由裝置根據文章和錄音產生。下載所需教材後，無須帳號即可離線學習。

- **[今日](https://lingfern.com/today)** · 分別設定閱讀與聽力起點，單項練習或綜合訓練。完成後回顧原本的答案，中途離開也可以繼續作答。
- **[資料庫](https://lingfern.com/library)** · 查詢英語釋義與用法。IPA 發音表涵蓋 13 種語言，可任選兩種對照發音。
- **[結構樹](https://lingfern.com/library/trees)** · 用 7 種樹形分析英語句法，或查看 26 種語言的構詞過程。編輯後可匯出 JSON、SVG、PDF 或 LaTeX。
- **[寫作](https://lingfern.com/writing)** · 在同一個分頁編輯器中編輯 DOCX 與 Markdown，還原舊版本，或從 PDF 擷取文字。

草稿和學習紀錄預設儲存在瀏覽器中。選用 [GitHub 同步](#readme-sync)時，資料會存入你自己的專用私人儲存庫。需要 AI 回饋時，可以設定 API 服務，或透過 MCP 配對[外部 Agent](#readme-agents)。

<details>
<summary>句法樹與寫作範例</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/zh-hant/syntax-dark.webp">
  <img src="../public/docs-media/zh-hant/syntax.webp" width="760" alt="The birds sing. 的成分樹，The 和 birds 在同一分支下">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../public/docs-media/zh-hant/word-dark.webp">
  <img src="../public/docs-media/zh-hant/word.webp" width="760" alt="分頁編輯器中的範例短文 A walk by the river 和上方的格式工具列">
</picture>

</details>

<details>
<summary>原始碼導覽與本機檢查</summary>

[`src/app`](../src/app) 使用 React 和 TypeScript。[`src/core`](../src/core) 負責產生練習，[`src/data`](../src/data) 透過 IndexedDB 儲存檔案，[`src/sw.ts`](../src/sw.ts) 提供離線存取。[`worker`](../worker) 處理登入、同步和 AI 請求。

先執行 `npm run check:repo` 檢查連結與指令。依照[本機執行步驟](#readme-development)完成建置後，執行 `npm run test:worker -- --isolated`，在隔離的 Worker 中檢查路由與資源。

</details>

<a id="readme-contents"></a>

<details>
<summary>目錄</summary>

1. [開始使用](#readme-start)
2. [練習與測試](#readme-practice)
3. [閱讀與聽力操作](#readme-workspace)
4. [歷史紀錄與進度](#readme-history)
5. [資料庫](#readme-library)
   - [結構樹](#readme-syntax-tree)
6. [離線下載與 ZIP 匯入](#readme-offline)
7. [檔案與備份](#readme-backup)
8. [GitHub 自動同步](#readme-sync)
9. [寫作、AI 與 MCP](#readme-ai)
   - [API 金鑰與模型](#readme-keys)
   - [外部 Agent 與批改](#readme-agents)
   - [MCP 工具與分享](#readme-tools)
10. [語言與外觀](#readme-preferences)
11. [資料與隱私](#readme-privacy)
12. [本機執行與參與專案](#readme-development)
13. [授權與致謝](#readme-license)

</details>

<a id="readme-start"></a>

## 開始使用

1. 開啟 [Lingfern](https://lingfern.com)，瀏覽介紹並設定學習起點與興趣。
2. 在[今日](https://lingfern.com/today)選擇**閱讀、聽力或綜合訓練**，於預覽選擇**練習或測試**；綜合訓練保存相互關聯的閱讀與聽力練習。
3. 在[資料庫](https://lingfern.com/library)查詢、下載資源；在[設定](https://lingfern.com/settings)管理偏好、檔案與選用連線。

[說明文件](https://lingfern.com/docs)預設**跟隨瀏覽器**。從語言選單切換時，會保留目前的文章與章節。離線儲存包含所選語言的文章與圖片，練習教材請另從資料庫下載。

<a id="readme-practice"></a>

## 練習與測試

在今日分別為閱讀與聽力選擇主題、材料及題型，也可保留**自動**。要更改兩項訓練各自的起始等級，請在設定中開啟「[調整起點與興趣](https://lingfern.com/start)」。選擇依檔案保存。題型依材料而定，包括選擇、填空、證據選擇、配對、表格、排序和開放回答。

主題和題型都可以複選。只選了一份材料時，請再選一份出自不同作品的材料，或改回自動選材。

- **練習** · 提供適用的教學示例、三級提示（目標、線索、語言）、詞典與自評。
- **測試** · 使用同一練習快照，關閉輔助與 AI，完成後顯示回饋；保留音訊重播和進度跳轉。

客觀題依題型評分並提供解析。開放回答可查看內建回饋或自評，提交練習後還可連網選擇**AI 批改**。**跳過此題／繼續作答**保留草稿，不將跳過計為正確。

<a id="readme-workspace"></a>

## 閱讀與聽力操作

- 閱讀原文，選詞查詢或標示重點，保存材料筆記。
- 答題卡只定位題目，不自動進入輸入；行動版閱讀可展開、調整答題面板大小，桌面版原文隨頁面捲動，答題區單獨捲動。
- 聽力依原順序顯示目前錄音的全部題組、小題；暫停、重播、拖動進度或跳題時保留播放與草稿。
- 作答時自動保存草稿；最後一題後提交，也可繼續未完成練習，或確認**重來**以替換練習。保存失敗時，離開前使用提示的重試、復原或草稿匯出功能。

<a id="readme-history"></a>

## 歷史紀錄與進度

從今日開啟[歷史紀錄](https://lingfern.com/progress)，回看練習及答案，或繼續未完成的練習。確認後可刪除一次練習或一筆獨立同步紀錄。刪除綜合訓練也會刪除相連的閱讀與聽力紀錄。出現時鐘修正選項時可確認完成時間。

在設定 → [今日夥伴](https://lingfern.com/settings/growth)中，可從 40 個品種中選擇、調整外觀或匯入自己的作品。成長取決於已儲存的練習和查詢紀錄。檔案備份和啟用的 GitHub 同步包含作品及圖片。點選夥伴只會播放動畫，不會增加成長值。[製作說明與範例（簡體中文）](growth.md)

每日一句附有來源連結，長文可展開。重新整理頁面即可更換引文。

<a id="readme-library"></a>

## 資料庫

在[資料庫](https://lingfern.com/library)的**查詢資料**區開啟以下工具。

- **[英英詞典](https://lingfern.com/library/dictionary)** · 依詞查閱英語釋義，也可在閱讀中選詞查詢。
- **[英語用法詞典](https://lingfern.com/library/grammar)** · 關鍵字搜尋、字母瀏覽、展開解釋。
- **[IPA 發音表](https://lingfern.com/library/ipa)** · 簡易版可從 13 種語言中選一種。詳細版可圈選一種語言或對照兩種語言，點選音標查看示例和錄音。取消全部勾選後顯示 IPA 參考表，點選只播放示範。
- **[結構樹](https://lingfern.com/library/trees)** · 在本機用七種樹形分析英語句子與片語，或用形態樹查看 26 種語言的構詞過程。

用法詞典的解釋隨介面語言切換，缺漏時顯示英文。例句、句型和用法對照使用英文。

可選擇 Cambridge、Oxford Learner’s Dictionaries、Wiktionary 或 Merriam-Webster 進行線上查詢。連結於對應網站開啟，用法查詢使用 Cambridge Grammar。

從英英詞典進入[書籤](https://lingfern.com/library/saved)。用釋義旁的 ★／☆ 儲存或取消書籤。在資料庫頂端開啟[歷史紀錄](https://lingfern.com/library/history)，可重新查看詞典、用法和 IPA 查詢，以及命名儲存的結構樹。

<a id="readme-syntax-tree"></a>

### 結構樹

**句法樹** · 可輸入句子、括號樹、縮排或依存標記。按 **Enter** 繪製，按 **Shift+Enter** 換行。亦可貼上一條 CCGbank AUTO 推導，保留原有範疇及分支。括號樹和縮排大綱在本機剖析。

編輯器在本機辨識語言。目前的語言和樹型沒有本機分析器時，按 **Enter** 會將原文傳給已設定的 AI 助理。輸入文字或切換樹型不會傳送要求。**產生後自動審查**預設關閉，開啟後，手動提交原文產生的樹會交給 AI 審查。

開啟**移位**，將成分拖到新的父節點上。同一成分每移動一次，原位置就留下一個同下標的語跡。在依存樹中，拖曳會更換中心詞並保留詞序。按 Esc 離開移位，按右鍵或長按節點可開啟選單。移位兩端都可見時，開啟**樣式 → 移位箭頭**可從語跡或副本追蹤到下一處落點。必要時連線會繞到最後一列下方。

**形態樹** · 本機支援 26 種語言。輸入一個詞（如 `學生們`、`unlockable`、`会わない`、`máy bay`）、詞素切分或構詞步驟（如 `happy → happiness`），按 **Enter** 產生分析。可切換候選並編輯節點標籤。對話氣泡圖示可開啟 AI 助手，兩種模式各有內建技能包。本機分析無需 API。

短詞或同形詞辨識有誤時，請在**理論 → 分析語言**中指定語言後再分析。詞典和規則依據不足時，分析器可能保留整個詞。

在**理論**中選擇預設、調整個別假設並比較兩棵樹。隱藏空成分或低位副本時，分析仍會保留這些節點。已儲存的個人理論預設可透過 GitHub 同步。

未命名的草稿及其對話保存在本機。用**儲存**在歷史紀錄中另存命名快照。需要繼續編輯時請匯出 JSON，展示可用 SVG、PNG、WebP、JPEG 或 PDF。 [結構樹使用說明](structure-tree.md)

在**匯出**視窗中，點選檔名旁的副檔名，選擇 **LaTeX**。

- **插入現有論文**　先按 **複製導言區**，貼到 `\begin{document}` 之前。再按 **複製樹狀圖程式碼**，貼到正文中要放樹狀圖的位置。
- **單獨編譯**　按 **複製完整文件**，貼到空白的 `.tex` 檔案中，或按 **下載** 直接儲存相同的原始碼。用 XeLaTeX 編譯即可。

匯出時，過長的預設檔名會自動縮短，結尾加上方便辨識的短碼。儲存前可以改名，樹的內容會完整保留。

<a id="readme-offline"></a>

## 離線下載與 ZIP 匯入

在**離線內容**中搜尋，或依**閱讀**、**聽力**及**參考資料**查找資源。勾選所需項目後按**下載**。若要釋出空間，勾選已安裝的項目後按**刪除**。下載並安裝的資源可在本機離線使用。

自動產生聽力練習時，會優先下載這次要聽的錄音。看到**部分已儲存**時，可以先做這次練習。若要離線使用整個資源包，請等到顯示**已安裝**。下載中斷後，勾選該包，再點**下載**或**刪除**。

英語句法模型可在**離線內容 → 參考資料 → 句法樹**中按需下載。自動選擇時，成分樹會依序檢查本機可用的 **AJ-BERT · 高精度**（支援相容的手機、平板和電腦）、Stanza 和 Charniak。依存樹優先使用 Stanza，其次是 UDPipe。AJ-BERT 和兩個 Stanza 套件都需要 UDPipe。CCG 推導樹使用 Hol-CCG。模型無法使用時可改用離線規則。請檢查產生的結果。

在**演算法**中手動選擇後，本機目前的個人檔案會依樹型記住選擇，直到重新啟用自動選擇。選**內建規則**可略過模型。安裝或切換模型時會保留目前的樹。自動產生的樹若未經手動修改，可點選**重新剖析**，再到**目前的樹**查看實際使用的演算法。

若已有相容的 ZIP，請在**資源匯入**中按**匯入 ZIP**。請保留原始檔案，以便重新安裝或在其他裝置使用。AJ-BERT、兩種 Stanza 模型和 Hol-CCG 僅支援直接下載。批次匯入中斷後，已安裝的資源會保留，只需重試尚未完成的 ZIP。

在支援的瀏覽器中，可透過「安裝應用程式／加入主畫面」將 Lingfern 作為網頁應用程式使用。

<a id="readme-backup"></a>

## 檔案與備份

在**設定 → 備份**切換檔案。匯出時可使用預設的 `lingfern-YYYY-MM-DD` 名稱或自訂名稱；名稱也保存在備份內部，供還原後的檔案使用。手動改 ZIP 檔名不會覆蓋內部名稱。

匯入前核對檔案名稱與紀錄數量。確認後，備份會還原為獨立檔案，並自動切換至該檔案。刪除本機檔案須確認，其他檔案與遠端儲存庫副本保留。刪除最後一個檔案後，系統會建立新的本機檔案。

檔案 ZIP **未加密**，包含練習、答案與作答草稿、書籤、查詢歷史、回饋、偏好，以及寫作文件、垃圾桶內容和歷史版本。請妥善保管。資源套件和音訊須另行安裝，API 金鑰須單獨加密匯出。

寫作工作區的 JSON 備份會將文件和可移轉的擴充功能以副本形式匯入。兩種備份都不包含 AI 對話和未命名的結構樹草稿。請分開保管金鑰備份檔與備份口令。

換裝置前，先為要保留的樹命名並儲存，或單獨匯出 JSON。大型文件建議另存為 DOCX。自動同步可傳送已儲存的對話，寫作的完整版本紀錄請用備份移轉。

<a id="readme-sync"></a>

## GitHub 自動同步

1. 在設定連接 GitHub，選擇帳號檔案，或複製本機檔案至該帳號。
2. 建立專用的**私有**資料儲存庫，並建立 README 檔案。授權 GitHub App 存取該儲存庫，再於設定中選擇並驗證。
3. 自動同步涵蓋學習摘要、書籤、查詢歷史、偏好及支援的刪除操作。啟用後，符合大小限制的[寫作版本](writing.md#github-sync)也會上傳，包括內嵌圖片和 Word 檔案。離線修改會在重新連線後上傳。

開啟自動同步後，已提交的原始答案、教材標題、題目和已儲存的 AI 對話會隨學習紀錄同步到同一私人儲存庫，包括本機仍保留的舊紀錄。對話涵蓋寫作、已命名的結構樹和儲存或套用的夥伴作品。首次同步寫作對話時，可能一併上傳相關文件。換裝置繼續作答時，先在原裝置同步未完成的練習和草稿，再用另一台裝置開啟同一份檔案，在「今日」或「歷史紀錄」中繼續。刪除後，Git 歷史仍可能保留副本。

單一寫作版本超過 220,000 個 UTF-8 位元組時，正文只保留在本機，請另行匯出。若本機已儲存但加入同步佇列失敗，請在寫作頁按**重試**。

卡片顯示同步中、已同步、離線待同步或失敗及上次成功時間；可**立即同步／重試**、暫停自動同步，或在設定中解除儲存庫綁定。出現衝突復原選項時，可匯出衝突資料。限原裝置完成的測驗和已安裝的音訊不會隨練習轉移。完整紀錄請使用備份。

**斷開 GitHub 身分**會結束所有裝置的網站工作階段、停用同步綁定、移除有效分享並撤銷 MCP 連線，保留本機紀錄和儲存庫檔案。若無法確認 GitHub 端撤銷，請依頁面提示操作；也可在不斷開身分的情況下單獨撤銷 MCP 分享或連線。

<a id="readme-ai"></a>

## 寫作、AI 與 MCP

在[寫作](https://lingfern.com/writing)中編輯、儲存及匯出本機文件。開啟助理後，用 `+` 瀏覽寫作與研究技能，輸入 `/` 選擇技能，輸入 `@` 選擇技能包。

DOCX 和 Markdown 檔案都能在分頁編輯器中開啟，舊稿可從版本記錄還原。

匯入 PDF 或將其新增為助理附件時，Lingfern 會逐頁讀取文字層，檔案大小、頁數和擷取的文字總量都沒有固定上限。掃描檔請先做文字辨識（OCR）。處理大型 PDF 需要足夠的裝置記憶體與本機儲存空間。如果全文超出單次請求的容量或模型的上下文視窗，請在寫作中開啟 PDF，選取需要的段落再傳送。

直接描述想調整的地方。明確的修改可以直接套用及復原。想先比較時，可請助理提供幾個方案，再於對話中選擇。

接受修改前請核對差異。涉及[複雜的 Word 排版](writing-docx.md)時，請保留原始檔案。

<a id="readme-keys"></a>

### API 金鑰與模型

在[設定 → AI 助理](https://lingfern.com/settings/assistant)中新增 API 金鑰，或選擇**MCP 伺服器 → 外部 Agent**。

設定首頁的 **AI 助理** 卡片會顯示側欄模型和目前的 Agent 連線狀態，批改使用其他模型時會提示。點選標題即可查看模型分配、管理金鑰與外部工具。卡片與接入提示詞使用相同的 MCP 位址。雲端 Agent 請使用從正式網站複製的提示詞。

使用 OpenAI 或自訂相容服務時，在 **API** 下拉式選單中依服務商說明選擇 Chat Completions 或 Responses。自訂位址填 HTTPS 前綴，保留服務要求的路徑（如 `/v1`），省略 `/models`、`/chat/completions`、`/responses` 和查詢參數。驗證標頭可選 Bearer、`api-key` 或 `x-api-key`。Anthropic 和 Google 分別使用 Messages 和 Gemini 原生介面。更換位址並沿用原金鑰前，請核對新位址並確認。

**已取得模型清單**只表示服務傳回了目錄。新增模型後可展開**測試生成**，分別檢查文字回覆、工具參數或模擬批改。每次測試只使用模擬內容，不實際呼叫工具或儲存成績，可能消耗額度。金鑰儲存在目前的瀏覽器，換裝置前請另行匯出加密金鑰備份並妥善保管密碼。

在**編輯金鑰**中取消勾選**啟用**並儲存，可停用該金鑰並保留模型指派。重新勾選即可恢復使用。

在**加密金鑰備份**中輸入口令，選擇**備份到 GitHub**，核對目前檔案綁定的私人儲存庫後確認。自動同步不包含金鑰。還原時，從儲存庫根目錄下載 `lingfern-api-keys.json`，輸入原口令並匯入。

<a id="readme-agents"></a>

### 外部 Agent 與批改

在網頁上點選**複製連線提示詞**，在 5 分鐘內將完整提示詞私下傳給能發送 HTTP 要求並持續接收工作的 Agent。無須在本機安裝軟體或填寫 API 金鑰。請保持工作階段開啟。配對成功後，Lingfern 會自動選用這個 Agent 和一個可用的模型。傳送前，請在原分頁核對連線碼。配對碼逾期或換分頁時請重新複製。每條連線一次處理一項工作，最長 5 分鐘。讀取已分享的練習需要另外授予 OAuth 權限。

從助理側欄發起配對時，用戶端登錄模型後，側欄會回到原來的草稿，由你決定何時傳送。如果無法自動判斷接收方，請依連線碼選擇對應的 Agent。

儲存庫中的[提示詞範本](lingfern-agent.en.md)不含邀請。如果複製的提示詞中沒有配對碼，請用原生支援 MCP 的用戶端透過 OAuth 連線。

配對一次即可使用助手側欄和閱讀、聽力批改。若原先選用的模型仍可用，Lingfern 會繼續使用它。否則會使用 Agent 的預設模型，未指定預設模型時使用清單中的第一項。若已分別設定，可點 **同時用於助手側欄和閱讀、聽力批改** 一併切換。提交練習後，可用**AI 批改**依標準評分，或在**詢問 AI**中勾選要傳送的內容。評語可存為筆記，不變更成績。

結構樹和今日夥伴的助理共用寫作模型，閱讀和聽力可分別指定模型。兩種來源共用模型選單。模型支援時才會顯示**思考強度**滑桿或**快速模式**閃電按鈕。開啟快速模式可能額外計費。 [寫作與 AI 指南（英文）](writing.md)

<a id="readme-tools"></a>

### MCP 工具與分享

- 要呼叫 [MCP 工具](writing.md#imported-extensions)，請在 **MCP 伺服器 → 外部工具** 中新增獲准的 HTTPS 位址。可手動執行單一工具，也可勾選工具後點**供下次請求選擇**。助理可分輪呼叫，最多 12 個候選工具、3 輪額外模型請求、6 次執行。每次都要先核對服務和參數，執行後再決定是否回傳。工具操作可能已在遠端生效，中斷後請先核查。
- 外部工具的結果不會自動取得編輯權限。使用靜態鏡像或離線時，生成與 MCP 通訊需要可用的同源 Worker。瀏覽器無法啟動本機 stdio 程序。
- 對支援的已保存回答，選擇目標、材料／節選、題目、回答及回饋，預覽後複製、匯出 Markdown／JSON，或在支援的裝置使用系統分享。貼上或匯入返回的回饋，審閱後另存；原答案與分數不變。
- 在相容的 **Streamable HTTP + OAuth** 用戶端連接 `https://lingfern.com/mcp`，再明確向該連線分享快照。分享於 **24 小時**或更早的連線到期時失效，可在設定管理、撤銷分享與用戶端。授權用戶端可搜尋、讀取其分享快照，另獲相應權限後可搜尋公開材料摘要。見[用戶端設定與工具（英文）](mcp-clients.md)。

<a id="readme-preferences"></a>

## 語言與外觀

14 種介面語言；淺色／深色／跟隨系統主題；桌面與行動版分別選擇文字、圖示或圖文導覽；預設線上詞典；可調整學習起點與興趣；支援鍵盤、觸控及減少動態效果偏好。

在 **設定** → **主題配色** 變更配色。提供 **33 套配色**：**預設**及包含**蕨綠**的另外 32 套，每套均支援淺色和深色；系統／淺色／深色模式分別儲存。配色適用於全站、介紹頁、已安裝的離線頁面、標誌與「今日」預設的波士頓蕨。

英語材料保持英文。經審查的 A1–A2 指導提供翻譯支援，B1–C2 指導及關於頁面保持英文。

**檢查更新 → 立即更新**重新整理頁面並保留已保存進度。

在[關於](https://lingfern.com/settings/about)瞭解離線用法，查看同步和使用 AI 時會傳送哪些內容，並查閱專案連結、來源和授權。個別教材的出處列在教材詳情中。

<a id="readme-privacy"></a>

## 資料與隱私

紀錄保存在目前瀏覽器的網站儲存空間，清除網站資料或換裝置前請匯出備份。GitHub 同步是選用功能，不能取代完整備份。

無廣告、不預設收集遙測資料。使用 AI 時，所選的 API 服務商或外部 Agent 會收到該請求的相關內容。寫作助理還會附上目前對話中最多 10 則先前的訊息。撤銷無法刪除其他服務已接收的副本。結果反映任務表現，不是認證 CEFR 等級或考試分數。

<a id="readme-development"></a>

## 本機執行與參與專案

使用 [`.nvmrc`](../.nvmrc) 指定的 Node.js 版本，在儲存庫根目錄執行：

```sh
npm ci
npm run build
npm run preview
```

開啟[本機預覽](http://127.0.0.1:8787/today)。本機學習無需 GitHub／Cloudflare 憑證。

- [開發與檢查（英文）](development.md)
- [社群 ZIP 格式](../community-content.md)
- [MCP 用戶端（英文）](mcp-clients.md)
- [問題回報](https://github.com/euanylin/lingfern/issues)

回報請附重現步驟，勿上傳私人紀錄或憑證。

<a id="readme-license"></a>

## 授權與致謝

原創程式碼採用 [Apache-2.0](../LICENSE)，原創文件與非程式內容採用 [CC BY 4.0](../LICENSES/CC-BY-4.0.txt)。保留適用的署名及專案連結；第三方資料遵循各自條款，Logo 另適用[品牌條款](../BRAND.md)。

- [授權說明](../LICENSING.md)
- [內容與執行依賴致謝](../public/THIRD_PARTY_NOTICES.md)
- [開發依賴聲明](../Dependency_Notices.md)

[返回頂部](#readme-top)
