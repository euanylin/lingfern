# Connecting MCP clients

## Connect and share

Add `https://lingfern.com/mcp` to the client's **Streamable HTTP** server settings. Complete OAuth with the GitHub identity you use on Lingfern. Connection consent grants access to the approved tools. Each snapshot requires a separate share.

1. Open a completed practice response and expand **Ask AI**. Select and preview the material, answer and feedback to include.
2. Expand **Make available to a connected assistant**, choose **Load authorised clients**, select the **Recipient client**, approve the displayed content and select **Confirm upload**.
3. In **Settings → MCP → Sharing and client permissions**, refresh the list to inspect or revoke shares and connections. A snapshot expires 24 hours after upload or when the connection expires, whichever comes first.

A direct browser visit may show HTTP 401. MCP clients use the endpoint's `WWW-Authenticate` discovery challenge to start OAuth. Configure repository sync separately. To let the Writing Assistant call another MCP server, use the [Writing extension settings](writing.md#imported-extensions).

## Client families

Follow the provider's setup guide for your client, version, plan and administrator policy. See [protocol compatibility](#protocol-compatibility) for the scope of local tests.

| Client | Connection path | Official reference |
|---|---|---|
| ChatGPT | Add the endpoint as a custom MCP server where your workspace permits it. Choose OAuth and complete sign-in. | [ChatGPT custom MCP setup](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) |
| Codex CLI | Run `codex mcp add lingfern --url https://lingfern.com/mcp`. If sign-in is still pending, run `codex mcp login lingfern`. | [Codex MCP settings](https://developers.openai.com/codex/mcp) |
| Claude / Claude Code | Add a remote HTTP MCP server and complete its OAuth sign-in. | [Claude Code MCP](https://code.claude.com/docs/en/mcp) |
| Cursor IDE / CLI / Cloud Agents | Add an HTTP server by URL. Use each person's OAuth connection; do not share a personal bearer token across a team. | [Cursor MCP](https://cursor.com/docs/mcp), [Cloud Agent capabilities](https://cursor.com/docs/cloud-agent/capabilities) |
| VS Code Copilot | Add an HTTP MCP server through the MCP Servers customization screen or the applicable configuration file; authenticate when prompted. | [VS Code MCP](https://code.visualstudio.com/docs/agent-customization/mcp-servers) |
| Gemini CLI | Use `httpUrl` for Streamable HTTP and dynamic OAuth discovery. If configuring scopes explicitly, use `mcp:read` and `contexts:read`. | [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/) |
| Cherry Studio | Select the version's remote Streamable HTTP transport. OAuth support must be available in that installed version; an SSE-only configuration is a different transport. | [Cherry Studio MCP](https://www.cherryai.com.cn/docs/zh-cn/advanced-basic/extensions/mcp/) |
| Grok / Grok Bot / Team Bots | Add a custom remote HTTPS MCP connector where the applicable product and team policy allow it. Complete OAuth for your own account. A team's connector policy does not grant access to another learner's shares. | [Grok connectors](https://docs.grok.com/grok/connectors), [Grok Bot MCP](https://docs.grok.com/grok-bot/mcp), [Team Bots](https://docs.grok.com/grok-bot/team-bots) |
| Grok Build | Add a remote HTTP MCP server and complete the browser OAuth flow. | [Grok Build MCP](https://docs.grok.com/build/features/mcp-servers) |
| Grok / xAI Responses API and other hosted agent SDKs | Supply the MCP URL and a current token obtained by the application's own OAuth client. Keep token acquisition, refresh and storage in that application, outside model prompts. | [xAI remote MCP](https://docs.x.ai/developers/tools/remote-mcp) |
| Other MCP agents, including editor extensions and bots | Use the same endpoint if the client supports remote Streamable HTTP plus OAuth discovery/DCR or CIMD. A stdio-only or deprecated two-endpoint SSE client needs a supported client/transport upgrade. | [MCP authorization](https://modelcontextprotocol.io/specification/latest/basic/authorization) |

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

The endpoint returns structured JSON and matching JSON text. `list_shared_contexts` and `read_shared_context` use the same share boundary. `search_materials` uses the separate material scope. `get_practice_template` returns `NO_REVIEWED_TEMPLATE` when there is no reviewed template to deliver.

## Protocol compatibility

Use POST for Streamable HTTP exchanges. Lingfern supports stateless initialization and per-request discovery. Session GET and DELETE return 405. Clients that require persistent sessions or the separate SSE endpoint cannot connect directly.

The Worker verifies registered HTTPS, loopback and native callbacks. OAuth discovery, PKCE, scope consent, refresh and revocation can be exercised with synthetic identities using `npm run test:mcp`. Client metadata URLs must resolve to public endpoints. Browser requests require a permitted Origin. Native clients can omit Origin and must provide a valid bearer token.

Verify a client’s consent, share discovery and revocation flows with a synthetic profile. [Release acceptance](release-runbook.md#acceptance-boundaries)
