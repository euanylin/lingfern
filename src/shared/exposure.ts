import { compareTimestamps } from './timestamps';
import { z } from 'zod';
export const exposureQuestionIdSchema = z.string().min(1).max(80);
export const exposureRootIdSchema = z.string().min(1).max(160);

const contactSchema = z.object({
  sessionId: z.string().min(1).max(80), materialId: z.string().min(1), questionId: exposureQuestionIdSchema,
  variantGroup: exposureQuestionIdSchema, firstSeenAt: z.iso.datetime(), lastSeenAt: z.iso.datetime(),
}).strict();
const exposureRecord = z.object({
  profileId: z.string().min(1).max(80), rootId: exposureRootIdSchema, firstSeenAt: z.iso.datetime(),
  lastSeenAt: z.iso.datetime().optional(), contacts: z.array(contactSchema).max(50_000).optional(),
}).strict();
export type Exposure = z.infer<typeof exposureRecord>;

function validRange({ firstSeenAt: first, lastSeenAt: last, contacts }: Exposure, compare: typeof compareTimestamps) {
  if (!last) return !contacts?.length;
  return compare(first, last) <= 0 && !contacts?.some(contact =>
    compare(first, contact.firstSeenAt) > 0 || compare(contact.firstSeenAt, contact.lastSeenAt) > 0
    || compare(contact.lastSeenAt, last) > 0);
}

// Earlier records could have mixed UTC precisions ordered as strings. Keep every recorded endpoint.
export function orderedExposure(row: Exposure): Exposure {
  if (!row.lastSeenAt || validRange(row, compareTimestamps)
    || !validRange(row, (a, b) => a < b ? -1 : a > b ? 1 : 0)) return row;
  let { firstSeenAt, lastSeenAt } = row;
  if (compareTimestamps(firstSeenAt, lastSeenAt) > 0) [firstSeenAt, lastSeenAt] = [lastSeenAt, firstSeenAt];
  const contacts = row.contacts?.map(contact => {
    const ordered = compareTimestamps(contact.firstSeenAt, contact.lastSeenAt) <= 0 ? contact
      : { ...contact, firstSeenAt: contact.lastSeenAt, lastSeenAt: contact.firstSeenAt };
    if (compareTimestamps(ordered.firstSeenAt, firstSeenAt) < 0) firstSeenAt = ordered.firstSeenAt;
    if (compareTimestamps(ordered.lastSeenAt, lastSeenAt) > 0) lastSeenAt = ordered.lastSeenAt;
    return ordered;
  });
  return { ...row, firstSeenAt, lastSeenAt, contacts };
}

export const exposureSchema = exposureRecord.transform(orderedExposure).superRefine((exposure, ctx) => {
  if (!validRange(exposure, compareTimestamps)) ctx.addIssue({ code: 'custom', message: 'Exposure time range is invalid' });
  const keys = new Set<string>();
  for (const contact of exposure.contacts ?? []) {
    const key = JSON.stringify([contact.sessionId, contact.questionId]);
    if (keys.has(key)) ctx.addIssue({ code: 'custom', message: 'Exposure contact is invalid' });
    keys.add(key);
  }
});
