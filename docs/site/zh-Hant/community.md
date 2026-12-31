---
title: "社群課程 ZIP 的製作與離線散布"
description: "供貢獻者核對語料來源、授權和姓名標示，製作可匯入的課程資源包，並依主題檢查閱讀及聽力教材的安裝結果。"
---

## 安裝 ZIP 包 {#installing-a-zip}

開啟[資料庫](https://lingfern.com/library)，選擇**資源匯入 → 匯入 ZIP**。每次最多選取 100 個檔案，每個不超過 100 MiB。Lingfern 先檢查整批檔案的數量與大小，再逐一驗證並安裝。中途取消或遇到錯誤時，已安裝的資源仍可使用。核對安裝數量後，只需重試尚未完成的部分。

| 檔案類型 | 使用方式 |
| --- | --- |
| 主題包或社群課程 ZIP | 切換到要使用課程的個人檔案，再匯入原始檔。請保留 ZIP 以便還原。 |
| 從目前的公開資源目錄下載的 ZIP | 直接匯入原始壓縮檔。瀏覽器會依目錄核對壓縮檔及其中的每個檔案。安裝後，同一瀏覽器中的各個個人檔案都能使用。 |
| 標示**僅支援直接下載，無 ZIP 檔**的資源 | 在**離線內容**中選取資源，再按**下載**。AJ-BERT、兩種 Stanza 模型和 Hol-CCG 都要以這種方式安裝。 |
| 個人檔案、寫作或夥伴作品的備份 | 分別在[備份](../../../README.md#readme-backup)、[寫作](../../../docs/writing.md#storage-and-exchange)或[夥伴編輯器](../../../docs/growth.md)中還原。 |

## 製作社群課程 ZIP 包 {#building-a-community-lesson-zip}

請參考[測試用的範例包](../../../tests/communityPack.test.ts)和[課程結構](../../../src/shared/content.ts)。將 UTF-8 編碼的 JSON 檔放在 ZIP 根目錄，使用 Store 或 Deflate。媒體檔案請依下表的路徑存放。不要在外面多包一層資料夾，也不要另外寫入目錄項目。[匯入工具](../../../src/data/communityPack.ts)最多接受 2,000 個項目，解壓縮後的總大小不得超過 300 MiB。

| 檔案 | 所需內容 |
| --- | --- |
| `manifest.json`（≤ 64 KiB） | 將 `format` 設為 `lingfern-community-content`，`version` 設為 `1`，`language` 設為 `en`。`id` 長度為 1–64 個字元，只能使用小寫字母、數字和連字號，第一個字元須為字母或數字。在 `levels` 列出課程目標等級，在 `materialCount` 填入所有課程的教材總數。`files` 應列出其餘每個檔案的路徑、解壓縮後的位元組數 `bytes` 及小寫十六進位校驗值 `sha256`。 |
| `sources.json`（≤ 1 MiB） | 列出 1–100 筆來源。每筆都要有唯一的 `id`，並提供 `title`、`author`、`license` 和 `attribution`。選填的 `sourceUrl` 必須使用 HTTPS。 |
| `lessons.json` | 最多 5 MiB，最多 50 課，課程 ID 不得重複，教材合計最多 100 份。每課須有有效的 `sourceId`、`teaching`、`workedExample` 和至少兩份含 `rootId` 的教材。首份教材的每道題須提供三條 `hints`。本地化欄位須同時提供 `en`、`zh-Hans`、`zh-Hant`。只有包含通過驗證的閱讀或聽力語料時，課程清單才能留空。 |
| 選用檔案 | `dictionary.json`（≤ 1 MiB） 最多包含 1,000 筆詞條，每筆都要有詞語、釋義、例句和來源 ID。每個媒體檔案都要在內容中被引用，校驗值也要相符。路徑範例為 `media/clip-1.mp3`（≤ 20 MiB） 和 `media/map.png`（≤ 2 MiB）。 |

同一課內，教材 ID、`rootId`、題目 ID 各自不得重複。以 UTF-16 碼元計，教材 ID 長度上限為 160，匯入前的 `rootId` 為 85，題目 ID 和 `variantGroup` 為 80。

同一題的選項、證據片段、排序步驟和表格列名各自不能重複。只改空格無法區分。填空時，即使同一詞句出現多次，也要標明空格在原文中的確切位置。每一格的所有可接受答案都要符合該格的詞數限制。

補全題、填空題和表格題都應接受學習者依畫面內容輸入的答案。`accepted` 中的每個答案都要包含可見字元。若複製的單字含有軟連字號或零寬斷行符號，請在 `accepted` 中加入移除這些符號的寫法。保留原文，以免引文位置偏移。

`completion` 的答案含數字時，數字和正負號須與所引原文完整相符。`-US$5` 和 `US$-5` 視為同一答案，在 `accepted` 中只寫一種。帶分數 `2½` 和 `2 1/2` 視為同一答案。`21/2` 表示二分之二十一。

不同課程可共用同一個 `rootId`。選取教材時，同一份教材只會列出一次，並顯示對應的課名。一次最多儲存 32 個教材 ID。設定包含主題與題型，轉成 JSON 後不得超過 6,000 個 UTF-16 程式碼單元。超出限制的課程仍可從任務清單開啟。

如果自動組卷無法涵蓋作者編寫的每份教材，且所有題目都符合題型篩選條件，練習可使用原題。超過 10,000 題時，按各份教材的題量比例抽取，保留每份教材的首尾題。子題不會拆開，匯入的原課保持完整。

匯入時會檢查引用關係和媒體檔案，並將課程標為草稿。匯入成功只表示檔案相容。來源授權及教學適用性須另行確認。特殊語料包還須符合相應的格式與聲明要求。

## 按主題下載閱讀與聽力材料 {#reading-and-listening-topic-downloads}

依[語料指南](../../../content/corpus/README.md)保留來源佐證資料。重建有變動的參考資源包之前，先將仍有用戶端需要的舊包加入[保留清單](../../../content/retained-resource-packs.json)。使用 `npm run corpus:rebuild-packs` 從已審核的材料重建並驗證資源包。這個指令會移除不再使用的壓縮檔。

ZIP 內容變更時，請改用新網址。依照[發布指南](../../../docs/release-runbook.md)將檔案和對應的資源清單一起放到預備環境。

### 復現資源包的輸入檔案 {#reproducing-package-inputs}

用[教學語境打包工具](../../../scripts/teaching-source-packs.mjs)讀取 `private/corpus/teaching-contexts/inputs.json`。[擴充主題包](../../../scripts/topic-expansion-packs.mjs)時，將原始擷取檔、還原的音訊、署名、對齊資料和[審核憑證](../../../docs/history/README.md)與專案快照分開保存。重建前先用 `--check` 檢查輸入。

批次處理時，請將以下路徑和分片數改成已驗證的匯出目錄及實際保留的分片數。對照既有的資源包校驗紀錄，核實輸出檔案的內容。

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## 主題包結構 {#topic-package-structure}

[閱讀語料紀錄](../../../src/core/corpus.ts) · [聽力語料紀錄](../../../src/core/spokenCorpus.ts) · [ZIP 校驗](../../../src/data/zip.ts) · [資源包校驗](../../../src/data/communityPack.ts) · [資源目錄](../../../src/shared/resourceCatalogue.ts)

不同引文要分開存放。同一作品的多份錄音應沿用同一個作品識別碼。請分別核對使用許可、音質，以及原文是否能支持題目。保留審核報告，原先暫緩使用的材料仍按原範圍處理。請保留原始 ZIP，以便還原學習檔案後重新安裝。

## 參考資源 {#reference-resources}

[公開資源校驗工具](../../../src/data/resourcePack.ts)會核對 `lingfern-public-resources` 套件與目錄中的資源群組、版本和檔案清單是否相符。每個參考資源 ZIP 最多有 2,000 個項目，壓縮後不得超過 20 MiB，解壓縮後不得超過 40 MiB。`manifest.json` 佔一個項目，其位元組數也計入解壓縮後的總大小。僅支援直接下載的資源群組不受這些 ZIP 限制。[執行時目錄](../../../public/resources/catalogue.json)中的 `downloads.packs` 列出可下載的 ZIP，`offline.groups` 列出各組檔案，`sources.packs` 列出主題包。為舊用戶端保留的套件未必能從目前的目錄安裝。

[下載與 ZIP 匯入](../../../README.md#readme-offline) · [句法模型](../../../README.md#readme-syntax-tree) · [模型重建](../../../scripts/tree-neural/README.md) · [打包工具](../../../scripts/resource-packs.mjs)
