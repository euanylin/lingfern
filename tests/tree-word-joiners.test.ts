import { expect, it } from 'vitest';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { db, profiles } from '../src/data/db';
import { clearLookupHistory, findSavedTree, lookupHistoryUrl, readLookupHistory, recordLookup, recordTree, removeLookup } from '../src/data/lookupHistory';
import { pendingSyncBatch, receiveSyncBatch } from '../src/data/sync';
import { projectLookupHistory } from '../src/shared/sync';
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

it.each(['remove', 'clear'])('releases a full-length tree alias after %s, including for readers that fold phonetics', async action => {
  const id = crypto.randomUUID();
  await profiles.put({ id, name: 'Synthetic', createdAt: new Date().toISOString() });
  await db.table('settings').put({ key: 'activeProfile', value: id });
  const [tree] = analyze('کتاب‌ها', { language: 'fa', convention: 'standard' });
  const first = 'ph'.padEnd(80, 'a'), other = 'pʰ'.padEnd(80, 'a');
  const original = await recordTree(id, first, tree);
  if (action === 'remove') await removeLookup(id, original);
  else await clearLookupHistory(id);
  const saved = await recordTree(id, other, tree);
  const { batch } = (await pendingSyncBatch(id))!;
  const folded = structuredClone(batch.events);
  for (const event of folded) if (event.type === 'lookup' || event.type === 'lookup_remove') {
    event.payload.term = event.payload.term.normalize('NFKC');
  }
  expect(projectLookupHistory(folded).map(row => row.id)).toEqual([saved]);
  const restored = await importBackup(await inspectBackup(await exportBackup(id)));
  expect(await findSavedTree(restored, first)).toBeUndefined();
  expect((await findSavedTree(restored, other))?.id).toBe(saved);
});

it('protects aliases beyond the history window and on peers unseen at the time of a clear', async () => {
  const id = crypto.randomUUID(), peer = crypto.randomUUID();
  await db.table('settings').put({ key: 'activeProfile', value: id });
  await db.table('syncClocks').put({ profileId: peer, logicalProfileId: id, deviceId: peer, counter: 0 });
  const [tree] = analyze('کتاب‌ها', { language: 'fa', convention: 'standard' });
  const first = 'ph'.padEnd(80, 'a'), other = 'pʰ'.padEnd(80, 'a');
  await recordTree(id, first, tree);
  const remote = await recordTree(peer, first, tree);
  for (let i = 0; i < 100; i++) await recordLookup(id, 'dictionary', 'word ' + i);
  expect((await readLookupHistory(id)).every(row => row.kind !== 'tree')).toBe(true);
  await expect(recordTree(id, other, tree)).rejects.toThrow('TREE_NAME_CONFLICT');
  await clearLookupHistory(id);
  const { batch, hash } = (await pendingSyncBatch(peer))!;
  await receiveSyncBatch(id, batch, hash);
  await expect(recordTree(id, other, tree)).rejects.toThrow('TREE_NAME_CONFLICT');
  expect((await findSavedTree(id, first))?.id).toBe(remote);
});

it('opens old tree links beyond recent history and follows only the latest surviving title', async () => {
  const id = crypto.randomUUID();
  await db.table('settings').put({ key: 'activeProfile', value: id });
  const [first] = analyze('کتاب‌ها', { language: 'fa', convention: 'standard' });
  const [second] = analyze('خانه‌ها', { language: 'fa', convention: 'standard' });
  const original = await recordTree(id, 'Pʰ Trees', first);
  const link = lookupHistoryUrl((await findSavedTree(id, 'Pʰ Trees'))!);
  const query = new URL(link, 'https://lingfern.com').searchParams.get('q')!;
  expect(query).toBe('Pʰ Trees');
  for (let i = 0; i < 100; i++) await recordLookup(id, 'dictionary', 'word ' + i);
  const recent = await readLookupHistory(id);
  expect(recent).toHaveLength(100);
  expect(recent.every(row => row.kind === 'dictionary')).toBe(true);
  expect((await findSavedTree(id, query))?.id).toBe(original);
  expect(await findSavedTree(id, 'Ph Trees')).toBeUndefined();
  const updated = await recordTree(id, 'pʰ trees', second);
  expect(await findSavedTree(id, query)).toMatchObject({ id: updated, term: 'pʰ trees', diagram: readTreeJson(treeJson(second).text) });
  await removeLookup(id, updated);
  expect(await findSavedTree(id, query)).toBeUndefined();
  await recordTree(id, 'Pʰ Trees', first);
  await clearLookupHistory(id);
  expect(await findSavedTree(id, query)).toBeUndefined();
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
