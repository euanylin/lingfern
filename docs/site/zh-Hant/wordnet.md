---
title: "Open English WordNet 英語詞典"
description: "瞭解本地英語詞典收錄了哪些內容、釋義如何整理，以及引用時怎樣署名。"
---

詞典來源為 <https://en-word.net/downloads>，使用 `2025-edition` 中的 `english-wordnet-2025-json.zip`。
原始壓縮包的 SHA-256 為 `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`。

Lingfern 將 JSON 詞條按規範化後的詞頭和首字元分組，保留義項 ID、釋義和首個純文字例句，省略引用例句和詞彙關係。統計資料見 `manifest.json`。詞典正文采用 CC BY 4.0 許可。再利用前請閱讀 `LICENSE.md` 和上游沿用的 `WNDB_License.txt`。本詞典署名為 [Open English WordNet](https://en-word.net/)、[Princeton WordNet](https://wordnet.princeton.edu/) 和 [Lingfern](https://lingfern.com/)。`content/dictionary-course.json` 中的課程簡明釋義由 Lingfern 另行編寫，仍是開發草稿，不屬於 OEWN。

這些檔案與 Lingfern 網站同源。搜尋建議索引 `headwords.json` 由 OEWN 詞頭、可查詢的詞形和 Lingfern 課程術語去重生成，不含釋義。經過校驗的詞典離線包包含這份索引、分組詞條檔案和詞形檔案。安裝後，查詞和搜尋建議均可在本機完成，無需連線詞典服務。
