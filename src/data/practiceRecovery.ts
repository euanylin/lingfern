import { z } from 'zod';
import { validateAnswer } from '../shared/content';
import { draftChanges, draftsOf, indexedQuestions, questionSlots, replaceDraftSlots, workspaceMaterialIdSchema, workspaceSchema } from '../shared/practiceWorkspace';
import { draftChoiceKey, draftChoices, parseDraftChoices, parseRestoredEdits, practiceBaseKey, practiceBasePattern, restoredEditKey, restoredEditSchema, settings, type ArchivedChoice, type Session } from './db';
import { draftChoiceReader } from './practiceSync';

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const key = z.string().min(1).max(80);
const level = z.int().min(0).max(3);
const hintMap = z.record(workspaceMaterialIdSchema, z.strictObject({ shared: level, levels: z.record(key, level.min(1)) }));
const deferred = z.strictObject({ parent: z.string().regex(/^[a-f0-9]{32}$/), unseen: z.boolean() });
const choice = z.tuple([key, z.int().min(0).max(11), workspaceSchema.shape.drafts.valueType]);
const draft = z.strictObject({
  id: key, base: z.string().regex(practiceBasePattern).optional(), edits: restoredEditSchema.strict().optional(),
  fork: z.strictObject({ deferred, choices: draftChoices.nonempty() }).optional(),
  hints: hintMap.optional(), choices: z.array(choice).optional(), partial: z.literal(true).optional(),
});
const recoverySchema = z.strictObject({
  sessions: digest, events: digest, followBrowser: z.boolean(), skips: z.string().regex(/^[01]*$/), drafts: z.array(draft).max(50_000),
});
type RecoveryDraft = z.infer<typeof draft>;

export async function captureRecovery(profile: string, active: Session[], partial: Set<string>) {
  if ((await settings.get('activeProfile'))?.value !== profile) throw new Error('SYNC_SCOPE_CHANGED');
  const keys = active.map(row => row.syncSessionId ?? row.id);
  if (new Set(keys).size !== keys.length) throw new Error('BACKUP_REFERENCE');
  const [bases, edits, markers] = await Promise.all([practiceBaseKey, restoredEditKey, draftChoiceKey]
    .map(make => settings.bulkGet(keys.map(id => make(profile, id)))));
  const read = draftChoiceReader(profile);
  const drafts: RecoveryDraft[] = [];
  for (const [i, row] of active.entries()) {
    const cached = bases[i], marker = markers[i], prior = parseRestoredEdits(edits[i]?.value);
    const base = cached?.value || prior?.base;
    const pending = cached && 'deferred' in cached && deferred.safeParse(cached.deferred).data;
    const refs = pending && parseDraftChoices(marker?.value);
    const choices: ArchivedChoice[] = [];
    if (marker && !partial.has(row.id)) {
      for (const [id, options] of await read(row, marker)) {
        for (const { slot, answer } of options) choices.push([id, slot, answer]);
      }
    }
    const record = draft.parse({ id: row.id, base, edits: prior, hints: row.localHints,
      fork: base && pending && refs && refs.length ? { deferred: pending, choices: refs } : undefined,
      choices: choices.length ? choices : undefined, partial: partial.has(row.id) ? true : undefined });
    checkDraft(row, record);
    drafts.push(record);
  }
  return { drafts, followBrowser: (await settings.get(`profile:${profile}:followBrowser`))?.value === '1' };
}

function checkDraft(row: Session, record: RecoveryDraft) {
  const { fork, edits, choices, hints } = record;
  if (!fork && !edits && !choices && !hints) return;
  const { items, byId } = indexedQuestions(row.lesson);
  const invalid = () => new Error('BACKUP_REFERENCE');
  const slots = (id: string) => {
    const item = byId.get(id);
    if (!item) throw invalid();
    return questionSlots(item.question);
  };
  if (fork) {
    if (!record.base) throw invalid();
    for (const [, id, mask] of fork.choices) if (mask >= 1 << slots(id)) throw invalid();
  }
  if (edits) {
    const changed = new Set(edits.drafts);
    for (const id of changed) if (!byId.has(id)) throw invalid();
    for (const id of edits.skipped) {
      const item = byId.get(id);
      if (!item || !('criteria' in item.question)) throw invalid();
    }
    for (const [id, mask] of Object.entries(edits.slots ?? {})) if (!changed.has(id) || mask >= 1 << slots(id)) throw invalid();
  }
  if (hints) {
    if (row.lesson.mode) throw invalid();
    const current = items[row.position].material.id;
    const materials = new Set(row.lesson.materials.map(m => m.id));
    for (const [id, hint] of Object.entries(hints)) {
      const assistance = id === current ? row.assistance : row.workspace?.assistance[id];
      let maximum = hint.shared;
      for (const [question, value] of Object.entries(hint.levels)) {
        const item = byId.get(question);
        if (item?.material.id !== id || value > (item.question.hints?.length ?? 0)) throw invalid();
        maximum = Math.max(maximum, value);
      }
      if (!materials.has(id) || !maximum || maximum !== assistance?.hintLevel) throw invalid();
    }
  }
  if (!choices) return;
  const mine = draftsOf(row.lesson, row);
  const seen = new Set<string>();
  for (const [id, slot, answer] of choices) {
    const count = slots(id), cell = 1 << slot;
    validateAnswer(byId.get(id)!.question, answer, true);
    const token = JSON.stringify([id, slot, answer]);
    if (slot >= count || !(cell & draftChanges(count, mine[id], answer)) || seen.has(token)
      || draftChanges(count, replaceDraftSlots(count, cell, undefined, answer), answer)) throw invalid();
    seen.add(token);
  }
}

// Bind positions and answer choices to the exact session list in this archive.
export function inspectRecovery(raw: unknown, active: Session[], attempted: Set<string>, sessions: string, events: string, count: number) {
  const recovery = recoverySchema.parse(raw);
  if (recovery.sessions !== sessions || recovery.events !== events || recovery.drafts.length !== count) throw new Error('BACKUP_INTEGRITY');
  const rows = new Map(active.map(row => [row.id, row]));
  const logical = new Set<string>();
  for (const record of recovery.drafts) {
    const row = rows.get(record.id);
    if (!row || logical.has(row.syncSessionId ?? row.id) || record.choices && (record.partial || attempted.has(row.id))) throw new Error('BACKUP_REFERENCE');
    logical.add(row.syncSessionId ?? row.id);
    rows.delete(record.id);
    checkDraft(row, record);
    if (record.hints) row.localHints = record.hints;
  }
  if (rows.size) throw new Error('BACKUP_REFERENCE');
  return recovery;
}
