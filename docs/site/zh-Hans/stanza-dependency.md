---
title: "Stanza 英语依存分析模型与数据来源"
description: "查看 Stanza 如何为每个词选择中心词，以及词向量的使用条件。"
---

自动选择会优先用 Stanza 生成英语依存树。[UDPipe](../../../public/resources/tree-parser-v1/README.md) 提供分词结果和词元。EWT 词性标注器和图分析器在本机为可能的依存关系打分。编辑器会对照原句检查生成的单根依存树。

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [声明](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## 词向量与非商业用途 {#word-vectors-and-noncommercial-use}

两种 Stanza 分析器都使用 CoNLL 英语词向量。每行有 100 个维度，采用有符号 8 位整数和独立的缩放系数。改编后的词向量沿用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可。使用时须署名、注明改动、仅用于非商业目的，并以相同许可分享改编成果。

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
