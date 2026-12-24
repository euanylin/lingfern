---
title: "社群課程 ZIP 的製作與離線散布"
description: "供貢獻者核對語料來源、授權和姓名標示，製作可匯入的課程資源包，並依主題檢查閱讀及聽力教材的安裝結果。"
---

## 安裝 ZIP 包 {#installing-a-zip}

在 [資料庫](https://lingfern.com/library) 中選擇 **資源匯入 → 匯入ZIP**。可一次性選擇最多 100 個歸檔檔案。Lingfern 在開始前會檢查檔案數量以及每個檔案 100 MiB 的大小限制。隨後它將逐個驗證並安裝檔案。如果後續的檔案安裝失敗或您取消操作，已完成的安裝仍可保留。請檢查已安裝數量，並僅重新安裝缺失的包。

| 你擁有什麼 | 在哪裡使用它 |
| --- | --- |
| 一個主題或社群課程 ZIP 檔案 | 匯入將使用這些課程的檔案中的原始檔案。保留ZIP檔案以便恢復。 |
| 來自當前公共下載目錄的ZIP檔案 | 無需重新打包即可匯入。瀏覽器會將歸檔檔案與目錄清單進行比對，並驗證各個檔案。已安裝的公共資源將在該瀏覽器的各個檔案中共享。 |
| 一個標註為 **僅支援直接下載，不提供ZIP包** 的資源 | 在 **離線內容** 中選擇它，並選擇 **下載**。這包括 AJ-BERT、Stanza 包裹以及 Hol-CCG。 |
| 一個檔案，寫作或配套資料庫 | 分別在 [備份](../../../README.md#readme-backup)、[寫作](../../../docs/writing.md#storage-and-exchange) 或 [配套編輯器](../../../docs/growth.md) 中恢復。 |

## 製作社群課程 ZIP 包 {#building-a-community-lesson-zip}

使用 [已測試的包示例](../../../tests/communityPack.test.ts) 和 [課程結構](../../../src/shared/content.ts)。將檔案放置在歸檔根目錄下。使用 UTF-8 JSON，普通儲存或壓縮條目，且不包含巢狀目錄。 [驗證器](../../../src/data/communityPack.ts) 支援最多 2,000 個條目和 300 MiB 的展開大小。

| 檔案 | 所需內容 |
| --- | --- |
| `manifest.json` | `format` 是 `lingfern-community-content`，`version` 是 `1`，`language` 是 `en`。提供長度為 1–64 個字元的 `id`，只使用小寫字母、數字和連字元，以字母或數字開頭。列出課程目標級別 `levels` 和所有課程的材料總數 `materialCount`。在 `files` 中，將每條其他路徑對映到其解壓後的 `bytes` 和小寫十六進位制 `sha256`。 |
| `sources.json` | 列出 ID 唯一的 1–100 個來源。每個都需要 `id`，`title`，`author`，`license` 和 `attribution`。使用 HTTPS 用於可選的 `sourceUrl`。 |
| `lessons.json` | 列出最多 50 個課時，每個課時具有唯一 ID，且總共最多包含 100 個材料。每個課時必須有有效的 `sourceId`，每個材料必須有 `rootId`。只有包含經過驗證的閱讀或口語語料包的包，才能提供空的課時列表。 |
| 可選條目 | `dictionary.json` 可以包含最多 1,000 個條目，每個條目包含一個術語、定義、示例和來源 ID。請參考內容中的每個媒體檔案並匹配其雜湊值。使用路徑如 `media/clip-1.mp3` 或 `media/map.png`。 |

匯入程式會檢查引用和媒體，並將匯入的課程標記為草稿。成功匯入僅驗證檔案相容性。請分別單獨檢查源許可權和教學適用性。以下描述了特殊語料庫格式及其所需說明。

## 按主題下載閱讀與聽力材料 {#reading-and-listening-topic-downloads}

保留[語料指南](../../../content/corpus/README.md)中要求的證據。在重建更改後的參考包之前，請將仍被支援客戶端使用的先前版本新增到[保留列表](../../../content/retained-resource-packs.json)中。使用`npm run corpus:rebuild-packs`從已稽核的輸入中重建並驗證。這將移除過時的歸檔檔案。

每當ZIP檔案中的內容發生變化時，應使用新的版本號URL進行更新。請參照[釋出指南](../../../docs/release-runbook.md)，以確保資源在 staging 環境中的正確部署。

### 復現資源包的輸入檔案 {#reproducing-package-inputs}

使用 [教學上下文打包工具](../../../scripts/teaching-source-packs.mjs) 與 `private/corpus/teaching-contexts/inputs.json` 配合使用。對於 [主題擴充套件](../../../scripts/topic-expansion-packs.mjs)，原始捕獲內容、恢復的音訊、署名、對齊資訊以及 [稽核憑證](../../../docs/history/README.md) 應與專案快照分開儲存。在重建前，請使用 `--check` 檢查輸入內容。

對於批次輸入集，替換其已驗證的匯出目錄和保留的分片數量。將計算出的位元組數與可用的包證據進行對比。

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## 主題包結構 {#topic-package-structure}

[閱讀記錄](../../../src/core/corpus.ts) · [聽讀記錄](../../../src/core/spokenCorpus.ts) · [ZIP驗證](../../../src/data/zip.ts) · [包驗證](../../../src/data/communityPack.ts) · [目錄](../../../src/shared/resourceCatalogue.ts)

保持不同引述的獨立性，並在記錄中保留其原始工作屬性。版權歸屬、音訊質量以及對問題的支援是獨立的決策。保留審查報告和持有材料的原始範圍。恢復學習者檔案後，保留原始 ZIP 檔案以備恢復。

## 參考資源 {#reference-resources}

[公共資源驗證器](../../../src/data/resourcePack.ts) 接受指定分組和版本的當前 `lingfern-public-resources` 歸檔檔案。限制為 20 MiB 壓縮後和 40 MiB 解壓後。檢視 [執行時目錄](../../../public/resources/catalogue.json)，在 `downloads.packs` 處可下載 ZIP 檔案，`offline.groups` 處為單個檔案列表，`sources.packs` 處為主題包。針對舊客戶端的保留包不一定能從當前目錄安裝。

[下載和ZIP匯入](../../../README.md#readme-offline) · [語法模型](../../../README.md#readme-syntax-tree) · [模型重建](../../../scripts/tree-neural/README.md) · [打包工具](../../../scripts/resource-packs.mjs)
