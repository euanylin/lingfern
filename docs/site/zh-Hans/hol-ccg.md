---
title: "Hol-CCG 英语句法推导模型"
description: "核对英语 CCG 推导中的范畴和组合方式，查阅模型来源。"
---

Hol-CCG 在本机为英语句子分配范畴并给出候选推导。使用结果前，请逐词核对范畴，再检查相邻成分的组合方式。

分析器使用 RoBERTa、跨度和范畴分类器、循环相关运算与 CKY 搜索。大型编码器矩阵使用有符号 8 位整数，每个通道单独缩放。包内不含 CCGbank 例句、Boxer 代码、C&C 引擎或 C&C 的非商业资源。

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [源代码](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [声明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
