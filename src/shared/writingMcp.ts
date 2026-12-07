import { z } from 'zod';

import { portableMcpConfig } from './writing';

export const writingMcpEndpoint = portableMcpConfig.shape.url;
const methods = ['initialize', 'notifications/initialized', 'tools/list', 'resources/list', 'prompts/list', 'tools/call', 'resources/read', 'prompts/get'] as const;
export const mcpProtocol = z.enum(['2025-11-25', '2025-06-18', '2025-03-26']);
export const writingMcpRequest = z.object({
  endpoint: writingMcpEndpoint, token: z.string().regex(/^[!-~]{0,4096}$/), session: z.string().regex(/^[!-~]{1,256}$/).optional(),
  protocol: mcpProtocol, message: z.object({
    jsonrpc: z.literal('2.0'), id: z.number().int().positive().optional(), method: z.enum(methods),
    params: z.record(z.string(), z.unknown()).optional(),
  }).strict().refine(message => (message.method === 'notifications/initialized') === (message.id === undefined)),
}).strict();
export type WritingMcpMethod = typeof methods[number];
