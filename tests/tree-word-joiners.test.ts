import { expect, it } from 'vitest';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { db, profiles } from '../src/data/db';
import { findSavedTree, lookupHistoryUrl, recordLookup, recordTree, removeLookup } from '../src/data/lookupHistory';
import { pendingSyncBatch } from '../src/data/sync';
import { analyze } from '../src/shared/morphology-fa';
import { readTreeJson, treeJson } from '../src/shared/tree-diagram';

it.each([['ph', 'pʰ'], ['tʲ', 'tj'], ['2½', '21⁄2'], ['21⁄2', '2½']])('keeps %s and %s separate through lookup, removal and backup', async (first, second) => {
  const id = crypto.randomUUID();
  await profiles.put({ id, name: 'Synthetic', createdAt: new Date().toISOString() });
  await db.table('settings').put({ key: 'activeProfile', value: id });
  const [tree] = analyze('کتاب‌ها', { language: 'fa', convention: 'standard' });
  const a = await recordTree(id, first, tree);
  const b = await recordTree(id, second, tree);
  const rows = (await pendingSyncBatch(id))!.batch.events;
  for (const [term, key] of [[first, a], [second, b]]) {
    const found = await findSavedTree(id, term);
    expect(found).toMatchObject({ term, id: key });
    expect(decodeURIComponent(lookupHistoryUrl(found!))).toBe('/library/trees?q=' + term);
  }
  const keys = rows.map(row => row.type === 'lookup' && row.payload.term.normalize('NFKC').toLowerCase());
  expect(new Set(keys).size).toBe(2);
  await removeLookup(id, a);
  expect(await findSavedTree(id, first)).toBeUndefined();
  const restored = await importBackup(await inspectBackup(await exportBackup(id)));
  expect(await findSavedTree(restored, first)).toBeUndefined();
  expect(await findSavedTree(restored, second)).toMatchObject({ term: second });
});

it.each([['ph', 'pʰ'], ['tʲ', 'tj']])('protects a full-length %s title if %s would collide on older clients', async (a, b) => {
  const id = crypto.randomUUID();
  const [tree] = analyze('کتاب‌ها', { language: 'fa', convention: 'standard' });
  const first = a.padEnd(80, 'a'), other = b.padEnd(80, 'a');
  const saved = await recordTree(id, first, tree);
  await expect(recordTree(id, other, tree)).rejects.toThrow('TREE_NAME_CONFLICT');
  expect((await findSavedTree(id, first))?.id).toBe(saved);
  expect(await findSavedTree(id, other)).toBeUndefined();
});

it('preserves word joiners in tree names while keeping format 3 readable by earlier clients', async () => {
  const id = crypto.randomUUID();
  await profiles.put({ id, name: 'Synthetic', createdAt: new Date().toISOString() });
  await db.table('settings').put({ key: 'activeProfile', value: id });
  const word = 'کتاب‌ها';
  const [tree] = analyze(word, { language: 'fa', convention: 'standard' });
  const diagram = readTreeJson(treeJson(tree).text);
  const names = ['کتاب-ها', 'کتاب‐ها', 'کتاب＼ها', 'کتاب？ها', word, 'क्\u200dष', 'x'.repeat(78) + '\u200cy'];
  for (const term of names) {
    const snapshotId = await recordTree(id, term, diagram);
    const found = (await findSavedTree(id, term))!;
    expect(found.id).toBe(snapshotId);
    expect(decodeURIComponent(lookupHistoryUrl(found))).toBe('/library/trees?q=' + term.normalize('NFKC'));
  }
  expect((await findSavedTree(id, 'کتاب‑ها'))?.term).toBe('کتاب‐ها');
  expect((await findSavedTree(id, 'کتاب﹨ها'))?.term).toBe('کتاب\\ها');
  const saved = (await findSavedTree(id, word))!;
  await removeLookup(id, saved.id);
  expect(await findSavedTree(id, word)).toBeUndefined();
  const batch = (await pendingSyncBatch(id))!.batch;
  expect(batch.formatVersion).toBe(3);
  expect(batch.events).toHaveLength(names.length + 1);
  const legacyKeys = new Set<string>();
  for (const event of batch.events) {
    if (event.type !== 'lookup' && event.type !== 'lookup_remove') throw Error('Unexpected event');
    expect(event.payload.term).toMatch(/^[^\p{C}]+$/u);
    expect(event.payload.term.length).toBeLessThanOrEqual(80);
    legacyKeys.add(event.payload.term.normalize('NFKC').toLowerCase());
  }
  expect(legacyKeys.size).toBe(names.length);
  for (const invalid of ['\u200ca', 'a\u200d', 'a\u200c\u200db', 'a\u0000b', 'a\u202eb', 'a\u2066b', 'a\u200bb']) {
    await expect(recordTree(id, invalid, diagram)).rejects.toThrow();
  }
  for (const kind of ['ipa', 'grammar', 'dictionary'] as const) await expect(recordLookup(id, kind, word)).rejects.toThrow();
  const restored = await importBackup(await inspectBackup(await exportBackup(id)));
  expect(await findSavedTree(restored, word)).toBeUndefined();
  for (const term of names.filter(name => name !== word)) expect((await findSavedTree(restored, term))?.diagram).toEqual(diagram);
});

it('keeps literal fullwidth punctuation distinct when it is saved after a word joiner', async () => {
  const id = crypto.randomUUID();
  const [tree] = analyze('کتاب‌ها', { language: 'fa', convention: 'standard' });
  const first = await recordTree(id, 'A\u200cB', tree);
  const literal = await recordTree(id, 'A‐B', tree);
  expect((await findSavedTree(id, 'A\u200cB'))?.id).toBe(first);
  expect((await findSavedTree(id, 'A‑B'))?.id).toBe(literal);
  const batch = (await pendingSyncBatch(id))!.batch;
  const keys = batch.events.map(event => event.type === 'lookup' && event.payload.term.normalize('NFKC'));
  expect(new Set(keys).size).toBe(2);
});
