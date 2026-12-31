import { beforeEach, expect, it } from 'vitest';
import raw from './fixtures/content/a1-reading.json';
import { asTestLesson, lessonSchema } from '../src/shared/content';
import { readingHighlightsOverlap, validateReadingAnnotations } from '../src/shared/readingAnnotations';
import { claimSession, createSession, db, releaseSession, renewSession, saveReadingAnnotation, sessions } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });
const lesson = lessonSchema.parse(raw);
const material = lesson.materials[0];
const block = material.blocks[0];
const annotation = { materialId: material.id, note: 'My own reading note', highlights: [{ blockId: block.id, start: 0, end: 5, text: block.text.slice(0, 5) }] };
it('requires bounded exact source spans and unique known materials', () => {
  expect(validateReadingAnnotations(lesson, [annotation])).toEqual([annotation]);
  for (const invalid of [
    [{ ...annotation, materialId: 'unknown' }], [annotation, annotation],
    [{ ...annotation, note: 'x'.repeat(4001) }],
    [{ ...annotation, highlights: [{ ...annotation.highlights[0], blockId: 'x'.repeat(161) }] }],
    [{ ...annotation, highlights: [{ ...annotation.highlights[0], start: -1 }] }],
    [{ ...annotation, highlights: [{ ...annotation.highlights[0], text: 'false' }] }],
    [{ ...annotation, highlights: [{ ...annotation.highlights[0], end: block.text.length + 1 }] }],
    [{ ...annotation, highlights: Array.from({ length: 51 }, () => annotation.highlights[0]) }],
  ]) expect(() => validateReadingAnnotations(lesson, invalid)).toThrow();
});
it('saves annotations under the session lease without touching answers or assistance', async () => {
  const session = await createSession(lesson);
  await claimSession(session.id, 'tab', Date.now(), undefined, true);
  const before = await sessions.get(session.id);
  await expect(saveReadingAnnotation(session.id, 'other', annotation)).rejects.toThrow('BUSY');
  await saveReadingAnnotation(session.id, 'tab', annotation);
  const after = await sessions.get(session.id);
  expect(after?.readingAnnotations).toEqual([annotation]);
  expect(after?.assistance).toEqual(before?.assistance);
  expect(after?.draft).toEqual(before?.draft);
  expect(after?.position).toEqual(before?.position);
});
it('removes only empty entries and keeps independent notes and highlights', async () => {
  const session = await createSession(lesson);
  await claimSession(session.id, 'tab');
  const other = { materialId: lesson.materials[1].id, note: 'Other note', highlights: [] };
  const mark = { ...annotation, note: '' };
  const empty = { ...mark, highlights: [] };
  await sessions.update(session.id, { readingAnnotations: [empty] });
  expect(await saveReadingAnnotation(session.id, 'tab', other)).toEqual([other]);
  expect(await saveReadingAnnotation(session.id, 'tab', mark)).toEqual([other, mark]);
  expect(await saveReadingAnnotation(session.id, 'tab', empty)).toEqual([other]);
  await expect(saveReadingAnnotation(session.id, 'tab', { ...empty, materialId: 'unknown' })).rejects.toThrow('ANNOTATION_SOURCE');
  expect((await sessions.get(session.id))?.readingAnnotations).toEqual([other]);
  await saveReadingAnnotation(session.id, 'tab', { ...other, note: '' });
  expect((await sessions.get(session.id))?.readingAnnotations).toEqual([]);
});
it('permits personal annotations in Test without revealing answers or enabling assistance', async () => {
  const session = await createSession(asTestLesson(lesson));
  await claimSession(session.id, 'tab', Date.now(), undefined, true);
  await saveReadingAnnotation(session.id, 'tab', annotation);
  const saved = await sessions.get(session.id);
  expect(saved?.lesson.mode).toBe('test');
  expect(saved?.assistance.hintLevel).toBe(0);
  expect(saved?.readingAnnotations).toEqual([annotation]);
});
it('preserves notes and exact highlights through ZIP backup and a new profile restore', async () => {
  const session = await createSession(lesson);
  await claimSession(session.id, 'tab', Date.now(), undefined, true);
  await saveReadingAnnotation(session.id, 'tab', annotation);
  const profile = await importBackup(await inspectBackup(await exportBackup(session.profileId)));
  const restored = await sessions.where('profileId').equals(profile).first();
  expect(restored?.readingAnnotations).toEqual([annotation]);
  expect(restored?.profileId).not.toBe(session.profileId);
  expect(restored?.owner).toBeUndefined();
});

it('removes overlapping marks while preserving adjacent spans and other blocks', () => {
  const mark = annotation.highlights[0];
  expect(readingHighlightsOverlap(mark, { ...mark, start: 2, end: 3 })).toBe(true);
  expect(readingHighlightsOverlap(mark, { ...mark, start: 5, end: 7 })).toBe(false);
  expect(readingHighlightsOverlap(mark, { ...mark, blockId: 'other' })).toBe(false);
});

it.each(['active', 'completed'] as const)('blocks stale %s note writes when a tab reclaims its lease', async status => {
  const { id, profileId } = await createSession(lesson);
  const initial = await claimSession(id, 'tab');
  await saveReadingAnnotation(id, 'tab', annotation);
  const saved = (await sessions.get(id))!;
  await sessions.update(id, { status, leaseUntil: 0 });
  await claimSession(id, 'peer');
  await releaseSession(id, 'peer');
  await expect(renewSession(id, 'tab', profileId, saved, { holdsWebLock: false })).resolves.toMatchObject({ owner: 'tab' });
  await sessions.update(id, { leaseUntil: 0 });
  await claimSession(id, 'peer');
  const updated = { ...annotation, note: 'Peer note' };
  await saveReadingAnnotation(id, 'peer', updated);
  await releaseSession(id, 'peer');
  await expect(renewSession(id, 'tab', profileId, saved, { holdsWebLock: false })).rejects.toThrow('DRAFT_CHANGED');
  await expect(renewSession(id, 'tab', profileId, initial)).rejects.toThrow('DRAFT_CHANGED');
  await expect(saveReadingAnnotation(id, 'tab', annotation)).rejects.toThrow('BUSY');
  expect((await sessions.get(id))?.readingAnnotations).toEqual([updated]);
});
