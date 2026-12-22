---
title: "Stanza 英語依存分析器"
description: "查閱英語依存句法模型及其訓練資料的來源和許可。"
---

此可選包使用了來自Stanza資源v1.15.0中的[斯坦福NLP的英語檢查點](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。[模型倉庫](https://huggingface.co/stanfordnlp/stanza-en)則宣告瞭使用Apache-2.0框架。 [Stanza 通知](../../../public/licenses/stanza/LICENSE) · [Apache 2.0 許可](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern 將 EWT 無字元-LM 標註器和圖分析器轉換為 ONNX，對部分引數進行量化，並在兩個會話之間共享一個行量化 CoNLL 2017 英語向量表。獨立的 [UDPipe 包](../../../public/resources/tree-parser-v1/README.md) 提供詞元邊界和詞形。本地工人會標註附著，並選擇單根依存樹，再由編輯器將其與原始句子進行比對驗證。無需遠端推理。

## 詞向量與非商業用途 {#word-vectors-and-noncommercial-use}

菲利普·吉內特，揚·雜湊奇，尤哈尼·魯托拉hti，米蘭·斯特拉卡和丹尼爾·澤曼（2017），[CoNLL 2017 共享任務 – 自動標註的原始文字和詞嵌入](https://hdl.handle.net/11234/1-1989)，LINDAT/CLARIN。[原始記錄](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) 為嵌入向量 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。

英文子集來自 [Stanza的預訓練資源](https://stanfordnlp.github.io/stanza/word_vectors.html)。Lingfern將詞彙表和100維行作為後設資料儲存，並以帶符號的8位向量形式儲存，每行配備相應的縮放因子。調整後的嵌入保持CC BY-NC-SA 4.0許可。保留署名，註明修改內容，僅用於非商業目的，並以相同條款分享衍生作品。可選的 Stanza 成分包也使用了 CoNLL 2017 英語向量。
