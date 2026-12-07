# Corpus packages and offline publication

## Reading and listening topic downloads

In [Library](https://lingfern.com/library), **Offline content** reads the [resource catalogue](public/resources/catalogue.json) to list package contents and download sizes. Lingfern revalidates the catalogue online and uses the last validated copy offline. Official ZIP recognition uses the same catalogue. Installation is managed on the current device.

Retain the evidence required by the [corpus guide](content/corpus/README.md). Before rebuilding a changed reference pack, add any previous version still needed by supported clients to [the retention list](content/retained-resource-packs.json). `npm run packs:build` removes obsolete archives. Generate and verify packages and the catalogue in this order.

```sh
npm run corpus:source-packs
npm run offline:manifest
npm run packs:build
npm run resources:catalogue
npm run corpus:source-check
npm run resources:check
```

The generation checks cover paths, sizes, hashes and catalogue consistency. Client installation separately checks archive integrity, source metadata and recordings. Use a new versioned URL whenever ZIP bytes change. The [release runbook](docs/release-runbook.md) covers authorization and staging the exact resources with their catalogue.

### Reproducing package inputs

- The teaching-context packager reads the local `private/corpus/teaching-contexts/inputs.json`. Use `--check` to verify outputs. The source-pack command requires both supplemental manifests before writing output. It checks the base-pack inventory and archive bytes before removing replaced packages. [Teaching-context packager](scripts/teaching-source-packs.mjs)
- The topic expansion packager takes original source captures, reviewed scopes and recovered audio. Use each input set's verified credits and review receipts to select the proper arguments. `--append-after` gives the count of retained reading shards and `--bulk-reading` selects the open reading resource group. [Topic expansion packager](scripts/topic-expansion-packs.mjs) · [Evidence archive](docs/history/README.md)
- Listening package preparation binds recording credits, transcript alignment, audio hashes and scoring evidence to each input set. Generated public files support building and installation. The original inputs and review receipts reside outside project snapshots.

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

Normal learning uses original-source text/audio and generates questions in the client. A topic ZIP includes `manifest.json`, `sources.json`, `lessons.json` set to `[]`, and either `corpus.json` (reading) or `spoken.json` plus `media/*.mp3` (listening). Required source-specific licence/NOTICE files accompany the matching records. `materialCount` is zero for these corpus packages; a metadata level label is not a calibrated source or learner classification.

The manifest uses `format: "lingfern-community-content"`, the schema-defined format marker, a bounded lowercase package ID, language `en`, levels and exact SHA-256/byte entries for every other member. The [source packager](scripts/source-packs.mjs) and [topic packager](scripts/topic-packs.mjs) split large sources and check that every excerpt identity is preserved.

Reading records retain canonical roots, source hashes/URLs, original-text evidence ranges and separate contiguous passages. Distinct quotations must remain separate. Listening records additionally retain exact transcripts, transcript segments, original recording credits, audio hashes/durations and preparation diagnostics; flagged or held clips are excluded from generated practice. Preserve underlying-work roots across multiple pages or recordings. Source integrity/rights, text exclusions and audio acceptance remain separate from question-type validation.

The [reading](src/core/corpus.ts), [listening](src/core/spokenCorpus.ts), [community package](src/data/communityPack.ts) and [catalogue](src/shared/resourceCatalogue.ts) schemas define current field bounds. [ZIP validation](src/data/zip.ts) checks archive paths, types and sizes. Installation stages files and validates every referenced recording before marking the package ready. Failure preserves previously installed content.

Official base-resource ZIPs use the `lingfern-public-resources` manifest from the [resource packager](scripts/resource-packs.mjs). Lingfern recognizes them by catalogue entry and exact hash. Community imports belong to the selected local profile. Keep the original ZIPs to reinstall unopened materials and media after restoring a learner-record backup.

Keep regression fixtures in `tests/fixtures/`. Retain held sources and historical review reports as evidence for their original scope.

## Reference resources

Dictionary, IPA and English usage use verified reference groups. **References** includes a **Syntax tree** subgroup. UDPipe and Charniak support official ZIP import as well as Library download. Stanza and Hol-CCG use the verified individual-file installer. Stanza also requires UDPipe for tags. The four model packs are optional and work locally after installation. Their files, notes and hashes are in the runtime catalogue. [User workflow](README.md#readme-syntax-tree) · [Model rebuilding](scripts/tree-neural/README.md)
