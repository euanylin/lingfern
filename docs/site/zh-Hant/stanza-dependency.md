---
title: "Stanza 英語依存分析模型與資料來源"
description: "介紹英語 EWT 標記器和依存分析器的來源、共用詞向量、UDPipe 斷詞與各項資源的授權條件。"
---

這個選用的資源套件採用 Stanza v1.15.0 中的 [Stanford NLP 英語預訓練模型](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。[模型儲存庫](https://huggingface.co/stanfordnlp/stanza-en)標示的授權條款為 Apache-2.0。另見 [Stanza 聲明](../../../public/licenses/stanza/LICENSE)、[Apache 2.0 授權條款](https://www.apache.org/licenses/LICENSE-2.0)和 [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)。

Lingfern 將 EWT 的標註器和以圖為基礎的依存分析器轉換為 ONNX 格式，並將部分參數量化。這兩個模型都不使用字元層級的語言模型，執行時共用一份逐列量化的 CoNLL 2017 英語詞向量表。另行安裝的 [UDPipe 套件](../../../public/resources/tree-parser-v1/README.md)提供斷詞結果與詞元原形。瀏覽器中的 Web Worker 在本機為候選的依存關係評分，選出一棵單根依存樹，再由編輯器對照原句檢查。整個過程無須遠端推論。

## 詞向量與非商業用途 {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. [原始紀錄](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989)註明，這些詞向量採用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 授權。

英語詞向量取自 [Stanza 的預訓練資源](https://stanfordnlp.github.io/stanza/word_vectors.html)。Lingfern 將詞表存為中繼資料，將每個 100 維向量逐列量化為帶正負號的 8 位元整數，並分別儲存每列的縮放係數。改編後的詞向量仍採用 CC BY-NC-SA 4.0 授權。使用時須保留姓名標示、註明修改內容，僅限非商業用途，分享改編成果時須採用相同的授權條款。選用的 Stanza 成分分析套件也使用這組 CoNLL 2017 英語詞向量。
