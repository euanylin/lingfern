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
| `SHARE_ENCRYPTION_KEY` | A different stable 32-byte Base64 key for temporary shares |
| `GITHUB_APP_SLUG` | Optional verified public App slug; otherwise use installation settings |
| `SYNC_ENABLED` | Must be `true` along with required identity bindings/secrets for sync availability |

## Production maintenance

Resource, domain, credential and migration changes require concrete approval. Inspect the affected configuration and retain production IDs. Store secrets on the Worker outside source exports and frontend assets. Secret-entry commands can upload or deploy a Worker version, so follow the approved production procedure.

Token and share keys must remain distinct and stable. Losing the token key makes upstream tokens unreadable; share-key rotation makes existing snapshots unreadable. Revoke/expire affected grants under a reviewed rotation/recovery plan. Server-managed encryption is not end-to-end encryption; code rollback does not restore keys or D1 data.

| Endpoint | Purpose |
|---|---|
| `/api/auth/callback` | GitHub authorization callback |
| `/api/auth/setup` | Verified account/installation/repository setup |
| `/api/auth/webhook` | Signed GitHub webhook |
| `/mcp` | Streamable HTTP MCP |
| `/oauth/authorize`, `/oauth/resume`, `/oauth/token`, `/oauth/register` | Provider authorization, resume, token and client registration |
| `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource`, `/.well-known/oauth-protected-resource/mcp` | OAuth discovery |

Webhooks require reachable authorized HTTPS and SSL verification. Select the `repository` event; GitHub also supplies `github_app_authorization`, `installation` and `installation_repositories`. Plain localhost cannot receive deliveries; do not add an access tunnel.

## Writing MCP connections

Set `WRITING_MCP_ENDPOINTS` to a comma-separated list of trusted HTTPS endpoint URLs for outbound Writing connections. Use the full URL, including the path, exactly as entered in the Writing extension. Omit query parameters, fragments, credentials and explicit ports. An empty allowlist disables the outbound adapter. Users enter any bearer token in their own connection controls. [End-user setup](../docs/writing.md#imported-extensions)

## Verification when these paths change

Use `npm run test:sync` and `npm run test:mcp` with isolated synthetic identities. Record any authorized real-provider evidence separately. [Acceptance boundaries](../docs/release-runbook.md#acceptance-boundaries)

Allow five minutes for the optional accelerated expiry test with `npm run test:mcp -- --check-share-expiry`. [MCP and share lifecycle checks](../tests/mcp-worker.mjs)
