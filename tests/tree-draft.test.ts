import { beforeEach, expect, it, vi } from 'vitest';
import { db, profiles, settings } from '../src/data/db';
import { removeChat, saveChat } from '../src/data/assistantChats';
import { readTreeArrows, readTreeStyle, readTreeDraft, readTreeWorks, saveTreeDraft, saveTreeSelection, type DraftRecovery, type TreeDraftCursor } from '../src/data/treeDraft';
import { defaultTreeStyle } from '../src/shared/tree-theory';
import { blankTree, drawTree, treeForms } from '../src/shared/tree';
import { savedTreeWork } from '../src/app/structure/savedTreeWork';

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

it('reuses an exact local snapshot with an intact phonetic title and pending input', async () => {
  const work = { ...draft, workId: crypto.randomUUID(), snapshotId: 'saved', title: 'pʰ tʲ', source: 'Unsubmitted sentence' };
  await saveTreeDraft('p', { ...draft, workId: crypto.randomUUID() }, [work]);
  await saveTreeDraft('other', { ...draft, workId: crypto.randomUUID() }, [{ ...work, workId: crypto.randomUUID() }]);
  const works = await readTreeWorks('p');
  const before = structuredClone(works);
  const same = savedTreeWork(works, 'saved', 'ph tj', structuredClone(draft.diagram));
  expect(same).toEqual(work);
  expect(same?.workId).not.toBe((await readTreeWorks('other'))[0].workId);
  expect(works).toEqual(before);
  expect(await db.table('syncEvents').count()).toBe(0);
});

it('recovers one linked work when its title differs only in spacing or composition', () => {
  const work = { ...draft, workId: crypto.randomUUID(), snapshotId: 'saved', title: 'Cafe\u0301  pʰ' };
  expect(savedTreeWork([work], 'saved', 'Café pʰ', work.diagram)).toBe(work);
  expect(savedTreeWork([work], 'saved', 'Café ph', work.diagram)).toBe(work);
  const other = { ...work, workId: crypto.randomUUID(), title: 'Café　pʰ' };
  expect(savedTreeWork([work, other], 'saved', 'Café pʰ', work.diagram)).toBeUndefined();
  expect(savedTreeWork([work], 'saved', 'Cafépʰ', work.diagram)).toBeUndefined();
});

it('rejects ambiguous titles, different snapshots and non-phonetic compatibility folds', () => {
  const work = { ...draft, workId: crypto.randomUUID(), snapshotId: 'saved', title: 'pʰ' };
  const other = { ...work, workId: crypto.randomUUID(), title: 'ᵖh' };
  const edited = structuredClone(work.diagram);
  edited.nodes.at(-1)!.label = 'Edited';
  expect(savedTreeWork([work], 'saved', 'pʰ', work.diagram)).toBe(work);
  expect(savedTreeWork([work, other], 'saved', 'ph', work.diagram)).toBeUndefined();
  expect(savedTreeWork([work], 'saved', 'ph', edited)).toBeUndefined();
  expect(savedTreeWork([work], 'different', 'ph', work.diagram)).toBeUndefined();
  expect(savedTreeWork([work], 'different', 'pʰ', work.diagram)).toBeUndefined();
  expect(savedTreeWork([{ ...work, snapshotId: undefined }], 'saved', 'ph', work.diagram)).toBeUndefined();
  for (const title of ['pʰ½', 'ｐｈ', 'ffﬀ', '2½', 't²']) {
    expect(savedTreeWork([{ ...work, title }], 'saved', title.normalize('NFKC'), work.diagram)).toBeUndefined();
  }
});

it('prevents stale board saves from replacing newer input, history, checkpoints and appearance', async () => {
  const cursor: TreeDraftCursor = {};
  const initial = { ...draft, workId: crypto.randomUUID(), updated: 15 };
  const checkpoint = { ...draft, workId: crypto.randomUUID() };
  await saveTreeDraft('p', initial, [checkpoint], undefined, true, defaultTreeStyle);
  await readTreeDraft('p', undefined, cursor);
  const latest = { ...initial, source: 'new input', past: [{ ...draft, selected: draft.diagram.root, sourceState: 'input' as const }] };
  await saveTreeDraft('p', latest);
  await expect(saveTreeDraft('p', checkpoint, [initial], undefined, false, { ...defaultTreeStyle, live: true }, cursor))
    .rejects.toThrow('TREE_DRAFT_CHANGED');
  expect(await readTreeDraft('p')).toEqual(latest);
  expect(await readTreeWorks('p')).toEqual([checkpoint]);
  expect(await readTreeArrows('p')).toBe(true);
  expect(await readTreeStyle('p')).toEqual(defaultTreeStyle);
  expect(await db.table('syncEvents').count()).toBe(0);
});

it('guards a missing and a cleared board, then allows queued edits and a retry after rollback', async () => {
  const cursor: TreeDraftCursor = {};
  const write = (source: string) => saveTreeDraft('p', { ...draft, source }, [], undefined, undefined, undefined, cursor);
  expect(await readTreeDraft('p', undefined, cursor)).toBeUndefined();
  await saveTreeDraft('p', { ...draft, source: '', diagram: blankTree() });
  await expect(write('stale')).rejects.toThrow('TREE_DRAFT_CHANGED');
  expect(await readTreeDraft('p', undefined, cursor)).toBeUndefined();
  await Promise.all(['a', 'ab', 'abc', 'abcd'].map(write));
  expect((await readTreeDraft('p'))?.source).toBe('abcd');
  vi.spyOn(settings, 'put').mockRejectedValueOnce(new Error('QUOTA'));
  await expect(write('unfinished')).rejects.toThrow('QUOTA');
  await write('retried');
  expect((await readTreeDraft('p'))?.source).toBe('retried');
});

it('stores selection without invalidating another editor or restoring an outdated board', async () => {
  const active = { ...draft, workId: crypto.randomUUID(), updated: 15 };
  const first: TreeDraftCursor = {}, other: TreeDraftCursor = {};
  await saveTreeDraft('p', active);
  await readTreeDraft('p', undefined, first);
  await readTreeDraft('p', undefined, other);
  const selected = draft.diagram.nodes[1].id;
  await saveTreeSelection('p', first, active.workId, selected);
  expect(await readTreeDraft('p')).toEqual({ ...active, selected });
  const latest = { ...active, source: 'new input' };
  await saveTreeDraft('p', latest, [], undefined, undefined, undefined, other);
  await saveTreeSelection('p', first, active.workId, draft.diagram.root);
  expect(await readTreeDraft('p')).toEqual(latest);
  await expect(saveTreeDraft('p', active, [], undefined, undefined, undefined, first)).rejects.toThrow('TREE_DRAFT_CHANGED');
});

it('continues from the committed board after a deleted conversation is stripped', async () => {
  const cursor: TreeDraftCursor = {};
  const workId = crypto.randomUUID(), chatId = crypto.randomUUID();
  const active = { ...draft, workId, chatId, chat: [{ role: 'user' as const, content: 'Removed question' }] };
  await saveTreeDraft('p', active);
  await readTreeDraft('p', undefined, cursor);
  await removeChat({ profileId: 'p', area: 'tree', target: workId }, chatId);
  for (const source of ['first', 'second']) {
    await saveTreeDraft('p', { ...active, source }, [], undefined, undefined, undefined, cursor);
    const saved = await readTreeDraft('p');
    expect(saved?.source).toBe(source);
    expect(saved?.chat).toBeUndefined();
  }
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
  const cursor: TreeDraftCursor = {};
  expect(await readTreeDraft('p', row => { original = row; }, cursor)).toEqual({ ...draft, chat });
  expect(original?.value).toBe(value);
  expect((await settings.get(key))?.value).toBe(value);
  const archived = key + ':recovery:' + original?.id;
  vi.spyOn(settings, 'put').mockRejectedValueOnce(new Error('QUOTA'));
  await expect(saveTreeDraft('p', draft, [], original, undefined, undefined, cursor)).rejects.toThrow('QUOTA');
  expect(await settings.get(archived)).toBeUndefined();
  expect((await settings.get(key))?.value).toBe(value);
  await saveTreeDraft('p', draft, [], original, undefined, undefined, cursor);
  await saveTreeDraft('p', { ...draft, source: 'edit' }, [], original, undefined, undefined, cursor);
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

it('keeps work started on a blank canvas, including archived chats but not unused thread IDs', async () => {
  const workId = crypto.randomUUID();
  const blank = { ...draft, workId, diagram: blankTree('constituency'), source: '' };
  const fresh = { ...blank, chatId: crypto.randomUUID(), chat: [] };
  const chat = [{ role: 'user' as const, content: 'Explain the subject' }];
  for (const work of [{ ...blank, title: 'Named', snapshotId: 'saved' }, { ...blank, group: crypto.randomUUID() }, { ...blank, chat }]) {
    await saveTreeDraft('p', work);
    expect(await readTreeDraft('p')).toEqual(work);
  }
  await saveTreeDraft('p', fresh);
  expect(await readTreeDraft('p')).toBeUndefined();
  const scope = { profileId: 'p', area: 'tree' as const, target: workId };
  const archived = { id: crypto.randomUUID(), updated: Date.now(), messages: chat };
  await saveChat(scope, archived);
  expect(await readTreeDraft('p')).toEqual(fresh);
  await removeChat(scope, archived.id);
  expect(await readTreeDraft('p')).toBeUndefined();
});
