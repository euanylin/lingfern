# Current issues and limits

Updated 2026-12-04. Use the [handoff](DEVELOPMENT_HANDOFF.md) for release state and [implementation status](IMPLEMENTATION_STATUS.md) for the feature and source map.

<a id="open-observation"></a>

## Open issues

| ID | Evidence and impact | Next action and acceptance |
|---|---|---|
| CORPUS-TOPIC-BALANCE | Two more VOA recordings qualified for local business and sport practice. In the follow-up comparison of 1,280 fresh A2–C2 listening starts, the six priority topics appeared in 360 primary materials (previously 355) and 365 application materials (previously 372). | Qualify independent recordings for sparse topics and compare both sides of practice across skills and installation states. The five-percentage-point target remains open. [Listening selection](#december-3-listening-selection) · [New recordings and pairing](#december-3-recordings-and-pairing) |
| TREE-FIRST-PAINT-FIT | The original mobile trace reported CLS 0.106. On December 3, Lighthouse 13.7.0 and a separate throttled Chrome trace both measured CLS 0 on the published tree at 412 × 823 px. Lighthouse reported LCP 3.75 s. The page returned HTTP 200 from Worker `453967d7-1e41-4058-a598-459d1c4ee929`. Google Public DNS returned both A and AAAA records. | Obtain a hosted mobile PageSpeed report when available. The anonymous API returned HTTP 429 for its daily quota and the web form could not resolve the URL. Measurements are under `private/verification/issue-followup-20261203/` and `private/verification/tree-first-paint-20261203/`. |
| DEVELOPMENT-DEPENDENCY-ADVISORIES | The December 3 full-lock npm audit reports zero advisories after updating Terser to 5.51.4 and Miniflare's ws to 8.23.1. Workbox Build 7.4.1 still requests glob ^11.0.1 and the current Miniflare pins ws 8.21.0. | Keep the two scoped [overrides](package.json) until their respective upstreams accept patched versions. Remove each independently and rerun the audit, dependency resolution and affected offline build or local Worker check. |
| PRERENDER-VISUAL-FLAKE | The hydrated-appearance comparison in `tests/browser/public-prerender.spec.ts` compares full-page PNGs byte for byte. `/library/trees` sometimes differs by one antialiased pixel at roughly x=535, y=469 on a 1440 × 844 page. Three repeated runs differed once on the current source and twice on the unchanged source, so the flake predates the fern refresh; every other public page matched. | Compare with a small pixel tolerance, or wait for the measured tree fit before sampling. Keep the whole-page comparison so real appearance regressions still fail. |

## Syntax-analysis boundaries

The November 30 audit covered the rule route and four installed models. The [December 3 quotation repair](#december-3-syntax-tree) was compared on the built-in and WordNet lexical routes. Future comparisons should retain source-token alignment, exact gap parents, ambiguity controls, per-sentence dependency gains and declines, and warmed long-input timing. [Model audit](docs/history/README.md#tree-and-appearance-records)

| ID | Remaining limitation and verification |
|---|---|
| TREE-ANALYSIS-ACCURACY · TREE-DEPENDENCY-ENGINE | Exact whole-tree agreement on independently held-out noisy inputs and long coordination remains limited. Some parses change tokenization or choose a different root. Measure paired whole-tree, root and edge agreement on fresh inputs and retain failures and lower-scoring sentences. Cold-start time and peak memory on real handsets remain unmeasured for the installed dependency route. [Dependency comparisons](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-30-maintenance-issue-records.md#syntax-editor-parser-and-model-verification`) |
| TREE-CONSTITUENCY-ENGINE · TREE-GENERATION-REVIEW · TREE-MOVEMENT-SCOPE | Clause boundaries, coordinated predicates and nested/control/raising movement still constrain phrase spans and overt links. Check new material with paired spans and independent movement links, including controls where no movement is expected. [Installed-model review](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-22-tree-installed-resources.md`) · [Generation review](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-22-tree-generation-review.md`) |
| TREE-FORM-COVERAGE · TREE-CCG-ENGINE | Nine views share the parser and projections. CCG retains `?` on unresolved combinations. Existing Hol-CCG evaluations cover lexical categories and complete aligned output. Full derivation accuracy needs a licensed, independently adjudicated reference. Lower-memory device performance of the optional model also remains unmeasured. [CCG evidence](docs/history/README.md#tree-and-appearance-records) (local evidence: `docs/history/2026-11-18-tree-neural-browser-port.md`) |
| TREE-PP-ATTACHMENT · TREE-ANALYSIS-JUDGEMENTS | Context-dependent ambiguity is outside the maintainer's current repair scope. Existing phrase and basic dependency conventions are documented in the [product contract](Product_Plan.md#931-syntax-tree-reference). Phrase views preserve trace coindices and the basic dependency view attaches overt fillers directly. |

`src/shared/tree-lexicon.ts` is generated from the installed WordNet buckets. Regenerate it with `npm run tree:lexicon` after dictionary changes. [Lexicon regression](tests/tree-lexicon.test.ts)

## Resolved maintenance issues

### Settings refresh

Refreshing Settings could replace its preferences with “Loading page…” while the sync-conflict module loaded. Settings now keeps the preferences usable during that wait. The shared route fallback uses a visually hidden status on direct entry and refresh. The delayed-chunk comparison on the compiled Settings and Bookmarks pages is under `private/verification/refresh-loading-20261203/`. [Settings keyboard regression](tests/browser/public-prerender.spec.ts) · [Startup status checks](tests/browser/startup-status.spec.ts) · [Interface guidance](Interface_Design.md#g13-empty-slow-and-failed-states)

### Refreshing Library, History and Introduction

Slow download or import modules hid Library’s reference links. A slow session list hid the History back link, and pending time corrections could appear alongside an empty-history message. These sections now load independently on refresh. Introduction’s Start button also works while the optional Settings preview loads. Browser comparisons are in `private/verification/route-loading-audit-20261203/`. [Library navigation and retry](tests/browser/lazy-loading.spec.ts) · [History navigation](tests/browser/progress-records.spec.ts) · [Time corrections](tests/browser/completion-timing.spec.ts) · [Introduction](tests/browser/public-prerender.spec.ts)

The app also waited for a lookup-history count on every page. Today now reads it with the page body, so the growth fern is in that first frame. Bookmarks, lookup history and learning sessions announce an initial read to assistive technology and show actionable errors on failure. [Delayed reads and fern first paint](tests/browser/fern.spec.ts) · [Bookmark retry](tests/browser/memory.spec.ts) · [Session recovery](tests/browser/learning-scope.spec.ts)

### Refreshing Today's fern and navigation bars

A Today refresh could paint the title and practice cards first and add the fern a moment later, and the fixed top bar and mobile bottom bar were mounted with the page body, so they appeared with it. The shell now stays mounted while only the page body reloads, and Today reads its lookup count with the profile so the fern paints in the same body frame. Introduction and the first-visit root choice keep hiding the shell. A stalled lookup read keeps both bars usable and leaves the body waiting rather than growing a stub fern. [Fern first frame and bar stability](tests/browser/fern.spec.ts) · [Navigation display](tests/browser/nav-display.spec.ts) · [Entry navigation](tests/browser/onboarding.spec.ts)

Two fern animation checks assumed 60 fps sampling. They now sample a fixed duration and compare the resumed growth against the last drawn value, so a slow frame cannot fail them. The unchanged source failed the same checks under the same load.

On an ordinary 390 px Settings reload, the account and backup sections appeared about 317 and 617 ms after preferences, moving the update and About rows. Library and populated History showed a similar 300 ms gap. The current route now begins fetching its modules during the profile read and uses ready sections in the first render. Settings uses the confirmed profile name immediately. Library can show cached catalogue rows while it checks installation status. The initial Today quotation and Settings status text start at full opacity. Desktop and narrow Chrome frame captures are in `private/verification/refresh-first-frame-20261203/`. [Settings first frame](tests/browser/public-prerender.spec.ts) · [Library and History first frames](tests/browser/lazy-loading.spec.ts) · [Catalogue readiness](tests/browser/settings-ready.spec.ts) · [Quotation and slow-storage checks](tests/browser/startup-status.spec.ts)

### Refreshing tools, onboarding and saved work

A reload could show the example tree before a saved draft, the top of the IPA chart before a linked symbol, or the top of a completed exercise before its result. Introduction’s side cards moved out from the centre, and a narrow Today page could move Practice and History when its quote arrived. These views now restore the opened content and its position for the first visible frame. The public tools also restore the saved language and navigation display, and completed exercises restore the current question alongside its results. [Reference tools](tests/browser/reference-refresh.spec.ts) · [Introduction and public navigation](tests/browser/public-prerender.spec.ts) · [Learning workspace](tests/browser/material-workspace.spec.ts)

On Settings and Library, a reload from the bottom previously returned to the top. Reloading now restores the scroll offset when the content is tall enough and yields to fresh input. At 390 px the measured offsets were 551 and 2,970 px respectively. At 1,280 px they were 531 and 3,006 px. All four were preserved. Local frame captures and installed offline comparisons are in `private/verification/other-refresh-20261203/`. [Scroll restoration](tests/browser/scrollbars.spec.ts) · [Setup focus and reading position](tests/browser/first-run.spec.ts)

### December 3 recordings and pairing

Two continuous VOA excerpts qualified for ordinary local listening. *The Cost of Doing Business* contributes 22.425 s and *Do You Have a Sprinter or Marathon Mentality?* contributes 20.875 s. Each has five source-aligned sentences. Codex checked the original article, speaker, reuse scope, transcript, decoded audio and sentence boundaries. The two ZIPs each include a previously admitted recording from a different work. The 2020 and 2024 editions of the running analogy count as one work for pairing, preview exclusion and familiarity. The material picker groups the four works by their reviewed source and hash. [Grouping regression](tests/practice-selection.test.ts) · [Preview and familiarity regressions](tests/corpus-prepare.test.ts) · [Reviewed topic labels](content/corpus/source-topics.json)

Generating a task from the new packs reproduced an older defect. When only the primary recording supported an operation such as sequencing, the application could silently switch to a wording gap. Automatic listening now uses a supported operation on both recordings. An explicit operation with no independent partner reports exhaustion. The 406 earlier ZIPs kept their hashes. [Listening generation and exhaustion tests](tests/spokenCorpus.test.ts) · [Two-package ownership and recovery](tests/spokenPackages.test.ts)

Across 5,328 fixed starts on three installation profiles, every lesson generated two distinct works with the same scored operation. The new business recording appeared seven times as a primary and six times as an application in 1,280 fresh A2–C2 starts. Sport appeared three times as an application. The other two frozen profiles had older eligible material and did not encounter either new clip. Sample review also excluded two exact older excerpts from new sessions. One presents a demeaning description of Indigenous people without critical context. The other stops before the author rejects the position being described. Exact IDs and adjacent-recording regressions are in [the loader tests](tests/corpus-review-load.test.ts). The text labels, roles and ambiguity bounds are under `private/verification/corpus-topic-balance-recordings-20261203/`.

### December 3 syntax tree

The pre-rendered fit control showed 100% before the browser knew the canvas dimensions. It now exposes the localized fit action immediately and displays the measured percentage when available. [Before- and after-hydration regression](tests/browser/public-prerender.spec.ts)

Direct quotations followed by passive reporting frames such as “We agree,” the mayor had been quoted as saying now attach to the reporting verb. In a paired comparison of 1,004 sentences on each of two lexical routes, one formerly failing PUD sentence generated with 27 of 32 reference dependencies correct. Other results were identical. The five remaining edges involve the nominal reading of *standing*. A trial that also misclassified *a patient standing in the doorway* was discarded. Eight short reference cases had complete CCG output. The long PUD sentence retained 13 unresolved combinations. The paired comparisons are under `private/verification/tree-quotation-attribution-20261203/`. [Clause and dependency tests](tests/tree-audit-clauses.test.ts) · [CCG tests](tests/tree-ccg-adjunct.test.ts)

### December 3 development dependency fixes

The full npm audit initially reported four affected package entries from two advisories. The lockfile now resolves Terser 5.51.4 and ws 8.23.1. A local Miniflare Worker handled the WebSocket upgrade, echo and normal close. Terser emitted minified code and a source map without embedded source text when configured to omit it. [Terser advisory](https://github.com/advisories/GHSA-6jpm-p5cq-9q44) · [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)

### December 3 listening selection

The previous automatic download drew uniformly from ZIP files. Literature occupied 140 of 298 listening ZIPs. When local audio cannot serve a start and no topic preference applies, the client now draws an eligible topic first, then a package within it. During unfocused listening it searches installed banks for two unfamiliar works before reusing familiar ones. [Selector regressions](tests/corpus-prepare.test.ts)

The comparison used the same seeds, A1–C2 levels and three installation profiles before and after the change. Each phase produced 4,608 independent starts and 720 starts in ten-session chains. Every start generated two different works. Repeat encounters across both material positions within a chain fell from 171 to 71 for fresh online users, 115 to 0 with older installed packs, and 14 to 0 offline with new packs.

For fresh online A2–C2 listening, 283 of 1,280 primary texts met the six priority topics before the changes and 355 afterward (22.1% to 27.7%). Codex reviewed 454 distinct texts for the final comparison and reused prior exact-text labels for 113. There were 92 ambiguous starts before and 61 after. Consistently assigning each ambiguous text to either category gives a gain from 0 to 8.83 percentage points. Independent starts in the other two profiles yielded the same materials in both phases. Reading exposure was outside this listening comparison. The seed pairs, texts, labels and results are under `private/verification/corpus-topic-balance-20261203/`.

The sample review confirmed that new practice should exclude Chesterton's *Orthodoxy* and the LibriSpeech chapter retelling David's life in *Our Little Jewish Cousin*. None of the 15 affected listening excerpts appeared in either material position in the final sample. The earlier scene-specific A2 music preference admission still applies. [Runtime exclusion tests](tests/corpus-review-load.test.ts)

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
