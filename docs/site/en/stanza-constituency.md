---
title: "Stanza models for English constituency trees"
description: "Find out how Stanza groups words into phrases and which model supplies its part-of-speech tags."
---

Install [UDPipe](../../../public/resources/tree-parser-v1/README.md) alongside Stanza to supply words and Penn Treebank tags. Stanza groups those words into phrases. The editor checks the words against the original sentence and can add movement traces to the model’s tree. If the tree fails validation, the editor tries the next available parser or uses built-in rules.

The local CPU worker uses the PTB3-revised checkpoint, two 1billion character models and 250,000 entries from the CoNLL English vectors. The ONNX model uses signed 8-bit storage for selected weights and follows Stanza’s in-order transition constraints.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [CoNLL word vectors](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Notices](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
