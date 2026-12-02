# Connecting MCP clients

## Connect and share

Add `https://lingfern.com/mcp` to the client's **Streamable HTTP** server settings. Complete OAuth with the GitHub identity you use on Lingfern. Connection consent grants access to the approved tools. Each snapshot requires a separate share.

1. Open a completed practice response and expand **Ask AI**. Select and preview the material, answer and feedback to include.
2. Expand **Make available to a connected assistant**, choose **Load authorised clients**, select the **Recipient client**, approve the displayed content and select **Confirm upload**.
3. In **Settings → MCP → Sharing and client permissions**, refresh the list to inspect or revoke shares and connections. A snapshot expires 24 hours after upload or when the connection expires, whichever comes first.

A direct browser visit may show HTTP 401. MCP clients use the endpoint's `WWW-Authenticate` discovery challenge to start OAuth. Repository sync is configured separately.

## Client families

Follow the provider's setup guide for your client, version, plan and administrator policy. See the verification section below for the Lingfern test scope.

| Client | Connection path | Official reference |
|---|---|---|
| ChatGPT | Add the endpoint as a custom MCP server where your workspace permits it. Choose OAuth and complete sign-in. | [ChatGPT custom MCP setup](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Run `codex mcp add lingfern --url https://lingfern.com/mcp`. If sign-in is still pending, run `codex mcp login lingfern`. | [Codex MCP settings](https://developers.openai.com/codex/mcp) |
| Claude / Claude Code | Add a remote HTTP MCP server and complete its OAuth sign-in. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE / CLI / Cloud Agents | Add an HTTP server by URL. Use each person's OAuth connection; do not share a personal bearer token across a team. | [Cursor MCP](https://cursor.com/docs/mcp), [Cloud Agent capabilities](https://cursor.com/docs/cloud-agent/capabilities) |
| VS Code Copilot | Add an HTTP MCP server through the MCP Servers customization screen or the applicable configuration file; authenticate when prompted. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Use `httpUrl` for Streamable HTTP and dynamic OAuth discovery. If configuring scopes explicitly, use `mcp:read` and `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Select the version's remote Streamable HTTP transport. OAuth support must be available in that installed version; an SSE-only configuration is a different transport. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Add a custom **Remote HTTPS** MCP connector. Use per-person OAuth, including in a team bot; connecting a bot does not grant other people access to a learner's shares. | [Grok connectors](https://docs.x.ai/grok/connectors), [Team Bots](https://docs.x.ai/grok-bot/team-bots) |
| Grok Build | Add a remote HTTP MCP server and complete the browser OAuth flow. | [Grok Build MCP](https://docs.x.ai/build/features/mcp-servers) |
| Grok / xAI Responses API and other hosted agent SDKs | Supply the MCP URL and a current token obtained by the application's own OAuth client. Keep token acquisition, refresh and storage in that application, outside model prompts. | [xAI remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Other MCP agents, including editor extensions and bots | Use the same endpoint if the client supports remote Streamable HTTP plus OAuth discovery/DCR or CIMD. A stdio-only or deprecated two-endpoint SSE client needs a supported client/transport upgrade. | [MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) |

No tunnel, sign-in proxy, shared API key or GitHub token is needed. Never put website cookies, upstream GitHub credentials or a bearer token in a prompt, repository, screenshot or command argument. A hosted agent may require its own model/API subscription; Lingfern's local checks do not make paid provider calls.

## Permissions and tools

| Scope | Access |
|---|---|
| `mcp:read` | MCP protocol access, required for all connections |
| `contexts:read` | Learning snapshots explicitly shared with this connection |
| `materials:read` | Public teaching catalogue summaries |
| `offline_access` | Optional refresh access, with a connection lifetime of up to 30 days |

Discovery suggests `mcp:read contexts:read`. If a client omits the scope, consent offers those two scopes. Users can decline context access. Connections last up to one hour without refresh access. Every read checks the approved scopes, expiry and revocation.

`search(query)` searches the **titles** of up to 20 unexpired shares for that connection. `fetch(id)` reads one authorized snapshot. Their URLs open authenticated sharing settings.

The endpoint returns structured JSON and matching JSON text. `list_shared_contexts` and `read_shared_context` use the same share boundary. `search_materials` uses the separate material scope. `get_practice_template` currently returns `NO_REVIEWED_TEMPLATE` for an authorized request.

## Protocol compatibility and verification boundary

The existing SDK serves stateless legacy initialization and modern per-request discovery. The local regression matrix covers 2024-11-05, 2025-03-26, 2025-06-18 and 2025-11-25 initialization, and 2026-07-28 `server/discover`. GET/DELETE session operations return 405 by design; clients should use POST exchanges, not require a persistent session or deprecated SSE endpoint.

OAuth discovery, PKCE, registered HTTPS/loopback/native callbacks, missing-scope consent, refresh and revocation are checked using isolated local Worker/KV/D1 and synthetic identities. CIMD uses the existing Provider's strictly-public fetch guard; local/private client-document URLs are rejected. It is not an arbitrary URL proxy. Browser-origin checks remain in force, including rejection of opaque `null` origins. Native clients can omit Origin and still must provide their verified bearer token.

The client table links setup instructions. The [release runbook](release-runbook.md#acceptance-boundaries) records the specific provider and release checks completed for Lingfern.
