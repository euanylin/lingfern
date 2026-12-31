---
title: "英英詞典的資料來源與釋義"
description: "查閱釋義與例句的來源、原始壓縮檔的校驗值，以及離線查詢和搜尋建議所用的資料。"
---

詞典原始壓縮檔 `english-wordnet-2025-json.zip` 可從 <https://en-word.net/downloads> 的 `2025-edition` 下載。
原始壓縮檔的 SHA-256 為 `7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51`。

JSON 詞條按正規化後的詞頭與首字元分組。每個義項保留 ID、釋義及第一個可用的純文字例句，不含引文例句與詞彙關係。數量見 `manifest.json`。詞典正文採用 CC BY 4.0 授權，再利用前請閱讀 `LICENSE.md` 和原始資料隨附的 `WNDB_License.txt`。署名包括 [Open English WordNet](https://en-word.net/)、[Princeton WordNet](https://wordnet.princeton.edu/) 和 [Lingfern](https://lingfern.com/)。`content/dictionary-course.json` 中的課程簡明釋義由 Lingfern 獨立撰寫，不屬於 Open English WordNet（OEWN）。

離線詞典包包含詞條、詞形和建議索引 `headwords.json`。索引彙整 OEWN 詞頭、可查詢的詞形與課程詞彙，已排除重複項目，不含釋義。應用程式內建補充索引，收錄 `24/7`、`km/h` 等含符號的詞條。安裝詞典包後，可離線查詞和查看建議。
