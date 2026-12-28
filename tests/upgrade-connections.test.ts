import Dexie from 'dexie';
import { expect, it } from 'vitest';
import { readApiSettings } from '../src/data/apiSettings';
import { db } from '../src/data/db';
import { readWritingDocument, saveWriting } from '../src/data/writing';
import { writingModelIdentity } from '../src/shared/writingAi';

function gate() {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  return { pending, release };
}

it('upgrades from v12 only after an in-flight write from the old connection commits', async () => {
  const schema = Object.fromEntries(db.tables.filter(table => table.name !== 'apiSettings').map(table =>
    [table.name, [table.schema.primKey, ...table.schema.indexes].map(index => index.src).filter(index => index !== '[profileId+lesson.id]').join(', ')]));
  await db.delete();
  const old = new Dexie(db.name);
  old.version(12).stores(schema);
  const profileId = 'upgrade-connections', id = crypto.randomUUID(), revision = crypto.randomUUID();
  const content = { title: 'Synthetic note', folder: '', deleted: false, markdown: 'Before upgrade' };
  const document = { ...content, profileId, id, revision, updatedAt: new Date().toISOString() };
  const model = { provider: 'openai' as const, model: 'synthetic-model' };
  const entered = gate(), finish = gate(), changed = gate();
  let seenVersions: [number, number | null] | undefined;
  let opened = false;
  const operations: Promise<unknown>[] = [];
  try {
    await old.open();
    await old.table('writingState').put({ profileId, selected: id, models: [model], activeModel: writingModelIdentity(model) });
    const documents = old.table('writingDocuments');
    await documents.put(document);
    old.on('versionchange', event => {
      seenVersions = [event.oldVersion, event.newVersion];
      changed.release();
    });
    const saving = old.transaction('rw', documents, async () => {
      await documents.put({ ...document, markdown: 'First part of the old write' });
      entered.release();
      await Dexie.waitFor(finish.pending);
      await documents.put({ ...document, markdown: 'Latest saved text from the old connection' });
    });
    operations.push(saving);
    await Promise.race([entered.pending, saving]);
    const opening = db.open().then(() => { opened = true; });
    operations.push(opening);
    await Promise.race([changed.pending, opening]);
    expect(seenVersions).toEqual([120, 140]);
    expect(opened).toBe(false);
    finish.release();
    await Promise.all([saving, opening]);

    expect(await readWritingDocument(profileId, id)).toMatchObject({ revision, markdown: 'Latest saved text from the old connection' });
    expect(await db.table('writingState').get(profileId)).toEqual({ profileId, selected: id });
    expect(await readApiSettings(profileId)).toMatchObject({ models: [model], defaultModel: writingModelIdentity(model) });

    // A separately retained local edit can still be saved after reopening using the current storage API.
    await saveWriting(profileId, id, revision, { ...content, markdown: 'Later edit recovered after reopening' });
    expect(await readWritingDocument(profileId, id)).toMatchObject({ markdown: 'Later edit recovered after reopening' });
  } finally {
    finish.release();
    old.close();
    await Promise.allSettled(operations);
    await db.delete();
  }
});

it('indexes existing sessions without rewriting duplicate, ended or cross-profile snapshots', async () => {
  const schema = Object.fromEntries(db.tables.map(table => [table.name, [table.schema.primKey, ...table.schema.indexes]
    .map(index => index.src).filter(index => index !== '[profileId+lesson.id]').join(', ')]));
  await db.delete();
  const old = new Dexie(db.name);
  old.version(13).stores(schema);
  const rows = [
    { id: '1', profileId: 'one', lesson: { id: 'shared' }, status: 'ended', draft: 'preserved' },
    { id: '2', profileId: 'one', lesson: { id: 'shared', mode: 'test' }, status: 'active' },
    { id: '3', profileId: 'one', lesson: { id: 'shared' }, status: 'completed' },
    { id: '4', profileId: 'two', lesson: { id: 'shared' }, status: 'active' },
  ];
  try {
    await old.table('sessions').bulkAdd(rows);
    old.close();
    await db.open();
    const sessions = db.table('sessions');
    expect(await sessions.toArray()).toEqual(rows);
    expect(await sessions.where('[profileId+lesson.id]').equals(['one', 'shared']).toArray()).toEqual(rows.slice(0, 3));
    expect(await sessions.where('status').equals('active').primaryKeys()).toEqual(['2', '4']);
  } finally { old.close(); await db.delete(); }
});
