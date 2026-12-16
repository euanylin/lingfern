# Local development

## Local preview

Follow the [setup commands](../README.md#readme-development) for a built [Today](http://127.0.0.1:8787/today). Use Node.js from [`.nvmrc`](../.nvmrc) and run the commands at the repository root. Use synthetic profiles.

For live editing, run `npm run dev` in a second terminal. Vite proxies API, MCP and OAuth requests to the Worker at `127.0.0.1:8787`. Each port has separate browser storage. For editing alongside Playwright, use `npm run dev -- --port 5197 --strictPort` so the fixture server can use 5173.

## Checks

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selection](../scripts/local-check.mjs) uses uncommitted paths. Use `--full` to include committed work, `--browser` for interaction coverage and `--serial` to limit Vitest and Playwright to one worker each. Node’s built-in test runner keeps its own concurrency settings. The full local check runs lint, portable tests, source export validation, the build, asset checks, a deployment dry run and an isolated Worker. It does not publish the build.

| Separate checks | When to use |
| --- | --- |
| `npm run check:repo` · `npm run check:workflow` | Documentation before dependency installation or changes to the workflow itself |
| `npm run test:source-evidence` | Source preparation with retained originals outside the public checkout |
| `npm run test:worker` · `npm run test:first-screen` | Inspect the running preview and measure Today in isolated Chrome profiles |
| `npm run test:sync` · `npm run test:mcp` | Exercise the local Worker, temporary D1 databases and simulated providers. Add `-- --check-share-expiry` to the MCP test to check expiration. |
| `npm run worker:types -- --check` | After Worker configuration or Wrangler changes |
| `npm run test:e2e -- tests/browser/writing` | Writing against the current build. Leave 5173 free for test fixtures |
| `npm run test:offline` · `npm run test:update` | Offline fixtures and update recovery. To compare an earlier build use `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

The complete local browser suite needs Chrome and the Playwright WebKit engine. Install the latter with `npx playwright install webkit`. Build before running `npm run test:e2e`. The suite can reuse a running preview on 8787 and a **test-fixtures** server on 5173. A regular Vite server on 5173 serves different data. Keep the build stable during tests. Run `npm run test:offline` separately with port 8788 free.

### Production bundles

Run `npm run build` followed by `npm run check:dist`. The asset check verifies offline coverage and a 500,000-byte limit per JavaScript file in `dist/assets`, including module workers. [Chunk groups](../scripts/build-chunks.ts) keep feature data and editor code behind their lazy imports. [Engine splitting](../scripts/bundle-modules.ts) handles prebundled ESM dependencies. After changing these dependencies, exercise Word editing, PDF import and offline recovery against the built preview.

### Assistant requests

The four assistant routes leave optional output limits to the provider. Anthropic Messages requires `max_tokens`. The Worker uses the model catalogue value, looks up the model when needed and falls back to 8192 only if neither supplies a value. The client stops a request after five minutes without data. Active streams have no overall time limit. Individual buffered responses, events and tool arguments still have memory guards. A provider length stop requires a manual retry.

Run `node tests/assistant-worker.mjs` from the project root. The [local Worker test](../tests/assistant-worker.mjs) intercepts every upstream request. It covers the four AI routes with JSON and streamed replies, split Unicode, provider errors, tool fallback and concurrent requests. It requires no keys or running preview. Use the browser suites for document, tree, companion and grading behaviour.

[Request ownership](../src/app/api/request.ts) and [validation](../src/app/api/turn.ts) follow the cancellation and repair patterns in Vercel’s [chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) and [tool parser](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). A cancelled or superseded request cannot finish a later turn. A validation failure can trigger one correction. A transport interruption ends the turn.

The [shared decoder](../src/shared/providerStream.ts) checks completion before returning an action. For upstream protocol changes, compare [OpenAI choice handling](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), [Anthropic content blocks](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) and [eventsource-parser line handling](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). The editor still checks the target and revision before saving.

### Today’s companion

Use `node scripts/growth-resources.mjs --check` to compare the [format and examples](growth.md) with the runtime schema and built-in drawings. To update them, run `node scripts/growth-resources.mjs --overview`. This also renders 40 designs at four growth points to `output/playwright/growth/overview.html` and three PNG sheets, with two importable ZIP examples and a sample production prompt. It uses isolated Chrome and synthetic data.

For targeted checks, run `npx vitest run tests/growth*.test.ts` and `npm run test:e2e -- tests/browser/growth`. The offline suite exercises artwork and image recovery. Use a local model stub for creation, cancellation and retry tests. Inspect the profile archive and sync round trips separately from the portable work format.

### Repeatable update matrix

Record the real inputs of both builds, each from a separate checkout with its own lockfile. Use the candidate's [matrix runner](../tests/sw-update-matrix.mjs) if an older checkout lacks it.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

Supply a separate retained-tab predecessor only when the earlier build shares all four lazy chunks (Dictionary, TreeDiagram, IpaChart and GrammarLookup) with the candidate. Same-build waiting workers alone cannot demonstrate cross-version recovery.

## Local Word conversion

The optional macOS adapter runs converters with network access disabled by `sandbox-exec`. Put `pandoc` on `PATH`, plus `soffice` for DOC input or DOC/PDF output and `pdftotext` for PDF input. Scanned PDFs need a text layer. Use distinct formats and a new destination. Input and output must each fit within 24 MiB. [Browser format support](writing.md#storage-and-exchange)

```sh
node scripts/writing-convert.mjs source.doc converted.html
node scripts/writing-convert.mjs draft.docx exported.doc
node scripts/writing-convert.mjs draft.md exported.docx
node scripts/writing-convert.mjs source.pdf extracted.md
```

For browser DOC export through LibreOffice, put `soffice` on `PATH` and stop the regular preview. Start these commands in separate terminals. Use a synthetic profile when validating the adapter.

```sh
npx wrangler dev --env local --local --ip 127.0.0.1 --port 8789
node scripts/writing-doc-preview.mjs
```

## Maintenance

Regenerate the tree lexicon with `npm run tree:lexicon`. Check a changed extraction with `scripts/build-dictionary.py --clause-frames <source-zip> --check`. Ambiguous attachments and unresolved categories need contextual review. [Model rebuild](../scripts/tree-neural/README.md) · [Resource packages](../community-content.md#reference-resources)

[Source recovery](project-backups.md) · [Profile backups](../README.md#readme-backup) · [Identity setup](../worker/identity-setup.md) · [Release and recovery](release-runbook.md)
