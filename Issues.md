# Current issues and limits

Updated 2026-11-30. Use the [handoff](DEVELOPMENT_HANDOFF.md) for release state and [implementation status](IMPLEMENTATION_STATUS.md) for the feature and source map.

<a id="open-observation"></a>

## Open issues

| ID | Evidence and impact | Next action and acceptance |
|---|---|---|
| CORPUS-TOPIC-BALANCE | The November 24 run added 5,627 reading passages and 138 listening clips across 18 topics. In the sampled 1,536 starts per profile, new primary listening appeared in 103 fresh online starts, zero returning online starts with older packs and 605 starts offline with the new packs. Six topics gained only two clips each. | Collect publisher-confirmed continuous recordings for the sparsest topics. Recheck returning exposure with the same seed and history profiles, including the earlier five-point topic-exposure and repeated-work criteria. [Results and criteria](docs/history/README.md#corpus-and-teaching) |
| TREE-FIRST-PAINT-FIT | The reported mobile trace had CLS 0.106. Compiled Chrome at 412 × 823 px confirmed the fit fix reused the root node with 0.047 px movement and no layout-shift entries. The test used isolated browser data and stubbed API and Service Worker registration. The prerendered toolbar shows 100% until hydration. | After publication, repeat the live PageSpeed run for the same route to check the shift and confirm fit, zoom and fullscreen controls. |
| DEVELOPMENT-DEPENDENCY-ADVISORIES | The 2026-11-15 audit recorded 12 development-only findings (2 low, 10 moderate), with zero runtime, high or critical findings at that check. The remaining paths involved `minimatch` through TypeScript ESLint, `glob` through Workbox and `deepmerge`. Inspected callers used owned patterns and hardcoded defaults and did not pass an abort signal to `glob`. | Recheck resolved dependency versions before updating. Require lint, the unit suite and a build for an upgrade. Preserve the existing no-force policy and record the audit result and any remaining reachable paths. |

## Syntax-analysis boundaries

The November 30 audit validated specific repairs across the rule route and four installed models. New comparisons should retain source-token alignment, both lexical routes, exact gap parents, ambiguity controls, per-sentence dependency gains and declines, and warmed long-input timing. [Latest evidence](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-30-tree-system-audit.md#integrated-review-of-lexical-evidence-clauses-and-model-alignment`)

| ID | Remaining limitation and verification |
|---|---|
| TREE-ANALYSIS-ACCURACY · TREE-DEPENDENCY-ENGINE | Exact whole-tree agreement on independently held-out noisy inputs and long coordination remains limited. Some parses change tokenization or choose a different root. Measure paired whole-tree, root and edge agreement on fresh inputs and retain failures and lower-scoring sentences. Cold-start time and peak memory on real handsets remain unmeasured for the installed dependency route. [Dependency comparisons](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-30-maintenance-issue-records.md#syntax-editor-parser-and-model-verification`) |
| TREE-CONSTITUENCY-ENGINE · TREE-GENERATION-REVIEW · TREE-MOVEMENT-SCOPE | Clause boundaries, coordinated predicates and nested/control/raising movement still constrain phrase spans and overt links. Check new material with paired spans and independent movement links, including controls where no movement is expected. [Installed-model review](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-22-tree-installed-resources.md`) · [Generation review](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-22-tree-generation-review.md`) |
| TREE-FORM-COVERAGE · TREE-CCG-ENGINE | Nine views share the parser and projections. CCG retains `?` on unresolved combinations. Existing Hol-CCG evaluations cover lexical categories and complete aligned output. Full derivation accuracy needs a licensed, independently adjudicated reference. Lower-memory device performance of the optional model also remains unmeasured. [CCG evidence](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-18-tree-neural-browser-port.md`) |
| TREE-PP-ATTACHMENT · TREE-ANALYSIS-JUDGEMENTS | Context-dependent ambiguity is outside the maintainer's current repair scope. Existing phrase and basic dependency conventions are documented in the [product contract](Product_Plan.md#931-syntax-tree-reference). Phrase views preserve trace coindices and the basic dependency view attaches overt fillers directly. |

`src/shared/tree-lexicon.ts` is generated from the installed WordNet buckets. Regenerate it with `npm run tree:lexicon` after dictionary changes. [Lexicon regression](tests/tree-lexicon.test.ts)

## Resolved maintenance issues

### November 30 repository audit

| Area | Repair and regression |
|---|---|
| Reference and profiles | Apply the history deep link after translated entries mount and publish only the current profile load. [History regression](tests/browser/lookup-history.spec.ts) |
| Goal evidence | Use structured keys so distinct lesson, root and question IDs cannot collapse into one response or review. [Goal regressions](tests/progress.test.ts) |
| Offline audio and IPA | Serve a byte range from precached A1 audio when the catalogue is unavailable. Check the spelling highlight in Simple view and the sound controls in Detailed view. [Offline regressions](tests/offline/offline.spec.ts) |
| Sync | Verify duplicate upload confirmations as strictly as downloads and retain GitHub's final retry delay. [Worker regressions](tests/auth.test.ts) |
| Packaging and release export | Commit a replacement catalogue before deleting old ZIPs, exclude credential-store paths, and preserve literal replacement characters in public prerendering. [Package recovery](tests/resource-packs.test.mjs) · [Source export](tests/release-files.test.mjs) · [Prerendering](tests/prerender.test.ts) |

Earlier issue IDs, reproductions, repairs and evaluation receipts are retained in the [maintenance issue archive](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-30-maintenance-issue-records.md`). The November 22 PDF, reading cache, backup and tooling fixes have a [separate maintenance record](docs/history/README.md#implementation-and-recovery-references) (local evidence: `docs/history/2026-11-22-project-maintenance.md`).

## Retained safety boundaries

- **SOURCE-HOLDS:** Reuse verification for unchanged sources within its original scope. Preserve exact work, edition, contributor, territorial, audio, model and context holds. [Corpus records](content/corpus/README.md)
- **RECOVERY-BOUNDARY:** Project backups cover source files. Profile ZIPs are unencrypted and omit installed resources. Browser data, provider state, credentials and private verification require their own protection. [Project recovery](docs/project-backups.md)
- **LOCAL-LEARNER-EXPORT:** Retain the real learner export at `private/verification/record-quote-20261012/current-profile-backup.zip`. Its historical size is 23,688 bytes. Removal requires a verified complete second copy or explicit authorization covering that export.
- **STATIC-ASSETS-500:** Historical downloads returned empty 500 responses with an unestablished provider cause. Keep the staged asset checks and ownership-checked recovery. Investigate a recurrence with exact response and Worker version evidence. [Release and recovery](docs/release-runbook.md)
- **UNOBSERVED OPERATIONS:** Natural expiry of a long-lived production website session, key-loss/off-site disaster recovery and production-data restoration remain outside recorded verification. [Release acceptance](docs/release-runbook.md#acceptance-boundaries)
- **GITHUB-ACCOUNT · DORMANT-HOSTED-TOOLING:** The triggering operation for GitHub's past account review and the cause of an old CI Cloudflare 401 were unestablished. Routine releases use the local-first procedure and the workflows remain disabled. Consult the [historical records](docs/history/README.md#authorization-release-and-security) if either condition recurs.
