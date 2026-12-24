---
title: "使用 Colab 處理英語聽力語料"
description: "依錄音來源選擇處理流程，在獨立執行環境中準備音訊，確認 FLEURS 等資料集的使用範圍與收錄條件。"
---

使用配置的 Colab CLI 和授權的任務專屬執行時。遵循[語料庫限制](../../../content/corpus/README.md#review-scope)中的公共輸入、隱私、硬體和接受性要求。[社群內容](../../../community-content.md)擁有本地打包權。在解析準備記錄時，需驗證清單和程式碼雜湊值。

## 按來源選擇處理流程 {#choose-a-source-specific-pipeline}

讀取輸入的manifests和source holds。重用匹配所需位元組和範圍的acquisitions。

| 許可權範圍 | 現有階段，依依存順序 |
|---|---|
| LibriSpeech 測試集（clean） | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| 修復了官方機構課程/音訊配對 | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS 英語 | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`。獲取操作保留所有已持有候選項 |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`。適用於階段規模的使用 `--partition train-clean-360` |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

保留完整的原始FLAC、轉錄文字、後設資料、版本及權利證據。完全解碼原始內容，並保持指令碼的官方主機、提取、身份及來源前提保護機制。

獨立的ASR為診斷性質。記錄模型版本和檔案雜湊值、依賴項、設定以及裝置資訊。在現有規模模型中保留 `word_timestamps=True`，禁用VAD和束大小 1，除非有經過稽核的變更具備新的對比證據。僅在模型、選項和原始碼雜湊匹配時才重用快取的診斷資訊。根據測量的吞吐量選擇硬體。

## 檢查處理後的音訊能否入庫 {#qualify-prepared-audio}

保持候選者資訊私密且待稽核狀態，透過源端准入。記錄原始工作內容和確切文字，區分割槽域文字與錄製許可權，實現連續轉錄/證據對齊，完整解碼，樣本及時間邊界標註，技術容差及源上下文資訊。保留完整具有強烈宗教色彩的作品和未解決的上下文。分別檢查音樂機構和第三方聲音。保留大寫原始轉錄文字，並將顯示文字精確繫結到原始文字片段。避免拼接或填充。

檢查合格的教學與評分，相同操作的獨立原始根，以及已安裝的離線播放功能，尋求和答案儲存/恢復。記錄實際裝置及測試環境。 ASR 協議、解碼、資料集許可和播放各涵蓋其自身範圍。保留試聽後設資料和原始檔持有權。准入使用此處列出的原始檔、權利、對齊、媒體和教學檢查。

## FLEURS 英語公開資料的使用範圍 {#fleurs-english-public-input-scope}

[公共白名單](../../../scripts/fleurs-listening-allowlist.json) 管理內容獲取。每篇底層文章均需獨立的版權和來源證據。在確定其根源後，才統計不同作品的數量。保持所有待處理行暫存狀態。[來源卡片](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

僅將固定的公共允許列表和處理指令碼上傳到任務專屬的執行時；透過配置的 Colab CLI 執行，不涉及 Drive 或私有學習者輸入：

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

要求保留三個分割槽，並確保位元組和雜湊值的精確一致性。保留源歸檔檔案、後設資料、完整解碼結果、檔案和記錄雜湊值、排除項、程式碼雜湊值以及作業日誌。單獨授權的 `listening-fleurs-asr-colab.py --stage run --workers 4` 在驗證原始檔案和後設資料後，使用固定版本的診斷。其 `--stage self-test` 檢查本地邊界。保持模型、選項、依賴項、源繫結、預熱的 CPU/GPU 樣本、失敗記錄以及執行時長的記錄。

對於GPU診斷，驗證執行時可見的CUDA和cuDNN庫，並使用相同模型執行預熱測試。[已釋出的GPU要求](https://github.com/SYSTRAN/faster-whisper#gpu)

## 自檢與雲端執行記錄 {#self-check-and-cloud-evidence}

在雲端執行 `listening-scale-colab.py --stage self-test`，該環境具備其實際的 PyAV/全幀固定依賴項。將採集、文字/原始碼、ASR、編碼/解碼以及語義/媒體保持階段分開，每個階段均需獨立的處理程式碼路徑/SHA 及時序資料。匯出前凍結處理階段的程式碼。使用排除規則對每個任務進行處理，保留中斷的作業和不可變階段輸出。

在必要時使用有界的背景/傳輸輔助工具，且不列印私有 CLI 狀態。匯出完整的原始歸檔或基於雜湊的原始檔部分，以及處理後的輸出、清單、排除項、原始檔/權利頁和診斷證據。 `--data-only` 是不完整的原始源資料檢索，而非完整接受。

## 核驗取回本地的檔案 {#local-retrieval-verification}

對於固定測試清理歸檔檔案，使用 Python 3.12+ 及相應的測試清理賬本：

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

機構匯出需要對其自身的清單/成員/源/音訊/權利進行精確驗證，以匹配機構驅動輸出；不得在這些情況下執行固定測試清理驗證器，也不得將一般歸檔完整性視為源接受依據。

FLEURS 完整原始檔案和證據：

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

如果 CLI 大部分傳輸失敗，保留已驗證的部分。從固定的允許列表中檢索相同的六個官方歸檔/TSV 位元組，驗證雲服務/官方版本的精確大小和 SHA，並將 `--original-sources <verified-original-directory>` 傳遞給檢查。這是位元組級完全一致的原始資料檢索，而非本地替換語料的預處理。該檢查會驗證所有證據成員，包括每個完整的原始檔案和每一個原始音訊成員，針對後設資料/診斷資訊進行逐字比對，保留未解決的根節點和持有狀態。私有原檔案和雲證據需要單獨恢復；專案快照不包含它們。

關於規模匯出：

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

對於 train-clean-360, 階段，傳遞 `--partition train-clean-360` 到候選集，進行匯出和本地檢查。在匯出前，凍結實際獲取、文字、ASR 和候選程式碼以及所有輔助程式碼，包括任何已恢復的階段。使用新的目標位置並驗證每一部分，重建的ZIP檔案、每個成員以及官方原始摘要。從本地檢索到的位元組完全一致的官方歸檔檔案提供了原始源的證據。記錄每個原始片段和保留片段在最終準備和主題組中的結果。

在獲取並驗證所需輸出後，僅釋放本任務所擁有的空閒執行時。記錄實際作業和釋放狀態。僅透過經批准的打包和釋出流程釋出已批准的原始碼。

## 恢復下載並繼續核對 FLORES 來源 {#download-recovery-and-flores-provenance-continuation}

保留錯誤雜湊部分和原始檔案。將驅動程式和解碼器雜湊值與其執行清單進行驗證。

`listening-fleurs-provenance-colab.py --stage inspect` 獲取官方 FLORES 原始歸檔檔案和固定提交許可權文件，檢查所有 tar 成員並保留歸檔檔案。在 `--stage map` 之前檢查後設資料頭部，該操作將字面量 `rawTranscription` 進行合併，並保留未匹配和模糊的行。

## 核對原書與檔案傳輸 {#original-book-and-transfer-checks}

在恢復中斷的書籍準備前執行 `python3 scripts/listening-original-text-colab.py --self-test`。保留失敗的原始檔。提供已驗證的校驗和以實現部分恢復，並提供獨立記錄的清單 SHA 用於本地規模檢查。`--data-only` 仍保留原始成員驗證的待處理狀態。
