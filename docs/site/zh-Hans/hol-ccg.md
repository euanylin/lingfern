---
title: "Hol-CCG 英语分析器"
description: "查看本地 CCG 推导所用的组件及其署名信息。"
---

可选浏览器引擎使用的模型检查点 · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [源代码 · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [许可证](../../../public/licenses/hol-ccg/LICENSE).

Lingfern 将编码器和跨度/类别分类器导出到 ONNX，并为大型编码器矩阵使用每通道有符号 8 位存储。浏览器版本实现了循环相关和 CKY 算法，并利用检查点中提取的类别和语法统计信息。该包不包含 CCGbank 句子、Boxer 代码、C&C 语法引擎或非商业 C&C 资源。所有生成的类别和派生均属提案，供审查。

单词切分采用了NLTK的Treebank分词器（版权 2001–2026 NLTK项目，Edward Loper、Michael Heilman 和 Tom Aarsen）。[NLTK Apache-2.0 许可证](../../../public/licenses/nltk-treebank/LICENSE.txt)。RoBERTa子词分词使用了Hugging Face [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js)，[Apache-2.0 许可证](../../../public/licenses/tokenizers@0.2.0/LICENSE)。 CPU WebAssembly 推理使用 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)，[MIT 许可证](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) 和 [第三方通知](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
