import { beforeEach, expect, it, vi } from 'vitest';
import { db, profiles, settings } from '../src/data/db';
import { readTreeArrows, readTreeStyle, readTreeDraft, readTreeWorks, saveTreeDraft, type DraftRecovery } from '../src/data/treeDraft';
import { defaultTreeStyle } from '../src/shared/tree-theory';
import { blankTree, drawTree, treeForms } from '../src/shared/tree';

const draft = { diagram: drawTree('(Root (A) (B))'), source: '(Root (A) (B))', form: 'constituency' as const, generated: false };
beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(db.tables.map(table => table.clear()));
  await profiles.bulkPut(['p', 'other'].map(id => ({ id, name: id, createdAt: new Date().toISOString() })));
});

it('keeps the latest complete draft per profile without adding history events', async () => {
  await saveTreeDraft('p', draft);
  await saveTreeDraft('other', { ...draft, source: 'unfinished sentence' });
  await saveTreeDraft('p', { ...draft, source: 'new text', sourceState: 'input' });
  expect(await readTreeDraft('p')).toEqual({ ...draft, source: 'new text', sourceState: 'input' });
  expect(await readTreeDraft('other')).toEqual({ ...draft, source: 'unfinished sentence' });
  expect(await readTreeDraft('missing')).toBeUndefined();
  expect(await db.table('syncEvents').count()).toBe(0);
});

it('keeps explicit arrow preferences local to the active profile, including after a clear', async () => {
  expect(await readTreeArrows('p')).toBeUndefined();
  await saveTreeDraft('p',draft,[],undefined,true);
  await saveTreeDraft('other',draft,[],undefined,false);
  await saveTreeDraft('p',{...draft,diagram:blankTree(),source:''});
  expect(await readTreeDraft('p')).toBeUndefined();
  expect(await readTreeArrows('p')).toBe(true);
  expect(await readTreeArrows('other')).toBe(false);
  await settings.put({key:'activeProfile',value:'other'});
  await expect(saveTreeDraft('p',draft,[],undefined,false)).rejects.toThrow('TREE_DRAFT_SCOPE_CHANGED');
  expect(await readTreeArrows('p')).toBe(true);
  expect(await db.table('syncEvents').count()).toBe(0);
});

it('stores style changes with the draft and keeps them independent of snapshots and other profiles',async()=>{
  const style={...defaultTreeStyle,size:24 as const,spacing:145,live:true,triangles:true};
  await saveTreeDraft('p',draft,[],undefined,true,style);
  await saveTreeDraft('p',{...draft,diagram:blankTree(),source:''});
  expect(await readTreeDraft('p')).toBeUndefined();
  expect(await readTreeStyle('p')).toEqual(style);
  expect(await readTreeStyle('other')).toBeUndefined();
  await expect(saveTreeDraft('p',draft,[],undefined,false,{...style,spacing:0})).rejects.toThrow();
  expect(await readTreeDraft('p')).toBeUndefined();
  expect(await readTreeStyle('p')).toEqual(style);
  expect(await readTreeArrows('p')).toBe(true);
  await saveTreeDraft('p',draft,[],undefined,undefined,defaultTreeStyle);
  expect(await readTreeStyle('p')).toEqual(defaultTreeStyle);
  expect(await readTreeArrows('p')).toBe(true);
  await settings.put({key:'activeProfile',value:'other'});
  await expect(saveTreeDraft('p',draft,[],undefined,undefined,style)).rejects.toThrow('TREE_DRAFT_SCOPE_CHANGED');
  expect(await readTreeStyle('p')).toEqual(defaultTreeStyle);
  await settings.put({key:'profile:p:treeStyle',value:'{broken'});
  expect(await readTreeStyle('p')).toBeUndefined();
  expect(await readTreeDraft('p')).toEqual(draft);
  expect(await db.table('syncEvents').count()).toBe(0);
});

it('preserves the previous draft after a write failure or invalid input', async () => {
  await saveTreeDraft('p', draft);
  const put = vi.spyOn(settings, 'put').mockRejectedValueOnce(new Error('QUOTA'));
  await expect(saveTreeDraft('p', { ...draft, source: 'unsaved' })).rejects.toThrow('QUOTA');
  put.mockRestore();
  expect(await readTreeDraft('p')).toEqual(draft);
  await expect(saveTreeDraft('p', { ...draft, source: 'x'.repeat(200_001) })).rejects.toThrow();
  expect(await readTreeDraft('p')).toEqual(draft);
  await settings.put({ key: 'profile:p:treeDraft', value: '{broken' });
  await expect(readTreeDraft('p')).rejects.toThrow();
  expect((await settings.get('profile:p:treeDraft'))?.value).toBe('{broken');
});

it('rejects late writes after profile switching or deletion', async () => {
  await saveTreeDraft('p', draft);
  await settings.put({ key: 'activeProfile', value: 'other' });
  await expect(saveTreeDraft('p', { ...draft, source: 'late' })).rejects.toThrow('TREE_DRAFT_SCOPE_CHANGED');
  expect(await readTreeDraft('p')).toEqual(draft);
  await profiles.delete('other');
  await expect(saveTreeDraft('other', draft)).rejects.toThrow('TREE_DRAFT_SCOPE_CHANGED');
  expect(await readTreeDraft('other')).toBeUndefined();
});

it('keeps valid checkpoints in order and distinguishes invalid rows from a storage failure', async () => {
  const prefix = 'profile:p:treeDraft:work:';
  const a = { ...draft, workId: crypto.randomUUID(), updated: 1 };
  const b = { ...draft, workId: crypto.randomUUID(), updated: 2 };
  await saveTreeDraft('p', draft, [a, b]);
  const bad = ['{broken', JSON.stringify(a), JSON.stringify({ ...a, diagram: {} }), 'x'.repeat(4_000_001)]
    .map(value => ({ key: prefix + crypto.randomUUID(), value }));
  await settings.bulkPut(bad);
  expect(await readTreeWorks('p')).toEqual([b, a]);
  expect(await settings.bulkGet(bad.map(row => row.key))).toEqual(bad);
  vi.spyOn(settings, 'where').mockImplementationOnce(() => { throw new Error('READ_FAILED'); });
  await expect(readTreeWorks('p')).rejects.toThrow('READ_FAILED');
});

it('recovers a validated board and chat from a broken undo cache and saves the original atomically', async () => {
  const key = 'profile:p:treeDraft';
  const chat = [{ role: 'user', content: 'My question' }];
  const value = JSON.stringify({ ...draft, chat, past: [{ diagram: {} }] });
  await settings.put({ key, value });
  let original: DraftRecovery | undefined;
  expect(await readTreeDraft('p', row => { original = row; })).toEqual({ ...draft, chat });
  expect(original?.value).toBe(value);
  expect((await settings.get(key))?.value).toBe(value);
  const archived = key + ':recovery:' + original?.id;
  vi.spyOn(settings, 'put').mockRejectedValueOnce(new Error('QUOTA'));
  await expect(saveTreeDraft('p', draft, [], original)).rejects.toThrow('QUOTA');
  expect(await settings.get(archived)).toBeUndefined();
  expect((await settings.get(key))?.value).toBe(value);
  await saveTreeDraft('p', draft, [], original);
  await saveTreeDraft('p', { ...draft, source: 'edit' }, [], original);
  expect((await settings.get(archived))?.value).toBe(value);
  expect((await readTreeDraft('p'))?.source).toBe('edit');
  expect(await readTreeWorks('p')).toEqual([]);
});

it('never restores a broken graph or replaces a newer draft during recovery', async () => {
  const key = 'profile:p:treeDraft';
  await settings.put({ key, value: JSON.stringify({ ...draft, diagram: { ...draft.diagram, root: 'missing' } }) });
  let original: DraftRecovery | undefined;
  expect(await readTreeDraft('p', row => { original = row; })).toBeUndefined();
  await saveTreeDraft('p', draft);
  await expect(saveTreeDraft('p', { ...draft, source: 'late' }, [], original)).rejects.toThrow('TREE_DRAFT_CHANGED');
  expect(await readTreeDraft('p')).toEqual(draft);
});

it('ignores cleared drafts in every form but retains unfinished text and a manually edited root', async () => {
  for (const form of treeForms) {
    const cleared = { diagram: blankTree(form), source: '', form, generated: false };
    await saveTreeDraft('p', cleared);
    expect(await readTreeDraft('p'), form).toBeUndefined();
    await saveTreeDraft('p', { ...cleared, source: 'unfinished sentence' });
    expect((await readTreeDraft('p'))?.source, form).toBe('unfinished sentence');
  }
  const edited = blankTree('constituency');
  edited.nodes[0].label = 'CustomRoot';
  await saveTreeDraft('p', { ...draft, diagram: edited, source: '' });
  expect((await readTreeDraft('p'))?.diagram.nodes[0].label).toBe('CustomRoot');
});
