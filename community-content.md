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

Follow the [tested package example](tests/communityPack.test.ts) and [lesson schema](src/shared/content.ts). Put UTF-8 JSON files at the ZIP root. Use Store or Deflate. Include media by file path only, with no enclosing folder or separate directory entries. The [validator](src/data/communityPack.ts) accepts up to 2,000 entries and 300 MiB of uncompressed data.

| File | Required contents |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | `format` is `lingfern-community-content`, `version` is `1` and `language` is `en`. Supply an `id` of 1–64 lowercase letters, digits and hyphens starting with a letter or digit. List the lesson target `levels` and the total `materialCount` across lessons. In `files`, map every other path to its uncompressed `bytes` and lowercase hexadecimal `sha256`. |
| `sources.json` (≤ 1 MiB) | List 1–100 sources with unique IDs. Each needs `id`, `title`, `author`, `license` and `attribution`. Use HTTPS for an optional `sourceUrl`. |
| `lessons.json` | Up to 5 MiB, 50 lessons with unique IDs and 100 materials in total. Each lesson needs a valid `sourceId`, `teaching`, `workedExample` and at least two materials, each with a `rootId`. Give each question in the first material exactly three `hints`. Localized fields require `en`, `zh-Hans` and `zh-Hant`. The list can be empty only with a validated reading or spoken corpus. |
| Optional entries | `dictionary.json` (≤ 1 MiB) can contain up to 1,000 entries with a term, definition, example and source ID. Reference every media file from the content and match its hash. Use paths such as `media/clip-1.mp3` (≤ 20 MiB) or `media/map.png` (≤ 2 MiB). |

Within a lesson, material IDs, `rootId` values and question IDs must each be unique in their own category. The limits in UTF-16 code units are 160 for material IDs, 85 for `rootId` before import and 80 for question IDs and `variantGroup`.

Keep answer options, evidence excerpts, sequence steps and row labels distinct. Extra spaces alone do not distinguish them. Mark the exact occurrence of each missing word or phrase in the source. Every accepted answer for a gap must fit its word limit.

For completions, gaps and table cells, a learner must be able to type the visible answer. Each entry in `accepted` must contain visible text. If a copied word contains a soft hyphen or a zero-width break, include the spelling without that break in `accepted`. Keep the original text for evidence offsets.

For `completion`, match the entire number in the cited text, including its sign. `-US$5` and `US$-5` count as the same answer, so list only one in `accepted`. The mixed number `2½` can also be written as `2 1/2`. The fraction `21/2` means twenty-one halves.

Lessons can share a `rootId`. The picker lists that material once with the matching lesson names. A saved selection can contain up to 32 IDs and its JSON, including topics and question types, must fit within 6,000 UTF-16 code units. Larger lessons remain available from the task list.

If automatic selection cannot cover every material in an authored lesson and all question types match the filter, practice can use the original questions. Above 10,000 questions, it takes a proportional sample from each material, retaining the first and last questions. Multi-part questions stay together. The imported lesson stays intact.

The importer checks references and media and marks imported lessons as drafts. A successful import establishes file compatibility only. Check source permissions and teaching suitability separately. The special corpus formats and their required notices are described below.

## Reading and listening topic downloads

Retain the evidence required by the [corpus guide](content/corpus/README.md). Before rebuilding a changed reference pack, add any previous version still needed by supported clients to [the retention list](content/retained-resource-packs.json). Rebuild and verify from reviewed inputs with `npm run corpus:rebuild-packs`. This removes obsolete archives.

If the contents of a ZIP change, give it a new URL. Use the [release runbook](docs/release-runbook.md) to stage the matching files and catalogue together.

### Reproducing package inputs

Use the [teaching-context packager](scripts/teaching-source-packs.mjs) with `private/corpus/teaching-contexts/inputs.json`. For [topic expansion](scripts/topic-expansion-packs.mjs), retain original captures, recovered audio, credits, alignment and [review receipts](docs/history/README.md) separately from project snapshots. Check inputs with `--check` before rebuilding.

For a bulk input set, substitute its verified export directory and retained shard count. Check the resulting bytes against the available package evidence.

```sh
CORPUS_BULK_EXPORT=private/corpus/verified-export
RETAINED_READING_SHARDS=8
node scripts/topic-expansion-packs.mjs \
  "$CORPUS_BULK_EXPORT/reading-complete" "$CORPUS_BULK_EXPORT/reading-reviewed" \
  "$CORPUS_BULK_EXPORT/listening-recovered" --append-after="$RETAINED_READING_SHARDS" --bulk-reading \
  --listening-review="$CORPUS_BULK_EXPORT/listening-adjudication.json" --check
```

## Topic package structure

[Reading records](src/core/corpus.ts) · [Listening records](src/core/spokenCorpus.ts) · [ZIP validation](src/data/zip.ts) · [Package validation](src/data/communityPack.ts) · [Catalogue](src/shared/resourceCatalogue.ts)

Keep each quotation separate. If several recordings use the same work, keep the same work identifier across them. Check rights, audio quality and whether the source supports each question separately. Keep review reports and restrictions with the material they cover. Save the original ZIPs so you can reinstall the packages after restoring a learner profile.

## Reference resources

The [public resource validator](src/data/resourcePack.ts) accepts the current `lingfern-public-resources` archive for a listed group and version. Each reference ZIP is limited to 2,000 entries, 20 MiB compressed and 40 MiB expanded. Count `manifest.json` as one entry and include its bytes in the expanded total. These ZIP limits do not apply to groups available only by direct download. In the [runtime catalogue](public/resources/catalogue.json), `downloads.packs` lists downloadable ZIPs, `offline.groups` lists the files in each group and `sources.packs` lists topic packages. A retained package for older clients need not be installable from the current catalogue.

[Downloads and ZIP imports](README.md#readme-offline) · [Syntax models](README.md#readme-syntax-tree) · [Model rebuild](scripts/tree-neural/README.md) · [Packager](scripts/resource-packs.mjs)
