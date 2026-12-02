# Authentic corpus preparation

Lingfern generates tasks from bulk reading and listening sources. The [runtime audit](runtime-audit.json) records dated preparation and topic decisions, the [teaching matrix](../../docs/teaching-coverage-matrix.md) tracks accepted objectives, and the [resource catalogue](../../public/resources/catalogue.json) lists installable packages. Count articles, excerpts, recordings, goals and ZIPs separately.

`npm run corpus:spoken` queries the official Wikimedia Commons English spoken-article category, follows the API continuation cursor, checks individual audio rights and excludes listed synthesized, partial and unreviewed recordings. It retains only recordings with an explicit historical English Wikipedia revision. Audio is downloaded, matched against the source size/SHA-1 and checked with FFprobe. The official Wikimedia core API returns the complete recorded article revision; its revision identifier, English language and article page ID are checked. Downloads run with six bounded workers; valid local files are reused on restart and failed candidates do not satisfy the target.

The resumable index, recordings, raw HTML and attribution metadata live under `private/corpus/spoken/`. Back up that directory separately when moving the workspace. Project snapshots exclude it. [The acquisition report](spoken-report.json) records download counts and failures.

`npm run corpus:spoken-process` reads hash-verified HTML from `articles/<revision>.html` in that private directory. Its offline parser extracts headings, prose and lists and omits navigation, figures, tables and references. Each `processed.json` row records the article root, revision, contributor history, recording credit, text/audio rights, extracted text, hash and word count. [Processing totals](spoken-processing-report.json) deduplicate article page IDs and report audio duration.

Run one processor at a time. It atomically checkpoints `processed.in-progress.json` and `processing-progress.json` after batches reach 25 new verified pairs, or on a fatal processing error. The completed output and report are replaced only after a full pass. The collector allows ten minutes per audio request and two minutes per API request.

Each recording-linked revision is a transcript candidate. Admission requires source-specific rights, Codex/AI review of age, topic and teaching suitability, exact transcript/source alignment, and technical audio evidence. Preserve historical dates. The Wikipedia acquisition complements VOA/news and beginner material. Quarantined files stay outside publication and initial page loads.

## Source references

- https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia
- https://www.mediawiki.org/wiki/API:Categorymembers
- https://www.mediawiki.org/wiki/API:Imageinfo
- https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html (verified complete revision response)
- https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use

Keep individual recording licences unchanged. Text rights and attribution are separate from audio rights; CC BY-SA content retains its share-alike conditions. A blanket project licence must not replace those terms.

## Optional diagnostics and refresh

For a scoped diagnostic, run `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` with the installed mlx-audio-notes transcriber and cached model. It checks transcript/audio hashes and segment times and flags low source overlap and repetitions. The [audit report](spoken-audit-report.json) distinguishes the requested limit, available pairs and actual audited count. Python and model weights belong to the preparation environment.

The collector supports explicit metadata refresh without discarding retained files, title/revision identity or downloaded bytes. Use it only for a requested source scope after checking running collectors; no automatic re-acquisition or cancelled rereview. Older CC BY/CC BY-SA recordings retain their own attribution/share-alike conditions; refreshed directory metadata cannot admit rejected recordings.

Use the [reading and Wikiquote workflow](../../scripts/wikiquote-colab-cli.md) and [listening workflow](../../scripts/listening-colab.md) for cloud preparation. [Project requirements](../../AGENTS.md) govern review and sampling. See [topic packaging](../../community-content.md) for local packages and the [handoff](../../DEVELOPMENT_HANDOFF.md) for release state.
