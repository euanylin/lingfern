import { z } from 'zod';
import { agentModelId } from './apiSettings';
import { effortLevel, effortOptions } from './writingAi';

export const agentName=z.enum(['codex','claude_code','external']);
export const agentCatalogue=z.array(z.strictObject({
  agent:agentName, model:agentModelId, effort:effortOptions.optional(), fast:z.literal(true).optional(),
})).min(1).max(200).refine(rows=>new Set(rows.map(row=>row.agent+'/'+row.model)).size===rows.length);
export const agentChannel=z.object({
  id:z.uuid(), name:z.string().max(120), models:agentCatalogue, paired:z.literal(true).optional(),
});
export type AgentChannel=z.infer<typeof agentChannel>;
export const agentOptions=z.strictObject({
  agent:agentName, model:agentModelId, effort:effortLevel.optional(), fast:z.literal(true).optional(),
});
export const agentRequestBytes = 6_000_000;
export const agentTask=agentOptions.extend({
  prompt:z.string().min(1).max(2_000_000),
  images:z.array(z.strictObject({mime:z.enum(['image/png','image/jpeg','image/webp']),data:z.base64().min(4).max(4_000_000)})).max(5),
});
export const agentResult=agentOptions.extend({job:z.uuid(),text:z.string().max(1_000_000)});
