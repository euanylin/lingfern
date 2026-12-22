// The invitation and the MCP client must reach the Worker that issued the
// ticket. Vite proxies to that Worker. Built pages use their own origin.
export function mcpEndpoint() {
  return new URL('/mcp', __LINGFERN_DEV_WORKER__ || location.origin);
}
