---
title: "Stanza 英语成分分析模型与运行环境"
description: "列出成分树分析所需的 PTB3 模型、字符语言模型和词向量，说明浏览器版本的转换过程及对 UDPipe 的依赖。"
---

这款可选的浏览器分析器采用 Stanford NLP 在修订版英语 PTB3 上训练的模型，配套使用两个 1billion 字符级语言模型。CoNLL17 词向量按模型配置保留 250,000 个词条。[Stanford 模型仓库](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)标明许可协议为 Apache-2.0，详见 [Stanza 许可协议](../../../public/licenses/stanza/LICENSE)。

Lingfern 将神经网络运算转换为 ONNX 格式，并将部分权重量化为有符号的 8 位整数。浏览器版本保留了 Stanza 中序贪心分析算法对状态转移的限制。单独安装的 UDPipe 资源包负责分词和 Penn Treebank 词性标注。分析器本身不输出移位关系或语迹。编辑器会核对原句中的词是否完整保留。如果规则生成的树包含移位，编辑器就保留这棵树。

模型通过 [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1) 的 WebAssembly 版本在本机 CPU 上运行。另见 [MIT 许可协议](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)和[第三方声明](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
