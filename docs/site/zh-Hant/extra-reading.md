---
title: "補充閱讀教材的來源與選用條件"
description: "依機構查找候選文章的出處，核對使用範圍、主題分類和收入閱讀資源包的條件。"
---

[閱讀索引](../../../content/corpus/additional.json) · [主題地圖](../../../content/corpus/additional-topics.json) · [水迴圈](../../../content/corpus/usgs-water-cycle.json) · [期刊評論](../../../content/corpus/reading-expansion-source-review.json)

## 機構來源 {#agency-sources}

執行 `node scripts/additional-corpus.mjs --test` 進行本地檢查而不進行資料收集。在保留歸檔檔案可用的情況下，`node scripts/additional-corpus.mjs` 會從專案根目錄重新構建 NASA、NOAA 和 USGS 的記錄。若缺少 NASA 和 NOAA 的輸入資料，則會從經批准的官方站點獲取。僅針對 USGS 使用 `node scripts/additional-corpus.mjs --usgs`。

將引號和依賴圖表的不完整段落排除在庫外。不得將摘錄或生成的任務呈現為官方機構的出版物。

驗證 `raw/` 中的歸檔副本與 [provenance](../../../content/corpus/additional/provenance.json) 及 `policies/` 中的條款是否一致。實時 URL 可能會發生變化。從提取內容中排除導航元素、第三方媒體和標註。

NASA 允許事實性/編輯性重用，但需署名且不構成隱含認可；保留官方 NASA 政策及其對第三方媒體、識別符號和 AI 輸出 attribution 的獨立限制。美國國家海洋和大氣管理局（NOAA）允許在未特別註明的情況下複製或分發其公開資訊，但需註明來源，且不得進行誤導性的政府歸屬或背書。該來源內容未經許可，不作為Lingfern內容重新授權，也不屬於CC0或普遍的全球政府公共領域宣告。此處不提供任何第三方圖片、錄音、圖表、影片或標記。

使用保留的原始檔審查來驗證包含的段落、排除內容、版權資訊和雜湊值。使用語料庫模式和生成器檢查來審查練習例項。將原始檔的准入情況單獨解釋，與學習者水平、已安裝的播放功能及部署驗證分開處理。
