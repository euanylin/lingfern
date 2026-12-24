---
title: "閱讀與聽力語料的篩選與查證"
description: "透過來源紀錄追溯原文與錄音，瞭解候選教材收入資源包前的審查條件，以及本機產生練習時保留的依據。"
---

[準備決策](../../../content/corpus/runtime-audit.json) · [教學目標](../../../docs/teaching-coverage-matrix.md) · [可安裝包](../../../public/resources/catalogue.json)

分別統計文章、摘錄、錄音、目標和ZIP檔案。在目錄中，`sources.packs` 列出閱讀和聽力主題包，`offline.groups` 描述每個離線資源中的檔案，`downloads.packs` 列出哪些資源有ZIP檔案。安裝路徑以及如何恢復批處理，請參見 [安裝ZIP包](../../../community-content.md#installing-a-zip)。

## 審查範圍 {#review-scope}

版權決策時間點代表內容不變。新或修改的來源、版本、術語及衝突證據需進行稽核。未解決的版權或上下文保持待定狀態。記錄稽核人、範圍、雜湊值及排除項。支援AI輔助稽核。 Audition 是可選的。僅語音識別（ASR）協議無法確立源對齊或教學適用性。對於初學者口語，合成錄音需要單獨的輸出許可權、標籤和來源資訊。

批次獲取使用自帶的Colab CLI執行時，並僅允許列出的公共資料和程式碼。無需Drive掛載、憑據或私有輸入。硬體選擇取決於實際吞吐量和成本。在釋放該執行時之前，需獲取並驗證結果。新一批獲取的非Wikiquote摘錄必須多於合格的Wikiquote摘錄。英語Wikiquote是唯一的每日引言來源。保留對聖經及強烈宗教內容的排除。

## 恢復與來源追溯 {#recovery-and-provenance}

在移動工作區時，單獨備份 `private/corpus/spoken/`。將可恢復索引、錄音、原始 HTML 和致謝資訊一起儲存。[獲取報告](../../../content/corpus/spoken-report.json)

一次執行一個[處理器](../../../scripts/spoken-process.mjs)。從其檢查點中恢復中斷的工作。[恢復測試](../../../tests/spoken-process-batch.test.mjs)

## 來源索引 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html>（已驗證的完整修訂響應）
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

保持單獨的錄音許可不變。文字權利和署名權與音訊權利分開；CC BY-SA 內容保留其共享 alike 條款。不得以專案總許可替代這些條款。

## 可選的診斷與更新 {#optional-diagnostics-and-refresh}

對於範圍診斷測試，請執行 `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000`，同時安裝mlx-audio-notes轉錄工具以及快取模型。將實際檢測到的數量與[審計報告](../../../content/corpus/spoken-audit-report.json)中的資料進行比較。Python程式碼及模型權重屬於準備環境的一部分。

僅在檢查活動採集器後，為請求的範圍重新整理後設資料。保留原始位元組、修訂版本和排除項。較早的 CC BY/CC BY-SA 錄音保留其自身的署名/共享 alike 條件；重新整理的目錄後設資料不得接受被拒的錄音。

使用 [閱讀和Wikiquote工作流](../../../scripts/wikiquote-colab-cli.md) 和 [聽覺工作流](../../../scripts/listening-colab.md) 進行雲端準備。有關本地包的詳情，請參見 [主題打包](../../../community-content.md)，關於釋出檢查請參見 [釋出執行手冊](../../../docs/release-runbook.md)。
