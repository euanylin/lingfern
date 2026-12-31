# Local development

## Local preview

Follow the [setup commands](../README.md#readme-development) for a built [Today](http://127.0.0.1:8787/today). Use Node.js from [`.nvmrc`](../.nvmrc) and run the commands at the repository root. Use synthetic profiles.

For live editing, run `npm run dev` in a second terminal. Vite forwards API, MCP and OAuth requests to the Worker at `127.0.0.1:8787`. Local profiles are separate for each port. If configured, GitHub sign-in returns to port 8787.

For AI requests and agent pairing, open the app on `127.0.0.1` at port 8787 or 5173. When running Playwright, reserve 5173 for test fixtures and use `npm run dev -- --port 5197 --strictPort` for UI previews only.

In the default local preview, a request to `/api/session` returns HTTP 503 with `AUTH_NOT_CONFIGURED`. [Worker checks](../scripts/check-worker.mjs) verify this response. Local profiles, Today and About still work. Use `npm run test:mcp` for the isolated client and pairing flows.

## Checks

```sh
npm run check -- --plan
npm run check
npm run check -- --full --browser
```

[Selection](../scripts/local-check.mjs) uses uncommitted paths. Use `--full` to include committed work, `--browser` for interaction coverage and `--serial` to limit Vitest and Playwright to one worker each. Node’s built-in test runner keeps its own concurrency settings. The full local check runs lint, portable tests, source export validation, the build, asset checks, a deployment dry run and an isolated Worker. It does not publish the build.

The Wikiquote and dictionary preparation tests use the Python standard library. If `python3` is unavailable, the test runner marks those two checks as skipped.

| Separate checks | When to use |
| --- | --- |
| `npm run check:repo` | Check documentation links, commands and labels. This can run before `npm ci`. |
| `npm run check:workflow` | Test changes to backups, checks and releases after installing dependencies with `npm ci`. |
| `npm run test:source-evidence` | Source preparation with retained originals outside the public checkout |
| `npm run test:worker -- --isolated` | Start a temporary local Worker using the built site, check the public and private routes and verify the resource ZIPs without using the preview port. |
| `npm run test:worker` · `npm run test:first-screen` | Check the running preview on 8787 against `dist` and measure Today in fresh Chrome contexts for all 14 locales. |
| `npm run test:sync` · `npm run test:mcp` | Exercise the local Worker, temporary D1 databases and simulated providers. Add `-- --check-share-expiry` to the MCP test to check expiration. |
| `npm run worker:types -- --check` | After Worker configuration or Wrangler changes |
| `npm run test:e2e -- tests/browser/writing` | Test Writing using the built preview on port 8787 and the test data server on port 5173. |
| `npm run test:offline` · `npm run test:update` | Offline fixtures and update recovery. To compare an earlier build use `node tests/sw-update.mjs --previous-dist=/path/to/previous/dist` |

The complete local browser suite needs Chrome and the Playwright WebKit engine. Install the latter with `npx playwright install webkit`. Build before running `npm run test:e2e`. The suite can reuse a running preview on 8787 and a **test-fixtures** server on 5173. A regular Vite server on 5173 serves different data. Keep the build stable during tests. Run `npm run test:offline` separately with port 8788 free. Each checkout keeps its browser and offline test data in `output/test-fixtures`.

Use `node tests/sw-update.mjs --assistant-recovery --previous-dist=/path/to/previous/dist` with a distinct preceding build that includes shared model and MCP settings. This activates a real service worker update in a disposable browser profile, checks the encrypted key, global and reading model choices and MCP endpoint offline, then tests the recovered key against a synthetic response.

### Production bundles

Run `npm run build` followed by `npm run check:dist`. The [asset check](../scripts/check-dist.mjs) verifies the service worker and public files. The default JavaScript limit is 500,000 bytes per file in `dist/assets`, including module workers. The diagram layout, parser and Graphviz chunks have separate limits of 600,000, 680,000 and 850,000 bytes respectively. [Chunk groups](../scripts/build-chunks.ts) keep feature data and editor code behind their lazy imports. [Engine splitting](../scripts/bundle-modules.ts) handles prebundled ESM dependencies. After changing these dependencies, exercise Word editing, PDF import and offline recovery against the built preview.

If a download package update stops, keep `content/resource-packs.json.retiring.tmp` and rerun `npm run packs:build` with the same inputs. If an unlisted ZIP is in the way, check where it came from before moving it.

### Guides and About

The [English guide](../README.md) and the 13 translated guides under `docs/README.*.md` share anchors and public destinations. The Simplified Chinese guide uses `zh-CN` in its filename and `zh-Hans` in the [interface strings](../src/locales/zh-Hans/messages.json). Match control names to each locale. Run `npm run check:repo` to check the links, commands and labels.

[About](../src/app/About.tsx) displays the same [English copy](../src/app/aboutCopy.ts) in every locale. The back link and [metadata](../src/shared/seo.ts) follow the interface language. Check the [credits catalogue](../content/about-credits.json) and the source notices together. A change to About, its credits, a served notice or a locale’s `seo.json` affects the built site. After building, run `npx vitest run tests/aboutCredits.test.ts tests/seo.test.ts` and `npm run test:e2e -- tests/browser/about`. Include the [offline checks](../tests/offline/about.spec.ts) for local licence links.

The [indirect package index](../content/about-packages.json) comes from the browser build’s source maps and the module inputs that contribute code to the service worker and server. Run `node scripts/about-packages.mjs` after a build to compare the index. When dependencies change, run `node scripts/about-packages.mjs --write`, review the diff and rebuild. The [audit script](../scripts/about-packages.mjs) retains separate notices for bundled copies of the same package. Review embedded WebAssembly, fonts, data and icons separately using the component notices.

### Documentation site

The public list lives in `docs/site/catalogue.json`. Add tutorials as Markdown in every `docs/site/<locale>` directory. Supply `title` and `description` in the front matter. Keep a stable slug and matching heading IDs such as `{#check}` in all languages. Use synthetic examples for screenshots in `public/docs-media`. Keep private records, historical notes and restricted sources out of the list.

For a reference, edit the original and its translations together. Check the links, code and examples before updating the source file’s SHA-256 `digest` and the `updated` date. Run `npm run build` and `npm run test:worker -- --isolated`. Check `/docs` with browser and manual language selection. Verify that an article still opens without JavaScript and that its section links work after a reload.

For a model pack, keep the bundled notice as `source` and omit `original`. Each language, including English, has a separate reading edition. Editing the notice would change the pack’s digest.

### Assistant requests

Writing, structure trees, companion creation and practice grading share the [model picker](../src/app/api/AssistantModels.tsx). For API models, the four assistant routes leave optional output limits to the provider. Anthropic Messages requires `max_tokens`. The Worker uses the model catalogue value, looks up the model when needed and falls back to 8192 only if neither supplies a value. The client stops a request after five minutes without data. Active streams have no overall time limit. Individual buffered responses, events and tool arguments still have memory guards. A provider length stop requires a manual retry.

Run `node tests/assistant-worker.mjs` from the project root. The [local Worker test](../tests/assistant-worker.mjs) intercepts every upstream request. It covers the four AI routes, including Responses, plus an SDK tool server, exact allowlisting, JSON and streamed replies, split Unicode, provider errors, tool fallback and concurrent requests. It requires no keys or running preview. Use the browser suites for document, tree, companion and grading behaviour.

[Website pairing](../worker/agentPairs.ts) and [OAuth clients](mcp-clients.md#use-a-native-mcp-connector) share the [task queue implementation](../worker/agents.ts) with separate tables and authorization. A one-use code establishes only a task recipient. Browser access requires the same-origin HttpOnly cookie and the per-tab, per-profile group. The Worker hashes the invitation, client bearer and browser proof before storage. Pending task bodies and replies use AES-GCM with the recipient, job and direction bound as additional data. Each queue accepts one unexpired job. A claim changes its state atomically. A [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) commits the queue state and encrypted parts together. Acknowledgement clears its encrypted chunks. [Deployment prerequisites](../worker/identity-setup.md#writing-mcp-connections)

Run `npm run test:mcp` with a built site to exercise OAuth, website pairing, option validation, reply delivery and cancellation. The [isolated browser test](../tests/agent-pairs.mjs) intercepts all requests to the public origin and executes the trusted [setup code](lingfern-agent.en.md) with a simulated agent. The [CLI adapter test](../tests/browser/agent-pairing.spec.ts) uses Python 3 with synthetic executables on a private PATH. Neither proves access to an external model. The [Codex app server](https://developers.openai.com/codex/app-server) supplies metadata. Generation uses [Codex exec](https://developers.openai.com/codex/cli/reference) or [Claude Code print mode](https://code.claude.com/docs/en/cli-reference) only when the corresponding agent runs the optional helper. Keep task and image data out of process arguments.

[Request ownership](../src/app/api/request.ts) and [validation](../src/app/api/turn.ts) follow the cancellation and repair patterns in Vercel’s [chat](https://github.com/vercel/ai/blob/main/packages/ai/src/ui/chat.ts) and [tool parser](https://github.com/vercel/ai/blob/main/packages/ai/src/generate-text/parse-tool-call.ts). A cancelled or superseded request cannot finish a later turn. A validation failure can trigger one correction. A transport interruption ends the turn.

The [shared decoder](../src/shared/providerStream.ts) checks completion before returning an action. For upstream protocol changes, compare [OpenAI choice handling](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts), [Anthropic content blocks](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/src/lib/MessageStream.ts) and [eventsource-parser line handling](https://github.com/rexxars/eventsource-parser/blob/main/src/parse.ts). The editor still checks the target and revision before saving.

Catalogue discovery follows [Claude pagination](https://platform.claude.com/docs/en/api/models/list) and [Gemini page tokens](https://github.com/googleapis/googleapis/blob/master/google/ai/generativelanguage/v1beta/model_service.proto) on the original provider URL. Custom gateways can supply a list, `data` or `models`. Discovery never follows a server-supplied URL.

The [outbound proxy](../worker/externalMcp.ts) implements a bounded subset of [Streamable HTTP](https://modelcontextprotocol.io/specification/latest/basic/transports/streamable-http). It probes modern discovery separately from [legacy initialization and session management](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). The browser uses no persistent server token. The [official SDK](https://github.com/modelcontextprotocol/typescript-sdk) handles incoming MCP traffic and supplies the test server. Its [browser validator](https://github.com/cfworker/cfworker/tree/main/packages/json-schema) checks inputs and structured outputs in a time-limited Web Worker. Unknown dialects and unresolved references block execution or result sharing. `tests/mcp-transport.test.ts` covers the adapter and `tests/browser/assistant-runtime.spec.ts` exercises the built UI with a local SDK server and a synthetic model.

The [planner](../src/app/api/toolLoop.ts) has a per-turn registry. Chat Completions, Messages, Responses and Gemini replay eligible native tool results by call ID. Text plans and omitted provider IDs use a separate pass with approved evidence. For reasoning protocols that need private state the adapter makes a fresh pass with reviewed evidence. The Responses adapter requests no storage and reads the completed output snapshot. The [planner tests](../tests/provider-runtime.test.ts) cover split arguments, invalid recipients, duplicate calls, cancellation and interrupted reads. A page action stays separate from planning and passes through its own validation and revision checks.

### Today’s companion

Use `node scripts/growth-resources.mjs --check` to compare the [format and examples](growth.md) with the runtime schema and built-in drawings. To update them, run `node scripts/growth-resources.mjs --overview`. This also renders 40 designs at four growth points to `output/playwright/growth/overview.html` and three PNG sheets, with two importable ZIP examples and a sample production prompt. It uses isolated Chrome and synthetic data.

For targeted checks, run `npx vitest run tests/growth*.test.ts` and `npm run test:e2e -- tests/browser/growth`. The offline suite exercises artwork and image recovery. Use a local model stub for creation, cancellation and retry tests. Inspect the profile archive and sync round trips separately from the portable work format.

### Repeatable update matrix

Record the real inputs of both builds, each from a separate checkout with its own lockfile. Use the candidate's [matrix runner](../tests/sw-update-matrix.mjs) if an older checkout lacks it.

```bash
node tests/sw-update-matrix.mjs --record /absolute/dist COMMIT_SHA NODE_VERSION LOCKFILE_SHA256 'npm run build'
LINGFERN_SW_TEST_DIST=/absolute/candidate/dist node tests/sw-update-matrix.mjs /absolute/previous/dist /absolute/previous-retained/dist
```

If the previous build shares all four lazy chunks (Dictionary, TreeDiagram, IpaChart and GrammarLookup) with the candidate, record another earlier build with at least one different chunk. Supply its path as the second argument for the retained-tab test. Otherwise omit that argument. A waiting worker from the same build cannot demonstrate recovery across builds.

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

Open `http://127.0.0.1:8787` to test DOC export. If the generated DOCX exceeds 4,000,000 bytes, Lingfern uses its built-in converter.

## Maintenance

For new dependencies, update [About credits](../content/about-credits.json), run `npm run notices` and check `npx vitest run tests/aboutCredits.test.ts`. Verify source links and offline licence copies in the built site. Document any adapted assets as well as installed packages.

[Tree language detection](../src/shared/tree-language.ts) uses the extra-small ELD model locally. Check `npx vitest run tests/tree-language.test.ts tests/tree-analyzers.test.ts` when changing detection or [analyser selection](tree-analyzers.md).

`npm run dictionary:index` generates the dictionary suggestions, inflections and part-of-speech indexes. `npm run dictionary:check` verifies them without writing files.

Regenerate the tree lexicon with `npm run tree:lexicon`. Check a changed extraction with `python3 scripts/build-dictionary.py --clause-frames release.zip --check`. Ambiguous attachments and unresolved categories need contextual review. [Model rebuild](../scripts/tree-neural/README.md) · [Resource packages](../community-content.md#reference-resources)

[Source recovery](project-backups.md) · [Profile backups](../README.md#readme-backup) · [Identity setup](../worker/identity-setup.md) · [Release and recovery](release-runbook.md)
