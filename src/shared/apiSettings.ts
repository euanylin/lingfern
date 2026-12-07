import { z } from 'zod';
import { writingModelIdentity, writingModelList } from './writingAi';

export const apiFeatures = ['writing', 'reading', 'listening'] as const;
export type ApiFeature = typeof apiFeatures[number];
export const apiSettingsSchema = z.object({
  profileId: z.string().min(1), models: writingModelList,
  defaultModel: z.string().optional(), choices: z.partialRecord(z.enum(apiFeatures), z.string()),
});
export type ApiSettings = z.infer<typeof apiSettingsSchema>;

export function cleanApiSettings(value: ApiSettings): ApiSettings {
  const ids = new Set(value.models.map(writingModelIdentity));
  const defaultModel = value.defaultModel && ids.has(value.defaultModel) ? value.defaultModel : undefined;
  return { ...value, defaultModel, choices: Object.fromEntries(Object.entries(value.choices).filter(([, id]) => ids.has(id))) };
}

export const effectiveApiModel = (value: ApiSettings | undefined, feature: ApiFeature) =>
  value?.choices[feature] ?? value?.defaultModel;
