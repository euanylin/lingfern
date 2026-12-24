---
title: "Hol-CCG 英语句法推导模型"
description: "介绍英语组合范畴语法推导所用的 RoBERTa 模型、类别预测和浏览器实现，并列出各组件的出处与署名。"
---

这款可选的浏览器分析器采用 Ryosuke Yamaki、Tadahiro Taniguchi 和 Daichi Mochihashi 发布的 [Hol-CCG RoBERTa-base 模型](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4)。模型标明采用 MIT 许可协议。另见[上游代码与 MIT 声明](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26)和[许可协议全文](../../../public/licenses/hol-ccg/LICENSE)。

Lingfern 将编码器、片段分类器和范畴分类器导出为 ONNX 格式。编码器中的大型矩阵按通道量化为有符号的 8 位整数。浏览器版本实现了循环相关运算和 CKY 算法，使用从模型中提取的范畴和语法统计数据。资源包不含 CCGbank 的句子、Boxer 代码、C&C 语法引擎或限于非商业用途的 C&C 资源。生成的范畴和推导结果均须人工核对。

分词功能改编自 NLTK 的 Treebank 分词器，版权归 NLTK Project、Edward Loper、Michael Heilman 和 Tom Aarsen 所有（2001–2026），详见 [NLTK 的 Apache-2.0 许可协议](../../../public/licenses/nltk-treebank/LICENSE.txt)。RoBERTa 使用 Hugging Face 的 [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js) 切分子词，采用 [Apache-2.0 许可协议](../../../public/licenses/tokenizers@0.2.0/LICENSE)。浏览器通过 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1) 的 WebAssembly 版本在 CPU 上执行推理，另见 [MIT 许可协议](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)和[第三方声明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
