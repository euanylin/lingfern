import Dexie from 'dexie';
import { beforeEach, expect, it } from 'vitest';
import { db, profiles, settings } from '../src/data/db';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { findSavedTree, recordTree } from '../src/data/lookupHistory';
import { pendingSyncBatch, receiveSyncBatch } from '../src/data/sync';
import { readTreeDraft, readTreeWorks, recentTreeSteps, saveTreeDraft, type TreeWork } from '../src/data/treeDraft';
import { analyzeWord } from '../src/shared/morphology';
import { editStructure } from '../src/shared/structure-edits';
import { drawTree } from '../src/shared/tree';

beforeEach(async () => {
  await Promise.all(db.tables.map(table => table.clear()));
  await profiles.bulkPut(['p','other'].map(id => ({ id, name:id, createdAt:new Date().toISOString() })));
});

const make = (source: string, updated: number): TreeWork => ({
  source, updated, form:'constituency', diagram:analyzeWord(source)[0], generated:true, selected:'n2',
  sourceState:'input', workId:crypto.randomUUID(), chat:[{role:'user',content:'local question about ' + source}],
});

it('checkpoints drafts, reopens the most recent work in a mode and preserves separate undo state',async () => {
  const a = make('governmental',3), b = make('embolden',1), c = make('salad-salad',2);
  const previous = { diagram:a.diagram, generated:a.generated, source:a.source, selected:'n1', sourceState:'input' as const, form:a.form };
  const changed = { ...a, diagram:editStructure(a.diagram,[{op:'set',id:'n2',morph:{note:'IPA ɲ é ∅'}}]),
    past:recentTreeSteps(Array(11).fill(previous)) };
  await saveTreeDraft('p',changed,[b,c]);
  expect(await readTreeDraft('p')).toEqual(changed);
  expect((await readTreeDraft('p'))?.past).toHaveLength(10);
  expect(await readTreeWorks('p')).toEqual([c,b]);
  await saveTreeDraft('p',b,[changed]);
  expect(await readTreeWorks('p')).toEqual([changed,c]);
  expect((await readTreeDraft('p'))?.chat).toEqual(b.chat);
  expect(await readTreeWorks('other')).toEqual([]);
  await settings.put({key:'activeProfile',value:'other'});
  await expect(saveTreeDraft('p',c,[b])).rejects.toThrow('TREE_DRAFT_SCOPE_CHANGED');
  expect(await readTreeDraft('p')).toEqual(b);
  expect(await readTreeWorks('p')).toEqual([changed,c]);
});

it('round-trips legacy and morphological saves through real backup ZIP and a second isolated sync database',async () => {
  const other = new Dexie('structure-test-' + crypto.randomUUID());
  other.version(1).stores({settings:'key',syncEvents:'[profileId+id], profileId, [profileId+type]',syncClocks:'profileId',
    syncBatches:'[profileId+deviceId+batchId], profileId, [profileId+state]',syncConflicts:'[profileId+hash], profileId'});
  try {
    const legacy = drawTree('[S [NP cats] [VP sleep]]');
    const item = make('embolden',1);
    item.diagram = editStructure(item.diagram,[{ op:'set',id:'n3',morph:{ note:'check this convention', gloss:'cause to be', features:'A→V' } }]);
    await saveTreeDraft('p',item,[make('went',2)]);
    await recordTree('p','legacy',legacy);
    await recordTree('p','word',item.diagram);
    const bundle = await pendingSyncBatch('p');
    expect(bundle).toBeDefined();
    expect(JSON.stringify(bundle)).not.toContain('local question');
    await receiveSyncBatch('p',bundle!.batch,bundle!.hash,other);
    expect((await findSavedTree('p','word',other))?.diagram).toEqual(item.diagram);
    expect((await findSavedTree('p','legacy',other))?.diagram).toEqual(legacy);
    const restored = await importBackup(await inspectBackup(await exportBackup('p')));
    expect((await findSavedTree(restored,'word'))?.diagram).toEqual(item.diagram);
    expect((await findSavedTree(restored,'legacy'))?.diagram).toEqual(legacy);
    expect(await readTreeDraft(restored)).toBeUndefined();
  } finally {
    await other.delete();
  }
});
