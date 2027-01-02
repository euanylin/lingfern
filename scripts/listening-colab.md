# Colab listening preparation

Use the configured Colab CLI and an authorized task-owned runtime. Follow the [corpus constraints](../content/corpus/README.md#review-scope) for public inputs, privacy, hardware and acceptance. [Community content](../community-content.md) owns local packaging. Verify manifest and code hashes when interpreting preparation records.

## Choose a source-specific pipeline

Read the input manifests and source holds. Reuse acquisitions that match the required bytes and scope.

| Source | Processing order |
|---|---|
| LibriSpeech test-clean and five programmes with their recordings from NOAA and NASA | `listening-expansion-colab.py` → `listening-asr-colab.py` → `listening-original-text-colab.py` → `listening-agency-colab.py` → `listening-agency-asr-colab.py` → `listening-candidates-colab.mjs`. Run these stages in the same workspace. The last stage needs the results from both sources. Place `/content/spoken-align.py` in the runtime and `spoken-listening-clips.mjs` beside `listening-candidates-colab.mjs`. |
| FLEURS English | `fleurs-listening-allowlist.json` → `python3 -E listening-fleurs-colab.py --stage self-test` → `--stage acquire --workers 4`. Acquisition leaves all candidates held |
| LibriSpeech train-clean-360 | `listening-diverse-scope.json` → `python3 -E listening-diverse-colab.py --stage self-test` → `--stage run`. Use `--partition train-clean-360` for applicable scale stages |
| LibriSpeech train-clean-100 | `python3 -E listening-scale-colab.py --stage acquire` → `--stage text` → `--stage asr` → `listening-scale-candidates-colab.py` → `python3 -E listening-scale-export.py --stage export --source-parts` |

For `train-clean-100` and `train-clean-360`, put `listening-scale-colab.py`, `listening-original-text-colab.py` and `listening-asr-colab.py` in the same directory as the other scripts for that partition. ASR requires a CUDA-capable GPU for both partitions. The `train-clean-360` driver requires an A100 GPU.

Retain complete original FLAC, transcript, metadata, edition and rights evidence. Fully decode originals and keep the scripts' fixed official-host, extraction, identity and source-prerequisite guards.

Independent ASR is diagnostic. Record the model revision and file hashes, dependencies, settings and device. Preserve `word_timestamps=True`, disabled VAD and beam size 1 in the existing scale model unless a reviewed change has new comparison evidence. Reuse cached diagnostics only when model, options and source hashes match. Choose hardware using measured throughput.

## Qualify prepared audio

Keep candidates private and pending through source admission. Record the original work and exact text, separate regional text and recording rights, continuous transcript/evidence alignment, full decode, sample and time boundaries, technical margins and source context. Retain whole strongly religious works and unresolved contexts as held. Check agency music and third-party voices separately. Preserve uppercase raw transcripts and bind displayed text to exact original spans. Avoid stitching or padding.

Check eligible teaching and scoring, distinct original roots for the same operation, and installed offline playback, seeking and answer-save/recovery. Record the actual device and test environment. ASR agreement, decoding, dataset licensing and playback each cover only their own scope. Preserve audition metadata and source holds. Admission uses the source, rights, alignment, media and teaching checks listed here.

## FLEURS English public-input scope

The [public allowlist](fleurs-listening-allowlist.json) governs acquisition. Each underlying article needs independent rights and source evidence. Count distinct works only after identifying their roots. Keep all pending rows on hold. [Source card](https://huggingface.co/datasets/google/fleurs/blob/d7c758a6dceecd54a98cac43404d3d576e721f07/README.md)

For a new FLEURS run, put the allowlist, the acquisition script and `listening-scale-colab.py` in `/content/lingfern-listening-diverse-20261011/processing-code/fleurs/`. Run the FLEURS commands there and keep the files unchanged. ASR also needs `listening-asr-colab.py` and an A100 GPU. Export needs `listening-scale-export.py`.

Upload only the fixed public allowlist and processing scripts to the task-owned runtime; execute through the configured Colab CLI, without Drive or private learner inputs:

```sh
python3 -E listening-fleurs-colab.py --stage self-test
python3 -E listening-fleurs-colab.py --stage acquire --workers 4
```

Require all three partitions and exact byte and hash conservation. Preserve source archives, metadata, full-decode results, file and record hashes, exclusions, code hashes and job logs. The separately authorized `python3 -E listening-fleurs-asr-colab.py --stage run --workers 4` uses fixed-revision diagnostics after verifying the original files and metadata. Its `--stage self-test` checks local boundaries. Keep model, options, dependencies, source bindings, warmed CPU/GPU samples, failures and timings with the execution record.

For GPU diagnostics, verify the CUDA and cuDNN libraries visible to the runtime and record a warm-up using the exact model. [Published GPU requirements](https://github.com/SYSTRAN/faster-whisper#gpu)

## Self-check and cloud evidence

Run `python3 -E listening-scale-colab.py --stage self-test` in the cloud where its actual PyAV/full-frame fixture dependencies are available. Keep acquisition, text/source, ASR, encoding/decoding and semantic/media-hold phases separate, each with actual processing-code paths/SHA and timings. Freeze phase code before export. Preserve interrupted jobs and immutable phase outputs with the exclusions applied to each.

Before exporting LibriSpeech, create `processing-code/phase-code-manifest.json` under the job directory, `/content/lingfern-listening-scale-20261009` for `train-clean-100` or `/content/lingfern-listening-diverse-20261011/librispeech-360` for `train-clean-360`. Each phase (`acquire`, `text`, `asr`, `candidates`) needs a JSON object with the actual script’s relative `path` starting with `processing-code/` and its lowercase `sha256` digest.

Use bounded background/transfer helpers where necessary, without printing private CLI state. Export the complete original archive or hash-bound source parts together with processed outputs, manifests, exclusions, source/rights pages and diagnostic evidence.

For FLEURS, run `python3 -E listening-fleurs-export.py --stage export` in Colab once diagnostics are ready for all three splits.

## Local retrieval verification

Replace the example paths with private paths and choose new output names. Set `FLEURS_MANIFEST_SHA256` and `SCALE_MANIFEST_SHA256` to the manifest hashes recorded independently in Colab for the respective exports.

For test-clean, use the combined archive and its matching ledger. Include one ASR record per eligible candidate and one record for each of the five NOAA and NASA programmes. Keep the listening scripts together. Python must support `hashlib.file_digest` and `tarfile.data_filter`.

```sh
python3 -E scripts/listening-colab-check.py --self-test
python3 -E scripts/listening-colab-check.py private/test-clean.zip private/test-clean-manifest.json private/test-clean-checked private/test-clean-verification.json
```

For a separate NOAA or NASA export, check the manifest, every archive member, sources, audio and rights against the agency scripts’ outputs. Do not use the test-clean verifier for these separate exports. Archive integrity alone does not establish source eligibility.

For FLEURS complete originals and evidence:

```sh
python3 -E scripts/listening-fleurs-export.py --stage self-test
python3 -E scripts/listening-fleurs-export.py --stage check --parts private/fleurs-parts --destination private/fleurs-checked --manifest-sha256 "$FLEURS_MANIFEST_SHA256"
```

If the CLI fails to transfer large parts, keep the verified parts. Retrieve the same six official files (archives and TSVs) from the fixed allowlist. Check that their sizes and SHA hashes match the cloud copies exactly. Pass `--original-sources private/fleurs-originals` to the check command. Recover byte-identical originals without preprocessing a replacement corpus locally. The check verifies all evidence files, each complete original file and every original audio entry against the exact metadata and diagnostics. Preserve unresolved source records and holds. Arrange separate recovery for private originals and cloud evidence because project snapshots exclude them.

For the scale export:

```sh
python3 -E scripts/listening-scale-export.py --stage self-test
python3 -E scripts/listening-scale-export.py --stage check --parts private/scale-parts --destination private/scale-checked --original-archive private/train-clean-100.tar.gz --manifest-sha256 "$SCALE_MANIFEST_SHA256"
```

During `--stage check`, `--data-only` allows the check to continue without an original archive if none was supplied and the manifest lists no exported source parts. To verify the original file’s parts exported with `--source-parts`, omit `--original-archive` and its path. A supplied archive takes precedence over those parts. If `completeSourceArchivePending` is `true` in `scale-local-verification.json`, verify the original archive and its members before acceptance.

For train-clean-360, pass `--partition train-clean-360` to candidates, export and local check. Freeze the actual acquisition, text, ASR and candidate code plus every helper before export, including any resumed phase. Use a new destination and verify each part, the reconstructed ZIP, every member and the official original digest. A byte-identical official archive retrieved locally supplies original-source evidence. Record the outcome of every original and keep held clips out of final preparation and topic groups.

After retrieving and verifying the required outputs, release only the task-owned idle runtime. Record the actual job and release state. Publish admitted sources only through the approved packaging and release procedure.

## Download recovery and FLORES provenance continuation

Preserve wrong-hash partials and existing originals. Verify the driver and decoder hashes against their run manifest.

`python3 -E listening-fleurs-provenance-colab.py --stage inspect` retrieves the official FLORES original archive and fixed-commit rights documentation, checks all tar members and preserves the archive. Inspect the metadata header before `--stage map`, which joins literal `rawTranscription` and retains unmatched and ambiguous rows.

## Original-book and transfer checks

Run `python3 -E scripts/listening-original-text-colab.py --self-test` before resuming interrupted book preparation. Keep failed sources pending. Supply a verified checksum for partial recovery and an independently recorded manifest SHA for local scale checks.
