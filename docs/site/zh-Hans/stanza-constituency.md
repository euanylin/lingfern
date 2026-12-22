---
title: "Stanza 英语成分分析器"
description: "了解成分句法模型，以及在本机运行它需要哪些文件。"
---

可选的浏览器引擎使用了Stanford NLP的英文PTB3修订版字符语言模型（包含10亿字符模型），以及该检查点的ConLL17词向量，数量限制为配置的250,000个条目。[Stanford模型仓库](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)声明使用Apache-2.0许可。[Stanza许可](../../../public/licenses/stanza/LICENSE)。

Lingfern 的端口将神经网络操作转换为 ONNX，并对选定的权重进行量化，存储为有符号 8 位。浏览器保留了 Stanza 的按顺序贪婪转移约束。单独安装的 UDPipe 包提供词语和 Penn Treebank 词性标注。分析器不输出移动链接或轨迹。编辑器验证词语的保留情况，并在规则树中存在移动时保留原有规则树。

模型使用 CPU WebAssembly 版本的 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)。[MIT 许可](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) 和 [第三方通知](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
