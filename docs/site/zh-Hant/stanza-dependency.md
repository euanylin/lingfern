---
title: "Stanza 英語依存分析模型與資料來源"
description: "查看 Stanza 如何為每個詞選擇中心詞，以及詞向量的使用條件。"
---

自動選擇會優先使用 Stanza 產生英語依存樹。[UDPipe](../../../public/resources/tree-parser-v1/README.md) 提供斷詞結果和詞元。EWT 詞性標記器和圖分析器在本機為可能的依存關係評分。編輯器會對照原句檢查產生的單根依存樹。

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [聲明](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## 詞向量與非商業用途 {#word-vectors-and-noncommercial-use}

兩種 Stanza 分析器都使用 CoNLL 英語詞向量。每列有 100 個維度，採用帶正負號的 8 位元整數和獨立的縮放係數。改編後的詞向量沿用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 授權。使用時須署名、註明改動、僅限非商業用途，並以相同條款分享改編成果。

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
