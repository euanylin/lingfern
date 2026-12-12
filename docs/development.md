# Local development

[User guide](../README.md) · [Product decisions](../Product_Plan.md) · [Interface rationale](../Interface_Design.md)

## Local preview

Use the Node version in [`.nvmrc`](../.nvmrc). Follow the [setup commands](../README.md#readme-development) for a fresh checkout. Open [Today](http://127.0.0.1:8787/today) to check the built site. `npm run preview` and `npm run worker:dev` start the same local Worker on 8787. Run only one.

Use `npm run dev` for live editing on 5173. API calls go to the Worker. The browser stores separate profiles for these two origins. Use synthetic data for tests.

## Checks

| Scope | How to check |
| --- | --- |
| Repository | `node --test tests/repository.test.mjs` works before installing dependencies. `npm run release:files -- --check` checks the source export. |
| Code and data | Run `npm run lint` and `npm test`. The [test runner](../scripts/test-suite.mjs) separates `npm run test:source-evidence`, which needs retained originals outside the public checkout. |
| Built site | `npm run build` checks types, content and packaged resources and regenerates platform-dependent notices. With the preview running, use `npm run test:worker` for routes and assets and `npm run test:first-screen` for initial downloads. `npm run deploy:check` performs a bundling dry run. |
| Worker bindings | `npm run worker:types -- --check` checks the generated declarations. Run `npm run worker:types` after changing the Worker configuration or Wrangler. |
| Browser | After building, run `npm run test:e2e`. Leave 5173 free so Playwright can prepare fixtures and start Vite in `test-fixtures` mode. If reusing a server, it must serve the same fixtures. Fixture mode uses its own Vite dependency cache. The suite also uses the built Worker on 8787. Run `npm run test:e2e -- tests/browser/writing` for the Writing suites. |
| Offline and upgrades | `npm run test:offline` builds separate fixtures for 8788. `npm run test:update` rebuilds the site and exercises update recovery. To test a specific previous build against the current `dist`, run `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist`. |
| Optional services | `npm run test:mcp` and `npm run test:sync` start isolated local Workers on 8789 and 8791 respectively. These tests use simulated identities and services. |

### Repeatable update matrix

Build the previous and candidate commits from separate checkouts using their own lockfiles, and keep each production `dist` directory. From each checkout, record the actual source and build inputs before testing (run the following from the candidate checkout if an older revision does not have the matrix script):

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Supply a separate retained-tab predecessor only if a different predecessor is needed for retained-tab testing: at least one of Dictionary, TreeDiagram, IpaChart or GrammarLookup must have a different lazy chunk from the candidate. The runner verifies the recorded entry fingerprints and stops reporting success if any scenario fails. It runs the default asset-history suite once, checks Writing and archived active sessions against real waiting workers made from the same application build, and uses distinct builds for offline resume, interrupted installation/retry, and retained-tab activation. Same-application worker tests alone are not proof of cross-version compatibility. The tests run locally and do not trigger GitHub Actions or deploy.

The full browser suite targets Chromium. Local runs use installed Google Chrome. Install Playwright WebKit with `npx playwright install webkit` for the scoped compatibility checks. Keep source and `dist` stable while browser tests run. [Browser configuration](../playwright.config.ts) · [CI selection](../scripts/ci-scope.mjs)

## Local Word conversion

The optional macOS adapter invokes Pandoc, LibreOffice headless or Poppler according to the requested formats. Install the applicable executable and run the conversion from the repository root. The adapter uses a temporary work area without network access and creates the destination exclusively. [Browser format support](writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

For browser DOC export through LibreOffice, put `soffice` on `PATH` and stop the regular preview. Start these commands in separate terminals. The adapter listens on the regular preview origin to preserve access to the same local profile. It accepts source DOCX files of up to 4,000,000 bytes. Use a synthetic profile when validating the adapter.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## Maintenance

`npm run tree:lexicon` regenerates `src/shared/tree-lexicon.ts` from installed WordNet data and `content/tree-clause-frames.json`; do not patch entries for individual sentences. `scripts/build-dictionary.py --clause-frames <source-zip> --check` checks the retained extraction when its input changes. Routine tree use/builds require neither Python nor the private source ZIP.

Optional parser routing lives in [treeParser.ts](../src/data/treeParser.ts). See [browser model rebuilding](../scripts/tree-neural/README.md) for exporter inputs and [resource packages](../community-content.md#reference-resources) for installation formats.

[Source recovery](project-backups.md) · [Profile backups](../README.md#readme-backup) · [Optional identity setup](../worker/identity-setup.md) · [Release and recovery](release-runbook.md) · [Application architecture](../DEVELOPMENT_HANDOFF.md) · [Operational limits](../Issues.md)
