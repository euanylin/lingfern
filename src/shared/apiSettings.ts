import { z } from 'zod';
import { effortLevel, writingModelIdentity, writingModelList } from './writingAi';

export const apiFeatures = ['writing', 'reading', 'listening'] as const;
export type ApiFeature = typeof apiFeatures[number];
export const apiSettingsSchema = z.object({
  profileId: z.string().min(1), models: writingModelList,
  writingEffort: z.object({ modelId: z.string(), level: effortLevel }).optional(),
  defaultModel: z.string().optional(), choices: z.partialRecord(z.enum(apiFeatures), z.string()),
});
export type ApiSettings = z.infer<typeof apiSettingsSchema>;

export function cleanApiSettings(value: ApiSettings): ApiSettings {
  const ids = new Set(value.models.map(writingModelIdentity));
  const defaultModel = value.defaultModel && ids.has(value.defaultModel) ? value.defaultModel : undefined;
  const next = { ...value, defaultModel, choices: Object.fromEntries(Object.entries(value.choices).filter(([, id]) => ids.has(id))) };
  const effort = next.writingEffort;
  if (effort && (effort.modelId !== effectiveApiModel(next, 'writing') ||
    !next.models.some(model => writingModelIdentity(model) === effort.modelId && model.effort?.levels.includes(effort.level)))) {
    delete next.writingEffort;
  }
  return next;
}

export const effectiveApiModel = (value: ApiSettings | undefined, feature: ApiFeature) =>
  value?.choices[feature] ?? value?.defaultModel;
