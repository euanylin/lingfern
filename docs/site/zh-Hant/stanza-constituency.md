---
title: "Stanza 英語成分分析模型與執行環境"
description: "瞭解 Stanza 如何劃分片語，以及哪個模型負責詞性標記。"
---

請同時安裝 [UDPipe](../../../public/resources/tree-parser-v1/README.md)，它負責斷詞並提供 Penn Treebank 詞性標記。Stanza 將詞組合成片語，模型本身不加入移位連線或語跡。編輯器會對照原句檢查模型產生的樹，並補上可辨識的移位語跡。

本機 CPU 工作執行緒使用 PTB3-revised 模型、兩個 1billion 字元模型和 CoNLL 英語詞向量中的 25 萬個詞條。ONNX 模型的部分權重以帶正負號的 8 位元整數儲存。分析時遵循 Stanza 的中序轉移限制。

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [CoNLL 詞向量](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [聲明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
