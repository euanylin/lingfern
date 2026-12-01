# Current issues and limits

Updated 2026-12-01. Use the [handoff](DEVELOPMENT_HANDOFF.md) for release state and [implementation status](IMPLEMENTATION_STATUS.md) for the feature and source map.

<a id="open-observation"></a>

## Open issues

| ID | Evidence and impact | Next action and acceptance |
|---|---|---|
| CORPUS-TOPIC-BALANCE | The November 24 run added 5,627 reading passages and 138 listening clips across 18 topics. In the sampled 1,536 starts per profile, new primary listening appeared in 103 fresh online starts, zero returning online starts with older packs and 605 starts offline with the new packs. Six topics gained only two clips each. | Collect publisher-confirmed continuous recordings for the sparsest topics. Recheck returning exposure with the same seed and history profiles, including the earlier five-point topic-exposure and repeated-work criteria. [Results and criteria](docs/history/README.md#corpus-and-teaching) |
| TREE-FIRST-PAINT-FIT | The reported mobile trace had CLS 0.106. Compiled Chrome at 412 × 823 px confirmed the fit fix reused the root node with 0.047 px movement and no layout-shift entries. The test used isolated browser data and stubbed API and Service Worker registration. The prerendered toolbar shows 100% until hydration. | After publication, repeat the live PageSpeed run for the same route to check the shift and confirm fit, zoom and fullscreen controls. |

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

### December 1 GitHub review repairs

| Reproduction | Repair and regression |
|---|---|
| Refresh the public catalogue over a stalled connection with an installed copy. | Ordinary reads use the validated local catalogue. Installations can await the in-flight refresh, which has a 10-second network timeout. If the catalogue is unavailable on a cold start, the reading generator can still use a previously imported corpus. [Runtime catalogue](src/data/runtimeResources.ts) · [Cold-start regression](tests/runtime-resources.test.ts) |
| Change one file in an installed resource group and reopen offline. | The worker can serve individual files from an older completed installation of that group after checking the current path, byte length and SHA-256. The group still requires its current complete installation to show as ready. [Offline regression](tests/offline/resource-pack.spec.ts) |
| Submit `5` to a completion or gap that only accepts `-5`. Reopen a previously graded worksheet after upgrading. | New attempts preserve numeric signs. Reviews use the stored single-answer outcome and the recorded gap rule. An attempt graded after its session's scoring hash changed carries its own hash in sync and backup. A profile ZIP containing an attempt-level hash uses format 9. [Community ZIP submission](tests/communityPack.test.ts) · [Historical review](tests/browser/material-workspace.spec.ts) |
| Expire the editing heartbeat while a second tab tries to delete a record, restart a combined session or remove the profile. | Local deletion and restart check the held session Web Lock as well as the lease inside the write transaction. [Session deletion](tests/session-deletion.test.ts) · [Record deletion](tests/deletion.test.ts) |
| Generate a tree for “Which book did Mary put on the table?” or “Alice considers Bob intelligent.” | The rule parser retains the object gap and locative phrase in the question and separates the adjective complement from the noun phrase in the statement. [Tree regressions](tests/tree-audit-phrases.test.ts) |
| Build the same topic ZIP in New York and Shanghai, or shrink the daily quote runtime from 65 to two records. | ZIP writers use the published calendar timestamp. Quote generation removes obsolete numbered chunks after the new output is written. [Package regression](tests/topic-packs.test.mjs) · [Quote generator](scripts/daily-quote-runtime.mjs) |
| **DEVELOPMENT-DEPENDENCY-ADVISORIES** and review test timeouts | Updated the TypeScript ESLint development packages and pinned Workbox's build-time glob implementation. Native byte comparisons retain full resource equality and the 150-seed corpus property has its own time budget. [Dependency pins](package.json) · [Cancellation](tests/resource-cancellation.test.ts) · [Corpus property](tests/corpus-b1-reference.test.ts) |

### December 1 release review

| Reproduction | Repair and regression |
|---|---|
| One tab confirms an update while another keeps the old document. The second tab opens a previously unused code-split feature offline. | The Worker keeps fingerprinted scripts and styles for open documents and collects obsolete chunks on a later activation after their owners leave. [Service Worker](src/sw.ts) · [Compiled upgrade checks](tests/sw-update.mjs) |
| Press Escape to cancel an input-method candidate in the narrow reading answer sheet. | The sheet preserves the focused draft during composition and closes on ordinary Escape. The 375 × 640 Chrome regression reproduced the original focus loss. [Keyboard regression](tests/browser/question-sheet-keyboard.spec.ts) |
| One device opens repository settings, another changes the binding, then the first device confirms disconnection from the old view. | The disconnect request identifies the displayed repository and generation. The Worker checks this target in the same transaction that removes the binding and its intents. A stale confirmation preserves the new binding. [Worker](worker/repository.ts) · [Isolated sync check](tests/sync-worker.mjs) |

### December 1 mobile update check

The maintainer reported a Chrome update check failing after about 15 seconds. In a 393px Pixel 7 emulation, the released build showed the failure after 15.0 seconds even when a local server returned the valid, unchanged Worker script after an 18-second delay. The public site passed a normal-speed check in the same emulation. The phone’s network trace was unavailable.

The Settings row now offers retry after 15 seconds and continues observing the original check. A valid response can complete the check for up to 60 seconds of discovery. Installation retains its separate 120-second budget. Retrying cancels the old observer. [Update handling](src/app/serviceWorkerUpdate.ts) · [Timing and cancellation tests](tests/serviceWorkerUpdate.test.ts) · [Compiled Settings regression](tests/sw-update.mjs)

The follow-up review reproduced a Library tab reloading and losing typed text after the user chose Later in that tab and confirmed an update in Settings elsewhere. It also reproduced a registration lookup completing after the 60-second discovery deadline and overwriting the status. The page now observes the native registration and reloads only on confirmation of the specific worker. The full lookup, fallback registration and script check share the discovery deadline. Late results from expired or cancelled requests cannot start a new check. A prepared local update remains usable offline. [Registration and discovery](src/app/useAppUpdate.ts) · [Lifecycle regressions](tests/serviceWorkerUpdate.test.ts)

Confirmation bounds the learning guard and controller change together. A held session lock still protects the lesson when its heartbeat lease expires. A failed or superseded candidate leaves the dialog retryable. Local compiled Chrome coverage includes a suspended heartbeat, per-tab dismissal and later offline confirmation, and a required precache asset returning HTTP 503. The previous worker continued to serve the app offline. The released-to-local upgrade preserved the stored lesson and answer or draft. [Session guard](src/data/db.ts) · [Compiled regressions](tests/sw-update.mjs) · [Dialog recovery](tests/browser/desktop-layout.spec.ts)

### December 1 update speed

An unchanged check downloaded the complete compiled Worker, and installation waited for the slowest write in each batch before scheduling more downloads. The no-store entry now imports the manifest and runtime by content hash. Workbox retains all 237 manifest entries and their revisions. The installer enumerates its own cache once and schedules missing keys in six slots. A failed download stops new work and leaves the current offline app available. [Build](scripts/service-worker-build.ts) · [Installation](src/sw.ts)

A local gzip server with fixed per-file delays exercised fresh installs, warm no-update checks and 30 changed resources in mobile Chrome. The median transfer for an unchanged check fell from 45,622 to 166 body bytes. Revision repair, a missing imported script, HTTP 503 for a required icon, retry, offline use and an upgrade from the released build passed in isolated profiles. The reporting phone’s network was outside this benchmark. [Compiled regression](tests/sw-update.mjs) · Local measurements in `private/verification/update-speed-20261201/`.

### December 1 repository audit

| Reproduction | Repair and regression |
|---|---|
| Change the selection while another practice entry is preparing, or start a single activity that shares a lesson ID with a combined session. | An obsolete preview is discarded. Single practice resumes the matching saved snapshot and keeps combined sessions separate. [Practice entry](tests/browser/combined-preparation.spec.ts) |
| Switch profiles during conflict export or while the installed-package list loads. A long grammar query can also end at the first half of a Unicode surrogate pair. | Late results stay with the original profile. Grammar history accepts the bounded query without a rendering error. [Conflicts](tests/browser/sync-conflicts.spec.ts) · [Library](tests/browser/library-groups.spec.ts) · [Lookup history](tests/browser/lookup-history.spec.ts) |
| Inspect a completed backup missing a required answer, fail a community-cache readiness check, or interrupt a parallel removal. | Import checks the saved completion evidence. Readiness follows cache verification. Removal waits for in-flight changes before notifying other views and keeps failed cleanup retryable. [Backups](tests/backup-data.test.ts) · [Resources](tests/resource-mutation.test.ts) |
| Lose the new repository marker during binding, or revalidate a session after the GitHub account has been renamed. | Binding requires the marker to survive the final inspection. Session verification refreshes the account login. The standalone consent page uses all fourteen locale packages. [Binding and login](tests/auth.test.ts) · [Consent](tests/mcp-worker.mjs) |
| Build a catalogue with inconsistent file totals, or rebuild topic packs with the expansion manifest missing. | Packaging uses the client catalogue schema. Both supplement manifests are required and only previous base archives with matching ownership and bytes can be retired. [Catalogue](tests/runtime-resources.test.mjs) · [Package retirement](tests/topic-packs.test.mjs) |
| Change an omitted teaching rule or run the original-source suite after changing the short listening windows. | Build and preparation checks share the generation fingerprint inputs. The suite includes the short-window evidence tests. [Generation inputs](scripts/generator-inputs.ts) · [Test selection](scripts/test-suite.mjs) |
| Offline browser checks matched six grammar entries for a broad query, counted an icon as an onboarding step, or entered a draft in a different question from the one reloaded after skipping. | The checks identify the intended grammar entry, the visible step counter and the same response field across offline reloads. [Library and setup](tests/offline/offline.spec.ts) · [Draft recovery](tests/offline/workspace.spec.ts) |

### December 1 interface workflow review

| Reproduction | Repair and regression |
|---|---|
| Finish starting choices by keyboard on a short mobile screen. Today opened partway down the page. Introduction also exposed duplicate page headings. | Today opens at the top with focus on the main content. The next Tab reaches History. Each Introduction card exposes its current caption as the page heading. [Setup](tests/browser/first-run.spec.ts) · [Introduction](tests/browser/onboarding.spec.ts) |
| Open a slow reference page, or change a preference while the local write fails. Navigation gave no feedback and the settings retry reloaded the previous value. | A delayed route announces loading while the current page stays usable. Back or another destination clears the notice. A failed preference identifies the selected value and retries that write in place. [Navigation](tests/browser/lazy-loading.spec.ts) · [Preferences](tests/browser/settings-ready.spec.ts) |
| Fail the Library catalogue, saved words or lookup history read, clear a no-results search, or toggle a bookmark by keyboard. | The catalogue search stays visible and disabled on cold load. A failed revalidation suspends download and removal while preserving the selection for retry. Saved words and history distinguish read failures from empty results. Clearing the filter returns focus to search, and bookmark writes keep focus on the star. [Library](tests/browser/library-groups.spec.ts) · [Saved words](tests/browser/memory.spec.ts) · [Lookup history](tests/browser/lookup-history.spec.ts) |
| Interrupt the listening preview download, seek audio with forced colors, or edit external feedback after previewing it. | The same listening preview can retry its audio check. The seek track and thumb remain visible in system colors. Feedback saves the current preview and preserves an independent text draft when JSON is imported. [Training](tests/browser/training-entry.spec.ts) · [Playback](tests/browser/listening.spec.ts) · [Feedback](tests/browser/handoff.spec.ts) |
| Open IPA from history and move to audio controls before data arrive. Fail a grammar or IPA reference request, submit an invalid tree filename, or Tab out of the export format menu. | Reference loads preserve the current query, view and focus through retry. Invalid tree names return focus to the named field and its error. Tabbing out closes the format list and preserves the chosen extension. [IPA](tests/browser/ipa-view-switch.spec.ts) · [Grammar](tests/browser/lookup-history.spec.ts) · [Tree dialogs](tests/browser/tree-picker-review.spec.ts) |

### December 1 detailed interface review

| Reproduction | Repair and regression |
|---|---|
| At 320px and 200% root text size, long Today actions and Library selection labels widened the page. Raising the text size after expanding a quotation still clipped its last lines. | Headings and actions wrap independently. The full quote text is measured as it changes size. [Today](tests/browser/today-scroll.spec.ts) |
| In practice settings, filter materials and try to collapse a matching group, or remove the last selected material with the keyboard. | A search remembers which matching groups were closed until the query changes. Removing a selection moves focus to the adjacent selection or the Automatic button. [Practice settings](tests/browser/practice-options.spec.ts) |
| Move between questions in a short reading or listening window, or use only the keyboard to build and revise a sequence answer. | The active prompt stays below the fixed header. Adding, reordering and removing steps keeps keyboard focus on an available control. [Navigation](tests/browser/practice-navigation.spec.ts) · [Sequencing](tests/browser/a2-table.spec.ts) |
| Select a word in a short reading viewport with enlarged text. The heading filled the lookup card and the definition and online lookup link were clipped. | When neither side of the selection has enough space, the card uses the visible viewport. Its contents scroll together, and closing from the keyboard returns focus to the passage. [In-passage lookup](tests/browser/dictionary.spec.ts) |
| Use End on mobile dictionary suggestions, read long grammar links and IPA mode labels at 200%, or open the tree export suffix menu with the pointer and continue with the keyboard. | Suggestions use the space between fixed bars and scroll the active result into view. Text wraps in grammar and IPA controls. The export menu supports arrows, Home, End and Escape from the trigger and from its options. [Dictionary](tests/browser/dictionary.spec.ts) · [Grammar](tests/browser/lookup-history.spec.ts) · [IPA](tests/browser/ipa-view-switch.spec.ts) · [Tree export](tests/browser/tree-picker-review.spec.ts) |
| Open sharing permissions at 320px, import a backup with a long profile name, or enter an invalid export filename in a short window. Change language while a local error is showing. | The permissions heading and refresh action have separate hit areas. Long names and repository identifiers wrap, backup errors are associated with the input, and local errors follow the active language. [Backups](tests/browser/backup.spec.ts) · [Permissions](src/app/SharingManagement.tsx) |
| Hover Library while Settings is active in the top or bottom navigation. Both links showed a short bar and the hovered bar oscillated horizontally. | Removed the generated bar, its keyframes and the narrow and reduced-motion overrides. Current links retain a filled background. Keyboard focus uses a visible outline and overrides the ordinary text-link underline. [Navigation](tests/browser/nav-display.spec.ts) |
| Enable system forced colors and inspect a checked setup choice, the site symbol, the active navigation link or keyboard focus. | Setup uses native selection marks. The symbol uses system text color. The selected link uses a system-colored fill and focused controls have an outline. [High-contrast controls](tests/browser/button-feedback.spec.ts) |

### December 1 interface consistency

| Reproduction | Repair and regression |
|---|---|
| At 320px with 200% text, German navigation labels crossed their links and starting choices widened the page. A tall language menu could sit behind the fixed header. | Labels wrap inside their targets, fixed actions reserve the measured navigation height, and pickers use the visible space between the bars. Setup shows each question once. [Navigation](tests/browser/nav-display.spec.ts) · [Pickers](tests/browser/picker.spec.ts) · [Setup](tests/browser/first-run.spec.ts) |
| Tab into an Introduction preview and wait, or use the keyboard to switch cards. | Rotation pauses while using the keyboard. Switching from a preview moves focus to the visible navigation on the new card. [Introduction](tests/browser/onboarding.spec.ts) |
| Compare Practice and Test in a preview, review a submitted choice, or leave an Arabic learning session. | Both mode buttons have equal emphasis, submitted choices use the same correct/incorrect text, symbols and colors as the review, and the return arrow follows the interface language. [Training modes](tests/browser/training-entry.spec.ts) · [Arabic navigation](tests/browser/arabic-layout.spec.ts) |
| Search for an English completion in Arabic, open bookmarks in Chinese, or use the detailed IPA tables. | Prefixes and endings read left to right. The bookmark, related usage links and detailed IPA table controls have at least 44px targets. [Dictionary](tests/browser/dictionary.spec.ts) · [IPA tables](tests/browser/ipa-tables.spec.ts) |
| Select a Library download with an update waiting, or navigate backup actions with system colors enabled. | The update notice clears the measured download bar, and the backup controls retain a keyboard focus outline in forced colors. [Library actions](tests/browser/library-groups.spec.ts) · [Keyboard feedback](tests/browser/button-feedback.spec.ts) |

### December 1 interaction code review

| Reproduction | Repair and regression |
|---|---|
| Clear a node label, type a replacement, then undo | The input now restores the selected node’s committed label. Normalization-only edits preserve generated status and undo history. [Keyboard editing](tests/browser/tree-node-menu.spec.ts) |
| Drag from the backup filename field into the backdrop, or switch profiles in another tab after a ZIP error | Backdrop dismissal requires a press and release outside the dialog. Backup status belongs to its profile, including after restoration or deletion. [Dialog input](tests/browser/modal-surfaces.spec.ts) · [Backup status](tests/browser/backup.spec.ts) |
| Change profiles or leave starting choices while its selected language is loading | A late language load cannot replace the next profile’s language or a newer choice in Settings. [Starting choices](tests/browser/first-run.spec.ts) |
| Cancel a batch while its next ZIP is still being read | The import worker owns both reading and inspection. Cancelling terminates that worker so the file picker is immediately available and earlier installations remain usable. [Interrupted import](tests/library-import-browser.mjs) |
| Change the same dictionary bookmark in two tabs, or change IPA views before the detailed audio catalogue loads | Bookmark buttons reflect the latest stored selection. Switching charts stops any playback that would lose its control. [Bookmark race](tests/browser/dictionary.spec.ts) · [IPA controls](tests/browser/ipa-tables.spec.ts) |

### December 1 site interactions

| Workflow | Observed behavior and regression |
|---|---|
| Starting choices | Editing a completed setup could send the next home visit back through onboarding. Changes now preserve completion. Refresh resumes the current profile’s edit, and opening the editor again starts at the first step. [First-run regression](tests/browser/first-run.spec.ts) |
| Answering and history | An overlong gap answer counted towards progress even though submission rejected it. The navigator and submission now share the same check. Open-response-only results omit the empty score, and active test history distinguishes an untouched or cleared draft from saved input. Cancelling a single-record deletion clears the optional exposure deletion on the next confirmation. [Practice progress](tests/practiceCard.test.ts) · [Open responses](tests/browser/subjective-practice.spec.ts) · [History](tests/browser/progress-records.spec.ts) · [Deletion](tests/browser/deletion.spec.ts) |
| Library | Filtered resource groups can be collapsed and clearing the search restores their earlier state. Related usage links focus their destination, dictionary stars track bookmarks changed in another tab, and switching IPA views stops audio whose control disappears. [Resource groups](tests/browser/library-groups.spec.ts) · [Usage links](tests/browser/lookup-history.spec.ts) · [Bookmarks](tests/browser/dictionary.spec.ts) · [IPA playback](tests/browser/ipa-tables.spec.ts) |
| Import and backup | A partially installed batch could report that nothing had changed. Failures identify the affected file. Cancelling during the final write counts a package when it is ready for the current profile, and the download list clears completed selections. Backup previews can be cancelled before creating a profile, with focus returned to file selection. [ZIP batches](tests/library-import-browser.mjs) · [Cancellation timing](tests/resource-cancellation.test.ts) · [Backup](tests/browser/backup.spec.ts) |
| Navigation and dialogs | Activating navigation with a keyboard left focus in the fixed navigation bar. Focus now enters the new main content. Tapping the empty padding inside a dialog used to dismiss it. Only a tap outside its bounds dismisses it through the backdrop. [Keyboard navigation](tests/browser/routes.spec.ts) · [Touch dismissal](tests/browser/modal-surfaces.spec.ts) |

### December 1 syntax-tree editing

| Workflow | Repair and regression |
|---|---|
| Switching type | A different selection could reapply old bracket text and silently leave the original tree type selected. A submitted manual constituency tree now projects its current edits, and a new input takes priority. Fixed-type notation reports an incompatible choice without changing the board or history. Empty-source manual boards and older drafts restore the actual tree type. [Picker regression](tests/browser/tree-picker-review.spec.ts) · [Draft recovery](tests/browser/tree-autosave.spec.ts) |
| Dependency word order | Dragging siblings reordered the parent’s child list while the words stayed in place on screen. Drag and Add sibling now update sentence order for the canvas and copied table while retaining each word’s head and relation. [Order regression](tests/tree.test.ts) · [Mouse and touch](tests/browser/tree-movement-mode.spec.ts) |
| Cancelling a rename | Escape restored the label but lost the generated-reference notice. Cancelling now restores the original diagram, edit history and focus. [Keyboard regression](tests/browser/tree-node-menu.spec.ts) |

### December 1 syntax-tree touch drag

**TREE-TOUCH-DRAG** — Chrome at 390 px reproduced a dropped sibling leaving the original order in ordinary editing. Touch now uses the node pointer-drag path for reordering and reparenting as well as indexed Movement. Starting on a movable node gives the drag priority. Starting on the canvas background preserves panning and page scroll chaining. Browser checks cover both edits, cancellation, long press, pinch, mouse and keyboard. Physical handsets remain untested. [Drag regression](tests/browser/tree-movement-mode.spec.ts) · [Gesture regression](tests/browser/tree-gestures.spec.ts) · [Long-press regression](tests/browser/tree-node-menu.spec.ts)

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
