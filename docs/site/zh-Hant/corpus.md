---
title: "閱讀與聽力語料的篩選與查證"
description: "透過來源紀錄追溯原文與錄音，瞭解候選教材收入資源包前的審查條件，以及本機產生練習時保留的依據。"
---

[語料篩選紀錄](../../../content/corpus/runtime-audit.json) · [教學目標](../../../docs/teaching-coverage-matrix.md) · [可安裝的資源包](../../../public/resources/catalogue.json)

文章、摘錄、錄音、教學目標和 ZIP 檔案分開計算。目錄中的 `sources.packs` 列出閱讀與聽力主題包，`offline.groups` 列出各項離線資源包含的檔案，`downloads.packs` 列出可下載 ZIP 的資源。安裝路徑和中斷後的復原方式請見[安裝 ZIP 套件](../../../community-content.md#installing-a-zip)。

## 審查範圍 {#review-scope}

材料未變，可沿用蒐集時的授權判斷。來源、採用的文本或使用條款有新增或變動，或證據相互矛盾時，須重新查核。授權或上下文尚未釐清的材料暫不採用。記錄審查人、範圍、檔案雜湊值與排除項目。可用 AI 輔助審查，也可視需要試聽。自動語音辨識（ASR）的轉寫與文本相符，仍不足以確認錄音對應所引原文或適合教學。初級聽力若採用合成語音，須另行確認輸出音訊的使用權，標明合成語音並記錄來源。

批次蒐集使用自行管理的 Colab CLI 執行環境，只允許明確列入清單的公開資料與程式碼。不掛載 Drive，也不傳入憑證或私人資料。依實測吞吐量和成本選擇硬體。先取回並查核結果，再釋放執行環境。每批新蒐集的合格摘錄中，來自 Wikiquote 以外的摘錄必須多於來自 Wikiquote 的摘錄。每日引言只取自英文 Wikiquote，繼續排除《聖經》和宗教色彩濃厚的材料。

## 恢復與來源追溯 {#recovery-and-provenance}

移轉工作區時，請另行備份 `private/corpus/spoken/`，將可供續傳的索引、錄音、原始 HTML 和姓名標示資訊存放在一起。詳見[蒐集報告](../../../content/corpus/spoken-report.json)。

每次只執行一個[處理程式](../../../scripts/spoken-process.mjs)。若中途停止，可從檢查點繼續。請參閱[復原測試](../../../tests/spoken-process-batch.test.mjs)。

## 來源索引 {#source-references}

- <https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia>
- <https://www.mediawiki.org/wiki/API:Categorymembers>
- <https://www.mediawiki.org/wiki/API:Imageinfo>
- <https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html>（已驗證該次修訂的完整 API 回應）
- <https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use>

每段錄音均保留原授權。原文的使用與姓名標示要求須與錄音授權分開核對。CC BY-SA 內容仍須遵守相同方式分享條款，專案授權不能取代這些條款。

## 可選的診斷與更新 {#optional-diagnostics-and-refresh}

如需抽查指定範圍，請使用準備環境中已安裝的 mlx-audio-notes 轉寫工具和已快取的模型執行 `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000`。對照[審查報告](../../../content/corpus/spoken-audit-report.json)，區分可供比對的配對數與實際檢查數。Python 和模型權重僅用於準備環境。

更新中繼資料前，先檢查執行中的蒐集工作，只更新指定範圍。保留原始檔案、修訂資料和排除項目。既有的 CC BY 與 CC BY-SA 錄音仍須依各自的授權標示姓名，並在適用時以相同方式分享。更新目錄時不得重新納入已排除的錄音。

雲端蒐集請參閱[閱讀與 Wikiquote 語料](../../../scripts/wikiquote-colab-cli.md)和[聽力語料](../../../scripts/listening-colab.md)。製作本機資源包可查閱[主題打包](../../../community-content.md)，發佈前的檢查請見[發佈手冊](../../../docs/release-runbook.md)。
