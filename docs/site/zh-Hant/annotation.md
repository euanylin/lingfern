---
title: "本機語料的斷句、詞性與依存標記"
description: "說明各標記步驟使用的語言資源與模型，根據上下文複核句子邊界、詞性與依存關係，再整合入選段落。"
---

審查句子邊界、詞性標註和依賴關係在上下文中的情況。單獨一個標籤無法確立有效的干擾項或學習者水平。

[模型版本](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) 在其 [相容性後設資料](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json) 中指定了所需的 spaCy 版本。請保留此檔案中的獨立庫、模型和訓練源說明。

在隔離環境中重現，並使用固定版本的 spaCy 及官方模型 wheel。已安裝的包列表位於 private/corpus/spoken/nlp-environment.txt。從專案根目錄執行。

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

使用新的輸出路徑。保持模型和側檔案私有。保留用於計算偏移量的精確歸一化顯示文字。

## 整合最終選文 {#final-passage-integration}

重新標註每次文字變更後的最終段落。在承認後設資料前，需檢查偏移量、原始檔版權及編輯用途。保留錄音身份、署名及質量控制狀態。[範圍測試](../../../tests/reading-annotations.test.ts)
