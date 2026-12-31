---
title: "補充閱讀教材的來源與選用條件"
description: "依機構查找候選文章的出處，核對使用範圍、主題分類和收入閱讀資源包的條件。"
---

[閱讀教材索引](../../../content/corpus/additional.json) · [主題對照表](../../../content/corpus/additional-topics.json) · [水循環](../../../content/corpus/usgs-water-cycle.json) · [期刊文章來源審查](../../../content/corpus/reading-expansion-source-review.json)

## 機構來源 {#agency-sources}

執行 `node scripts/additional-corpus.mjs --test` 只做本機檢查，不蒐集資料。備有原始存檔時，可在專案根目錄執行 `node scripts/additional-corpus.mjs` 重建 NASA、NOAA 和 USGS 的紀錄。缺少的 NASA 和 NOAA 輸入檔會從核准的官方網站取得。若只處理 USGS，請執行 `node scripts/additional-corpus.mjs --usgs`。

引文和脫離圖表後意思不完整的段落不得收錄。不得將摘錄或產生的練習稱為相關機構的官方出版品。

請將 `raw/` 內的存檔與[來源紀錄](../../../content/corpus/additional/provenance.json)和 `policies/` 中的條款逐一核對。網頁位址可能變動。摘錄正文時請排除導覽、第三方媒體和標誌。

NASA 允許將資料用於事實介紹或編輯用途，須註明來源，不得暗示獲得 NASA 認可。請保留 NASA 官方政策及其中對第三方媒體、識別標誌和 AI 輸出署名的個別限制。除非另有說明，NOAA 允許複製和散布其公開資訊，須註明來源，不得讓人誤以為內容由政府發布或獲得政府認可。Lingfern 不會將兩家機構的資料依自己的條款重新授權，也不會將其標為 CC0，或一概認定為在全球均屬公眾領域的政府作品。此處不散布第三方圖片、錄音、圖表、影片或標誌。

對照留存的來源審查紀錄，核對收錄段落、排除項目、署名和雜湊值。依語料庫的資料結構和產生器檢查結果驗證實際練習。教材能否收錄、學習者程度、安裝後的播放情況和部署結果須分別評估。
