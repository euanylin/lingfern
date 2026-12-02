# Current issues and limits

Updated 2026-12-02. Use the [handoff](DEVELOPMENT_HANDOFF.md) for release state and [implementation status](IMPLEMENTATION_STATUS.md) for the feature and source map.

<a id="open-observation"></a>

## Open issues

| ID | Evidence and impact | Next action and acceptance |
|---|---|---|
| CORPUS-TOPIC-BALANCE | The November 24 run added 5,627 reading passages and 138 listening clips across 18 topics. In the sampled 1,536 starts per profile, new primary listening appeared in 103 fresh online starts, zero returning online starts with older packs and 605 starts offline with the new packs. Six topics gained only two clips each. | Collect publisher-confirmed continuous recordings for the sparsest topics. Recheck returning exposure with the same seed and history profiles, including the earlier five-point topic-exposure and repeated-work criteria. [Results and criteria](docs/history/README.md#corpus-and-teaching) |
| TREE-FIRST-PAINT-FIT | The reported mobile trace had CLS 0.106. Compiled Chrome at 412 × 823 px confirmed the fit fix reused the root node with 0.047 px movement and no layout-shift entries. The test used isolated browser data and stubbed API and Service Worker registration. The prerendered toolbar shows 100% until hydration. | Repeat the mobile PageSpeed run on the published tree route, record the deployment tested, and check fit, zoom and fullscreen controls. |
| DEVELOPMENT-DEPENDENCY-ADVISORIES | The December 1 fix pins `glob` for `workbox-build` in [package.json](package.json). | When Workbox accepts a patched version, remove the override and verify the resolved dependency and offline build. |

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

### Tree export format picker

The format list held its full height after the options faded. In the desktop Chrome reversal trace, the filename field's largest single-frame movement fell from 97 px to 23 px. The list now changes height and opacity together from its current position. On a short screen, opening it with End brings the focused PDF option into view when expansion finishes. The before and after traces are in `private/verification/tree-export-format-20261202/`. [Motion, reduced-motion and keyboard regressions](tests/browser/tree-picker-review.spec.ts)

### Menus and foldouts

The dictionary and reading sheet frame measurements are in `private/verification/ui-motion-20261202/`.

| Reproduction | Repair and regression |
|---|---|
| Reopen a settings, palette, tree-type or practice picker while it fades out. | The menu reverses from its visible opacity and retains keyboard focus. [Picker tests](tests/browser/picker.spec.ts) |
| Expand a right-column usage entry, reverse it, or collapse a long Library resource group. | Usage entries transition between their actual grid positions and sizes. Resource groups stay visible as their rows collapse. The Settings sharing header keeps its width while the refresh button appears. Closing a foldout returns focus from its contents to the summary, including with reduced motion. [Disclosure tests](tests/browser/disclosure-motion.spec.ts) |
| Type another letter while dictionary suggestions are visible, or remove a displayed bookmark from a second tab. | Matching suggestions stay on screen during the next search. A full refresh preserves a selected word if it still matches and clears a removed selection. Bookmark stars also track changes made in another tab. [Dictionary tests](tests/browser/dictionary.spec.ts) |
| Open a tree node menu near the bottom edge or select a word in a reading passage. | Both menus measure their rendered dimensions before first paint and remain anchored as their contents resize. [Node menus](tests/browser/tree-node-menu.spec.ts) · [Selection lookup](tests/browser/dictionary.spec.ts) |
| Collapse the narrow reading answer sheet while its content is still visible. | The resize handle keeps its space as it fades. The preview, handle and answers accept input only in their active state. [Sheet layout and focus](tests/browser/learning-layout.spec.ts) |

### December 2 repository audit

| Reproduction | Repair and regression |
|---|---|
| Start listening after reading, then return to the older reading session and save another answer. | Today uses the last changed draft or submitted answer. Unanswered parts of Combined training cannot take priority. [Practice cards](tests/practiceCard.test.ts) · [Browser regression](tests/browser/practice.spec.ts) |
| Confirm the second occurrence of 01:30 when daylight saving time ends, or enter a skipped spring hour. | An unchanged time keeps its exact instant. A nonexistent local time leaves the record available to correct. [Clock-change regression](tests/browser/completion-timing.spec.ts) |
| Look up a typographic apostrophe or hyphen, restore a long sense ID, or remove a received bookmark before its definition is available. | Lookup normalizes the two punctuation forms. Local backups preserve supported long IDs, and both devices use the same bounded reference for bookmark changes. [WordNet cases](tests/dictionary-suggestions.test.ts) · [Bookmark recovery](tests/memory.test.ts) |
| Use source and question IDs whose colon-joined forms coincide, or submit a listening session after more than 10,000 playback requests. | Practice routing retains each distinct first answer. The local record keeps the actual playback count while the sync summary respects its protocol limit. [Routing](tests/corpusPractice.test.ts) · [Listening submission](tests/subjective-practice.test.ts) |
| Two devices inspect and then confirm the same profile's repository binding. | Once one confirmation commits, the other must inspect again. The D1 integration verifies this with isolated accounts and a synthetic provider. [Binding tests](tests/auth.test.ts) · [Local integration](tests/sync-worker.mjs) |
| Reuse a ZIP version with changed bytes, interrupt a topic catalogue switch or leave an unknown file in the quote chunk directory. | Resource packaging checks source hashes and published versions. Topic packaging commits the new catalogue before retiring verified archives and resumes interrupted cleanup. Quote generation checks the output directory before replacing the index. [Resources](tests/resource-packs.test.mjs) · [Topic packages](tests/topic-packs.test.mjs) · [Quote chunks](tests/source-preparation.test.mjs) |

### November 30–December 1 regressions

The [maintenance index](docs/history/README.md#maintenance-records) identifies the local record with detailed reproductions.

| Review | Public regression tests |
|---|---|
| <a id="december-1-github-review-repairs"></a><a id="december-1-release-review"></a><a id="december-1-repository-audit"></a><a id="november-30-repository-audit"></a> Package integrity, scoring, data recovery and sync | [Resource installation](tests/runtime-resources.test.ts) · [Progress](tests/progress.test.ts) · [Backup import](tests/backup-data.test.ts) · [Repository binding](tests/sync-worker.mjs) |
| <a id="december-1-mobile-update-check"></a><a id="december-1-update-speed"></a> Update discovery, installation and activation | [Service Worker coordinator](tests/serviceWorkerUpdate.test.ts) · [Cross-version upgrade](tests/sw-update.mjs) |
| <a id="december-1-interface-workflow-review"></a><a id="december-1-detailed-interface-review"></a><a id="december-1-interface-consistency"></a><a id="december-1-interaction-code-review"></a><a id="december-1-site-interactions"></a> Navigation, layouts and practice controls | [Navigation](tests/browser/nav-display.spec.ts) · [Dialogs](tests/browser/modal-surfaces.spec.ts) · [Practice workspace](tests/browser/material-workspace.spec.ts) |
| <a id="december-1-syntax-tree-editing"></a><a id="december-1-syntax-tree-touch-drag"></a> Tree editing and touch | [Draft recovery](tests/browser/tree-autosave.spec.ts) · [Touch gestures](tests/browser/tree-gestures.spec.ts) |

## Retained safety boundaries

- **SOURCE-HOLDS:** Reuse verification for unchanged sources within its original scope. Preserve exact work, edition, contributor, territorial, audio, model and context holds. [Corpus records](content/corpus/README.md)
- **RECOVERY-BOUNDARY:** Project backups cover source files. Profile ZIPs are unencrypted and omit installed resources. Browser data, provider state, credentials and private verification require their own protection. [Project recovery](docs/project-backups.md)
- **LOCAL-LEARNER-EXPORT:** Retain the real learner export at `private/verification/record-quote-20261012/current-profile-backup.zip`. Its historical size is 23,688 bytes. Removal requires a verified complete second copy or explicit authorization covering that export.
- **STATIC-ASSETS-500:** Historical downloads returned empty 500 responses with an unestablished provider cause. Keep the staged asset checks and ownership-checked recovery. Investigate a recurrence with exact response and Worker version evidence. [Release and recovery](docs/release-runbook.md)
- **UNOBSERVED OPERATIONS:** Natural expiry of a long-lived production website session, key-loss/off-site disaster recovery and production-data restoration remain outside recorded verification. [Release acceptance](docs/release-runbook.md#acceptance-boundaries)
- **GITHUB-ACCOUNT · DORMANT-HOSTED-TOOLING:** The triggering operation for GitHub's past account review and the cause of an old CI Cloudflare 401 were unestablished. Routine releases use the local-first procedure and the workflows remain disabled. Consult the [historical records](docs/history/README.md#authorization-release-and-security) if either condition recurs.
