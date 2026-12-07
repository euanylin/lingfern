# Authentic corpus preparation

Lingfern generates tasks from bulk reading and listening sources. The [runtime audit](runtime-audit.json) records dated preparation and topic decisions, the [teaching matrix](../../docs/teaching-coverage-matrix.md) tracks accepted objectives, and the [resource catalogue](../../public/resources/catalogue.json) lists installable packages. Count articles, excerpts, recordings, goals and ZIPs separately.

## Review scope

Collection-time rights decisions stand for unchanged material. New or changed sources, editions, terms and conflicting evidence need review. Unresolved rights or context stays on hold. Record reviewer, scope, hashes and exclusions. AI-assisted review is accepted. Audition is optional. ASR agreement alone establishes neither source alignment nor teaching suitability. For beginner speech, synthetic recordings need separate output rights, labelling and provenance.

Bulk acquisition uses an owned Colab CLI runtime with explicitly allowlisted public data and code. No Drive mounting, credentials or private inputs. Hardware choice depends on measured throughput and cost. Retrieve and verify results before releasing that runtime. New eligible non-Wikiquote excerpts must outnumber eligible Wikiquote excerpts in the acquisition batch. English Wikiquote is the only daily quote source. Preserve exclusions for Bible and strongly religious material.

## Recovery and provenance

The resumable index, recordings, raw HTML and attribution metadata live under `private/corpus/spoken/`. Back up that directory separately when moving the workspace. Project snapshots exclude it. [The acquisition report](spoken-report.json) records download counts and failures.

Run one processor at a time. It atomically checkpoints `processed.in-progress.json` and `processing-progress.json` after batches reach 25 new verified pairs, or on a fatal processing error. The completed output and report are replaced only after a full pass. The collector allows ten minutes per audio request and two minutes per API request.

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

Use the [reading and Wikiquote workflow](../../scripts/wikiquote-colab-cli.md) and [listening workflow](../../scripts/listening-colab.md) for cloud preparation. See [topic packaging](../../community-content.md) for local packages and the [release runbook](../../docs/release-runbook.md) for publication checks.
