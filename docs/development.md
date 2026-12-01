# Run and contribute to Lingfern

[Website](https://lingfern.com) · [Overview and user guide](../README.md)

Lingfern has one React and TypeScript frontend, with IndexedDB for learning data and a Service Worker for installed offline resources. A Cloudflare Worker serves the site and optional identity, sync and MCP endpoints.

## Local preview

Use the Node.js version in [`.nvmrc`](../.nvmrc) and npm. From the repository root:

```sh
npm ci
npm run build
npm run preview
```

Open [Today](http://127.0.0.1:8787/today). No GitHub or Cloudflare credentials are needed for local learning. Stop the preview before rebuilding, then restart it to load the new build. Keep the same address and browser profile to return to the same local records.

For frontend development, run `npm run dev`. If you also need the local API, run `npm run worker:dev` in another terminal. The Vite frontend uses port 5173 and the local Worker uses port 8787. Only one process can use each port. Real GitHub login, sync and remote MCP need separately configured services; a local preview does not enable them.

## Checks

Use the [command and precondition table](../AGENT_WORKFLOW.md#5-environment-preview-and-checks) to select checks for the change. `npm test` is the portable suite. `npm run test:source-evidence` requires retained originals and verification data outside the public repository. The [suite runner](../scripts/test-suite.mjs) lists the tests that require those inputs. New top-level Node and Vitest test files run in the portable suite by default.

Local browser tests use installed Google Chrome. Install Playwright WebKit with `npx playwright install webkit` for the cases that use it. The local CI-mode browser configuration uses Playwright Chromium, available through `npx playwright install chromium`.

`npm run build` regenerates `Dependency_Notices.md` from the installed dependencies. Review platform-specific optional-package differences before including that file in a source change.

## Source layout

| Directory | Contents |
|---|---|
| `src/app/` | Pages and shared interface controls. |
| `src/core/` | Practice generation and scoring. |
| `src/data/` | Local records, resource installation, backups and sync. |
| `src/shared/` | Shared types and validation. |
| `worker/` | Server endpoints and identity migrations. |
| `content/`, `public/` | Prepared source inputs, distributable resources and their notices. |
| `tests/` | Isolated unit and browser fixtures. |
| `scripts/` | Existing preparation, verification, backup and release tooling. |
| `docs/` | User, development, release and source-evidence documentation. |

Prepared source records are not all eligible learning materials. Preserve source-specific exclusions, rights restrictions and notices. The public repository does not contain private source evidence or personal learning data.

## Tree and appearance maintenance

Use the [implementation map](../AGENT_WORKFLOW.md#4-find-the-owning-implementation) for tree/editor code and checks. Keep device-local drafts and named snapshots separate. Check gap parents, incomplete CCG derivations and word conservation across forms. Report linguistic accuracy separately from editor behavior.

`npm run tree:lexicon` regenerates `src/shared/tree-lexicon.ts` from installed WordNet data and `content/tree-clause-frames.json`; do not patch entries for individual sentences. `scripts/build-dictionary.py --clause-frames <source-zip> --check` checks the retained extraction when its input changes. Routine tree use/builds require neither Python nor the private source ZIP.

Optional parser routing lives in `src/data/treeParser.ts`. See [implementation status](../IMPLEMENTATION_STATUS.md) for current routing, [browser model rebuilding](../scripts/tree-neural/README.md) for exporter inputs and [resource packages](../community-content.md#reference-resources) for installation formats. The paired generation evaluation records movement and phrase metrics (local evidence: `docs/history/2026-11-22-tree-model-accuracy.md`).

Palette IDs/order live in `src/shared/palettes.ts`; localized names remain indexed by stable IDs. Default keeps the saved ID `basic`. Keep the synchronous `public/appearance.js` catalogue, CSS and sync/backup validation aligned when changing choices. `SettingsPicker` is shared with tree types, language and practice settings: check the changed caller and one representative shared use. Preserve independent display mode, original brand colors and pre-paint/offline restoration.

About reads `content/about-credits.json` and English copy from `src/app/aboutCopy.ts`. Add verified direct dependencies and vendored components there, retain original notices, and run `npm run notices`. [Licensing](../LICENSING.md) records source provenance.

## Suggest a change

For a bug, describe how to reproduce it and what you expected. For a contribution, explain the user-visible change and the checks you ran. Keep changes focused and use disposable profiles for testing. Do not include browser databases, credentials, private evidence or personal learning records in commits or issue attachments.

Changes to saving, imports, offline resources or sync need checks that existing records survive failures and retries. Changes to text or audio need accurate source credits and the applicable redistribution permission. Do not remove existing rights restrictions to make a check pass.

Follow the [release runbook](release-runbook.md) for authorized publication. The retained `npm run deploy` entry requires the protected manual Actions context. [Handoff](../DEVELOPMENT_HANDOFF.md) records the accepted production version and any unpublished work.

Use the [agent workflow](../AGENT_WORKFLOW.md) for check selection and implementation entry points, [identity setup](../worker/identity-setup.md) for optional API configuration, and [project backups](project-backups.md) for source recovery. [User profile backups](../README.md#readme-backup) are separate from project recovery.

## Reuse

See [LICENSING](../LICENSING.md) for code, documentation and third-party terms, and [BRAND](../BRAND.md) for the sole fern symbol and installation icons. Standard licence texts and original third-party notices remain authoritative.
