# Colab listening preparation

Use the configured Colab CLI and an authorized task-owned runtime. [AGENTS.md](../AGENTS.md) owns public-input, privacy, hardware and acceptance rules. [Community content](../community-content.md) owns local packaging. Use SHA-verified frozen manifests and code when interpreting older job records.

## Choose an existing source-specific pipeline

Read the [handoff](../DEVELOPMENT_HANDOFF.md), source/audio holds and script inputs first. Reuse completed acquisitions where they cover the needed input. Preserve the cancelled optional uncertain-context rereview.

| Scope | Existing stages, in dependency order |
|---|---|
| LibriSpeech test-clean | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-candidates-colab.mjs` |
| Fixed official agency programme/audio pairs | `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs` |
| FLEURS English, frozen October 11 scope | `fleurs-listening-allowlist.json` → `listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Acquisition leaves all candidates held |
| LibriSpeech train-clean-360, frozen October 11 scope | `listening-diverse-scope.json` → `listening-diverse-colab.py --stage self-test` → `--stage run`. The original run used an owned A100. Use `--partition train-clean-360` for applicable scale stages |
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

Check eligible teaching and scoring, distinct original roots for the same operation, and installed offline playback, seeking and answer-save/recovery. Record the actual device and test environment. ASR agreement, decoding, dataset licensing and playback each cover only their own scope. Current acceptance does not require manual audition or the fields `actual-auditory-review` and `auditorilyAccepted`. Preserve historical audition status and holds.

## FLEURS English public-input scope, 2026-10-11

The October 11 acquisition retrieved and verified all six original files and their audio-member, TSV and ASR bindings (local evidence: `docs/history/2026-10-11-listening-diverse-expansion.md`). [The allowlist](fleurs-listening-allowlist.json) fixes `google/fleurs`, `en_us`, revision `d7c758a6dceecd54a98cac43404d3d576e721f07` and every file's byte size and SHA-256. The dataset licence is CC BY 4.0. Underlying article text requires its own rights evidence. [Pinned source card](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

Every input uses the fixed base `https://huggingface.co/datasets/google/fleurs/resolve/d7c758a6dceecd54a98cac43404d3d576e721f07/` and one of these six paths. Exact file sizes and SHA-256 remain in the allowlist and must match the downloaded bytes before processing.

| Split | Audio path | Metadata path | Metadata candidate rows |
|---|---|---|---:|
| train | `data/en_us/audio/train.tar.gz` | `data/en_us/train.tsv` | 2,602 |
| dev | `data/en_us/audio/dev.tar.gz` | `data/en_us/dev.tsv` | 394 |
| test | `data/en_us/audio/test.tar.gz` | `data/en_us/test.tsv` | 647 |

The frozen acquisition recorded **3,643 candidate recording rows and zero admissions**. It preserves all three partitions. Preserve each row's `rootId=null`, `originalArticleUrl=null`, `status=held` and reason in that record. Later admission requires separate source-bound evidence. Count distinct underlying works only after identifying their roots. The earlier generic `awaiting-rights-review` entry and the source-specific acquisition describe different stages.

Upload only the fixed public allowlist and processing scripts to the task-owned runtime; execute through the configured Colab CLI, without Drive or private learner inputs:

```sh
python3 listening-fleurs-colab.py --stage self-test
python3 listening-fleurs-colab.py --stage acquire --workers 4
```

The driver writes `/content/lingfern-listening-diverse-20261011/fleurs-en-us`. Require all three partitions and exact byte and hash conservation. Preserve source archives, metadata, full-decode results, file and record hashes, exclusions, code hashes and job logs. The separately authorized `listening-fleurs-asr-colab.py --stage run --workers 4` uses fixed-revision diagnostics after verifying the original files and metadata. Its `--stage self-test` checks local boundaries. Keep model, options, dependencies, source bindings, warmed CPU/GPU samples, failures and timings with the execution record.

The October 11 Python 3.13 A100 run had CUDA 13 by default. It used CUDA 12 / cuDNN 9 libraries from `/usr/local/lib/python3.13/dist-packages/nvidia/cublas/lib` and `/usr/local/lib/python3.13/dist-packages/nvidia/cudnn/lib` through `LD_LIBRARY_PATH`. The verified packages were `nvidia-cublas-cu12` 12.9.2.10 and `nvidia-cudnn-cu12` 9.27.0.42. The first missing-libcublas failure and library hashes remain launch evidence. Verify actual versions and paths for each new runtime and record a real warm-up. [Published GPU requirements](https://github.com/SYSTRAN/faster-whisper#gpu)

## Self-check and cloud evidence

Run `listening-scale-colab.py --stage self-test` in the cloud where its actual PyAV/full-frame fixture dependencies are available. Keep acquisition, text/source, ASR, encoding/decoding and semantic/media-hold phases separate, each with actual processing-code paths/SHA and timings. Freeze phase code before export. Preserve interrupted/failed jobs and prior output snapshots rather than overwriting evidence or relabelling earlier phases as having applied later holds.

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

FLEURS fetch verifies a complete `.partial` before issuing HTTP, then renames verified bytes atomically. Preserve wrong-hash partials and existing originals. Historical drivers `743ca…` / `3f96…` bind frozen decoder `086a…`. Keep the actual driver/helper pair for each run and use the current verified decoder for new jobs. Use frozen phase code when verifying completed job identities (local evidence: `docs/history/2026-10-11-listening-text-resume.md`).

`listening-fleurs-provenance-colab.py --stage inspect` retrieves the official FLORES original archive and fixed-commit rights documentation, checks all tar members and preserves the archive. Inspect the metadata header before `--stage map`, which joins literal `rawTranscription` and retains unmatched and ambiguous rows. The October 11 mapping recorded 3,643 single-match rows, 1,976 distinct sentences, no assigned roots and no admissions. Its archive SHA is the digest observed in the run. Exact sources and retrieval evidence (local evidence: `docs/history/2026-10-11-listening-download-recovery.md`).

## Original-book integrity

`python3 scripts/listening-original-text-colab.py --self-test` checks book START/END markers, UTF-8, the 6 MB limit, the declared length when supplied, and retention of failed raw inputs. New reports validate exact inputs, ledgers, matches, helpers, source hashes and counts before commit. Resume verifies those bindings. Legacy reports fail closed before fetching and failed sources stay pending. For historical runs, use a separately named validator and the actual frozen input and code bindings. See the resume record and 864-file cloud audit (local evidence: `docs/history/2026-10-11-listening-text-resume.md` and `docs/history/2026-10-11-listening-source-integrity.md`).

## Exact original archive transfer

Scale acquisition passes the fixed official MD5 to the fetch helper. Declared body, range and EOF must agree before rename. Incomplete transfers stay partial, ignored Range cannot truncate them, and symlinks are rejected. Complete partial recovery requires a trusted checksum. The metadata fetch leaves a 200 response with unknown Content-Length explicitly unverified. Historical FLEURS driver/decoder mappings, including `fabdb…` / `8150…`, remain in the transfer record (local evidence: `docs/history/2026-10-11-listening-transfer-recovery.md`). Apply transfer fixes to new code runs and keep running phase code frozen.

Local scale checks require the independently observed manifest SHA before metadata read or extraction. They verify candidate, exclusion, topic and report conservation, ASR identity and used FLAC/transcript members in the exact original tar. `--data-only` leaves original-member verification pending. The October 11 target of 5,000 fully accepted windows is historical context. Frozen batches retain their original scope and code hashes.
