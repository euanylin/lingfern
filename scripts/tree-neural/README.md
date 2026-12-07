# Rebuilding the optional neural parser packs

The ordinary site build uses the checked-in browser assets. These Python tools run locally only when rebuilding a model.

## Inputs for an exact rebuild

- Hol-CCG uses [source revision 0213ca8](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) and the [RoBERTa-base checkpoint at 5d8a7ea](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4). The source model's treebank rules are used.
- Stanza uses the [pinned English model files](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). The checkpoint directory is the local `en` model directory containing `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, and both `forward_charlm/1billion.pt` and `backward_charlm/1billion.pt`.
- Put the Stanza and Hol-CCG Python dependencies in their own local environments. Use only the verified pinned checkpoints when loading native model files.
- The browser uses the pinned ONNX Runtime Web CPU WASM build and Hugging Face tokenizers. The vendored modules are `dist/ort.wasm.bundle.min.mjs` and `dist/tokenizers.min.mjs`, with their source-map references removed. The packs include the unmodified `dist/ort-wasm-simd-threaded.wasm` binary from the same ONNX Runtime npm build.

## Stage and verify

Create the separate Python environments with their corresponding constraints.

```sh
# Hol-CCG
python -m pip install 'torch==2.13.0' 'transformers==5.14.1' 'onnx==1.23.2' 'numpy==2.5.5'
# Stanza
python -m pip install 'stanza==1.15.1' 'torch==2.15.0' 'onnx==1.23.2' 'numpy==2.5.5'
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
```

Each graph is split into files up to 16 MiB. When integrating a verified pack, preserve its attribution README and licences. Regenerate the offline manifest and runtime catalogue with `npm run offline:manifest` and `npm run resources:catalogue`, then rerun the raw-sentence and offline editor checks. Stanza and Hol-CCG use individually verified Library downloads. See [resource packages](../../community-content.md#reference-resources) and the [nine-view regressions](../../tests/tree-nine-form-audit.test.ts).
