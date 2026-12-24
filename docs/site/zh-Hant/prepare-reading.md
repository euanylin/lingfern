---
title: "使用 Colab CLI 整理閱讀語料與維基語錄"
description: "分開處理閱讀段落與英文引文，限定公開資料的取樣範圍，取回結果後再核對來源並整合可用內容。"
---

遵循[語料庫限制](../../../content/corpus/README.md#review-scope)中的隱私、硬體、取樣和接受性要求。[社群內容](../../../community-content.md)擁有本地打包權。將Wikiquote獲取清單、原始檔雜湊和排除決策儲存在`private/wikiquote/`中。

## 確定公開資料的處理範圍 {#prepare-a-scoped-public-workload}

1. 在檢查許可權和持有情況後，從[源記錄](../../../content/corpus/README.md#recovery-and-provenance)中選擇工作。保留PG4710的持有狀態。僅上傳明確允許列表中的公開輸入。
2. 檢查駕駛員的輸入和輸出。Wikiquote 使用以下捆綁和執行指令碼、版本和作品允許列表，以及精確文字匹配器。在新非 Wikiquote 閱讀場景中，若其允許列表適用，則使用 `reading-expansion-colab.py`、`reading-expansion-additional-colab.py` 和 `reading-expansion-scope-colab.py`。
3. 構建 Wikiquote 公共資料包並執行其本地分析器/路徑/清單自檢：

```sh
python3 scripts/wikiquote-colab-bundle.py
python3 scripts/wikiquote-colab-run.py --self-test
```

將生成的包和清單雜湊與驅動程式的錨點進行對比。本地自檢應與雲端執行證據分開。

## 在本次任務專用的執行環境中執行 {#execute-on-a-task-owned-runtime}

使用配置的 Colab CLI 和私有狀態檔案 `private/colab-cli/sessions.json`。檢查已安裝 CLI 的幫助資訊，並在設定 `LINGFERN_COLAB_SESSION` 為任務會話識別符號之前，驗證所有權和狀態。請勿洩露憑證，並確保 Drive 未掛載。

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

在實際雲工作區中執行完整的原始碼完整性/排除/準備流程以及相關的宗教內容篩查。保留原始邊界、引用/工作根路徑、精確的許可證/版本證據，並記錄每位候選人的確認/持有/排除結果。分別審查語義/原始碼結果；結構化候選項不接受引用。

對於傳輸失敗，保留已驗證的部分和失敗嘗試的記錄。對於大容量的公共輸入和輸出，使用有界傳輸輔助工具。保持完整性和路徑檢查，保留雲服務生成的輸出，並在主動處理完成前不得更改硬體。

## 取回結果、整合並釋放執行環境 {#retrieve-integrate-and-release}

透過 CLI 獲取歸檔檔案、按檔案清單、程式碼雜湊值、排除和來源日誌，以及執行、裝置和時間證據。驗證每個部分，重建的歸檔檔案、每個成員以及任何官方輸入校驗和。確認輸入輸出守恆，並保留失敗和擱置的原始檔案。

使用已檢查且具有許可權支援的輸出內容，在現有主題和資源管道中進行處理。驗證雲環境執行，然後執行相應的原始碼、包管理、生成器、評分、已安裝/離線以及恢復檢查。在普通生成過程中保持會話級別的 Wikiquote 限制。

在獲取並驗證了所需輸出後，且已擁有執行時處於空閒狀態時，僅釋放該執行時：

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

記錄實際執行、檢索及執行時釋放情況於日期私密日誌中。在任何授權釋出前，須單獨獲得權利並完成產品接受協議。
