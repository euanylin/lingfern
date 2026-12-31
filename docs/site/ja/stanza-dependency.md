---
title: "Stanza の英語依存構造解析と学習データ"
description: "Stanza が各単語の係り先を選ぶ方法と、単語ベクトルの利用条件を説明します。"
---

英語の依存構造解析では、自動選択で最初に Stanza を試します。[UDPipe](../../../public/resources/tree-parser-v1/README.md) は単語の境界と見出し語を提供します。端末上の EWT タガーとグラフ解析器が係り先の候補を採点し、エディタが根を 1 つ持つ木を原文と照合します。

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [権利表記](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## 単語ベクトルと非営利利用 {#word-vectors-and-noncommercial-use}

両方の Stanza 解析器が CoNLL の英語単語ベクトルを使用します。100 次元の各行には符号付き 8 ビット値と行ごとの倍率を使います。加工したベクトルにも [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) が適用されます。出典と変更点を明記し、非営利目的に限り利用し、改変したものは同じ条件で共有してください。

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
