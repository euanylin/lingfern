# Identity, sync and MCP configuration

Reuse the existing production GitHub App and Worker bindings for `https://lingfern.com`. [`wrangler.jsonc`](../wrangler.jsonc) lists the bindings and public App identifiers. [Release and recovery](../docs/release-runbook.md) defines authorization and [real-provider checks](../docs/release-runbook.md#acceptance-boundaries). Record the outcome separately for each deployment.

## Local development

Local learning needs no remote credentials.

For a preview that uses local identity state, apply the current migrations to the emulated database:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Start the [local preview or development servers](../docs/development.md#local-preview). Use a disposable browser profile for API tests and keep the same frontend origin when checking its saved data.

Real local sign-in needs a separately authorized development GitHub App. Its callback is `http://127.0.0.1:8787/api/auth/callback`, with installation return `/api/auth/setup`. For an authorized real-provider check, select a dedicated private repository with Metadata read, Contents read/write and token expiry. Keep email, administration, workflow, repository creation and deletion permissions out of the App.

Put authorized development variable values in ignored `.dev.vars.local`. Keep server values out of Git, chat, `VITE_*`, screenshots and backups.

| Variable/binding | Purpose |
|---|---|
| `GITHUB_CLIENT_ID` | Public App client identifier |
| `GITHUB_CLIENT_SECRET` | Server-side code/token operations |
| `GITHUB_WEBHOOK_SECRET` | Signed raw-body webhook verification |
| `TOKEN_ENCRYPTION_KEY` | Stable 32 random bytes in standard Base64 for GitHub tokens |
| `SHARE_ENCRYPTION_KEY` | A different stable 32-byte Base64 key for temporary shares, agent requests and replies |
| `GITHUB_APP_SLUG` | Optional verified public App slug; otherwise use installation settings |
| `SYNC_ENABLED` | Must be `true` along with required identity bindings/secrets for sync availability |

## Production maintenance

Resource, domain, credential and migration changes require concrete approval. Inspect the affected configuration and retain production IDs. Store secrets on the Worker outside source exports and frontend assets. Secret-entry commands can upload or deploy a Worker version, so follow the approved production procedure.

Token and share keys must remain distinct and stable. Losing the token key makes upstream tokens unreadable; share-key rotation makes existing snapshots and pending agent payloads unreadable. Revoke/expire affected grants under a reviewed rotation/recovery plan. Server-managed encryption is not end-to-end encryption; code rollback does not restore keys or D1 data.

| Endpoint | Purpose |
|---|---|
| `/api/auth/callback` | GitHub authorization callback |
| `/api/auth/setup` | Verified account/installation/repository setup |
| `/api/auth/webhook` | Signed GitHub webhook |
| `/mcp` | Streamable HTTP MCP for shared snapshots, catalogue tools and agent tasks |
| `GET /api/ai/agents?discover=1` | Pairing availability and active clients for this browser and tab. A signed-in session can also discover authorized OAuth clients. |
| `POST /api/ai/agents/pair` | Issue a one-use ticket, redeem it from the intended client or disconnect the paired client |
| `POST /api/ai/agents/pair/{connectionId}` | Send, poll, acknowledge or cancel a paired job with the browser cookie and tab group |
| `POST /api/ai/agents/{connectionId}` | Manage an OAuth client job with the website session and CSRF token |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Provider authorization, resume, token and client registration |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth discovery |

Webhooks require reachable authorized HTTPS and SSL verification. Select the `repository` event; GitHub also supplies `github_app_authorization`, `installation` and `installation_repositories`. Plain localhost cannot receive deliveries; do not add an access tunnel.

## Writing MCP connections

The same connection can serve Writing, structure trees, companion creation and Reading or Listening grading. Website pairing, OAuth access to shared exercises and outbound tool access have separate permissions. See the [client guide](../docs/mcp-clients.md) for the corresponding setup paths.

For [external agent models](../docs/mcp-clients.md#answer-website-tasks), apply the [OAuth agent](migrations/0009_mcp_agents.sql) and [website pairing](migrations/0010_agent_pairs.sql) migrations to the configured `AUTH_DB` before enabling the site. Set the stable `SHARE_ENCRYPTION_KEY` above. Keep `/api/*` and `/mcp` routed through the Worker, preserve same-origin cookies and headers, and bypass caches. The website and the agent connect to the deployed origin. Learners need no local relay. A static-only host cannot run the endpoints.

The website issues one-use invitations through `/api/ai/agents/pair`. There is one MCP URL, `/mcp`. A pairing bearer can use only `agent_next` and `agent_reply`. The Worker matches its reserved prefix and verifies the stored digest and lease, with no fallback to account permissions. OAuth clients use the existing protected resource and scopes, including `mcp:read` and `contexts:read`. Neither route needs an outbound allowlist entry. The local-only preview can create its own isolated pairing tables and a volatile encryption key. Restart the session after restarting that preview. Never enable `LOCAL_AUTH` on a public deployment.

Set `WRITING_MCP_ENDPOINTS` to a comma-separated list of trusted HTTPS endpoint URLs for outbound connections from Writing, structure trees, growth artwork and practice grading. Use the full URL, including the path, exactly as entered in **MCP server → External tools** or the Writing extension. Omit query parameters, fragments, credentials and explicit ports. An empty allowlist disables the outbound adapter. Users enter any bearer token in their own connection controls. [End-user setup](../docs/writing.md#imported-extensions)

For a local test, use `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` with the trusted public service URL substituted. Never pass credentials on the command line. The proxy checks the exact URL and refuses redirects. Keep public-only fetch routing and the same-origin CSP. It cannot reach the learner’s loopback or start a local executable. A stdio service requires a separately administered, authenticated Streamable HTTP bridge. Never expose a general shell, filesystem or open forwarding proxy.

Model and tool requests use separate same-origin routes. Only approved tool requests can carry their server’s short-lived bearer token. The Worker must see the selected provider key to construct upstream authentication. Keep request bodies and authorization headers out of logs, caches and analytics. The agent path uses the authenticated website session, CSRF protection and a separate OAuth grant. It stores encrypted job payloads until cancellation, acknowledgement or expiry cleanup. The two paths do not exchange credentials.

## Verification when these paths change

Use `npm run test:sync` and `npm run test:mcp` with isolated synthetic identities. Record any authorized real-provider evidence separately. [Acceptance boundaries](../docs/release-runbook.md#acceptance-boundaries)

Allow five minutes for the optional accelerated expiry test with `npm run test:mcp -- --check-share-expiry`. [MCP and share lifecycle checks](../tests/mcp-worker.mjs)
