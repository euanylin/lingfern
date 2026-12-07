import { z } from 'zod';
import { mcpProtocol, writingMcpEndpoint, writingMcpRequest, type WritingMcpMethod } from '../../shared/writingMcp';

export function readMcpEndpoint(config: string) {
  const value = z.object({ url: writingMcpEndpoint.optional(), mcpServers: z.record(z.string(), z.object({ url: writingMcpEndpoint.optional() })).optional() }).parse(JSON.parse(config));
  const endpoints = [...new Set([value.url, ...Object.values(value.mcpServers ?? {}).map(item => item.url)].filter((url): url is string => !!url))];
  if (endpoints.length !== 1) throw new Error('MCP_CONFIG');
  return endpoints[0];
}

export async function connectWritingMcp(endpoint: string, token: string, signal: AbortSignal) {
  let session: string | undefined, protocol: z.infer<typeof mcpProtocol> = '2025-11-25', id = 0;
  async function call(method: WritingMcpMethod, params?: Record<string, unknown>, requestSignal = signal) {
    const message = { jsonrpc: '2.0', method, ...(method === 'notifications/initialized' ? {} : { id: ++id }), params };
    const input = writingMcpRequest.parse({ endpoint, token, session, protocol, message });
    const response = await fetch('/api/writing/mcp', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: requestSignal });
    if (!response.ok) throw new Error('MCP_REQUEST');
    const result = z.object({ session: z.string().nullable(), message: z.object({ error: z.unknown().optional(), result: z.any().optional() }).nullable() }).parse(await response.json());
    session = typeof result.session === 'string' ? result.session : session;
    if (result.message?.error) throw new Error('MCP_RESPONSE');
    return result.message?.result;
  }
  const hello = await call('initialize', { protocolVersion: protocol, capabilities: {}, clientInfo: { name: 'Lingfern Writing', version: '1.0.0' } });
  protocol = z.object({ protocolVersion: mcpProtocol }).parse(hello).protocolVersion;
  await call('notifications/initialized');
  return { call };
}
