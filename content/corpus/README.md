# Authentic corpus preparation

[Preparation decisions](runtime-audit.json) · [Teaching objectives](../../docs/teaching-coverage-matrix.md) · [Installable packages](../../public/resources/catalogue.json)

Count articles, excerpts, recordings, goals and ZIPs separately. In the catalogue, `sources.packs` lists topic packages for reading and listening. `offline.groups` describes the files in each offline resource, and `downloads.packs` lists which of those resources have a ZIP. For the installation paths and how to resume a batch, see [Installing a ZIP](../../community-content.md#installing-a-zip).

## Review scope

Collection-time rights decisions stand for unchanged material. New or changed sources, editions, terms and conflicting evidence need review. Unresolved rights or context stays on hold. Record reviewer, scope, hashes and exclusions. AI-assisted review is accepted. Audition is optional. ASR agreement alone establishes neither source alignment nor teaching suitability. For beginner speech, synthetic recordings need separate output rights, labelling and provenance.

Bulk acquisition uses an owned Colab CLI runtime with explicitly allowlisted public data and code. No Drive mounting, credentials or private inputs. Hardware choice depends on measured throughput and cost. Retrieve and verify results before releasing that runtime. New eligible non-Wikiquote excerpts must outnumber eligible Wikiquote excerpts in the acquisition batch. English Wikiquote is the only daily quote source. Preserve exclusions for Bible and strongly religious material.

## Recovery and provenance

Back up `private/corpus/spoken/` separately when moving the workspace. Keep the resumable index, recordings, raw HTML and credits together. [Acquisition report](spoken-report.json)

Run one [processor](../../scripts/spoken-process.mjs) at a time. Recover interrupted work from its checkpoints. [Recovery tests](../../tests/spoken-process-batch.test.mjs)

## Source references

- https://commons.wikimedia.org/wiki/Category:Spoken_English_Wikipedia
- https://www.mediawiki.org/wiki/API:Categorymembers
- https://www.mediawiki.org/wiki/API:Imageinfo
- https://api.wikimedia.org/core/v1/wikipedia/en/revision/82457296/html (verified complete revision response)
- https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use

Keep individual recording licences unchanged. Text rights and attribution are separate from audio rights; CC BY-SA content retains its share-alike conditions. A blanket project licence must not replace those terms.

## Optional diagnostics and refresh

For a scoped diagnostic, run `HF_HUB_OFFLINE=1 "$HOME/.local/share/uv/tools/mlx-whisper/bin/python" scripts/spoken-audit.py 1000` with the installed mlx-audio-notes transcriber and cached model. Compare available pairs with the actual audited count in the [audit report](spoken-audit-report.json). Python and model weights belong to the preparation environment.

Refresh metadata only for a requested scope after checking active collectors. Preserve original bytes, revisions and exclusions. Older CC BY/CC BY-SA recordings retain their own attribution/share-alike conditions; refreshed directory metadata cannot admit rejected recordings.

Use the [reading and Wikiquote workflow](../../scripts/wikiquote-colab-cli.md) and [listening workflow](../../scripts/listening-colab.md) for cloud preparation. See [topic packaging](../../community-content.md) for local packages and the [release runbook](../../docs/release-runbook.md) for publication checks.
