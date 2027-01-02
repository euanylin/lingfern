# Identity, sync and MCP configuration

Reuse the existing production GitHub App and Worker bindings for `https://lingfern.com`. [`wrangler.jsonc`](../wrangler.jsonc) lists the bindings and public App identifiers. [Release and recovery](../docs/release-runbook.md) defines authorization and [real-provider checks](../docs/release-runbook.md#acceptance-boundaries). Record the outcome separately for each deployment.

## Local development

Local learning needs no remote credentials.

For a preview that uses local identity state, apply the current migrations to the emulated database:

```sh
npx wrangler d1 migrations apply lingfern-identity-local --env local --local
```

Start the [local preview or development servers](../docs/development.md#local-preview). Use a disposable browser profile for API tests and keep the same frontend origin when checking its saved data.

Local sign-in with GitHub requires a separately approved development GitHub App. Set its callback to `http://127.0.0.1:8787/api/auth/callback` and the installation return path to `/api/auth/setup`. For an approved provider check, use a dedicated private repository. Allow read access to Metadata and read/write access to Contents. Enable token expiry. Do not grant email, administration, workflow or repository creation or deletion permissions.

Store approved development values in `.dev.vars.local`, which Git ignores. Keep server credentials out of Git, chat, `VITE_*`, screenshots and backups.

| Variable/binding | Purpose |
|---|---|
| `GITHUB_CLIENT_ID` | Public client ID of the GitHub App |
| `GITHUB_CLIENT_SECRET` | Server-side authorization code exchange and token operations |
| `GITHUB_WEBHOOK_SECRET` | Verify the webhook signature against the raw request body |
| `TOKEN_ENCRYPTION_KEY` | Stable key for GitHub tokens. Encode 32 random bytes in standard Base64 |
| `SHARE_ENCRYPTION_KEY` | Separate stable key for temporary shares, agent requests and replies. Encode 32 random bytes in standard Base64 |
| `GITHUB_APP_SLUG` | Optional verified public App slug. Otherwise use the installation settings |
| `SYNC_ENABLED` | Sync requires `true` and all required identity bindings and secrets |

## Production maintenance

Get explicit approval for resource, domain, credential or migration changes. Check the affected configuration and preserve production IDs. Store secrets on the Worker and exclude them from source exports and frontend assets. Commands that set secrets can upload or deploy the Worker. Follow the approved production procedure.

Keep the two keys distinct and stable. Losing the token key makes stored GitHub tokens unreadable. Replacing the share key makes existing snapshots and pending agent data unreadable. Follow the reviewed recovery plan to revoke affected grants or let them expire. Encryption is managed by the server. It can decrypt the data, so there is no end-to-end protection. Rolling back code restores neither keys nor D1 data.

| Endpoint | Purpose |
|---|---|
| `/api/auth/callback` | GitHub authorization callback |
| `GET /api/auth/setup` | Verify the account and the permissions granted to the installed GitHub App, then return to Settings |
| `POST /api/sync/inspect` | Confirm the selected repository is private and check access, contents and any existing profile marker |
| `POST /api/sync/bind` | After confirmation, recheck the repository, create `profile.json` if missing and save the binding |
| `/api/auth/webhook` | Signed GitHub webhook |
| `/mcp` | Streamable HTTP MCP for shared snapshots, catalogue tools and agent tasks |
| `GET /api/ai/agents?discover=1` | Check pairing availability and active clients for this browser and tab group. Signed-in users can also discover authorized OAuth clients |
| `POST /api/ai/agents/pair` | Issue a one-use ticket, redeem it from the intended client or disconnect a paired client |
| `POST /api/ai/agents/pair/{connectionId}` | Send, poll, acknowledge or cancel a paired task with the browser cookie and tab group |
| `POST /api/ai/agents/{connectionId}` | Manage an OAuth client task with the website session and CSRF token |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Provider authorization, resume, token and client registration |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth discovery |

Use an approved HTTPS endpoint that GitHub can reach and keep SSL verification enabled. Select the `repository` event. GitHub also sends `github_app_authorization`, `installation` and `installation_repositories`. GitHub cannot deliver webhooks directly to localhost. Do not add an access tunnel.

## Writing MCP connections

The same connection can serve Writing, structure trees, companion creation and Reading or Listening grading. Website pairing, OAuth access to shared exercises and outbound tool access have separate permissions. See the [client guide](../docs/mcp-clients.md) for the corresponding setup paths.

For [external agent models](../docs/mcp-clients.md#answer-website-tasks), apply the [OAuth agent](migrations/0009_mcp_agents.sql) and [website pairing](migrations/0010_agent_pairs.sql) migrations to the configured `AUTH_DB` before enabling the site. Set the stable `SHARE_ENCRYPTION_KEY` above. Keep `/api/*` and `/mcp` routed through the Worker, preserve same-origin cookies and headers, and bypass caches. The website and the agent connect to the deployed origin. Learners need no local relay. A static-only host cannot run the endpoints.

The site issues one-use invitations through `/api/ai/agents/pair`. Clients connect at `/mcp`. Pairing tokens grant access only to `agent_next` and `agent_reply`. The Worker checks their reserved prefix, stored digest and lease without falling back to account permissions. OAuth uses the protected resource and scopes `mcp:read` and `contexts:read`. Neither mode needs an outbound allowlist entry. A local-only preview can create isolated pairing tables and a temporary key. Start a new session after restarting the preview. Never enable `LOCAL_AUTH` on a public deployment.

Set `WRITING_MCP_ENDPOINTS` to a comma-separated list of trusted HTTPS endpoint URLs for outbound connections from Writing, structure trees, growth artwork and practice grading. Use the full URL, including the path, exactly as entered in **MCP server → External tools** or the Writing extension. Omit query parameters, fragments, credentials and explicit ports. An empty allowlist disables the outbound adapter. Users enter any bearer token in their own connection controls. [End-user setup](../docs/writing.md#imported-extensions)

To test locally, replace the example URL in `npm run preview -- --var WRITING_MCP_ENDPOINTS:https://tools.example/mcp` with the trusted public service URL. Never pass credentials on the command line. The proxy requires an exact URL match and rejects redirects. Keep fetches limited to public destinations and retain the same-origin CSP. The proxy cannot reach services on the learner’s loopback address or launch a local program. A stdio service needs a separately managed, authenticated Streamable HTTP bridge. Never expose a general shell, filesystem access or an open proxy.

Model requests and tool requests use separate routes on the same origin. The Worker uses the selected provider key to authenticate model requests. Send a short-lived tool token only to its approved server. Keep request bodies and authorization headers out of logs, caches and analytics. Paired jobs use the browser cookie and tab group. OAuth jobs require a signed-in website session, CSRF protection and a separate client grant. Neither path shares credentials. Job data remains encrypted until cancellation, acknowledgement or expiry cleanup.

## Verification when these paths change

Use `npm run test:sync` and `npm run test:mcp` with isolated synthetic identities. Record any authorized real-provider evidence separately. [Acceptance boundaries](../docs/release-runbook.md#acceptance-boundaries)

The optional test `npm run test:mcp -- --check-share-expiry` shortens one synthetic share’s lifetime to five minutes. Allow additional time for setup and the remaining [MCP and share lifecycle checks](../tests/mcp-worker.mjs).
