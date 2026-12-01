# Development handoff

Updated locally on 2026-12-01. See [implementation status](IMPLEMENTATION_STATUS.md) for current workspace behavior and [issues](Issues.md) for open work and regression links.

## Current work and publication

### Local candidate

The December 1 repository audit repaired practice recovery, backup validation, resource installation and removal, sync binding, and consent language selection. It also aligned build-time catalogue validation and generation fingerprints with the client. The local portable suite passed 95 Node tests and 2,506 Vitest cases. The retained source suite passed 32 Node tests and 197 Vitest cases. [Repair index](Issues.md#december-1-repository-audit). Scope, browser results and verification limits are recorded in `private/verification/system-audit-20261201/`.

The December 1 workflow review repaired focus and scroll after starting choices, slow page navigation, failed preference writes, Library catalogue and bookmark states, listening preview retries, feedback draft preservation, and keyboard use in the reference tools. Compiled Chrome checks covered 252 combinations across 14 routes and 14 languages at widths from 320 to 1440 px. The sampled controls fit at up to 200% text, and all 42 heading and control-name checks passed. Dark icon-only navigation was verified at 696 and 1280 px. The 119 distinct Chrome regressions included two passes with the installed app offline. Resource import, cancellation and retry also passed on the compiled preview. The static catalogue test now uses an installed-resource snapshot to exercise the ready state. Reproduction steps and browser regressions are linked in [Issues](Issues.md#december-1-interface-workflow-review). Local screenshots, compiled route checks and test logs are in `private/verification/ui-flows-20261201/`.

The detailed December 1 review removed the moving bar beneath desktop and mobile navigation links, including Introduction and 404 navigation. The selected page keeps its rounded fill and keyboard focus remains visible. The recorded dark icon-only layout was reproduced at 696px, checked against the new build and compared with desktop navigation at 1280px. The review also repaired short-window learning and dictionary controls, practice selection, enlarged text, backup and permission feedback, and system-color selection marks. The compiled route sweep covered 252 combinations of 14 public routes, 14 languages and selected viewport/text sizes. No page overflow, sampled control clipping or page errors remained. All 858 sampled palette role pairs passed their thresholds, and all fourteen languages passed the first-screen budget. The final build, lint, 6 navigation browser cases and the portable suite (92 Node tests and 2,485 Vitest cases) passed. Local screenshots, exact inputs and logs are in `private/verification/ui-detail-20261201/`. [Reproductions and regressions](Issues.md#december-1-detailed-interface-review)

The December 1 interface review aligned navigation, setup and picker layout, Introduction keyboard focus, Practice/Test actions, answer feedback, dictionary and IPA controls. It also separated the Library download and update actions and aligned the standalone consent controls with the active palette. Local checks passed 44 distinct Chrome regressions. The compiled preview covered ten routes in three viewport and language combinations, and all fourteen languages passed the first-screen budget. Consent styling was checked in an isolated form. Screenshots and logs are in `private/verification/ui-consistency-20261201/`. [Repairs and regression cases](Issues.md#december-1-interface-consistency)

The December 1 follow-up covers tree undo, ZIP cancellation during file reads, profile-scoped backup feedback and language loading, backdrop drags, concurrent dictionary bookmarks and IPA playback while reference data loads. Its local receipts are in `private/verification/site-interaction-review-20261201/`. [Code review and regression cases](Issues.md#december-1-interaction-code-review)

The December 1 site review covers returning to learning setup, practice progress, history deletion, Library searches and reference tools, partial ZIP imports, backup previews, keyboard navigation and dialog touch targets. Local verification includes narrow and desktop Chrome, offline imports and Service Worker update recovery with synthetic profiles. Logs are in `private/verification/site-operations-20261201/`. [Fixes and regression coverage](Issues.md#december-1-site-interactions)

The December 1 local editor changes cover touch dragging, dependency word order, tree-type switching and cancelled renames. [Editing regressions](Issues.md#december-1-syntax-tree-editing) · [Touch drag](Issues.md#december-1-syntax-tree-touch-drag)

The November 30 syntax-tree work repairs lexical selection, clause boundaries, movement and projection cases, and alignment with all four installed models. It also restores English Wikivoyage attribution in About and the generated notices. [Tree audit and verification](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-30-tree-system-audit.md`)

The subsequent repository audit fixes language-loading and active-profile races, goal-evidence keys, offline audio ranges, sync confirmation and retry behavior, and resource catalogue replacement. The audit passed 2,567 portable tests, 226 source-evidence tests, 20 focused Chrome regressions, lint, the build, local Worker route checks, isolated sync/MCP, and an old-to-new Service Worker update. Retained logs are in `private/verification/repository-audit-20261130/`. [Repair index](Issues.md#november-30-repository-audit)

### Last recorded production release

The November 30 repository and documentation audit shipped as **0.2.5**. The December 1 changes above have only local verification.

| Recorded state | Worker version | Deployment | GitHub main |
|---|---|---|---|
| November 30, 0.2.5 accepted at 100% | `4e6b640f-5a29-4303-bff2-00527f7e504a` | `90bbc012-58a0-4d01-be43-b022986f4eaf` | `1620347bf77d754e429a86a153770a69e6a3bd1b` |
| November 29, previous 0.2.5 | `5b4c5201-e3f0-4ae7-8fcf-c47a3cac5401` | `9429f51b-85f9-4dd8-b951-784e14761cd1` | `362943d5a6b1c83f56e16ba1efd68922a8d2bddb` |
| 0.2.4 recovery baseline | `bc6c8e36-614a-4a64-a355-874be2822578` | `adeaf26a-518f-4a9c-99f7-a2bcfdaad758` | `3d87ff17395fea945fdc95bc3cee3859971239fa` |

The November 30 acceptance receipts in `private/verification/release-audit-20261130/` record 1,378 assets and source manifest `82d760846567702550d27ff9a733d31ac1a90b3234bd0b7ff3f4e801e09c2dfd`. GitHub matched all 2,218 source files, branch protection was restored, and no Actions runs were recorded. November 29 recovery and release evidence remains in `private/verification/release-tree-20261129/` and `private/verification/release-tree-20261129-retry/`.

## Previous corpus release

The 0.2.4 all-topic expansion added 5,627 reading passages and 138 listening clips across 18 topics. The [corpus acceptance record](docs/history/README.md#corpus-and-teaching) (local evidence: `docs/history/2026-11-24-corpus-bulk-all-topics.md`) owns those counts, the installed offline checks and the returning-profile finding. [Open corpus issue](Issues.md#open-observation)

## Operations

The [release acceptance record](docs/release-runbook.md#acceptance-boundaries) indexes first launch, GitHub/two-device sync, MCP, device and network evidence. The zone settings and `www` redirect receipts are dated 2026-11-01 and retained locally under `docs/history/`.
