---
title: "Hol-CCG 英語句法推導模型"
description: "核對英語 CCG 推導中的範疇和組合方式，查閱模型來源。"
---

Hol-CCG 在本機為英語句子分配範疇並提供候選推導。使用結果前，請逐詞核對範疇，再檢查相鄰成分的組合方式。

分析器使用 RoBERTa、跨度與範疇分類器、循環相關運算和 CKY 搜尋。大型編碼器矩陣使用帶正負號的 8 位元整數，每個通道分別縮放。套件不含 CCGbank 例句、Boxer 程式碼、C&C 引擎或 C&C 的非商業資源。

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [原始碼](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [聲明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
