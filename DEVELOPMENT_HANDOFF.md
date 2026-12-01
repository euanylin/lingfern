# Development handoff

Updated locally on 2026-12-01. See [implementation status](IMPLEMENTATION_STATUS.md) for current workspace behavior and [issues](Issues.md) for open work and regression links.

## Current work and publication

### December 1 GitHub review release (0.2.6)

This patch addresses the seven findings against GitHub commit `03fba72e0404`. The repairs cover catalogue refresh and offline reuse, signed-number scoring and historical results, two parser rules, reproducible ZIPs and obsolete quote chunks. Local deletion also respects a suspended editor's Web Lock. Development dependency advisories fell from ten moderate entries to zero. The Workbox-specific glob override can be removed once upstream accepts a patched version. [Reproduction and regression links](Issues.md#december-1-github-review-repairs)

Node 24.19.0 passed the portable suite (97 Node, 2,553 Vitest), source-evidence suite (32 Node, 197 Vitest), lint and the production build. Subsequent focused tests covered cold catalogue timeout with a persisted reading ZIP and format-9 profile restoration. In isolated Chrome, eight offline cases and four scoring/deletion cases passed. An upgrade from the preceding local build retained the exact lesson and saved answer or draft. The 8787 preview served the compiled worker and rendered 今日. The original review evidence is in `private/verification/github-review-repairs-20261201/`. The release proof uses `accepted.json` and `github-accepted.json` in `private/verification/release-github-review-20261201/`.

### December 1 update release

This release uses application version **0.2.5**. The release review covers per-tab updates and offline lazy loading, answer-sheet input methods, stale repository disconnect confirmations and the Windows development-tool dependency update. [Repairs and regressions](Issues.md#december-1-release-review)

The verified parent is Worker `57c88330-c378-43f4-9730-ef1ece0d0b49` and GitHub `2686a7c1be6c549270c78f166987f2278fcd2772`. Check `private/verification/release-update-audit-20261201/accepted.json` for production acceptance and `github-accepted.json` in the same directory for the matching source and restored protection. These receipts are written only after the respective checks complete.

### Update behavior and local review

Settings offers retry after 15 seconds of discovery and accepts a slow response for up to 60 seconds from the original tap, including registration lookup. Installation has a separate 120-second budget. Each document remembers the offered worker and reloads on its own confirmation. Learning tabs protect active work with their session lease and Web Lock, including a suspended heartbeat.

The released Chrome failure was reproduced under an 18-second script delay. The local build also corrected a reproduced cross-tab refresh that erased a Library query and a late lookup that overwrote the status after timeout. The compiled upgrades from the December 1 release and previous local preview retained the saved answer or draft and exact lesson snapshot. Chrome and Firefox verified independent tab confirmation. The portable suite passed 95 Node tests and 2,520 Vitest cases. The maintainer selected local preview for this work. [Issue and regression coverage](Issues.md#december-1-mobile-update-check) · Local evidence in `private/verification/update-review-20261201/` and `private/verification/mobile-update-20261201/`.

The local speed follow-up reduced the root Worker script to 195 bytes. Its versioned imports separate changes to the runtime from changes to the precache manifest. The installer enumerates the existing revision keys once and feeds missing assets to six download slots. Three sequential mobile Chrome trials per build measured median unchanged checks of 191 vs 66 ms, first offline installs of 14.34 vs 9.68 s, and 30 changed resources ready in 1.17 vs 0.90 s. The archived release upgraded with its synthetic learning records intact. [Speed regression and scope](Issues.md#december-1-update-speed) · Local evidence in `private/verification/update-speed-20261201/`.

### December 1 published changes

The December 1 repository audit repaired practice recovery, backup validation, resource installation and removal, sync binding, and consent language selection. It also aligned build-time catalogue validation and generation fingerprints with the client. The local portable suite passed 95 Node tests and 2,506 Vitest cases. The retained source suite passed 32 Node tests and 197 Vitest cases. [Repair index](Issues.md#december-1-repository-audit). Scope, browser results and verification limits are recorded in `private/verification/system-audit-20261201/`.

The December 1 workflow review repaired focus and scroll after starting choices, slow page navigation, failed preference writes, Library catalogue and bookmark states, listening preview retries, feedback draft preservation, and keyboard use in the reference tools. Compiled Chrome checks covered 252 combinations across 14 routes and 14 languages at widths from 320 to 1440 px. The sampled controls fit at up to 200% text, and all 42 heading and control-name checks passed. Dark icon-only navigation was verified at 696 and 1280 px. The 119 distinct Chrome regressions included two passes with the installed app offline. Resource import, cancellation and retry also passed on the compiled preview. The static catalogue test now uses an installed-resource snapshot to exercise the ready state. Reproduction steps and browser regressions are linked in [Issues](Issues.md#december-1-interface-workflow-review). Local screenshots, compiled route checks and test logs are in `private/verification/ui-flows-20261201/`.

The detailed December 1 review removed the moving bar beneath desktop and mobile navigation links, including Introduction and 404 navigation. The selected page keeps its rounded fill and keyboard focus remains visible. The recorded dark icon-only layout was reproduced at 696px, checked against the new build and compared with desktop navigation at 1280px. The review also repaired short-window learning and dictionary controls, practice selection, enlarged text, backup and permission feedback, and system-color selection marks. The compiled route sweep covered 252 combinations of 14 public routes, 14 languages and selected viewport/text sizes. No page overflow, sampled control clipping or page errors remained. All 858 sampled palette role pairs passed their thresholds, and all fourteen languages passed the first-screen budget. The final build, lint, 6 navigation browser cases and the portable suite (92 Node tests and 2,485 Vitest cases) passed. Local screenshots, exact inputs and logs are in `private/verification/ui-detail-20261201/`. [Reproductions and regressions](Issues.md#december-1-detailed-interface-review)

The December 1 interface review aligned navigation, setup and picker layout, Introduction keyboard focus, Practice/Test actions, answer feedback, dictionary and IPA controls. It also separated the Library download and update actions and aligned the standalone consent controls with the active palette. Local checks passed 44 distinct Chrome regressions. The compiled preview covered ten routes in three viewport and language combinations, and all fourteen languages passed the first-screen budget. Consent styling was checked in an isolated form. Screenshots and logs are in `private/verification/ui-consistency-20261201/`. [Repairs and regression cases](Issues.md#december-1-interface-consistency)

The December 1 follow-up covers tree undo, ZIP cancellation during file reads, profile-scoped backup feedback and language loading, backdrop drags, concurrent dictionary bookmarks and IPA playback while reference data loads. Its local receipts are in `private/verification/site-interaction-review-20261201/`. [Code review and regression cases](Issues.md#december-1-interaction-code-review)

The December 1 site review covers returning to learning setup, practice progress, history deletion, Library searches and reference tools, partial ZIP imports, backup previews, keyboard navigation and dialog touch targets. Local verification includes narrow and desktop Chrome, offline imports and Service Worker update recovery with synthetic profiles. Logs are in `private/verification/site-operations-20261201/`. [Fixes and regression coverage](Issues.md#december-1-site-interactions)

The December 1 local editor changes cover touch dragging, dependency word order, tree-type switching and cancelled renames. [Editing regressions](Issues.md#december-1-syntax-tree-editing) · [Touch drag](Issues.md#december-1-syntax-tree-touch-drag)

The November 30 syntax-tree work repairs lexical selection, clause boundaries, movement and projection cases, and alignment with all four installed models. It also restores English Wikivoyage attribution in About and the generated notices. [Tree audit and verification](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-30-tree-system-audit.md`)

The subsequent repository audit fixes language-loading and active-profile races, goal-evidence keys, offline audio ranges, sync confirmation and retry behavior, and resource catalogue replacement. The audit passed 2,567 portable tests, 226 source-evidence tests, 20 focused Chrome regressions, lint, the build, local Worker route checks, isolated sync/MCP, and an old-to-new Service Worker update. Retained logs are in `private/verification/repository-audit-20261130/`. [Repair index](Issues.md#november-30-repository-audit)

### Previous production release

The December 1 changes shipped as **0.2.5**. Both the staged and ordinary production checks verified 1,378 assets, 14 page routes and five missing paths. An isolated Chrome profile upgraded from the November 30 Worker and retained its offline tree draft and named snapshot. The new client imported the grammar package and opened Today offline. The 696px dark navigation and Library filter also passed on production. GitHub matched all 2,239 released source files, the original main protection was restored, and this commit triggered zero Actions runs. Receipts are in `private/verification/release-20261201/`.

| Recorded state | Worker version | Deployment | GitHub main |
|---|---|---|---|
| December 1, 0.2.5 accepted at 100% | `57c88330-c378-43f4-9730-ef1ece0d0b49` | `2d6dc9b5-6678-40ba-b800-5223b6a4b645` | `2686a7c1be6c549270c78f166987f2278fcd2772` |
| November 30, 0.2.5 accepted at 100% | `4e6b640f-5a29-4303-bff2-00527f7e504a` | `90bbc012-58a0-4d01-be43-b022986f4eaf` | `1620347bf77d754e429a86a153770a69e6a3bd1b` |
| November 29, previous 0.2.5 | `5b4c5201-e3f0-4ae7-8fcf-c47a3cac5401` | `9429f51b-85f9-4dd8-b951-784e14761cd1` | `362943d5a6b1c83f56e16ba1efd68922a8d2bddb` |
| 0.2.4 recovery baseline | `bc6c8e36-614a-4a64-a355-874be2822578` | `adeaf26a-518f-4a9c-99f7-a2bcfdaad758` | `3d87ff17395fea945fdc95bc3cee3859971239fa` |

The November 30 acceptance receipts in `private/verification/release-audit-20261130/` record 1,378 assets and source manifest `82d760846567702550d27ff9a733d31ac1a90b3234bd0b7ff3f4e801e09c2dfd`. GitHub matched all 2,218 source files, branch protection was restored, and no Actions runs were recorded. November 29 recovery and release evidence remains in `private/verification/release-tree-20261129/` and `private/verification/release-tree-20261129-retry/`.

## Previous corpus release

The 0.2.4 all-topic expansion added 5,627 reading passages and 138 listening clips across 18 topics. The [corpus acceptance record](docs/history/README.md#corpus-and-teaching) (local evidence: `docs/history/2026-11-24-corpus-bulk-all-topics.md`) owns those counts, the installed offline checks and the returning-profile finding. [Open corpus issue](Issues.md#open-observation)

## Operations

The [release acceptance record](docs/release-runbook.md#acceptance-boundaries) indexes first launch, GitHub/two-device sync, MCP, device and network evidence. The zone settings and `www` redirect receipts are dated 2026-11-01 and retained locally under `docs/history/`.
