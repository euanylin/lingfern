# Local corpus language annotation

Review sentence boundaries, POS and dependencies in context. A tag alone cannot establish a valid distractor or a learner level.

The [model release](https://github.com/explosion/spacy-models/releases/tag/en_core_web_sm-3.8.0) specifies the required spaCy range in its [compatibility metadata](https://raw.githubusercontent.com/explosion/spacy-models/master/meta/en_core_web_sm-3.8.0.json). Preserve the separate library, model and training-source notices alongside this file.

Reproduce with an isolated environment and the pinned spaCy version plus the official model wheel. The installed package list is private/corpus/spoken/nlp-environment.txt. Run from the project root.

```sh
private/nlp-env/bin/python scripts/annotate-corpus.py private/corpus/spoken/processed.json private/corpus/spoken/nlp-annotations.jsonl --self-check
```

Use a new output path. Keep the model and sidecars private. Preserve the exact normalized display text used to calculate offsets.

## Final passage integration

Reannotate each final passage after text changes. Check offsets, source rights and editorial use before admitting metadata. Preserve recording identity, attribution and quality holds. [Range tests](../../../tests/reading-annotations.test.ts)
