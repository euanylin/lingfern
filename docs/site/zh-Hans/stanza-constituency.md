---
title: "Stanza 英语成分分析模型与运行环境"
description: "了解 Stanza 如何划分短语，词性标注由哪个模型提供。"
---

请同时安装 [UDPipe](../../../public/resources/tree-parser-v1/README.md)，它负责分词并提供 Penn Treebank 词性标签。Stanza 将词组合成短语，模型本身不添加移位连线或语迹。编辑器会对照原句检查模型生成的树，并补出可识别的移位语迹。

本机 CPU 工作线程使用 PTB3-revised 模型、两个 1billion 字符模型和 CoNLL 英语词向量中的 25 万个词条。ONNX 模型的部分权重以有符号 8 位整数存储。分析时遵循 Stanza 的中序转移约束。

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [CoNLL 词向量](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [声明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
