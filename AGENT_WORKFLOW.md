# Agent workflow

This guide maps Lingfern's development tasks to source files, verification and delivery. [AGENTS.md](AGENTS.md) sets project constraints and permissions. Keep operational documents and first-party code comments in concise English, and reply to the maintainer in Chinese by default.

## 1. Start with the requested scope

1. Read [AGENTS.md](AGENTS.md), including all consolidated current rules. On first entry, read [Product_Plan.md](Product_Plan.md), [Interface_Design.md](Interface_Design.md) and [docs/brand-assets.md](docs/brand-assets.md) in full. In an ongoing session, reuse already-read requirements and inspect changed/relevant sections.
2. Read the compact current state in [DEVELOPMENT_HANDOFF.md](DEVELOPMENT_HANDOFF.md), [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), and relevant entries in [Issues.md](Issues.md). Search by issue ID or feature; historical logs need not be reread end to end. Headings labelled “Latest” inside older history are not the current checkpoint.
3. Inspect the workspace, live implementation, callers, tests, dependencies and configuration. Do not infer a disposable workspace from untracked files. Do not reset, clean, initialise another project or publish by inference.
4. For explicit development continuation, follow the current handoff and this workflow. For a focused request, finish that scope without starting unrelated development.
5. Before editing, follow the backup procedure below unless the current request explicitly overrides it. Change existing shared code where possible, finish affected callers/fixtures and run relevant checks before delivery.

Useful read-only orientation:

```sh
pwd
git status --short
node --version
npm --version
cat .nvmrc
cat package.json
cat wrangler.jsonc
rg --files src worker scripts tests content -g '!content/corpus/raw/**'
```

Use `rg` with explicit directories and exclude `backup/`, `private/`, `node_modules/` and `dist/` from broad code searches. Read private evidence only when its exact scope is needed; never print credential files or dump private learner/research data.

## 2. Which document owns what

| Document | Responsibility | Update rule |
|---|---|---|
| `AGENTS.md` | Consolidated current project constraints | Change instructions only within the maintainer's request; retain safeguards |
| [Product plan](Product_Plan.md), [interface specification](Interface_Design.md) and [brand assets](docs/brand-assets.md) | Product behavior, UI specifications and logo usage | Update the owning section when a decision changes |
| [Development](docs/development.md) and this workflow | Contributor quick start, implementation map and check selection | Keep detailed commands and test preconditions in this workflow |
| [Handoff](DEVELOPMENT_HANDOFF.md) | Recorded release, unpublished work and next concrete step | Replace the current checkpoint and link supporting evidence |
| [Implementation status](IMPLEMENTATION_STATUS.md) | Implemented behavior and owning source files | Link to the handoff for release and verification results |
| [Issues](Issues.md) | Open defects and evidence limits | State impact and acceptance criteria, and retain issue IDs when archiving evidence |
| `docs/release-runbook.md` | Acceptance boundaries, candidate/release/recovery procedure | Keep real-environment evidence, unexecuted actions and approval dependencies explicit |
| `README.md` | Public introduction, with fourteen language versions | Keep product/use/privacy/licensing guidance clear; maintainer operation records belong in the handoff and release documents |
| [History index](docs/history/README.md) | Dated decisions, incident records and verification | Preserve recording dates, scope and any limits on what the evidence establishes |

Current runtime version comes from `package.json`, dependency pins from `package-lock.json`. Download/install metadata comes from `public/resources/catalogue.json`; topic ZIPs from `content/source-packs.json`; preparation coverage from `content/corpus/runtime-audit.json`. Those files describe different units: source roots, excerpts, ZIPs and resource groups are not interchangeable. Reconcile them before making a fresh inventory claim.

## 3. Read current rules once

Use [AGENTS.md](AGENTS.md) and the specifications for current rules. The [release acceptance table](docs/release-runbook.md#acceptance-boundaries) records the completed launch checks and their evidence boundaries. Apply the ordinary change-specific verification below.

## 4. Find the owning implementation

| Task | Start here | Relevant verification |
|---|---|---|
| SEO / public prerendering | `src/shared/seo.ts`, `src/shared/prerender.ts`, `src/prerender.tsx`, `scripts/prerender.ts`, `src/app/pageMetadata.ts`, `index.html`, `worker/index.ts`, `public/sitemap.xml`; [configuration](docs/seo.md) | `tests/seo.test.ts`, `prerender.test.ts`, `tests/browser/seo.spec.ts`, `public-prerender.spec.ts`; exact page-body deployment proofs remain sealed |
| Today/navigation/shared UI | `src/app/App.tsx`, `TaskDetail.tsx`, `SettingsPicker.tsx`, `PlaybackIcon.tsx`, `OnlineLookup.tsx`, `style.css`, `public/ui-tokens.css`, `public/button-feedback.css` | `tests/browser/`, especially `desktop-layout.spec.ts` and `button-feedback.spec.ts`; affected real interactions; add widths/themes/engines only for changed risks |
| Syntax-tree reference | `src/app/TreeDiagram.tsx`, `src/shared/tree*.ts`, `src/shared/wordnet-pos.ts`, `src/data/treeDraft.ts`, `src/data/lookupHistory.ts`, `scripts/tree-lexicon.mjs`; [product contract](Product_Plan.md#931-syntax-tree-reference) | `tests/tree*.test.ts`, affected `tests/browser/tree-*.spec.ts`; preserve all nine frontiers, actual gap parents, negative examples, draft/named-save separation and shared export routing |
| Appearance/palette picker | `src/shared/palettes.ts`, `src/app/SettingsPicker.tsx`, `src/app/initialInterface.ts`, `src/app/App.tsx`, `public/appearance.js`, `public/palettes.css` | `tests/palettes.test.ts`, `tests/initial-interface.test.ts`, affected picker/theme browser cases; saved IDs, first paint, Default/Fern behavior, keyboard/touch focus and relevant modes/widths |
| Reading/question generation | `src/core/corpus.ts`, `corpusPractice.ts`, `src/shared/content.ts`, `src/data/corpus.ts` | Relevant `tests/*.test.ts`, corpus/shard Node tests, `scripts/check-starting-points.mjs` |
| Listening | `src/core/spokenCorpus.ts`, `spokenCondition.ts`, `spokenAttribution.ts`, `wordListening.ts`, `beginnerListening.ts` | Spoken/beginner tests; exact-source/audio evidence and installed offline playback separately |
| Saving/recovery/import/offline | `src/data/db.ts`, `practice.ts`, `backup.ts`, `zip.ts`, `importPack.worker.ts`, `sourcePacks.ts`, `runtimeResources.ts`, `src/sw.ts` | Transaction/import/resource tests, offline and update browser checks |
| Sync/identity/sharing/MCP | `src/data/sync*.ts`, `src/shared/`, `worker/index.ts`, `auth.ts`, `repository.ts`, `sharing.ts`, `mcp.ts`, `oauth.ts` | Auth/sync/sharing tests, local Worker/MCP; real provider acceptance separately |
| Corpus acquisition/public packaging | `scripts/`, `content/corpus/`, `community-content.md`, `public/resources/catalogue.json` | Source/hash/conservation checks plus actual package import/client/offline acceptance |

Search every caller before changing a shared function. Reuse current modules and controls; don't add dependencies, frameworks, another schema or another interaction implementation for cosmetic work.

## 5. Environment, preview and checks

Check the active Node version against [`.nvmrc`](.nvmrc) and the engine range in [`package.json`](package.json). Select the pinned runtime without changing dependency pins. Run `npm ci` when dependencies are missing or inconsistent.

| Operation | Existing command | Preconditions / effects |
|---|---|---|
| Types / lint | `npm run typecheck` / `npm run lint` | Static checks |
| Focused TypeScript tests | `npm exec -- vitest run tests/<name>.test.ts` | Replace the placeholder with the actual affected test |
| Focused Node tests | `node --test tests/<name>.test.mjs` | Use actual test files; some other `.mjs` files are standalone runners |
| Portable local suite | `npm test` | Node guards, additional-corpus self-test and Vitest. Runs without private evidence |
| Local source-evidence suite | `npm run test:source-evidence` | Requires retained private corpus, source and cloud evidence. Missing inputs fail explicitly |
| Production build | `npm run build` | Types/content/dictionary/offline/ZIP/notices/resource checks, then Vite; notices/build output can be written |
| Production-like local preview | `npm run preview` | Existing `dist/`; Worker + Static Assets on 8787 |
| Vite development | `npm run dev` | 5173; proxy APIs to `npm run worker:dev` on 8787 when needed |
| First-screen JS/CSS budget | `npm run test:first-screen` | Current build on 8787 and installed Chrome. Checks all 14 locales, the visible quote and the largest quote/teaching chunks using local gzip estimates |
| Local routes/headers | `npm run test:worker` | Uses a running 8787 preview; checks real statuses, assets and headers |
| Fixture browser suite | `npm run test:e2e` | Build first for the Worker preview on 8787. Use fixture Vite on 5173, separate from ordinary development |
| Built fixture offline suite | `npm run test:offline` | Builds isolated `/tmp` fixtures; local Worker on 8788 |
| Service Worker update safety | `npm run test:update` | Rebuilds production assets and runs its own local HTTP server |
| Local MCP protocol/security | `npm run test:mcp` | Built assets; isolated synthetic identity/state on 8789, not real clients |
| Local sync integration | `npm run test:sync` | Isolated Worker and synthetic provider on 8791/8792, browser harness on 5191 |
| Source/runtime reproducibility | `npm run corpus:source-check` / `npm run resources:check` | Checks prepared outputs; not new rights/audio acceptance |
| Source-export boundary | `npm run release:files -- --check` | Check allowed files and credential signatures without creating an export |
| Deployment dry run | `npm run deploy:check` | Built assets; no real upload or domain/provider acceptance |

For broad application/source acceptance, run both `npm test` and `npm run test:source-evidence` when the retained corpus evidence is available. The latter checks preparation evidence, not learner data or native-speaker review, and must not be silently skipped or called a portable CI pass. Local release validation uses the portable guards and current public asset/source hashes; new/changed corpus preparation also requires the explicit local evidence suite. Do not copy private journals, raw research or credentials into public source or artifacts.

Run resource generation before tests that consume the output. Avoid concurrent writers to the same fixture, manifest or evidence path. Reuse a server only after checking its build, mode and lifetime.

`test:first-screen` prints its report path and defaults to a unique timestamped directory under `private/verification/`; set `LINGFERN_FIRST_SCREEN_OUTPUT` only to a new task-owned directory, never a historical evidence directory.

Do not overlap any Vite production build with Vite development browser tests: both ordinary and fixture builds can invalidate the shared dependency optimizer cache and cause `504 Outdated Optimize Dep` failures. Finish builds before starting the fixture server; after such a failure, restart that server with `--force` and verify a rendered page before acceptance. Browser mounting helpers must import React through the normal Vite module graph; do not hardcode `.vite/deps` URLs.

Restart the fixture Vite server after source edits before broad browser acceptance. A warm HMR graph may import timestamped database modules while test helpers import the plain URL, creating separate Dexie instances and invalidating transaction/fault-injection checks. Keep source stable during the run and retain failed evidence before restarting; see the diagnosis (local evidence: `docs/history/2026-11-02-comprehensive-audit.md`).

<a id="routine-update-budget--maintainer-update2026-10-26"></a>

### Routine update budget

Select the smallest sufficient path before editing. The table defines the default local scope for the local-first release procedure below. Necessary safety checks still take priority.

| Change | Default verification |
|---|---|
| Documentation only | Ordinary content and reference review |
| CSS or small visual change | One affected view/control; no standalone TypeScript/ESLint checks for CSS-only edits |
| Focused TypeScript/behaviour fix | Changed-file ESLint, one typecheck and the directly relevant existing unit/browser cases |
| Shared responsive/platform UI | Representative narrow/desktop cases; another engine, theme or locale only for a concrete affected risk |
| Storage/import/sync/auth/MCP/SW change | Relevant integrity, conflict, failure, permission and recovery cases; expand beyond the focused set where these risks require it |
| Broad refactor or requested full audit | Applicable broad suites and representative product coverage |

Stop after the relevant checks pass. Repeat only tests affected by a subsequent edit, a failure or a concrete unresolved concern. A new status note, screenshot or final summary is not a reason to rerun application checks.

- Build once after the code settles when a compiled preview or release needs it. `npm run build` already runs typecheck and content/resource/notices guards; do not separately repeat those same commands around it.
- If the current build is fresh, use `node tests/sw-update.mjs` (with the existing focused options when applicable), not `npm run test:update`, which builds again. Do not run update/offline/MCP/sync suites for unrelated copy or CSS changes.
- Use Vite fixtures for ordinary UI tests and compiled, Service Worker-controlled pages for installation, offline and update paths.
- Test the reported defect first, then one representative use of a shared fix. Do not turn an unchanged translation/colour/browser matrix into the default for every caller. Add a specific regression only when the existing cases cannot catch the failure.
- Reuse exact-source evidence within its original scope. Preserve failed attempts, distinguish harness limitations from product failures and keep exact-primary, hash and security assertions.
- Keep one concise verification record and the necessary screenshots/logs. Prefer links from current handoff/status/issues over copying the detailed report into each file. Remove task-owned idle scratch copies after verification; preserve current preview state and necessary evidence.


<a id="scoped-github-ci-and-publication"></a>
<a id="local-first-release-and-github-synchronization"></a>

### Local-first release and GitHub synchronization

Follow [Release and recovery](docs/release-runbook.md#authorization-and-order) for publication authorization, staged Cloudflare verification, no-CI GitHub synchronization, and the bounded branch-protection exception.

## 6. Corpus and cloud work

Read [community-content.md](community-content.md) for the current topic-package generation order, [content/corpus/README.md](content/corpus/README.md) for preparation/evidence, [scripts/wikiquote-colab-cli.md](scripts/wikiquote-colab-cli.md) for Wikiquote CLI work and [scripts/listening-colab.md](scripts/listening-colab.md) for listening cloud stages. These guides contain current stages; dated runs are retained in `docs/history/`.

Cloud input/privacy/hardware/ownership and acceptance rules are owned by `AGENTS.md`; follow those once rather than duplicating them here.

`corpus:collect`, `corpus:spoken` and cloud scripts acquire/process inputs; `corpus:package`, `quotes:package`, `corpus:source-packs`, `offline:manifest`, `packs:build` and `resources:catalogue` write prepared/public outputs. They are not orientation checks. Back up first, read their input guards and run only the stages needed by the task. Unknown rights or failed/uninspected audio remain held. Publish nothing without the required permission.

Preserve exact installed-primary equality, cross-package ownership and recovery, distinct roots for the same operation, Practice/Test snapshot equality and the Wikiquote session cap. Reuse unchanged evidence from the [teaching coverage matrix](docs/teaching-coverage-matrix.md) and the recorded release. Consult the current handoff and issues for unresolved work.

## 7. Backup, permissions and finish

Follow the [project backup guide](docs/project-backups.md) before changes and delivery. It owns retention, lock handling, exclusions and the cases that require an independent restore.

Keep current handoff/status/issues concise and update the owning document. Retain significant design, source, security and release evidence in `docs/history/` or its existing private verification scope; routine edits do not need a new task diary. When a durable verification record is needed, include:

```text
Date / scope / runtime version if affected
Completed behaviour and changed files
Executed commands: result, environment, exact evidence path
Untested provider, device, network or source/audio boundaries if relevant
Remaining issue: impact, next concrete step, acceptance criterion
Backup point / preview status / production deployment yes or no
```

Put large logs and private verification evidence in their existing private scope, not inline in operating documents. Follow the retention boundaries in [docs/history/README.md](docs/history/README.md); source hashes and rights evidence remain protected. In the final user reply, give the result and clickable deliverables, actual checks, remaining risks and next step. Don't promote historical evidence into a fresh success claim.
