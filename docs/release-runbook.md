# Release and recovery

Use this procedure for authorized publication or production recovery. Verify the live source and deployment state. [Local setup and checks](development.md)

## Acceptance boundaries

Reuse accepted evidence only when the source, configuration and behavior it covered still match. Routine website acceptance includes local accessibility and responsive regressions. A separate physical-device, carrier or proofreading matrix is required only when the maintainer sets that scope.

Validate real identity and cross-device synchronization with an authorized synthetic account and repository. Include account isolation, concurrent offline changes, retry and deletion. Use short-lived synthetic shares to verify MCP expiry, discovery, revocation and bearer rejection. Long natural-expiry observations, key-loss recovery and nationwide network performance require their own evidence.

Teaching and source audits establish support for the inspected task and source combinations. Report measured practice behavior independently of proficiency or learning outcomes. [Teaching coverage matrix](teaching-coverage-matrix.md)

Choose [local checks](development.md#checks) for the affected behaviour. Cover transaction and import failures, conflicts, deletion and replay, account isolation, expiry and revocation, and offline update recovery where applicable. Record synthetic and real-provider results separately.

## Authorization and order

A website publication request authorizes this sequence. Run the applicable local checks, verify a direct Cloudflare deployment, then synchronize the identical source to GitHub without GitHub CI. Use the bounded main-check exception only when needed. Local preparation and verification use the local preview.

For documentation-only work outside the website build and served assets, use the [repository tests](../tests/repository.test.mjs). A standalone source publication needs its own authorized scope. The main-check exception below is limited to the verified website release sequence.

Settings builds a [connection prompt](../src/app/api/agentPrompt.ts) for the available connection methods. The build extracts the hosted HTTP connector from the [agent instructions](lingfern-agent.en.md). [About, its credits and translated page descriptions](development.md#guides-and-about) also ship with the site, as do the notices under `public/`.

Keep Checks and Deploy disabled on GitHub. Retain their [verification guards](../tests/ci-verification.test.mjs) and use least-privilege secrets. Enabling, dispatching or rerunning a workflow requires explicit maintainer authorization. Use `[skip ci]` as an additional commit guard.

Resource/account/domain changes, new incompatible migrations, secret rotation, production data restoration, destructive actions or wider protection bypasses need their own explicit scope. Routine publication preserves the existing account, Worker, domain, bindings and stable secrets. Never request secret values in chat.

## 1. Prepare the exact source

1. Inspect the checkout, current remote head, branch protection and Cloudflare state. Preserve uncommitted work and Git history. Do not use reset, clean or force-push. Follow the [project backup procedure](project-backups.md) before edits and before delivery unless the maintainer explicitly excludes backups.
2. Finish the applicable [local checks](development.md#checks) on stable source.
3. Review the current export boundary in `scripts/release-files.mjs`. `npm run release:files -- --check` checks allowed source without making a copy. If publication needs an export, pass a new absolute destination. Use the inventory resolved by the script from the reviewed source.
4. Record source hashes, Node/lockfile versions, configuration and migration hashes, resource catalogue, build flags and every released file's size/SHA. Exclude private originals/evidence, credentials, real profiles, browser data, backups, dependencies and diagnostic output. Keep third-party notices and precise source holds; unchanged sources do not need a blanket new rights audit.
5. For a website release, build once on the reviewed source. Run `npm run check:dist`, `npm run deploy:check` and `npm run test:worker -- --isolated` on that output. Reuse these results from [local checks](development.md#checks) when the inputs and output are unchanged. The dry run checks bundling. Staging and production acceptance follow below.

## 2. Preserve production configuration

Review the [Worker configuration](../wrangler.jsonc) against the [release guard](../scripts/release-config.mjs) and [local isolation tests](../tests/repository.test.mjs). [Identity setup](../worker/identity-setup.md) covers callbacks, permission and key handling.

Do not rerun existing migrations or export private production data for an ordinary release. Inspect migration and recovery requirements when those paths actually change; code rollback does not reverse D1 or key changes.

## 3. Deploy and verify

Use the existing local Cloudflare login with the [guarded release functions](../scripts/deploy-verified.mjs). The CLI entry and `npm run deploy` require a protected GitHub Actions context. For a local release use the shared functions with authenticated Wrangler operations. [Staging, promotion and rollback tests](../tests/deployment.test.mjs)

1. Record the current deployment and configuration. Pass the active Worker version ID to `capturePublicEntry`. The `/today` response must identify that Worker in `X-Lingfern-Version`. Both `/today` and `/sw.js` must have nonempty bodies. Keep their byte counts and hashes for recovery.
2. Verify the staged candidate and promoted site against the same sealed build. Recheck concurrent changes before accepting the result.
3. Verify affected production controls and relevant installed-update/offline/data preservation in isolated synthetic profiles. Preserve immutable resources needed by supported installed snapshots. Do not inspect or overwrite real learner records.

Cloudflare selects the Worker and its asset set per request. A successful ordinary verification covers the locations that handled the probes. Related requests may briefly use different versions during traffic changes. [Cloudflare version skew and static assets](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

On failure, the shared pipeline may restore only its own uniquely marked staged or promoted deployment. Verify the original Worker ID on `/today` and compare both responses to the saved byte counts and hashes. Never overwrite another operator’s deployment. After a timeout or unknown outcome, inspect the existing operation before retrying an upload, traffic change or push. Stop mutations on suspension, invalid credentials or permission denial. Honor provider retry guidance without switching accounts or tokens.

## 4. Synchronize GitHub without CI

After production acceptance, synchronize the identical reviewed source in one forward commit marked `[skip ci]`. Use one batched transfer and one complete remote-tree comparison. Inspect unexpected workflow-state changes before continuing.

If the retained required `checks` context blocks main, standing approval covers only this bounded exception:

1. Capture the exact current main head and complete branch-protection response.
2. Journal the change and relax only the required `checks` context for the exact verified fast-forward. Keep administrator enforcement and all other protection settings, including the prohibitions on force-push, deletion and administrator bypass.
3. Fast-forward without force; stop on changed/conflicting head or protection rules.
4. Restore the original requirement immediately in `finally` on every outcome and compare the complete before/after protection response. A restoration failure is unfinished work requiring immediate resolution.

Do not create a redundant PR or synthetic success status. Confirm zero Actions runs for the source SHA with one bounded read. Clean only explicitly authorized task-owned completed branches with expected-SHA checks. A GitHub synchronization failure after healthy Cloudflare acceptance is a source-sync task, not a reason to redeploy or roll back the site.

Record the exact source/build proof, Cloudflare version and deployment, asset and route acceptance, GitHub commit, workflow run count, protection restoration and any recovery. Use the [local preview delivery rule](../AGENTS.md) for the final reply.

## Recovery boundaries

| Failure | Recovery scope | Required proof |
|---|---|---|
| Bad frontend/Worker | Guarded pipeline recovers its own failed attempt; a separate manual rollback needs explicit scope | Correct previous version, entry/SW/resources and preserved revocations |
| Incompatible schema | Stop affected writes; reviewed forward fix or separately approved isolated restoration | Authoritative sessions/revocations preserved; code rollback does not undo D1 |
| Missing immutable resource | Restore approved immutable bytes/catalogue | Exact hashes and supported installed snapshots reopen safely |
| Lost/rotated key | Separate token/share key plan | No reactivation of expired/revoked grants; project snapshots do not contain keys |
| Browser/profile failure | Export retained data; validate and import into a new profile | Original profile unchanged; answers/snapshots and strict-device constraints preserved |
| Remote outage/quota | Keep pending batch IDs and bounded retry state | Installed learning, local saving and export continue |

Use the [project backup guide](project-backups.md) for local source restoration, exclusions and retention.
