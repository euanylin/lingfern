# Codex Development Instructions

## Start and scope

Follow the current user request. Use [AGENT_WORKFLOW.md](AGENT_WORKFLOW.md) for execution steps, file/command mapping and delivery. This file contains the consolidated current project rules; [Product_Plan.md](Product_Plan.md), [Interface_Design.md](Interface_Design.md) and [docs/brand-assets.md](docs/brand-assets.md) provide their detailed specifications. Read those three specifications in full on first entry; reuse already-read context during the same work. Do not search for another plan or ask another product-preference questionnaire.

Read the current [DEVELOPMENT_HANDOFF.md](DEVELOPMENT_HANDOFF.md), [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) and relevant [Issues.md](Issues.md). Historical evidence is in `docs/history/`; it does not grant permission or restart obsolete work. Explicitly requested continuation follows the current handoff and `AGENT_WORKFLOW.md`; focused requests keep their own scope.

Inspect live workspace, Git state, code, dependencies and domain configuration before changes. Reuse existing implementations and preserve unfamiliar code, private repositories and production data. The implemented local application is not evidence of production deployment. The predominantly untracked workspace is not disposable.

## Backups, permissions and issues

Run `npm run backup` before changes and delivery (`node scripts/backup.mjs` if dependencies are absent), unless the maintainer explicitly excludes backups for the current task. Keep at most 30 complete recovery points; before a changed backup would exceed the limit, run verified `node scripts/backup.mjs --compact`, then back up. The maintainer grants standing authorisation for this threshold consolidation only. Never delete individual required chain links, overwrite snapshots or remove a live lock; failed consolidation preserves the chain. Full exclusions, lock, verification and restoration procedure are owned by [docs/project-backups.md](docs/project-backups.md). Project snapshots do not back up browser IndexedDB, private evidence, credentials or production services.

Proceed with authorised reversible local work. Confirm sending messages, sensitive/destructive actions, real publication/deployment, domains/email DNS, real repositories and production bindings. Never request secrets in chat. Complete independent local work before requesting external setup; use `worker/identity-setup.md` for console guidance.

Maintain `Issues.md` with evidence, impact, attempted approaches, next action and acceptance criteria. Resolve security/data-loss defects before delivering affected functionality; an issue entry is not a substitute. Retain verified resolutions in historical evidence.

## Product and generation

Lingfern serves users aged 16 and over, with A1–C2 reading and listening goals. Installed learning, scoring, review, saving and recovery work offline. Sign-in, sync, donations and AI remain optional. Do not require a native-language field or add translation dependencies, built-in AI chat, ads or default telemetry.

Complete keys, placeholders and reviewed A1–A2 guidance in [all fourteen languages](Product_Plan.md#12-required-functionality), in dedicated `src/locales/` packages. [The plan](Product_Plan.md#24-supporting-beginners-without-depending-on-a-native-language) owns English-only B1–C2 guidance and fallback. [The interface specification](Interface_Design.md#k7-interface-languages-and-validation) owns RTL direction and placement. Preserve saved snapshots and source language tags. About stays in English in `src/app/aboutCopy.ts`; its Settings entry and navigation remain localized.

Use Codex/AI review, completeness checks and applicable functional, offline and old-record tests. Native-speaker proofreading is outside the development and release acceptance requirements.

Normal practice uses minimally prepared eligible bulk source text/audio and generates locally in the client. Do not build/distribute a pre-authored exercise bank or restore the retired 24 exercises. Isolated current regression fixtures and required recovery backups are not public curriculum. Automatically use verified reading corpora without a learner-facing source picker; show real attribution in material details.

Every target level needs usable materials, appropriate instructional support, scorable task types, feedback and exact supporting evidence. A1 instructions are simple; C2 focuses on meaning, discourse and pragmatics. Examples, synthetic values, word recognition or small local successes do not establish a mature curriculum, CEFR classification, examination scores, theta, standard errors or learning effects. Rule-based routing reports task performance/evidence only.

Validate question-type design with rules, answers, exact source evidence, options, scoring and failure tests. Do not require per-generated-question approval, lesson hashes or review queues. Preserve separate source integrity/rights, text exclusions, audio acceptance and the conditions of retained independent checks.

Preserve GitHub sign-in, dedicated private-repository sync and MCP, accepted at first public launch on 2026-10-26. The [release runbook](docs/release-runbook.md#acceptance-boundaries) records real provider, device and client evidence. Those receipts grant no permission to change real accounts, repositories, resources, domains or credentials.

## Training modes and navigation

Main navigation is Today / Library / Settings only. Today has Reading, Listening and Combined training (综合训练 / 綜合訓練). Each opens the shared `TaskDetail` preview with equal Practice/Test actions. Combined ordinary practice runs Reading then Listening and preserves both saved sessions. No separate Tasks/Test page or extra Library jump beside practice.

History (历史记录 / 歷史紀錄 / History) is a compact entry at the end of Today’s Practice heading. It opens the dedicated record view at `/progress`, with Today active in navigation and a back link. Records do not expand inline; there is no second growth fern there. `/progress` is the actual record route, not a deprecated alias. Do not add old `/tasks` or `/tests` redirects; unmatched routes return real errors.

Generated Test reuses the same practice snapshot, materials, questions and scoring. Selecting Test starts answering directly, without a second metadata preview or separate test catalogue. Disable dictionary, hints, teaching examples, self-assessment and AI; reveal feedback only after completion. Ordinary replay/seeking remain available; open responses stay unscored. Do not gate this mode on legacy independent-check catalogue approval.

Preserve saved strict independent-check snapshots and their original unfamiliar-root, no-assistance, delayed-feedback and original-device recovery constraints. They do not become new learner-facing entry pages. Do not expose their passages or answers before their permitted point. All modes retain rights/exclusion/audio guards, answer transactions and recovery.

## Architecture and open-source reuse

- One React, TypeScript, and Vite frontend; Dexie/IndexedDB and a Service Worker handle local data and offline use.
- One `package.json`, one lockfile, and one production Cloudflare Worker with **Workers Static Assets**. The production origin is `https://lingfern.com`.
- GitHub stores the source. Serve core learning resources from the project origin. The publication procedure is under [Verification, preview and delivery](#verification-preview-and-delivery).
- The frontend uses same-origin `/api/...` endpoints. The GitHub callback is `/api/auth/callback`; the MCP endpoint is `/mcp`. Route authorisation and discovery endpoints correctly under `/oauth/*` and `/.well-known/*`.
- D1 stores only necessary identity, session, repository-binding, time-limited sharing, and revocation data. Use the KV required by the authorisation library separately. Do not duplicate the primary learning database.
- Add R2 only when public-file sizes or publishing scale require it. Serve its files through a controlled same-origin download route.

Configure `assets.run_worker_first` selectively. Do not make every static resource execute identity or database logic first. Clean page paths need a narrow HTML fallback only for known routes; do not use a site-wide SPA 200 fallback. Unknown APIs, missing scripts, and missing ZIP files must return real errors, not the home page. Configure and test static `_headers` separately from response headers generated by the Worker itself.

Do not create a monorepo, multiple contracts, a general-purpose plug-in system, queue clusters, a vector database, a payment platform, or a second website framework. Use R/Python only where local research or editing actually requires them; they must not become prerequisites for running the website or ordinary deployment. Keep logic that ordinary functions can express in ordinary modules. Define shared frontend/backend types and runtime validation in one place.

Read Sections 20 and 21 of the plan in full. Adopt components when the relevant functionality needs them; do not install every candidate at once.

- Bookmarks save or remove dictionary senses only. Keep word-sense review, FSRS scheduling/rating and vocabulary-driven practice routing retired. Preserve goal recommendations, learning records and existing wire/hash compatibility under [Product Plan §21.2](Product_Plan.md#212-dictionary-bookmarks).
- Use **Dexie** for local storage, **vite-plugin-pwa/Workbox** for offline builds, **fflate** for packages, **MiniSearch** when search requires it, and **Zod** for shared input validation. Implement decompression limits, security checks, and transaction-failure handling separately.
- Use only the necessary **Octokit** functionality inside the Worker for GitHub APIs. For MCP, use the official TypeScript SDK's Fetch handler and **Workers OAuth Provider**, mounted only at `/mcp`. Explicitly pass the current request's verified authorisation context; do not use a global user variable. Do not assume the SDK automatically validates bearer tokens or business-level permissions.
- **mirt + catsim** run in a separate local calibration/simulation environment. The browser reads only a small, reviewed parameter JSON file and runs a small amount of cross-checked TypeScript mathematics. Do not deploy R/Python, or copy or have AI translate GPL source into the frontend. Review numerical outputs, calling scripts, and distribution scope against the licensing boundaries in the plan.
- Continue implementing fully functional rule-based checks when no suitable calibrated item bank exists. Synthetic data may support numerical development tests, but synthetic θ values, manually encoded CEFR difficulty, and model convergence must not be presented as validated language ability.
- Use **Readability/spaCy** when content preprocessing needs them; **Open English WordNet** supplies the offline dictionary. Online lookup opens the selected external dictionary on user action, with Cambridge as the default. Add in-app online lookup only after obtaining a suitable interface and authorisation. Treat model, dictionary, and audio licences separately from tool-code licences. Beginner-friendly definitions and evidence spans require editorial review.
- Load **jsPsych** only for a genuine need for controlled piloting. catR, mirtCAT, GIRTH, and py-irt are independent comparators for specific research questions. Concerto and TAO are references only; do not introduce a large examination backend.
- Use **fast-check** to add property tests for bounded generation, numerical behaviour, merging, deletion, replay, and invalid imports. Real research responses, R model files, and reports containing individual results must not enter frontend assets, public CI, or public artifacts.

Use [LICENSING.md](LICENSING.md) for first-party terms, third-party notices and attribution. Keep installed versions and dependency notices aligned. Verify dependency names, import paths, APIs and releases alongside the relevant documentation. Test the integration in the affected environments.

## Corpus review, cloud preparation and sampling

Reuse collection-time source/licence verification for unchanged corpora. Do not start or require a blanket repeat global-rights audit, rescrape, or recollect, or block release solely because those records were not re-reviewed. Check only newly added/changed sources, editions, licence terms or specific conflicting evidence. Preserve attribution, third-party terms, original evidence and all explicit holds; this instruction does not change held material into approved material. Keep relevant content, teaching, technical audio and installed offline verification.

Codex/AI review is accepted for corpus text, level suitability, questions/evidence and audio/transcript consistency. Record the actual reviewer, exact inspected scope, source hashes, decisions and unresolved defects. Do not relabel AI/automatic checks as human, complete auditory or physical-device review; do not bulk-approve uninspected material, waive source rights or claim CEFR calibration. Actual audition is outside audio qualification requirements. Validate exact continuous windows, source-bound transcript/evidence alignment, full decoding and technical quality/boundary diagnostics, source/audio rights, teaching/scoring and installed offline/device behaviour. Inspect transcription disagreements and retain unresolved omissions, additions, context, rights and technical defects; ASR agreement or playback alone does not pass the remaining gates. Preserve precise holds, original evidence boundaries and the decision to leave the optional uncertain-context rereview closed.

A1 listening primarily uses individual simple words, adding short sentences gradually. Prefer audio with verified redistribution terms. If suitable sentence recordings are unavailable, pre-generated AI TTS is permitted with separately verified model/output terms, synthetic-speech labels, transcripts and provenance. Serve files from this site; no runtime cloud TTS or padding to meet duration ranges. Word recognition is not sentence comprehension or A1 classification.

Use the configured Colab CLI for bulk preparation, especially reading. A corpus-collection run prepares thousands of native paragraphs in one owned cloud batch from an explicit public allowlist. Do not treat a handful of hand-picked sentences or a single short chapter as the collection method. Exact question frames still require inspected source sentences, options, scoring and failure tests; that check does not replace the bulk run. Upload only explicitly allowlisted public source text/metadata and processing code; no credentials, private learner/research data, Drive mounting, browser Colab or production changes. Perform complete integrity/exclusion/preparation checks in the cloud; retrieve and verify archive/member hashes before local package/client/offline acceptance. Record cloud execution separately from local replay and retain every raw source and precise hold/exclusion outcome.

Choose available CPU/GPU/TPU/accelerators by measured throughput and cost. Downloading, decompression and XML/HTML parsing are not accelerated merely by allocating a GPU. Do not interrupt extraction or discard outputs to switch hardware. Record device/time/resource use; release only task-owned idle runtimes after safe retrieval. Paid upgrades require approval.

English Wikiquote is the sole daily-quote source and may supply generated reading. Process its complete dated snapshot; exclude Bible/strongly religious learner-facing content while preserving raw records and evidence-based exclusions. Editorial site licensing does not override underlying quotation rights. Keep separate quotations separate; pages from the same original work share one root.

Diverse new non-Wikiquote reading is collected and processed through Colab CLI before local retrieval. Newly collected eligible non-Wikiquote excerpts must outnumber eligible Wikiquote excerpts; count real prepared source excerpts, not articles, raw bullets or reused inventory. Unknown reuse rights/source restrictions remain held. Ordinary reading must keep the session event “either primary or application comes from Wikiquote” strictly below 1/8 in shared generation/routing. Verify same-operation eligibility, exhausted pools, history, seeds, Practice/Test and offline behaviour.

## Security and data

Save every answer in a local transaction before updating its completed status. Synchronisation failure must not roll back learning. Retry using the same batch ID. Never overwrite another device's whole database or force-push; timestamps must not be the sole basis for merging.

Store GitHub tokens encrypted on the server only. The browser holds an HttpOnly, host-only session cookie. Validate the session, Origin, and CSRF token for every state-changing website request. Bind OAuth state to the initiating browser and consume it once. Protect concurrent refresh-token updates.

Frontend build output, Actions logs, test screenshots, and error responses must not contain credentials or real users' learning text. Do not put secrets in `VITE_*` variables or cache private responses in a public CDN or Service Worker cache.

Keep MCP bearer tokens, upstream GitHub tokens, and website cookies separate. MCP reads only snapshots explicitly approved by the current user and not expired. Authorisation is not permission to read the entire history; knowing an ID is not permission. Check revocation and expiry against authoritative state on every request. Protocol paths must not return a site-wide JavaScript challenge or an HTML home page.

Treat materials, community ZIP files, repository content, and AI output as untrusted. Limit types, sizes, paths, references, and executable content. External feedback starts as a draft; it cannot change original responses, formal scores, or calibration status. Images and audio need lawful copies and sources. Record listening as unaccepted when no real playable audio exists.

## Brand, shared UI and motion

Write all first-party code comments and docstrings in concise English. Explain intent, constraints or non-obvious behaviour; remove redundant or outdated comments. Preserve licence notices, attribution and required tool directives. Keep user-facing copy, source evidence and saved content in their original languages.

Use the shared `MaterialWorkspace` for reading/listening answers. Do not restore the retired per-question answer page. Preserve scoring, transactions and mode restrictions in the shared data layer.

Follow the [brand specification](docs/brand-assets.md) for the canonical symbol and its required derivatives. Keep alternative logos, editable artwork, wordmarks and personal signatures out of site/source exports. Preserve meaningful labels and 44px logo targets. Any public Git history rewrite requires explicit approval. Build and verify a clean baseline before authorized removal of affected recovery points.

Use the [appearance specification](Interface_Design.md#i-dark-theme) for the 33 palettes and independent System/Light/Dark mode. Restore valid saved preferences or Default (`basic`) before visible content, including offline Introduction and consent. Keep the logo and Today fern in mode-specific brand colours. Derive the central growth fern from [saved activity](Product_Plan.md#68-display-rules-for-the-growth-graphic-and-personal-progress) using a single skeleton that unfolds continuously. Keep the illustration separate from proficiency and goal evidence.

Use the [layout and navigation rules](Interface_Design.md#e-navigation) for fixed top and mobile bottom bars, measured clearance, native scrolling and 44px controls. The three hints remain goal reminder, clue location and language explanation, subject to each mode. Keep repository setup, sync disconnection, identity disconnection and MCP revocation separate. Settings exposes identity disconnection with all-device/provider confirmation and local-data protection. Current-session logout remains a separate server endpoint.

Before UI changes, inspect surrounding pages and reuse `SettingsPicker`, `TaskDetail`, `OnlineLookup`, `PlaybackIcon`, `.primary`/`.button`, `.option`, shared text-entry focus and `public/ui-tokens.css`/`src/app/style.css`. Extend existing controls minimally and check callers; no parallel control shapes, replacement brand artwork, cosmetic dependency or design-system framework.

Keep copy restrained: short labels/actions, concise actionable save/error/deletion/authorisation/backup details and actual licence attribution. Do not repeatedly explain implementation status, missing features or original/local/authentic qualities in ordinary flows.

Keep all fourteen READMEs and other user guides focused on current features and how to use them. Keep release numbers and temporary preview status in the handoff or release records. Mention an exact version in a user guide only when it affects compatibility or the steps the reader must follow. Link the feature name to its public route once published, and reserve localhost links for explicit development or preview instructions. Apply the same rule to all translations.

Keep every card/control scrollbar within its owning surface and rounded corners. Preserve native scrolling, keyboard access and focus visibility.

Mark the current top or bottom navigation link with `aria-current` and its rounded background fill. Keep keyboard focus visible and use small purposeful motion for controls, navigation, selections and state changes. Preserve accepted continuous fern/resting motion and live mobile backdrop; keep geometry, reading and actions stable. Do not reserve empty update-status space or fixed spare lines. `prefers-reduced-motion: reduce` gets a clear static state; no separate animation framework.

## Verification, preview and delivery

The [release runbook](docs/release-runbook.md#acceptance-boundaries) records completed first-launch, provider, device and mainland-network acceptance. Preserve those scopes and run relevant regressions for changed behaviour. For an authorized real two-device recheck, verify permitted use of the requested second test identity `euanyxlin`; independent review was waived. Acceptance gaps in older receipts remain historical.

For MCP expiry regression, use a controlled five-minute synthetic share with a valid connection checked before and after expiry. Check the empty list and `SHARE_NOT_FOUND`, then verify normal revocation and old-bearer rejection. The normal product lifetime remains 24 hours.

Routine publication runs applicable local tests, direct Cloudflare deployment and acceptance, then identical-source GitHub synchronization with `[skip ci]`. A request to publish an ordinary update authorizes those steps. Local development grants no publish permission. Keep Checks and Deploy disabled on GitHub and preserve their definitions and guards. Re-enabling, dispatching or rerunning them requires explicit later authorization. Preserve pinned Actions, fork isolation, least-privilege secrets, existing production resources, exact-source and build proofs, staged asset verification, ownership-checked recovery and backups.

Retain administrator-enforced branch protection and disabled force-push, deletion and administrator bypass. When the existing required `checks` context blocks the exact verified no-CI fast-forward, standing approval covers a short, journaled relaxation of that requirement, immediate restoration and a full before/after comparison on every outcome. Changed protections, a broader bypass, account/resource changes and destructive actions require fresh scope. See the [release runbook](docs/release-runbook.md) for execution. Report actual check outcomes.

Choose checks by the changed behaviour under [the workflow](AGENT_WORKFLOW.md). Review documentation-only changes for consistency and accuracy using the required before/after backups. For code, run the smallest applicable stable regression set and expand for failures, unresolved risks or sensitive boundaries. Keep relevant integrity, security, offline-upgrade and recovery checks for storage/import, sync, identity and MCP changes. Retain release proof and guards, reusing identical-source evidence within its verified scope.

For changed UI, verify the affected real control and its relevant keyboard/touch/state behaviour in one representative context. Add desktop/narrow widths for shared responsive changes; add light/dark, RTL/other locales, reduced motion or a second browser only when the changed styling/copy/platform behaviour can affect them. Do not multiply every popup by every width, theme, language and engine for a small fix. Preserve focus visibility, native scrolling and 44px targets. State the screenshot context and untested boundaries. Keep synthetic records in tests only.

Verify pinned dependencies/protocols against official documentation when modifying them; pin production Actions to verified commits and protect production credentials. Preserve relevant exact-source/hash/primary/ownership/recovery assertions; repair failed tests rather than delete or weaken them. Full product completion requires remaining content, provider/security and release acceptance, not a green build.

After verified website changes, keep/restart the local 8787 preview, verify `/sw.js` and the rendered 今日 heading without altering real learner data, then offer this final follow-up (do not automatically open/focus the browser):

- :codex-followup[打开「今日」预览]{prompt="打开预览 http://127.0.0.1:8787/today"}

The prompt must end with the exact URL `http://127.0.0.1:8787/today`, with no trailing punctuation or instructions. This preview requirement applies to website edits, not documentation-only work.

Report actual changed files, operations, commands/results, evidence, untested gates, production deployment yes/no and the next concrete task. Use straightforward filenames and concise Chinese replies. Historical evidence never counts as a fresh test or new permission.

## Mainland access

The initial core experience, course downloads, audio, dictionary, logo, help, and local saving must not depend on external sign-in, Google Fonts, public npm CDNs, GitHub content URLs, or AI websites. Source links may be opened deliberately, but must not be hotlinked by the player or initial page load. Do not make platform-default subdomains a necessary entry point for users in mainland China.

For a new access defect, record actual scope and conditions under [Product Plan §19.5](Product_Plan.md#195-mainland-china-ordinary-network-acceptance). Preserve the maintainer's dated acceptance scope without generalising it to nationwide availability.

GitHub's authorisation page and external AI services retain their own network and supported-region restrictions. Do not implement proxy sign-in, access third-party cookies, provide access tunnels, or silently fall back to a cloud service. Installed local learning and backups must continue working when remote features are unavailable.

## Cursor Cloud specific instructions

Use the version in `.nvmrc`. Check `node -v` because the Cloud Agent can expose `/exec-daemon/node` before nvm. Select the installed required runtime before npm commands.

[Development](docs/development.md) owns local setup and preview. Local learning needs no GitHub or Cloudflare credentials. Run `npm test` for the portable suite. The source-evidence suite requires retained private inputs.

`npm run build` rewrites `Dependency_Notices.md` for the current platform's optional packages. Do not commit that platform drift.
