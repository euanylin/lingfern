# Rebuilding the optional neural parser packs

The [editor](../../docs/structure-tree.md#选择英语离线分析器) selects installed English parsers per tree type. The two Stanza packages serve different tasks. Both require the UDPipe package, as does AJ-BERT. Hol-CCG uses its own tokenizer. The [local morphology dictionaries](../../docs/tree-analyzers.md) ship separately from these syntax models.

On compatible devices, automatic selection prefers a fully installed [AJ-BERT parser](aj-bert/README.md) for English constituency trees. Its 24-layer model uses direct WebAssembly kernels, nine packed shards and a separate UDPipe installation. The ONNX steps below cover the other models.

## Inputs for an exact rebuild

- Hol-CCG uses [source revision 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) and the [RoBERTa-base checkpoint at 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). The source model's treebank rules are used.
- Stanza constituency uses the [pinned English model files](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). The checkpoint directory is the local `en` model directory containing `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, and both `forward_charlm/1billion.pt` and `backward_charlm/1billion.pt`.
- Stanza dependency uses a [separate English model revision](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Put `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt`, and `pretrain/conll17.pt` under a separate `en` directory. [The exporter](export_dependency.py) checks the SHA-256 of all three files before loading them.
- Put the Stanza and Hol-CCG Python dependencies in their own local environments. Use only the verified pinned checkpoints when loading native model files.
- Review the [CoNLL 2017 vector terms](../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) independently of the model repository's Apache-2.0 declaration. Both Stanza packs use these embeddings. Check the intended use and distribution against [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) before any release.
- The browser uses the pinned ONNX Runtime Web CPU WASM build and Hugging Face tokenizers. The vendored modules are `dist/ort.wasm.bundle.min.mjs` and `dist/tokenizers.min.mjs`, with their source-map references removed. Use the original `dist/ort-wasm-simd-threaded.wasm` from the same ONNX Runtime npm build. During packaging, Node runs `scripts/portable-wasm.mjs` to verify the input hash and replace build paths in diagnostics with equal-length relative paths. Executable code and model weights stay unchanged.

## Stage and verify

Create the separate Python environments with their corresponding constraints.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza constituency
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza dependency (Python 3.13)
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.0' 'numpy==2.5.5'
```

Use matching WASM, bundle and tokenizer files from the pinned browser packages.

```sh
npm pack onnxruntime-web@1.31.1 @huggingface/tokenizers@0.2.0
```

Run each exporter in its own Python environment. From the repository root, point the examples at verified local inputs and fresh export and staging directories outside the application. `$ort_wasm` is the original ONNX Runtime WASM file. For Hol-CCG, `$checkpoint` must also contain the tokenizer files.

```sh
python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"

python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

The English dependency Worker uses the original UDPipe output for word boundaries, lemmas and fallback. The two ONNX sessions share one row-quantized vector table. The Worker expands only the rows for this sentence, maps the tagger's XPOS indices into the parser vocabulary, and decodes a single-root maximum spanning tree. See the [pack notice](../../public/resources/tree-dependency-v1/README.md) and [decoder checks](../../tests/tree-dependency-decoder.test.mjs). Keep graph, metadata, vector chunks and runtime together. To revert locally, remove just the Stanza dependency pack in Offline content. The independent UDPipe pack continues to work.

When integrating a verified pack, preserve its attribution README and licences. Regenerate the offline manifest and runtime catalogue with `npm run offline:manifest` and `npm run resources:catalogue`, then rerun the raw-sentence and offline editor checks. Stanza and Hol-CCG use individually verified Library downloads. See [resource packages](../../community-content.md#reference-resources) and the [nine-view regressions](../../tests/tree-nine-form-audit.test.ts).
