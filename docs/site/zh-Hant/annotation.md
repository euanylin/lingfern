---
title: "本機語料的斷句、詞性與依存標記"
description: "說明各標記步驟使用的語言資源與模型，根據上下文複核句子邊界、詞性與依存關係，再整合入選段落。"
---

請根據上下文核對句子邊界、詞性與依存關係。只靠一個標記，無法判斷干擾選項是否合理或學習者的程度。

[模型版本](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0)的[相容性後設資料](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json)列出了所需的 spaCy 版本範圍。請將函式庫、模型和訓練資料來源各自的聲明與本檔案一併保留。

在隔離環境中使用指定的 spaCy 及官方模型 wheel 檔重現結果。已安裝的套件清單位於 private/corpus/spoken/nlp-environment.txt。請在專案根目錄執行下列指令。

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

請指定新的輸出路徑。模型和配套的標記檔案須保密。用於計算位移量的正規化顯示文字須原樣保留。

## 整合最終選文 {#final-passage-integration}

文字變更後，重新標註每篇材料的定稿。納入後設資料前，檢查偏移量、來源材料的使用權及編輯用途。保留錄音識別碼、署名及因品質問題而暫緩使用的狀態。[範圍測試](../../../tests/reading-annotations.test.ts)
