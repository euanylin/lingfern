import { expect, it } from 'vitest';
import { db, profiles } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { findSavedTree, recordLookup, recordTree } from '../src/data/lookupHistory';
import { pendingSyncBatch, treeSnapshotFits } from '../src/data/sync';
import { createTreeAnalysis } from '../src/data/treeAnalysis';
import { createTreeSession } from '../src/data/treeSession';
import { canonicalJson, validateSyncBatch } from '../src/shared/sync';

it('seals a pending native tree with absent optional fields without blocking later lookups', async () => {
  const id = crypto.randomUUID();
  await profiles.put({ id, name: 'Synthetic', createdAt: new Date().toISOString() });
  const session = createTreeSession(createTreeAnalysis());
  try {
    const plan = await session.morphology('zh', '学生们', { convention: 'standard' });
    const [diagram] = await plan.run!(new AbortController().signal);
    const snapshotId = await recordTree(id, 'Students', diagram);
    await recordLookup(id, 'dictionary', 'apple');
    const stored = await db.table('syncEvents').get([id, snapshotId]);
    expect(() => canonicalJson(stored)).not.toThrow();
    // Reproduce the structured clone stored by an earlier client.
    stored.payload.diagram = { ...diagram, analysis: { ...diagram.analysis, context: undefined } };
    await db.table('syncEvents').put(stored);
    expect(() => canonicalJson(stored)).toThrow('SYNC_INVALID_JSON');
    expect(treeSnapshotFits(stored, id)).toBe(true);
    const sealed = (await pendingSyncBatch(id))!;
    expect(sealed.batch.formatVersion).toBe(3);
    expect(sealed.batch.events[0].id).toBe(snapshotId);
    expect((await validateSyncBatch(sealed.batch)).hash).toBe(sealed.hash);
    await db.table('syncBatches').update([id, sealed.deviceId, sealed.batchId], { state: 'confirmed' });
    expect((await pendingSyncBatch(id))?.batch.formatVersion).toBe(1);
    const restored = await importBackup(await inspectBackup(await exportBackup(id)));
    expect((await findSavedTree(restored, 'Students'))?.diagram).toEqual(JSON.parse(JSON.stringify(diagram)));
  } finally { session.dispose(); }
});
