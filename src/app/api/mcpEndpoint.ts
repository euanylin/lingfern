// Both clients must reach the issuing Worker through Vite's proxy or the built page's origin.
export function mcpEndpoint() {
  return new URL('/mcp', __LINGFERN_DEV_WORKER__ || location.origin);
}
