# Rebuilding the optional neural parser packs

The [editor](../../docs/structure-tree.md#选择英语离线分析器) selects installed English parsers per tree type. The two Stanza packages serve different tasks. Both require the UDPipe package, as does AJ-BERT. Hol-CCG uses its own tokenizer. The [local morphology dictionaries](../../docs/tree-analyzers.md) ship separately from these syntax models.

On compatible devices, automatic selection prefers a fully installed [AJ-BERT parser](aj-bert/README.md) for English constituency trees. Its 24-layer model uses direct WebAssembly kernels, nine packed shards and a separate UDPipe installation. The ONNX steps below cover the other models.

## Inputs for an exact rebuild

- Hol-CCG uses the [pinned source code](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26), the [RoBERTa-base checkpoint](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) and the original model’s treebank rules.
- Stanza constituency uses the [pinned English model files](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models). The checkpoint directory is the local `en` model directory containing `constituency/ptb3-revised_charlm.pt`, `pretrain/conll17.pt`, and both `forward_charlm/1billion.pt` and `backward_charlm/1billion.pt`.
- Stanza dependency uses a [separate English model revision](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models). Put `pos/ewt_nocharlm.pt`, `depparse/ewt_nocharlm.pt`, and `pretrain/conll17.pt` under a separate `en` directory. [The exporter](export_dependency.py) checks the SHA-256 of all three files before loading them.
- Put the Stanza and Hol-CCG Python dependencies in their own local environments. Use only the verified pinned checkpoints when loading native model files.
- Review the [CoNLL 2017 vector terms](../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) independently of the model repository's Apache-2.0 declaration. Both Stanza packs use these embeddings. Check the intended use and distribution against [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) before any release.
- The browser uses the pinned ONNX Runtime Web CPU WASM build and Hugging Face tokenizers. The vendored modules are `dist/ort.wasm.bundle.min.mjs` and `dist/tokenizers.min.mjs`, with their source-map references removed. Use the original `dist/ort-wasm-simd-threaded.wasm` from the same ONNX Runtime npm build. During packaging, Node runs `scripts/portable-wasm.mjs` to verify the input hash and replace build paths in diagnostics with equal-length relative paths. Executable code and model weights stay unchanged.

## Stage and verify

Create the separate Python environments with their corresponding constraints.

```sh
# Hol-CCG
python -m pip install -r scripts/tree-neural/requirements/hol-ccg.txt
# Stanza constituency
python -m pip install -r scripts/tree-neural/requirements/stanza-constituency.txt
# Stanza dependency
python -m pip install -r scripts/tree-neural/requirements/stanza-dependency.txt
```

Use matching WASM, bundle and tokenizer files from the pinned browser packages.

```sh
packages=$(mktemp -d)
xargs npm pack --pack-destination "$packages" < scripts/tree-neural/requirements/browser.txt
printf '%s\n' "$packages"
```

Run each exporter in its own Python environment. From the repository root, point the examples at verified local inputs and fresh export and staging directories outside the application. `$ort_wasm` is the original ONNX Runtime WASM file. For Hol-CCG, `$checkpoint` must also contain the tokenizer files.

Activate the Hol-CCG virtual environment. Set `PYTHONPATH` below to the absolute path of the directory that contains the `holccg` package in the pinned source checkout. The same Python interpreter checks the import and its location before exporting.

```sh
(
  set -e
  export PYTHONPATH="/absolute/path/to/holccg-parent"
  python - <<'PY'
import os
from pathlib import Path
import holccg
from holccg import InferenceOptions, Parser

if not Path(holccg.__file__).resolve().is_relative_to(Path(os.environ["PYTHONPATH"]).resolve()):
    raise SystemExit("Unexpected holccg source")
PY
  python scripts/tree-neural/export_hol_ccg.py "$checkpoint" "$exported"
  python scripts/tree-neural/package_models.py hol-ccg "$exported" "$ort_wasm" "$staged" --checkpoint "$checkpoint"
)
```

```sh
python scripts/tree-neural/export_stanza.py "$stanza_en" "$stanza_exported"
python scripts/tree-neural/package_models.py stanza "$stanza_exported" "$ort_wasm" "$stanza_staged"

python scripts/tree-neural/export_dependency.py "$dependency_en" "$dependency_exported"
python scripts/tree-neural/package_models.py dependency "$dependency_exported" "$ort_wasm" "$dependency_staged"
```

The English dependency Worker uses the original UDPipe output for word boundaries, lemmas and fallback. The two ONNX sessions share one row-quantized vector table. The Worker expands only the rows for this sentence, maps the tagger's XPOS indices into the parser vocabulary, and decodes a single-root maximum spanning tree. See the [pack notice](../../public/resources/tree-dependency-v1/README.md) and [decoder checks](../../tests/tree-dependency-decoder.test.mjs). Keep graph, metadata, vector chunks and runtime together. To revert locally, remove just the Stanza dependency pack in Offline content. The independent UDPipe pack continues to work.

When integrating a verified pack, preserve its attribution README and licences. Regenerate the offline manifest and runtime catalogue with `npm run offline:manifest` and `npm run resources:catalogue`, then rerun the raw-sentence and offline editor checks. Stanza and Hol-CCG use individually verified Library downloads. See [resource packages](../../community-content.md#reference-resources) and the [nine-view regressions](../../tests/tree-nine-form-audit.test.ts).
