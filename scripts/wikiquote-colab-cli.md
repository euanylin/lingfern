# Reading and Wikiquote preparation with Colab CLI

Follow the [corpus constraints](../content/corpus/README.md#review-scope) for privacy, hardware, sampling and acceptance. [Community content](../community-content.md) owns local packaging. Keep Wikiquote acquisition manifests, source hashes and exclusion decisions under `private/wikiquote/`.

## Prepare a scoped public workload

1. Choose work from the [source records](../content/corpus/README.md#recovery-and-provenance) after checking rights and holds. Keep PG4710 held. Upload only explicitly allowlisted public inputs.
2. Check the driver's inputs and outputs. Wikiquote uses the bundle and run scripts below, edition and work allowlists, and exact-text matchers.
3. The first command verifies the existing Wikiquote ZIP. If it is missing, append `--inputs private/wikiquote/colab/inputs` to that command. In that separate directory, restore the frozen 35-book file `content/corpus/gutenberg.json`, `content/corpus/raw/` and the inputs under `private/wikiquote/` (`inventory.py`, `disambiguation-pageids.json`, `expansion/`) from verified copies. Leave the working corpus intact. Locally, `--self-test` uses synthetic ZIPs to check archive paths, manifest and file integrity, and protection against overwriting results. The quotation parser test runs in the cloud.

```sh
python3 -E scripts/wikiquote-colab-bundle.py
python3 -E scripts/wikiquote-colab-run.py --self-test
```

Compare the produced bundle and manifest hashes with the driver's pins. Keep the local self-check separate from cloud execution evidence.

The three reading scripts for sources other than Wikiquote require the retained originals, licences and source records. Copy `reading-expansion-colab.py` unchanged to `/content/reading-expansion-colab-scope-reviewed.py` before running `reading-expansion-additional-colab.py` or `reading-expansion-scope-colab.py`. The scope check accepts only the fixed set of 2,424 paragraphs and its matching ledger metadata. Verify sources and rights separately for new material.

## Execute on a task-owned runtime

Use the configured Colab CLI and private state file `private/colab-cli/sessions.json`. Check the installed CLI help and verify ownership and state before setting `LINGFERN_COLAB_SESSION` to the task's session identifier. Keep credentials private and leave Drive unmounted.

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" upload -s "$LINGFERN_COLAB_SESSION" private/wikiquote/colab/public-corpus-bundle.zip /content/public-corpus-bundle.zip
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" exec -s "$LINGFERN_COLAB_SESSION" -f scripts/wikiquote-colab-run.py --timeout 1800
```

Run the complete source integrity/exclusion/preparation and applicable religious-material screening in the actual cloud workspace. Preserve original boundaries, quotation/work roots, exact licence/edition evidence and every candidate's admitted/held/excluded outcome. Review semantic/source outcomes separately; structural candidates are not accepted quotations.

For a transfer failure, retain verified parts and the failed-attempt receipt. Use the bounded transfer helpers for large public inputs and outputs. Keep integrity and path checks in place, retain the cloud-produced output and let active processing finish before changing hardware.

## Retrieve, integrate and release

Retrieve the archive, per-file manifest, code hashes, exclusion and provenance logs, and execution, device and timing evidence via CLI. Verify each part, the reconstructed archive, every member and any official input checksum. Confirm input/output conservation and retain failed and held originals.

Use inspected, rights-supported outputs in the existing topic and resource pipeline. Verify cloud execution, then run applicable source, package, generator, scoring, installed/offline and recovery checks. Preserve the session-level Wikiquote cap in ordinary generation.

After required outputs are safely retrieved/verified and the owned runtime is idle, release that runtime only:

```sh
colab --auth oauth2 --config "$PWD/private/colab-cli/sessions.json" stop -s "$LINGFERN_COLAB_SESSION"
```

Record actual execution, retrieval and runtime release in the dated private journal. Apply separate rights and product acceptance before any authorized publication.
