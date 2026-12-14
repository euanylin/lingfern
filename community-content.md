# Corpus packages and offline publication

## Reading and listening topic downloads

Retain the evidence required by the [corpus guide](content/corpus/README.md). Before rebuilding a changed reference pack, add any previous version still needed by supported clients to [the retention list](content/retained-resource-packs.json). Rebuild and verify from reviewed inputs with `npm run corpus:rebuild-packs`. This removes obsolete archives.

Use a new versioned URL whenever ZIP bytes change. Follow the [release runbook](docs/release-runbook.md) for staging the exact resources with their catalogue.

### Reproducing package inputs

Use the [teaching-context packager](scripts/teaching-source-packs.mjs) with `private/corpus/teaching-contexts/inputs.json`. For [topic expansion](scripts/topic-expansion-packs.mjs), retain original captures, recovered audio, credits, alignment and [review receipts](docs/history/README.md) separately from project snapshots. Check inputs with `--check` before rebuilding.

For a bulk input set, substitute its verified export directory and retained shard count. Check the resulting bytes against the available package evidence.

```sh
CORPUS_BULK_EXPORT=/path/to/verified/export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Topic package structure

[Reading records](src/core/corpus.ts) · [Listening records](src/core/spokenCorpus.ts) · [ZIP validation](src/data/zip.ts) · [Package validation](src/data/communityPack.ts) · [Catalogue](src/shared/resourceCatalogue.ts)

Keep distinct quotations separate and preserve underlying-work identities across recordings. Source rights, audio quality and support for a question are independent decisions. Retain review reports and held materials for their original scope. Keep original ZIPs for recovery after restoring a learner profile.

## Reference resources

[Downloads and ZIP imports](README.md#readme-offline) · [Syntax models](README.md#readme-syntax-tree) · [Model rebuild](scripts/tree-neural/README.md) · [Packager](scripts/resource-packs.mjs)
