# Development handoff

Updated locally on 2026-11-30. See [implementation status](IMPLEMENTATION_STATUS.md) for current workspace behavior and [issues](Issues.md) for open work and regression links.

## Current work and publication

### Local candidate

The November 30 syntax-tree work repairs lexical selection, clause boundaries, movement and projection cases, and alignment with all four installed models. It also restores English Wikivoyage attribution in About and the generated notices. [Tree audit and verification](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-30-tree-system-audit.md`)

The subsequent repository audit fixes language-loading and active-profile races, goal-evidence keys, offline audio ranges, sync confirmation and retry behavior, and resource catalogue replacement. The audit passed 2,567 portable tests, 226 source-evidence tests, 20 focused Chrome regressions, lint, the build, local Worker route checks, isolated sync/MCP, and an old-to-new Service Worker update. Retained logs are in `private/verification/repository-audit-20261130/`. [Repair index](Issues.md#november-30-repository-audit)

The November 30 release candidate includes these changes and the documentation review, with the application version kept at 0.2.5. Its Cloudflare and GitHub acceptance receipts are tracked in `private/verification/release-audit-20261130/`. The baseline below identifies the previously accepted source.

### Last recorded production release

Version **0.2.5** improved quotation and syntax-tree disambiguation and made long sentence analysis cancellable in a background Worker.

| Recorded state | Worker version | Deployment | GitHub main |
|---|---|---|---|
| 0.2.5 accepted at 100% | `5b4c5201-e3f0-4ae7-8fcf-c47a3cac5401` | `9429f51b-85f9-4dd8-b951-784e14761cd1` | `362943d5a6b1c83f56e16ba1efd68922a8d2bddb` |
| 0.2.4 recovery baseline | `bc6c8e36-614a-4a64-a355-874be2822578` | `adeaf26a-518f-4a9c-99f7-a2bcfdaad758` | `3d87ff17395fea945fdc95bc3cee3859971239fa` |

The accepted source manifest is `0d5effed54fffae7b32d4b3a14107367287cc4ec4a92897ffa612ee5a107ae39`. Local verification covered 612 focused tests and 42 release guards, including browser recovery of a draft and named tree. Both production passes verified 1,378 assets and the route contract. GitHub matched all 2,203 source files, restored branch protection exactly and recorded zero Actions runs.

The initial update probe stalled during navigation. Recovery matched the previous `/today` and `/sw.js` hashes. The retry reused the uploaded candidate and checked the loaded scripts and saved trees directly. Exact local receipts: `private/verification/release-tree-20261129/` and `private/verification/release-tree-20261129-retry/`.

## Previous corpus release

The 0.2.4 all-topic expansion added 5,627 reading passages and 138 listening clips across 18 topics. The [corpus acceptance record](docs/history/README.md#corpus-and-teaching) (local evidence: `docs/history/2026-11-24-corpus-bulk-all-topics.md`) owns those counts, the installed offline checks and the returning-profile finding. [Open corpus issue](Issues.md#open-observation)

## Operations

The [release acceptance record](docs/release-runbook.md#acceptance-boundaries) indexes first launch, GitHub/two-device sync, MCP, device and network evidence. The zone settings and `www` redirect receipts are dated 2026-11-01 and retained locally under `docs/history/`.
