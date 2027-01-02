---
title: "使用 Colab CLI 整理閱讀語料與維基語錄"
description: "分開處理閱讀段落與英文引文，限定公開資料的取樣範圍，取回結果後再核對來源並整合可用內容。"
---

請遵守[語料庫限制](../../../content/corpus/README.md#review-scope)中的隱私、硬體、抽樣和驗收要求。本機封裝方式請參閱[社群內容](../../../community-content.md)。將 Wikiquote 的蒐集清單、原始檔雜湊值和排除決定保存在 `private/wikiquote/` 中。

## 確定公開資料的處理範圍 {#prepare-a-scoped-public-workload}

1. 核對使用權和暫緩使用的項目後，從[來源記錄](../../../content/corpus/README.md#recovery-and-provenance)中選擇處理對象。PG4710 繼續暫停使用，不得上傳。只能上傳許可清單中明確列出的公開輸入資料。
2. 核對處理指令碼的輸入和輸出。Wikiquote 使用下方的封裝與執行指令碼、獲准使用的版本和作品清單，以及逐字比對工具。
3. 第一個指令會驗證現有的 Wikiquote ZIP。若缺少 ZIP，請在指令末尾加上 `--inputs private/wikiquote/colab/inputs`，並先在該獨立目錄中用已驗證的副本還原包含 35 本書的固定檔案 `content/corpus/gutenberg.json`、`content/corpus/raw/` 和 `private/wikiquote/`（`inventory.py`、`disambiguation-pageids.json`、`expansion/`）下的輸入。請勿改動目前的語料庫。本機 `--self-test` 用合成 ZIP 檢查封存路徑、清單、檔案完整性和防止覆寫的措施。引文剖析器的測試在雲端執行。

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

將產生的資料包和清單的雜湊值分別與執行指令碼中的預設值核對。單獨記錄本機自我測試結果，不要將其視為雲端執行的證據。

處理 Wikiquote 以外的閱讀材料時，三個指令碼都需要留存的原始檔案、授權文件和來源清單。執行 `reading-expansion-additional-colab.py` 或 `reading-expansion-scope-colab.py` 前，請將 `reading-expansion-colab.py` 原樣複製到 `/content/reading-expansion-colab-scope-reviewed.py`。範圍檢查僅接受指定的 2,424 個段落及對應的清單中繼資料。新增材料須另行核實來源和使用權。

## 在本次任務專用的執行環境中執行 {#execute-on-a-task-owned-runtime}

使用已設定的 Colab CLI 和私有狀態檔案 `private/colab-cli/sessions.json`。先查閱本機 CLI 的說明，確認執行環境屬於本次任務並核實其狀態，再將 `LINGFERN_COLAB_SESSION` 設為該任務的工作階段 ID。妥善保管認證資訊，不要掛載 Drive。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

在實際的雲端工作區中，完整執行來源驗證、排除和材料準備流程，並按需篩查宗教內容。保留原文邊界、引文和作品的來源標識，以及確切的許可和所用文字的出處。逐條記錄候選材料獲准使用、暫緩使用或被排除的結論。分別復核語義和來源。通過結構檢查的候選條目仍需審核，才能作為引文使用。

傳輸失敗時，保留已驗證的分塊和失敗記錄。大型公開檔案應透過限制單次傳輸量的工具分批傳輸。保留完整性檢查、路徑檢查和雲端產生的檔案，等正在執行的任務結束後再更換硬體。

## 取回結果、整合並釋放執行環境 {#retrieve-integrate-and-release}

透過 CLI 取回封存檔、逐檔清單、程式碼雜湊值、排除記錄、來源日誌，以及執行過程、所用裝置和耗時的記錄。驗證每個分塊、重組後的封存檔及其中的每個檔案。若有官方提供的輸入檔校驗碼，也要逐一核對。比對輸入和輸出，確認每項材料都有處理結果，並保留處理失敗或暫緩使用的原始檔。

只將已檢查且有使用權依據的結果納入現有的主題和資源處理流程。核實雲端執行情況，再視需要檢查來源、資源包、產生器、評分、安裝後的使用、離線使用和復原功能。一般練習仍須遵守每次練習的 Wikiquote 用量上限。

取回並驗證全部所需結果，確認本次任務的執行環境已閒置後，只釋放這個環境。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

在註明日期的私有日誌中記錄實際執行、結果取回和執行環境釋放情況。發佈前須分別完成使用權審核和產品驗收，並取得發佈授權。
