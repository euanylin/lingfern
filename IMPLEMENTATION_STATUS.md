# Implementation status

Updated 2026-12-03. This map describes the workspace. Check the [handoff](DEVELOPMENT_HANDOFF.md) for the last verified production source and additional local work.

| Area | Behavior and owning implementation |
|---|---|
| Navigation and setup | Today, Library and Settings are the main destinations. Introduction precedes starting choices on first entry. HTML 404s use the shared shell and retain their HTTP status. [App](src/app/App.tsx) · [First run](src/app/FirstRun.tsx) · [404](src/app/NotFound.tsx) |
| Practice and Test | Reading, Listening and Combined share the preview and material workspace. Practice and Test share the saved material, questions and scoring. Test disables assistance and delays feedback. [Preparation](src/app/prepareCorpusPractice.ts) · [Preview](src/app/TaskDetail.tsx) · [Workspace](src/app/MaterialWorkspace.tsx) · [Session data](src/data/practice.ts) |
| Corpus and teaching | The client generates from eligible text and audio. Listening without a topic preference draws a topic before choosing a download and tries unfamiliar installed works before repeating one. In generated recording pairs, the second work supports the same scored operation as the first. [Resource catalogue](public/resources/catalogue.json) · [Topic packs](content/source-packs.json) · [Teaching matrix](docs/teaching-coverage-matrix.md) |
| Local data and history | IndexedDB stores profiles, saved sessions, transactional answers, bookmarks and lookup history. Deletion protects open editors, includes linked session parts, retains familiarity and creates sync tombstones. Historical completion and gap reviews respect the recorded scoring rule. Bookmarks support saving and removal. [Database](src/data/db.ts) · [Deletion](src/data/deletion.ts) · [Profile backup](src/data/backup.ts) |
| Offline use and updates | Same-origin resources are verified on installation. The update entry imports a content-addressed manifest and runtime. The Service Worker downloads missing revisions in up to six concurrent requests. Discovery and installation have separate deadlines. Each tab controls its own refresh. Open documents retain their fingerprinted code and styles for offline use. Active learning locks block activation. [Resources](src/data/runtimeResources.ts) · [Service Worker](src/sw.ts) · [Update coordination](src/app/serviceWorkerUpdate.ts) · [Settings and background checks](src/app/useAppUpdate.ts) |
| Languages and appearance | Fourteen language packages follow the teaching-language and RTL rules in the locale guide. Default plus 32 alternative palettes are separate from System/Light/Dark. Saved appearance restores before paint, including on consent pages. [Locale guide](src/locales/README.md) · [Palettes](src/shared/palettes.ts) · [Appearance bootstrap](public/appearance.js) |
| Reference tools | Library includes a local dictionary, 191 usage entries, IPA, saved words and profile lookup history. Where available, usage explanations follow the display language and examples remain English. [Dictionary](src/app/Dictionary.tsx) · [Usage data](public/grammar/entries.json) · [IPA](src/app/IpaChart.tsx) · [History](src/data/lookupHistory.ts) |
| Syntax-tree editor | Nine presentations, written imports, local analysis with optional installed models, movement editing, SVG/PNG/WebP/JPEG/PDF export, and one local draft per profile. Named trees take part in history, backup and optional sync. [Contract](Product_Plan.md#931-syntax-tree-reference) · [Editor](src/app/TreeDiagram.tsx) · [Model selection](src/data/treeParser.ts) · [Drafts](src/data/treeDraft.ts) · [Analysis limits](Issues.md#syntax-analysis-boundaries) |
| Search metadata | Six public paths share localized metadata, prerendered HTML and canonical rules across server, client and offline paths. English is the request fallback. [SEO guide](docs/seo.md) · [Metadata](src/shared/seo.ts) |
| GitHub identity and sync | Optional private-repository sync uses fenced profiles and accounts, durable events and idempotent batches. Disconnect checks the displayed repository and binding generation. The Worker requires its configured bindings, secrets and sync flag. [Auth](worker/auth.ts) · [Repository](worker/repository.ts) · [Client](src/data/sync.ts) |
| MCP and AI handoff | Explicitly shared snapshots normally expire after 24 hours and support revocation. Imported AI feedback remains a draft. [MCP](worker/mcp.ts) · [OAuth](worker/oauth.ts) · [Shares](worker/sharing.ts) · [Handoff](src/app/AiHandoff.tsx) |
| Deployment | One Vite frontend and one Cloudflare Worker with Static Assets. Worker routing preserves real error statuses for missing pages, APIs and files. [Configuration](wrangler.jsonc) · [Routes](worker/index.ts) · [Release runbook](docs/release-runbook.md) |

## Data compatibility

| Data needed | Sync batch format | Profile ZIP format |
|---|---|---|
| Ordinary data | 1 | 6 |
| Counters beyond the former safe-integer range | 2 | 7 |
| Named syntax-tree lookup records | 3 | 8 |
| An attempt with its own scoring hash | Selected by event data | 9 |
| A saved draft timestamp or a local bookmark ID longer than 160 UTF-16 code units | Selected by event data | 10 |

The ZIP writer selects the minimum format needed. The reader accepts formats 6 through 10. Local bookmark IDs can contain up to 4,096 UTF-16 code units. Sync hashes IDs longer than 160, and older ZIPs containing these IDs can also be restored within the local limit. Existing drafts without a timestamp use the session start or a recorded answer to order active practice. Device-local tree drafts are distinct from named lookup records. [Sync schema](src/shared/sync.ts) · [ZIP reader and writer](src/data/backup.ts) · [Historical compatibility checks](docs/history/README.md#authorization-release-and-security) (local evidence: `docs/history/2026-11-01-full-local-audit.md#compatibility`)

The [release acceptance record](docs/release-runbook.md#acceptance-boundaries) owns the original production, provider, device and network evidence. The [issue tracker](Issues.md) owns unresolved observations and source holds.
