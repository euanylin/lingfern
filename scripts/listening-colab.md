# Colab listening preparation

Use the configured Colab CLI and an authorized task-owned runtime. Follow the [corpus constraints](../content/corpus/README.md#review-scope) for public inputs, privacy, hardware and acceptance. [Community content](../community-content.md) owns local packaging. Verify manifest and code hashes when interpreting preparation records.

## Choose a source-specific pipeline

Read the input manifests and source holds. Reuse acquisitions that match the required bytes and scope.

| Scope | Existing stages, in dependency order |
|---|---|
| LibriSpeech test-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Fixed official agency programme/audio pairs | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS English | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Acquisition leaves all candidates held |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. Use `--partition train-clean-360` for applicable scale stages |
| LibriSpeech train-clean-100 | `listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `listening-scale-export.py --stage export --source-parts` |

| LibriSpeech partition | Official archive MD5 | Scale acquisition limits |
|---|---|---|
| test-clean | `32fa31d27d2e1cad72775fee3f4849a9` | Dedicated test-clean pipeline |
| train-clean-100 | `2a93770f6d5c6c964bc36631d331a522` | 10 GB, 40,000 members |
| train-clean-360 | `c0e676e450a7ff2f54aeade5171606fa` | 60 GB, 150,000 members |

Retain complete original FLAC, transcript, metadata, edition and rights evidence. Fully decode originals and keep the scripts' fixed official-host, extraction, identity and source-prerequisite guards.

Independent ASR is diagnostic. Record the model revision and file hashes, dependencies, settings and device. Preserve `word_timestamps=True`, disabled VAD and beam size 1 in the existing scale model unless a reviewed change has new comparison evidence. Reuse cached diagnostics only when model, options and source hashes match. Choose hardware using measured throughput.

## Qualify prepared audio

Keep candidates private and pending through source admission. Record the original work and exact text, separate regional text and recording rights, continuous transcript/evidence alignment, full decode, sample and time boundaries, technical margins and source context. Retain whole strongly religious works and unresolved contexts as held. Check agency music and third-party voices separately. Preserve uppercase raw transcripts and bind displayed text to exact original spans. Avoid stitching or padding.

Check eligible teaching and scoring, distinct original roots for the same operation, and installed offline playback, seeking and answer-save/recovery. Record the actual device and test environment. ASR agreement, decoding, dataset licensing and playback each cover only their own scope. Preserve audition metadata and source holds. Admission uses the source, rights, alignment, media and teaching checks listed here.

## FLEURS English public-input scope

The [allowlist](fleurs-listening-allowlist.json) pins the `google/fleurs` English configuration, six download URLs at revision `d7c758a6dceecd54a98cac43404d3d576e721f07`, byte sizes and SHA-256 hashes. Verify each file before processing. The dataset carries CC BY 4.0, and each underlying article requires separate rights evidence. [Pinned source card](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

| Split | Audio path | Metadata path | Metadata candidate rows |
|---|---|---|---:|
| train | `data/en_us/audio/train.tar.gz` | `data/en_us/train.tsv` | 2,602 |
| dev | `data/en_us/audio/dev.tar.gz` | `data/en_us/dev.tsv` | 394 |
| test | `data/en_us/audio/test.tar.gz` | `data/en_us/test.tsv` | 647 |

The acquisition yields 3,643 candidate rows across the three partitions. Each row retains `rootId=null`, `originalArticleUrl=null`, `status=held` and its hold reason until source-bound admission. Count distinct underlying works only after identifying their roots.

Upload only the fixed public allowlist and processing scripts to the task-owned runtime; execute through the configured Colab CLI, without Drive or private learner inputs:

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

The driver writes a `fleurs-en-us` directory under the configured run location. Require all three partitions and exact byte and hash conservation. Preserve source archives, metadata, full-decode results, file and record hashes, exclusions, code hashes and job logs. The separately authorized `listening-fleurs-asr-colab.py --stage run --workers 4` uses fixed-revision diagnostics after verifying the original files and metadata. Its `--stage self-test` checks local boundaries. Keep model, options, dependencies, source bindings, warmed CPU/GPU samples, failures and timings with the execution record.

For GPU diagnostics, verify the CUDA and cuDNN libraries visible to the runtime and record a warm-up using the exact model. [Published GPU requirements](https://github.com/SYSTRAN/faster-whisper#gpu)

## Self-check and cloud evidence

Run `listening-scale-colab.py --stage self-test` in the cloud where its actual PyAV/full-frame fixture dependencies are available. Keep acquisition, text/source, ASR, encoding/decoding and semantic/media-hold phases separate, each with actual processing-code paths/SHA and timings. Freeze phase code before export. Preserve interrupted jobs and immutable phase outputs with the exclusions applied to each.

Use bounded background/transfer helpers where necessary, without printing private CLI state. Export the complete original archive or hash-bound source parts together with processed outputs, manifests, exclusions, source/rights pages and diagnostic evidence. `--data-only` is incomplete original-source retrieval, not full acceptance.

## Local retrieval verification

For the fixed test-clean archive, use Python 3.12+ and the matching test-clean ledger:

```sh
python3 scripts/listening-colab-check.py --self-test
python3 scripts/listening-colab-check.py <downloaded-zip> <manifest-json> <new-private-destination> <verification-json>
```

Agency exports require their own exact manifest/member/source/audio/rights verification against the agency driver outputs; do not run the fixed test-clean verifier on them or treat general archive integrity as source acceptance.

For FLEURS complete originals and evidence:

```sh
python3 scripts/listening-fleurs-export.py --stage self-test
python3 scripts/listening-fleurs-export.py --stage export
python3 scripts/listening-fleurs-export.py --stage check --parts <downloaded-parts> --destination <new-private-directory> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

If the CLI large-part transport fails, retain verified parts. Retrieve the same six official archive/TSV bytes from the fixed allowlist, verify exact cloud/official sizes and SHA, and pass `--original-sources <verified-original-directory>` to check. This is byte-identical original retrieval, not local replacement corpus preprocessing. The check verifies all evidence members, each complete original file and every original audio member against literal metadata/diagnostics, preserving unresolved roots and holds. Private originals and cloud evidence need separate recovery; project snapshots exclude them.

For the scale export:

```sh
python3 scripts/listening-scale-export.py --stage self-test
python3 scripts/listening-scale-export.py --stage check --parts <downloaded-directory> --destination <new-private-directory> --original-archive <complete-original-tar> --manifest-sha256 <independently-recorded-cloud-manifest-sha>
```

For train-clean-360, pass `--partition train-clean-360` to candidates, export and local check. The 60 GB bound applies to the original tar. Data ZIP and member limits stay in effect. Freeze the actual acquisition, text, ASR and candidate code plus every helper before export, including any resumed phase. Use a new destination and verify each part, the reconstructed ZIP, every member and the official original digest. A byte-identical official archive retrieved locally supplies original-source evidence. Record the outcome of every original and keep held clips out of final preparation and topic groups.

After retrieving and verifying the required outputs, release only the task-owned idle runtime. Record the actual job and release state. Publish admitted sources only through the approved packaging and release procedure.

## Download recovery and FLORES provenance continuation

FLEURS fetch verifies a complete `.partial` before issuing HTTP, then renames verified bytes atomically. Preserve wrong-hash partials and existing originals. Verify the driver and decoder hashes against their run manifest.

`listening-fleurs-provenance-colab.py --stage inspect` retrieves the official FLORES original archive and fixed-commit rights documentation, checks all tar members and preserves the archive. Inspect the metadata header before `--stage map`, which joins literal `rawTranscription` and retains unmatched and ambiguous rows.

## Original-book integrity

`python3 scripts/listening-original-text-colab.py --self-test` checks book START/END markers, UTF-8, the 6 MB limit, the declared length when supplied, and retention of failed raw inputs. Reports validate exact inputs, ledgers, matches, helpers, source hashes and counts before commit. Resume verifies those bindings. A report lacking those bindings fails before fetch. Failed sources stay pending.

## Exact original archive transfer

Scale acquisition passes the fixed official MD5 to the fetch helper. Declared body, range and EOF must agree before rename. Incomplete transfers stay partial, ignored Range cannot truncate them, and symlinks are rejected. Complete partial recovery requires a trusted checksum. The metadata fetch leaves a 200 response with unknown Content-Length explicitly unverified.

Local scale checks require the independently observed manifest SHA before metadata read or extraction. They verify candidate, exclusion, topic and report conservation, ASR identity and used FLAC/transcript members in the exact original tar. `--data-only` leaves original-member verification pending.
