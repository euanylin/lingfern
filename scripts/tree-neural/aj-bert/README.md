# AJ-BERT for offline English constituency parsing

On compatible devices, [automatic selection](../../../public/tree-parser/README.md#aj-bert) uses AJ-BERT when both the model and UDPipe are ready. For an isolated comparison, select the parser explicitly in the editor and confirm the active engine on the generated tree.

The two custom WebAssembly kernels, nine parameter shards, vocabulary and tensor description form one versioned model. Keep the [model notice and licence files](../../../public/resources/tree-aj-bert-v1/README.md) with it. Only the separate [UDPipe pack](../../../public/resources/tree-parser-v1/README.md) is required for POS tags. [Charniak](../../../public/resources/tree-constituency-v1/README.md) provides optional fallback. The AJ path does not use Stanza, external vectors or a server.

## Reproduce the pack

Use verified local inputs outside the public and release trees. Set `inputs` to a directory with these two files. No build or test step downloads a checkpoint.

| File | Source | SHA-256 |
| --- | --- | --- |
| `ptb_bert_graph.pth` | [Author checkpoint at 2a1f6bc](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) | `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016` |
| `vocab.txt` | [BERT large uncased](https://huggingface.co/google-bert/bert-large-uncased) | `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3` |

Use the [reference toolchain](toolchain.json) and the project’s installed JavaScript dependencies. The exporter verifies the input digests, loads weights on the CPU in PyTorch’s weights-only mode and retains only inference parameters and labels.

Run the commands at the repository root with a new private `stage` directory. Make sure `python`, `clang` and `zig` resolve to the specified tools. You can also pass compiler paths with `--cc` and `--zig`.

```sh
set -eu
tools=scripts/tree-neural/aj-bert
pack=public/resources/tree-aj-bert-v1
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
for run in 1 2; do
  python "$tools/export.py" "$inputs" "$stage/model$run" --work "$stage/build$run"
done
for first in "$stage/model1/"*; do
  file=$(basename "$first")
  cmp "$first" "$stage/model2/$file"
  cmp "$first" "$pack/$file"
done
node "$tools/verify.mjs" "$stage/model1"
```

The build generates 320 synthetic calibration sentences with seed 1220 in batches of 16. It retains layers 0 through 23 and uses second moments, descending activation order, 1.5% damping, blocks of 128 columns and three row-scale refinements. Embeddings and the six principal matrices per BERT layer use 3-bit codes. Position tables, task projections and graph layers use 4-bit codes. Scales, biases and normalization retain floating point. The native scale search uses its original fast-math reduction order. The browser attention implementation disables contraction and fast math.

The expected concatenated parameter size is 148,788,404 bytes and the SHA-256 is `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Compiler or numerical differences require a fresh evaluation. Do not overwrite a released version. Together, the [worker](../../../public/tree-parser/aj-bert-v1.js), [decoder](../../../public/tree-parser/aj-bert-model-v1.js) and manifest pin the model layout, kernels, vocabulary and POS inputs. A new format needs compatible, separately versioned scripts, header rules and asset paths.

## Numerical checks and offline acceptance

The final `verify.mjs` command above checks kernel arithmetic, bit unpacking and attention, then compares graph reuse with full recomputation and tests both SIMD paths on synthetic text. Use `--kernels` as the second argument after the pack directory for a fast kernel check. For the optional float comparison, save a private JSON array of records with `id` and `text` in `$stage/speed.json`. Keep all sentence-level inputs and intermediate results in the private staging directory.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { treebankTokens } from './public/tree-parser/hol-ccg-tokenizer-v1.js'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
const tokens = data.map(({id, text, source}) => ({ id, leaves: treebankTokens(text ?? source) }))
writeFileSync(dir + '/leaves.json', JSON.stringify(tokens), { flag: 'wx' })
JS
python "$tools/reference.py" "$inputs" "$stage/leaves.json" "$stage/float.jsonl"
node "$tools/verify.mjs" "$pack" "$stage/leaves.json" "$stage/float.jsonl"
npm run build
npm run check:dist
for mode in aj standard light solo; do
  node "$tools/benchmark.mjs" "$mode" "$stage/speed.json"
done
```

For the float comparison, `verify.mjs` checks the WordPiece IDs and word ends. `matchingFloatActions` counts the examples where the float and quantized models produce identical action sequences. The quantized full graph, cached graph and strict SIMD run must agree.

For the 754 cases, pass `benchmark.mjs` an ordered array of records with `id` and `text` (or `source`). To calculate F1, every record must include `gold` in the nested Penn format used by the [project scorer](../../tree-constituency-evaluation.mjs). The script starts a loopback server, installs real packs, closes the installation page and runs the parser plus the built editor worker in an offline Chrome page. It prints only aggregate results and digests. Set `AJ_BENCH_PYTHON` to a Python interpreter with psutil to sample the largest single renderer RSS every 25 ms.

For timing, use a separate sample from the full set of 754 cases.

```sh
node --input-type=module - "$stage" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const dir = process.argv[2]
const data = JSON.parse(readFileSync(dir + '/speed.json', 'utf8'))
if (!Array.isArray(data) || data.length !== 754) throw Error('Expected 754 cases')
const sample = [...data.slice(0, 124), data[429], data[451]]
writeFileSync(dir + '/timing.json', JSON.stringify(sample), { flag: 'wx' })
JS
for mode in aj standard light  standard light aj  light aj standard; do
  node "$tools/benchmark.mjs" "$mode" "$stage/timing.json"
done
```

Use the same sentence order for every comparison. The timing sample uses one-based positions 1–124, 430 and 452 in the 754-case sequence. The first request includes reading the cached model. Compute the median and nearest-rank P95 on the remaining 125. Rotate AJ, standard and lightweight modes across three fresh browser processes per mode. Report the median and worst runs separately. Installation, full-page editing and cancellation are covered by the [browser tests](../../../tests/browser/tree-aj-bert.spec.ts).

## Packaging and rollback

Keep the four attribution files from the version directory alongside the 13 generated files. Register any replacement in [offline resources](../../offline-resources.mjs), exclude it from [ZIP generation](../../resource-packs.mjs) and run `npm run offline:manifest`, `npm run resources:catalogue`, `npm run offline:check`, `npm run packs:check` and `npm run resources:check`. Check [component credits](../../../content/about-credits.json), CSP and the [release runbook](../../../docs/release-runbook.md) before distribution. The pack does not include the original checkpoint, optimizer state, Penn Treebank text or evaluation material.

To stop using AJ-BERT locally, choose another installed constituency parser or the built-in rules. This works offline and keeps edited trees and installed dependencies. Return to automatic selection to restore the usual order. In a release rollback, stop offering the affected version, keep compatible cached versions intact and restore the last verified scripts and catalogue together. A missing or incompatible pack falls back to local parsing without a network repair.
