# Stanza English dependency analysis for Lingfern

This optional pack uses [Stanford NLP's English checkpoints](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) from Stanza resources v1.15.0. The [model repository](https://huggingface.co/stanfordnlp/stanza-en) declares Apache-2.0. [Stanza notice](../../licenses/stanza/LICENSE) · [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../licenses/onnxruntime-web@1.31.1/LICENSE).

Lingfern converts the EWT no-character-LM tagger and graph parser to ONNX, quantizes selected parameters and shares a row-quantized CoNLL 2017 English vector table between the two sessions. The separate [UDPipe package](../tree-parser-v1/README.md) supplies token boundaries and lemmas. A local Worker scores attachments and selects a single-root dependency tree before the editor validates it against the original sentence. No remote inference is required.

## Word vectors and noncommercial use

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka and Daniel Zeman (2017), [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN. The [original record](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) assigns the embeddings [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

The English subset comes from [Stanza's pretraining resources](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern stores the vocabulary and 100-dimensional rows as metadata and signed 8-bit vectors with per-row scales. The adapted embeddings retain CC BY-NC-SA 4.0. Preserve attribution, indicate modifications, use them only for noncommercial purposes and share adaptations on the same terms. The optional Stanza constituency pack also uses the CoNLL 2017 English vectors.
