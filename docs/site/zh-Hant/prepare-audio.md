---
title: "使用 Colab 處理英語聽力語料"
description: "依錄音來源選擇處理流程，在獨立執行環境中準備音訊，確認 FLEURS 等資料集的使用範圍與收錄條件。"
---

使用已設定的 Colab CLI 和獲准供本工作專用的執行環境。遵守[語料庫要求](../../../content/corpus/README.md#review-scope)中有關公開輸入、隱私、硬體和入庫的規定。本機打包請參閱[社群內容](../../../community-content.md)。查閱處理紀錄時，核對清單和程式碼的雜湊值。

## 按來源選擇處理流程 {#choose-a-source-specific-pipeline}

先查看輸入清單和暫緩使用的來源。已蒐集的檔案只有在內容逐位元組相符且蒐集範圍一致時才能重複使用。

| 來源 | 處理順序 |
|---|---|
| LibriSpeech test-clean 與 NOAA、NASA 的五集節目及配套錄音 | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`。請在同一工作目錄中依序處理。最後一步需要兩類來源的結果。將對齊程式放在 `/content/spoken-align.py`，並將 `spoken-listening-clips.mjs` 與 `listening-candidates-colab.mjs` 放在同一目錄。 |
| FLEURS 英語 | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`。擷取完成後，所有候選錄音仍須等待審核。 |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`。產生候選片段、匯出和在本機驗證時都要傳入 `--partition train-clean-360`。 |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

處理 `train-clean-100` 或 `train-clean-360` 時，請將 `listening-scale-colab.py`、`listening-original-text-colab.py` 和 `listening-asr-colab.py` 與該分區的其他指令碼放在同一目錄。兩個分區的自動語音辨識（ASR）都需要支援 CUDA 的顯示卡。`train-clean-360` 的主指令碼需要 A100 顯示卡。

完整保留原始 FLAC 檔案、轉錄文字、後設資料、原作版本資訊和權利證明。將原始錄音完整解碼，並保留指令碼中對指定官方主機、解壓縮過程、檔案身分和來源先決條件的檢查。

獨立的自動語音辨識（ASR）僅供診斷。記錄模型的修訂識別碼、檔案雜湊值、相依套件、設定和裝置。批次處理時保留 `word_timestamps=True`，關閉語音活動偵測（VAD），將束搜尋寬度設為 1。只有在提供新的比較資料並通過審核後才能調整這些設定。模型、選項和來源檔案的雜湊值均相符時，才可重用快取的診斷結果。根據實測處理量選擇硬體。

## 檢查處理後的音訊能否入庫 {#qualify-prepared-audio}

來源審核通過前，候選錄音須保持私密和待審狀態。記錄原作和確切原文，依地區分別核對文字和錄音的使用權。記錄轉錄文字與證據連續對齊的情形、完整解碼結果、取樣點與時間邊界、技術餘裕和原始語境。宗教色彩濃厚的作品整部暫緩使用，語境未查明的材料同樣暫緩。分別檢查機構節目中的音樂和第三方人聲。保留大寫的原始轉錄文字，並將顯示文字逐段對應到原文的確切位置。請勿拼接或填補音訊。

檢查材料是否適合教學與評分，並核對同一項訓練所用的材料是否出自不同原作。安裝資源後，在離線狀態下測試播放、跳至指定位置以及儲存和還原答案。記錄實際裝置與測試環境。ASR 結果與文字一致、解碼成功、資料集授權和播放正常各自只能證明相應事項。保留試聽後設資料和暫緩使用的來源紀錄。入庫前須核對來源、權利、對齊情形、媒體檔案和教學適用性。

## FLEURS 英語公開資料的使用範圍 {#fleurs-english-public-input-scope}

只擷取[公開允許清單](../../../scripts/fleurs-listening-allowlist.json)中的資料。每篇原文都需要獨立的權利和來源證明。查明原作後再排除重複項目並計數。所有待審項目繼續暫緩使用。[資料集說明](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

建立 FLEURS 新工作時，將允許清單、擷取指令碼和 `listening-scale-colab.py` 放在 `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`，在該目錄執行 FLEURS 命令並保留檔案原樣。語音辨識另需 `listening-asr-colab.py` 和 A100 顯示卡，匯出另需 `listening-scale-export.py`。

只將指定的公開允許清單和處理指令碼上傳到本工作專用的執行環境。透過已設定的 Colab CLI 執行，不掛載 Drive，也不使用學習者的私人資料。

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

三個分割區缺一不可，檔案內容必須逐位元組一致，雜湊值也必須相符。保留來源封存檔、後設資料、完整解碼結果、檔案和紀錄的雜湊值、排除項目、程式碼雜湊值及作業日誌。另行取得授權後可執行 `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4`。指令碼核對原始檔案和後設資料後，會使用指定的模型做診斷。`--stage self-test` 用於檢查本機處理範圍。隨執行紀錄保留模型、選項、相依套件、與來源檔案的對應關係、CPU/GPU 預熱後的樣本、失敗情形和耗時。

診斷 GPU 時，先確認執行環境能找到 CUDA 和 cuDNN 程式庫，再用實際要執行的模型預熱並記錄結果。[GPU 環境需求](https://github.com/SYSTRAN/faster-whisper#gpu)

## 自檢與雲端執行記錄 {#self-check-and-cloud-evidence}

在具備 PyAV 和完整音訊影格測試所需相依套件的雲端環境中執行 `python3 -E listening-scale-colab.py --stage self-test`。將擷取、文字與來源核對、ASR、編碼與解碼、因語意或媒體問題暫緩使用的判定分開處理。逐階段記錄實際執行的程式碼路徑、SHA 值和耗時，匯出前固定各階段程式碼。保留中斷的作業紀錄、不可改寫的階段輸出及各自的排除項目。

匯出 LibriSpeech 前，在工作目錄下建立 `processing-code/phase-code-manifest.json`。`train-clean-100` 的工作目錄為 `/content/lingfern-listening-scale-20261009`，`train-clean-360` 為 `/content/lingfern-listening-diverse-20261011/librispeech-360`。清單中每個階段（`acquire`, `text`, `asr`, `candidates`）對應一個 JSON 物件。`path` 填入實際使用的指令碼在工作目錄下以 `processing-code/` 開頭的相對路徑，`sha256` 填入該檔案的小寫雜湊值。

必要時使用設有執行限制的背景或傳輸工具，請勿印出 CLI 的私有狀態。匯出完整原始封存檔或附有雜湊值的來源檔案分塊，同時匯出處理結果、清單、排除項目、來源與權利說明頁及診斷證據。

FLEURS 的三個分割區都有診斷結果後，在 Colab 中執行 `python3 -E listening-fleurs-export.py --stage export`。

## 核驗取回本地的檔案 {#local-retrieval-verification}

請將範例路徑換成私人路徑，輸出檔案和目錄使用尚未占用的名稱。將 `FLEURS_MANIFEST_SHA256` 和 `SCALE_MANIFEST_SHA256` 分別設為兩次匯出時在 Colab 中獨立記錄的清單雜湊值。

驗證 test-clean 時，請使用合併封存檔和對應的核對清單。每個未排除的候選項目須有一筆 ASR 紀錄，NOAA 和 NASA 的五集節目也各須有一筆紀錄。請將聽力指令碼放在同一目錄，並使用支援 `hashlib.file_digest` 和 `tarfile.data_filter` 的 Python 環境。

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

單獨匯出 NOAA 或 NASA 資料時，請對照機構處理指令碼的輸出，逐項核對清單、封存檔中的每個檔案、來源、音訊和權利。此類單獨匯出不可使用 test-clean 驗證指令碼。僅憑封存檔完整性不能認定來源符合入庫要求。

執行以下命令核對 FLEURS 完整原始檔案及相關證據。

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

若 CLI 無法傳輸大型分塊，請保留已驗證的分塊。從指定的允許清單重新取得相同的六個官方檔案（封存檔與 TSV 檔案），確認大小和 SHA 值與雲端副本完全相同，再向驗證命令傳入 `--original-sources private/fleurs-originals`。只取回逐位元組一致的原始檔案，不在本機預先處理替代語料。驗證程式會對照原始後設資料和診斷紀錄，檢查全部證據檔案、每個完整原始檔案和每筆原始錄音。保留尚未查明原作的紀錄和暫緩使用的標記。專案快照不包含私人原件和雲端證據，須另行安排復原。

執行以下命令核對批次匯出的檔案。

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

執行 `--stage check` 時，若未指定原始封存檔，清單也未列出已匯出的原件分塊，可加上 `--data-only` 繼續驗證。要核對以 `--source-parts` 匯出的原件分塊，請省略 `--original-archive` 及其路徑。指定原始封存檔後，程式會略過這些分塊。若 `scale-local-verification.json` 中的 `completeSourceArchivePending` 為 `true`，驗收前須補驗原始封存檔及其中的檔案。

處理 train-clean-360 時，產生候選片段、匯出和本機驗證三個環節均須傳入 `--partition train-clean-360`。匯出前固定擷取、文字處理、ASR 和候選片段產生環節實際使用的程式碼及全部輔助指令碼，包括中斷後恢復的環節。使用新的目的目錄，驗證每個分塊、重建的 ZIP 檔案、封存檔中每個檔案以及官方原件的校驗值。在本機取回且逐位元組一致的官方封存檔可作為原始來源的證明。記錄每份原件的處理結果。暫緩使用的片段不得進入最終製備流程或主題群組。

取回並驗證所需輸出後，只釋放本工作專用且已閒置的執行環境。記錄作業的實際狀態和執行環境是否已釋放。只有通過審核的來源才能依核准的打包和發布流程發布。

## 恢復下載並繼續核對 FLORES 來源 {#download-recovery-and-flores-provenance-continuation}

保留雜湊值不符的下載分塊及既有原件。對照執行清單驗證主指令碼和解碼器的雜湊值。

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` 會取得並保留 FLORES 官方原始封存檔，讀取指定提交中的權利說明，檢查 tar 中的每個檔案。先檢查後設資料表頭，再執行 `--stage map`。這個步驟以 `rawTranscription` 的原始值精確比對紀錄，並保留不相符或有多種可能的項目。

## 核對原書與檔案傳輸 {#original-book-and-transfer-checks}

恢復中斷的原書處理作業前，先執行 `python3 -E scripts/listening-original-text-colab.py --self-test`。處理失敗的來源繼續待審。復原未完成的下載時提供已驗證的校驗值，本機批次驗證時提供獨立記錄的清單 SHA 值。
