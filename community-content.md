# Community course ZIPs and offline access

## Installing a ZIP

In [Library](https://lingfern.com/library), choose **Resource import → Import ZIP**. Select up to 100 archives at once. Lingfern checks the file count and the 100 MiB per-file limit before it starts. It then verifies and installs one file at a time. If a later file fails or you cancel, completed installs remain available. Check the installed count and retry only the missing packages.

Each profile can hold 100 custom reading packs and 100 custom listening packs. A ZIP with both kinds of corpus counts toward both limits. At a limit, open **Installed lessons**, choose **Remove** beside a pack and confirm. This removes the whole pack from this profile, including its lessons and media. Learning records and other profiles are unaffected.

| What you have | Where to use it |
| --- | --- |
| A topic or community lesson ZIP | Import the original file in the profile that will use the lessons. Keep the ZIP for recovery. |
| A ZIP from the current public download catalogue | Import it without repacking it. The browser checks the archive against the catalogue and verifies the individual files. Installed public resources are shared by profiles in that browser. |
| A resource marked **Direct download only, no ZIP** | Select it under **Offline content** and choose **Download**. This includes AJ-BERT, both Stanza packages and Hol-CCG. |
| A profile, Writing or companion archive | Restore it in [Backup](README.md#readme-backup), [Writing](docs/writing.md#storage-and-exchange) or [the companion editor](docs/growth.md), respectively. |

<a id="building-a-community-lesson-zip"></a>
## Community course ZIP format

Follow the [tested package example](tests/communityPack.test.ts) and [lesson schema](src/shared/content.ts). Put UTF-8 JSON files at the ZIP root. Use Store or Deflate. Include media by file path only, with no enclosing folder or separate directory entries. The [validator](src/data/communityPack.ts) accepts up to 2,000 entries and 300 MiB of uncompressed data.

| File | Required contents |
| --- | --- |
| `manifest.json` (≤ 64 KiB) | Set `format` to `lingfern-community-content` and `language` to `en`. Copy `version` from the [sample manifest](tests/fixtures/community-zip.ts). Supply an `id` of 1–64 lowercase letters, digits and hyphens starting with a letter or digit. List the lesson target `levels` and the total `materialCount` across lessons. In `files`, map every other path to its uncompressed `bytes` and lowercase hexadecimal `sha256`. |
| `sources.json` (≤ 1 MiB) | List 1–100 sources with unique IDs. Each needs `id`, `title`, `author`, `license` and `attribution`. Use HTTPS for an optional `sourceUrl`. |
| `lessons.json` | Up to 5 MiB, 50 lessons with unique IDs and 100 materials in total. Each lesson needs a valid `sourceId`, `teaching`, `workedExample` and at least two materials, each with a `rootId`. Give each question in the first material exactly three `hints`. Localized fields require `en`, `zh-Hans` and `zh-Hant`. The list can be empty only with a validated reading or spoken corpus. |
| Optional entries | `dictionary.json` (≤ 1 MiB) can contain up to 1,000 entries with a term, definition, example and source ID. Reference every media file from the content and match its hash. Use paths such as `media/clip-1.mp3` (≤ 20 MiB) or `media/map.png` (≤ 2 MiB). |

Omit `generation` and per-material `quantity` when writing `lessons.json`. If present, both fields must pass validation. The importer ignores `generation` and keeps `quantity` only if every material in the lesson has a report.

Within a lesson, material IDs, `rootId` values and question IDs must each be unique in their own category. The limits in UTF-16 code units are 160 for material IDs, 85 for `rootId` before import and 80 for question IDs and `variantGroup`.

Keep answer options, evidence excerpts, sequence steps and row labels distinct. Extra spaces alone do not distinguish them. Mark the exact occurrence of each missing word or phrase in the source. Every accepted answer for a gap must fit its word limit.

For completions, gaps and table cells, keep the original spelling in `answer`, including any soft hyphens, zero-width breaks or direction marks in words and numbers. Normally, include the original spelling in `accepted`. Add the visible spelling only if it scores differently. Each entry must contain visible text. Keep the source unchanged so evidence offsets stay valid. Avoid control characters such as `NUL`. Learners must be able to tell options apart and type their answers without invisible marks between Latin letters or digits.

For `completion`, the evidence must contain the entire number, including its sign. In `12 500`, the space separates thousands. Citing only `500` prevents import. Keep the Arabic decimal separator `٫` distinct from the thousands separator `٬`. If a separate visible answer is needed, use `.` for `٫` and `,` for `٬` in that answer. `-US $5` and `US$-5` count as the same answer, so list only one in `accepted`. The mixed number `2½` can also be written as `2 1/2`. The fraction `21/2` means twenty-one halves.

Cite `1.2e−3` with its exponent. Keep `10³` distinct from `103`. In completions and gaps, an answer of `£5` allows `5` but excludes `€5`. The scorer distinguishes `5%`, `5‰` and `5°`. For `completion` and `gap-fill`, cite the exact occurrence when a number appears with different units. The adjacent unit applies even if only the digits are missing. A conflicting currency, rate or degree symbol prevents import. If only `5` is missing from `USD 5`, `$5` is valid and `€5` is not. Write currency codes in uppercase, as in `CHF 5`.

For a bare number such as `5` in “5 seats”, learners cannot add a currency, percent or degree sign. If the source spells out a unit and you want to allow its symbol, include the symbolic form in `accepted`. Check that the symbol matches the unit in the source.

For a `completion` question where only `5` is missing from `5 percent`, use `"answer": "5", "accepted": ["5%"]` to accept both `5` and `5%`. Listing both forms in `accepted` prevents import because they count as duplicates.

For AI grading of open responses, keep the question and explanation within 4,000 UTF-16 code units each and each criterion within 1,800. The grader uses the criteria and explanation in the language shown in the exercise. Lingfern skips individual questions that exceed these limits or the overall request size limit. The learner can still review the submitted answers.

Lessons can share a `rootId`. The picker lists that material once with the matching lesson names. A saved selection can contain up to 32 IDs and its JSON, including topics and question types, must fit within 6,000 UTF-16 code units. Larger lessons remain available from the task list.

If automatic selection cannot cover every material in an authored lesson and all question types match the filter, practice can use the original questions. Above 10,000 questions, it takes a proportional sample from each material, retaining the first and last questions. Multi-part questions stay together. The imported lesson stays intact.

The importer checks references and media and marks imported lessons as drafts. A successful import establishes file compatibility only. Check source permissions and teaching suitability separately. The special corpus formats and their required notices are described below.

## Reading and listening topic downloads

Retain the evidence required by the [corpus guide](content/corpus/README.md). Before rebuilding a changed reference pack, add any previous version still needed by supported clients to [the retention list](content/retained-resource-packs.json). Rebuild and verify from reviewed inputs with `npm run corpus:rebuild-packs`. This removes obsolete archives.

If the contents of a ZIP change, give it a new URL. Use the [release runbook](docs/release-runbook.md) to stage the matching files and catalogue together.

<a id="reproducing-package-inputs"></a>
### Source files for topic packages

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

For Project Gutenberg, Wikipedia and VOA, check the source ID and work ID against the original, download and licence links. For Wikipedia, also verify which article the revision belongs to. New practice skips mismatched records in installed packages. Saved exercises stay unchanged.

Keep each quotation separate. If several recordings use the same work, keep the same work identifier across them. Check rights, audio quality and whether the source supports each question separately. Keep review reports and restrictions with the material they cover. Save the original ZIPs so you can reinstall the packages after restoring a learner profile.

## Reference resources

The [public resource validator](src/data/resourcePack.ts) accepts the current `lingfern-public-resources` archive for a listed group and version. Each reference ZIP is limited to 2,000 entries, 20 MiB compressed and 40 MiB expanded. Count `manifest.json` as one entry and include its bytes in the expanded total. These ZIP limits do not apply to groups available only by direct download. In the [runtime catalogue](public/resources/catalogue.json), `downloads.packs` lists downloadable ZIPs, `offline.groups` lists the files in each group and `sources.packs` lists topic packages. A retained package for older clients need not be installable from the current catalogue.

[Downloads and ZIP imports](README.md#readme-offline) · [Syntax models](README.md#readme-syntax-tree) · [Model rebuild](scripts/tree-neural/README.md) · [Packager](scripts/resource-packs.mjs)
