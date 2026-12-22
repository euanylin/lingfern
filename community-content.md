# Corpus packages and offline publication

## Installing a ZIP

In [Library](https://lingfern.com/library), choose **Resource import → Import ZIP**. Select up to 100 archives at once. Lingfern checks the file count and the 100 MiB per-file limit before it starts. It then verifies and installs one file at a time. If a later file fails or you cancel, completed installs remain available. Check the installed count and retry only the missing packages.

| What you have | Where to use it |
| --- | --- |
| A topic or community lesson ZIP | Import the original file in the profile that will use the lessons. Keep the ZIP for recovery. |
| A ZIP from the current public download catalogue | Import it without repacking it. The browser checks the archive against the catalogue and verifies the individual files. Installed public resources are shared by profiles in that browser. |
| A resource marked **Direct download only, no ZIP** | Select it under **Offline content** and choose **Download**. This includes AJ-BERT, both Stanza packages and Hol-CCG. |
| A profile, Writing or companion archive | Restore it in [Backup](README.md#readme-backup), [Writing](docs/writing.md#storage-and-exchange) or [the companion editor](docs/growth.md), respectively. |

## Building a community lesson ZIP

Use the [tested package example](tests/communityPack.test.ts) and [lesson schema](src/shared/content.ts). Put the files at the archive root. Use UTF-8 JSON, ordinary stored or deflated entries, and no enclosing directory. The [validator](src/data/communityPack.ts) accepts up to 2,000 entries and 300 MiB expanded.

| File | Required contents |
| --- | --- |
| `manifest.json` | `format` is `lingfern-community-content`, `version` is `1` and `language` is `en`. Supply an `id` of 1–64 lowercase letters, digits and hyphens starting with a letter or digit. List the lesson target `levels` and the total `materialCount` across lessons. In `files`, map every other path to its uncompressed `bytes` and lowercase hexadecimal `sha256`. |
| `sources.json` | List 1–100 sources with unique IDs. Each needs `id`, `title`, `author`, `license` and `attribution`. Use HTTPS for an optional `sourceUrl`. |
| `lessons.json` | List up to 50 lessons with unique IDs and at most 100 materials in total. Each lesson needs a valid `sourceId` and each material a `rootId`. Only a package containing a validated reading or spoken corpus may supply an empty lesson list. |
| Optional entries | `dictionary.json` can contain up to 1,000 entries with a term, definition, example and source ID. Reference every media file from the content and match its hash. Use paths such as `media/clip-1.mp3` or `media/map.png`. |

The importer checks references and media and marks imported lessons as drafts. A successful import establishes file compatibility only. Check source permissions and teaching suitability separately. The special corpus formats and their required notices are described below.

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

The [public resource validator](src/data/resourcePack.ts) accepts the current `lingfern-public-resources` archive for a listed group and version. The limits are 20 MiB compressed and 40 MiB expanded. Check the [runtime catalogue](public/resources/catalogue.json) for downloadable ZIPs under `downloads.packs`, individual file lists under `offline.groups` and topic packages under `sources.packs`. A retained package for older clients need not be installable from the current catalogue.

[Downloads and ZIP imports](README.md#readme-offline) · [Syntax models](README.md#readme-syntax-tree) · [Model rebuild](scripts/tree-neural/README.md) · [Packager](scripts/resource-packs.mjs)
