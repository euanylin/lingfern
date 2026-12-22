# AJ-BERT for English constituency trees

This optional desktop pack runs locally in a single CPU Worker. Select it in the tree resource panel after installation. The standard chain stays in use until the local profile explicitly selects AJ-BERT. Turning it off preserves installed resources and existing diagrams.

## Sources and changes

- Kaiyu Yang and Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). The authors' [PTB BERT graph checkpoint](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) is marked BSD-2-Clause. The upstream [implementation](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) has the same terms. Keep the [copyright, conditions and disclaimer](LICENSE-aj.txt) and [notices](NOTICE.txt) with the pack.
- The [BERT-large-uncased vocabulary](https://huggingface.co/google-bert/bert-large-uncased) is unmodified. The contextual model is embedded in the fine-tuned checkpoint. See the [Apache License 2.0](LICENSE-bert.txt).
- Lingfern converted all 24 contextual layers and the word embedding table to 3-bit indices with row scales. Task matrices and position embeddings use 4-bit indices. Biases and layer normalization retain floating-point values. The conversion omits the unused pooler and training state. Offline calibration uses generated sentences only. The quantization approach draws on [GPTQ](https://arxiv.org/abs/2210.17323).
- The browser implementation uses [Treebank tokenization](../../tree-parser/hol-ccg-tokenizer-v1.js) following NLTK, a local WordPiece encoder, WebAssembly SIMD, greedy attach/juxtapose decisions and cached graph projections. It uses the [separately installed UDPipe model and runtime](../tree-parser-v1/README.md) for displayed POS tags. The [Charniak pack](../tree-constituency-v1/README.md) is optional for fallback. These packs keep their own terms.

## Integrity and limitations

The source checkpoint SHA-256 is `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. The vocabulary SHA-256 is `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. The packed parameters are 148,788,404 bytes with SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. The runtime catalogue verifies individual files. The versioned loader consumes nine shards from the installed cache. A failed validation, unsuitable platform or resource error permits a local fallback. A successful installation alone does not guarantee sufficient memory for inference.

No Penn Treebank data or evaluation sentences are distributed with this model. Terms for [LDC corpora](https://www.ldc.upenn.edu/data-management/using/licensing) apply independently of the checkpoint licence. A model card cannot establish the history of all training-data agreements.
