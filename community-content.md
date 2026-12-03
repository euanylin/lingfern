# Corpus packages and offline publication

## Reading and listening topic downloads

In [Library](https://lingfern.com/library), **Offline content** reads the [resource catalogue](public/resources/catalogue.json) to list package contents and download sizes. Lingfern revalidates the catalogue online and uses the last validated copy offline. Official ZIP recognition uses the same catalogue. Installation is managed on the current device.

For newly prepared corpora, retain the source, rights and exclusion evidence described in the [corpus guide](content/corpus/README.md). Generate and verify the affected packages and catalogue in this order.

```sh
npm run corpus:source-packs
npm run offline:manifest
npm run packs:build
npm run resources:catalogue
npm run corpus:source-check
npm run resources:check
```

The generation checks cover paths, sizes, hashes and catalogue consistency. Client installation separately checks archive integrity, source metadata and recordings. Use versioned URLs for changed ZIP bytes and keep prior immutable packages required by supported clients. The [release runbook](docs/release-runbook.md) covers authorization and staging the exact resources with their catalogue.

### Reproducing retained preparation

- The [teaching-context packager](scripts/teaching-source-packs.mjs) reads the local `private/corpus/teaching-contexts/inputs.json` to reproduce the prepared supplement. Use `--check` to verify outputs without rewriting them. The ordinary source-pack command requires both supplemental manifests before it writes output. It checks the previous base-pack inventory and the archive bytes before removing any replaced base packages.
- The [topic expansion packager](scripts/topic-expansion-packs.mjs) uses verified source captures, reviewed scopes and recovered audio. The first November 24 batch used its verified reading export, reading review, listening export and listening credits as four positional arguments. The follow-up used its own adjudication and `--append-after=5`. See the local receipts in the [corpus and teaching evidence index](docs/history/README.md#corpus-and-teaching).
- With the December 3 VOA originals and review evidence retained locally, `node private/verification/voa-topic-packs-20261203/prepare.mjs --check` reproduces the two listening ZIPs, checks their bytes and verifies the scoring evidence. The archive includes the source credit for each recording. [Review scope](Issues.md#december-3-recordings-and-pairing)
- Ordinary builds and installs use the generated public files. The retained private inputs are outside project snapshots and are needed only to reproduce those preparation runs.

With the original all-topic evidence available locally, reproduce its package checks in read-only mode. The command retains eight preceding reading shards and uses the open reading resource group for the bulk additions.

```sh
CORPUS_BULK_EXPORT=private/corpus/bulk-topics-20261124/cloud
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after=8 --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Current topic package structure

Normal learning uses original-source text/audio and generates questions in the client. A topic ZIP includes `manifest.json`, `sources.json`, `lessons.json` set to `[]`, and either `corpus.json` (reading) or `spoken.json` plus `media/*.mp3` (listening). Required source-specific licence/NOTICE files accompany the matching records. `materialCount` is zero for these corpus packages; a metadata level label is not a calibrated source or learner classification.

The manifest uses `format: "lingfern-community-content"`, version 1, a bounded lowercase package ID, language `en`, levels and exact SHA-256/byte entries for every other member. The [source packager](scripts/source-packs.mjs) and [topic packager](scripts/topic-packs.mjs) split large sources and check that every excerpt identity is preserved.

Reading records retain canonical roots, source hashes/URLs, original-text evidence ranges and separate contiguous passages. Distinct quotations must remain separate. Listening records additionally retain exact transcripts, transcript segments, original recording credits, audio hashes/durations and preparation diagnostics; flagged or held clips cannot enter new practice. Preserve underlying-work roots across multiple pages or recordings. Source integrity/rights, text exclusions and audio acceptance remain separate from question-type validation.

The [reading](src/core/corpus.ts), [listening](src/core/spokenCorpus.ts), [community package](src/data/communityPack.ts) and [catalogue](src/shared/resourceCatalogue.ts) schemas define current field bounds. [ZIP validation](src/data/zip.ts) checks archive paths, types and sizes. Installation stages files and validates every referenced recording before marking the package ready. Failure preserves previously installed content.

Official base-resource ZIPs use the `lingfern-public-resources` manifest from the [resource packager](scripts/resource-packs.mjs). Lingfern recognizes them by catalogue entry and exact hash. Community imports belong to the selected local profile. Keep the original ZIPs to reinstall unopened materials and media after restoring a learner-record backup.

Keep regression fixtures in `tests/fixtures/`. Retain held sources and historical review reports as evidence for their original scope.

## Reference resources

Dictionary, IPA and English usage use verified reference groups. **References** includes a **Syntax tree** subgroup. UDPipe and Charniak support official ZIP import as well as Library download. Stanza and Hol-CCG use the verified individual-file installer. Stanza also requires UDPipe for tags. The four model packs are optional and work locally after installation. Their files, notes and hashes are in the runtime catalogue. [User workflow](README.md#readme-syntax-tree) · [Model rebuilding](scripts/tree-neural/README.md)
