---
title: "Hol-CCG for English derivations"
description: "Check the categories and combinations in an English CCG derivation and find the model credits."
---

Hol-CCG runs locally to propose categories and a derivation for an English sentence. Check the category of each word and how adjacent groups combine before using the result.

The parser uses RoBERTa, span and category classifiers, circular correlation and CKY search. Large encoder matrices use signed 8-bit values with a scale per channel. The pack contains no CCGbank sentences, Boxer code, C&C engine or noncommercial C&C resources.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [Source code](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Notices](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
