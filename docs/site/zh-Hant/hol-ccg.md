---
title: "Hol-CCG 英語分析器"
description: "檢視本地 CCG 推導所用的元件及其署名資訊。"
---

可選瀏覽器引擎使用的模型檢查點 · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [原始碼 · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [許可證](../../../public/licenses/hol-ccg/LICENSE).

Lingfern 將編碼器和跨度/類別分類器匯出到 ONNX，併為大型編碼器矩陣使用每通道有符號 8 位儲存。瀏覽器版本實現了迴圈相關和 CKY 演算法，並利用檢查點中提取的類別和語法統計資訊。該包不包含 CCGbank 句子、Boxer 程式碼、C&C 語法引擎或非商業 C&C 資源。所有生成的類別和派生均屬提案，供審查。

單詞切分採用了NLTK的Treebank分詞器（版權 2001–2026 NLTK專案，Edward Loper、Michael Heilman 和 Tom Aarsen）。[NLTK Apache-2.0 許可證](../../../public/licenses/nltk-treebank/LICENSE.txt)。RoBERTa子詞分詞使用了Hugging Face [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js)，[Apache-2.0 許可證](../../../public/licenses/tokenizers@0.2.0/LICENSE)。 CPU WebAssembly 推理使用 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)，[MIT 許可證](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) 和 [第三方通知](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
