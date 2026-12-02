# Local corpus language annotation

The [source-preparation workflow](../../../Product_Plan.md#218-spacy-editorial-stage-language-preprocessing-only) uses spaCy 3.8.16 and `en_core_web_sm` 3.8.0 in a private Python 3.12 environment. The annotation script disables NER. Editors check sentence boundaries, POS and dependency predictions. The website and its build do not load the model or infer comprehension scores from it.

The [model release](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) declares `spacy>=3.8.0,<3.9.0` in its [compatibility metadata](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Preserve the separate library, model and training-source notices alongside this file.

Reproduce with an isolated environment and the pinned spaCy version plus the official model wheel. The installed package list is private/corpus/spoken/nlp-environment.txt. Run from the project root.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

The output must not exist. This script produces a separate JSONL sidecar and leaves input originals unchanged. Each record includes normalized final text, its SHA256, original text SHA256, UTF-16 offsets, lemmas, POS and dependency heads. Header records library/model versions, model directory file-content hash and entire input hash. NFC normalization happens before positions and hashes; any later consumer must display that exact final text. Outputs remain private diagnostic sidecars and are not admitted as learning resources. Do not add sidecars or models to frontend assets before validating the import schema, offsets, source rights and editorial use.

## Final passage integration

Full-source whitespace differs from the final reading excerpts. Reannotate those displayed texts before export; never reuse raw offsets across text transformations. Local annotated reading ZIPs are separately retained in private/corpus/spoken/annotated-reading-packs. Their optional language metadata contains only bounded content-word POS/lemma/source ranges, pinned generator/model hash and explicit exclusion status. The browser uses actual source token ranges for original-word practice; it does not load spaCy or automatically derive semantic distractors or CEFR difficulty.

The retained listening annotation batch covered 1,931 recording transcripts. Annotated listening ZIPs are separately retained under private/corpus/spoken/annotated-listening-packs; original recordings/hashes, audio attribution and quality withholding remain intact. Shared source-range validation protects both reading and listening, and listening still maps selected words to original audio segments. Uninspected language metadata remains excluded from published resource packages.
