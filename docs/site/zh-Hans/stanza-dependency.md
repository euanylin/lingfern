---
title: "Stanza 英语依存分析模型与数据来源"
description: "介绍英语 EWT 标注器与依存分析器的来源、共享词向量、UDPipe 分词和各项资源的许可条件。"
---

这个可选资源包采用 Stanza v1.15.0 中的 [Stanford NLP 英语预训练模型](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models)。[模型仓库](https://huggingface.co/stanfordnlp/stanza-en)标明许可协议为 Apache-2.0。另见 [Stanza 声明](../../../public/licenses/stanza/LICENSE)、[Apache 2.0 许可协议](https://www.apache.org/licenses/LICENSE-2.0)和 [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)。

Lingfern 将 EWT 的标注器和基于图的依存分析器转换为 ONNX 格式，并对部分参数进行量化。这两个模型均不使用字符级语言模型，运行时共享一份按行量化的 CoNLL 2017 英语词向量表。单独安装的 [UDPipe 资源包](../../../public/resources/tree-parser-v1/README.md)提供分词结果和词元原形。浏览器中的 Web Worker 在本地为候选依存关系评分，选出一棵单根依存树，再由编辑器对照原句校验。整个过程无需远程推理。

## 词向量与非商业用途 {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. [原始记录](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989)注明，这些词向量采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可协议。

英语词向量取自 [Stanza 的预训练资源](https://stanfordnlp.github.io/stanza/word_vectors.html)。Lingfern 将词表存为元数据，将每个 100 维向量按行量化为有符号的 8 位整数，并单独保存每行的缩放系数。改编后的词向量仍采用 CC BY-NC-SA 4.0 许可协议。使用时须保留署名、注明修改，仅限非商业用途，分享改编成果时须沿用同一许可协议。可选的 Stanza 成分分析资源包也使用这组 CoNLL 2017 英语词向量。
