---
title: "Stanza English dependency parsing resources"
description: "See how Stanza chooses a head for each word and which terms cover its word vectors."
---

Automatic selection tries Stanza first for English dependency trees. [UDPipe](../../../public/resources/tree-parser-v1/README.md) supplies word boundaries and lemmas. The local EWT tagger and graph parser score possible attachments. The editor checks the resulting single-root tree against your sentence.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Notices](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Word vectors and noncommercial use {#word-vectors-and-noncommercial-use}

Both Stanza parsers use the English CoNLL vectors. Each 100-dimensional row uses signed 8-bit values and its own scale. The adapted vectors retain [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Give credit, describe any changes, use them only for noncommercial purposes and share adaptations under the same terms.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
