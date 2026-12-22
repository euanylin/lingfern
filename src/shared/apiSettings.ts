import { z } from 'zod';
import { effortLevel, writingModelIdentity, writingModelList } from './writingAi';

export const agentNames = {codex:'Codex',claude_code:'Claude Code',external:'MCP'} as const;
export type AgentName = keyof typeof agentNames;
export const agentModelId = z.string().max(100).regex(/^[a-zA-Z0-9][a-zA-Z0-9_.:-]*(?:\/[a-zA-Z0-9][a-zA-Z0-9_.:-]*)*(?:\[1m\])?$/);
export function agentLabel(id?:string) {
  if (!id?.startsWith('mcp/')) return;
  const [,name,...parts]=id.split('/');
  if (name!=='codex' && name!=='claude_code' && name!=='external') return;
  if (!parts.length) return agentNames[name];
  const model=parts.join('/');
  if (agentModelId.safeParse(model).success) return model+' · '+agentNames[name];
}

export const apiFeatures = ['writing', 'reading', 'listening'] as const;
export type ApiFeature = typeof apiFeatures[number];
export const apiSettingsSchema = z.object({
  profileId: z.string().min(1), models: writingModelList,
  writingEffort: z.object({ modelId: z.string(), level: effortLevel }).optional(),
  defaultModel: z.string().optional(), choices: z.partialRecord(z.enum(apiFeatures), z.string()),
});
export type ApiSettings = z.infer<typeof apiSettingsSchema>;

type ModelAssignments = Pick<ApiSettings, 'defaultModel' | 'choices'>;
export const hasAgentAssignment = (value?: ModelAssignments) =>
  !!value && [value.defaultModel, ...Object.values(value.choices)].some(id => !!agentLabel(id));

export function cleanApiSettings(value: ApiSettings): ApiSettings {
  const ids = new Set(value.models.map(writingModelIdentity));
  const known = (id:string) => ids.has(id) || !!agentLabel(id);
  const defaultModel = value.defaultModel && known(value.defaultModel) ? value.defaultModel : undefined;
  const next = { ...value, defaultModel, choices: Object.fromEntries(Object.entries(value.choices).filter(([, id]) => known(id))) };
  const effort = next.writingEffort;
  if (effort && (effort.modelId !== effectiveApiModel(next, 'writing') ||
    (!agentLabel(effort.modelId) && !next.models.some(model => writingModelIdentity(model) === effort.modelId && model.effort?.levels.includes(effort.level))))) {
    delete next.writingEffort;
  }
  return next;
}

export const effectiveApiModel = (value: ModelAssignments | undefined, feature: ApiFeature) =>
  value?.choices[feature] ?? value?.defaultModel;
