---
title: "AJ-BERT for English constituency parsing"
description: "Check which resources AJ-BERT needs and what happens if the device runs out of memory."
---

With AJ-BERT and [UDPipe](../../../public/resources/tree-parser-v1/README.md) installed, automatic selection tries AJ-BERT first for English constituency trees on compatible phones, tablets and computers. UDPipe supplies the displayed part-of-speech tags. [Charniak](../../../public/resources/tree-constituency-v1/README.md) is an optional fallback. Switching parsers leaves the current tree intact. [Parser selection](../../../public/tree-parser/README.md#aj-bert)

## Model and sources {#sources-and-changes}

A local CPU worker uses Treebank and WordPiece tokenization, WebAssembly SIMD and the attach–juxtapose algorithm. The 24 contextual layers and word embeddings use 3-bit indices. Task matrices and position embeddings use 4-bit indices. Biases and layer normalization retain floating-point values.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Source code](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Notices](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## File checks and limitations {#integrity-and-limitations}

The browser checks each of the nine parameter files. The parameters occupy 148,788,404 bytes on disk. Inference may need more memory. If a check fails or the device cannot run the model, the editor can use another local parser.

- Original checkpoint · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Vocabulary · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Packed parameters · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Keep the copyright notice, terms and disclaimer with the pack. It contains no Penn Treebank data or evaluation sentences. The terms for [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) corpora apply separately.
