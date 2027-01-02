import { beforeEach, expect, it } from 'vitest';
import { bootstrapSyncEvents, db, profiles, settings } from '../src/data/db';
import { exportBackup, inspectBackup, importBackup } from '../src/data/backup';
import { appendSyncEvent, pendingSyncBatch, readSyncEvents, receiveSyncBatch } from '../src/data/sync';
import { readPreferences, writePreferences } from '../src/data/treePreferences';
import { syncBatchSchema, validateSyncBatch, visibleSyncBatch } from '../src/shared/sync';
import { initialDisplay, theoryPresets } from '../src/shared/tree-theory';

const sample={name:'课堂',theory:theoryPresets.bare,display:{...initialDisplay,arrows:true},language:'en'};
const fresh=()=>({...sample,id:crypto.randomUUID()});
beforeEach(async()=>{
  await Promise.all(db.tables.map(table=>table.clear()));
  await profiles.bulkPut(['p','q'].map(id=>({id,name:id,createdAt:new Date().toISOString()})));
});

it('backfills already synced profiles once and keeps local instructions and defaults off the wire',async()=>{
  await settings.bulkPut([{key:'profile:p:syncBootstrap',value:'2'},
    {key:'profile:p:treeTheory:syntax',value:JSON.stringify({presets:[sample],disabled:['review'],custom:'private instruction',
      default:{theory:theoryPresets.minimalist,display:initialDisplay,language:'ja'}})}]);
  const before=await readPreferences('p','syntax');
  await bootstrapSyncEvents('p');await bootstrapSyncEvents('p');
  expect(await readPreferences('p','syntax')).toEqual(before);
  expect(await readSyncEvents('p')).toHaveLength(1);
  const batch=(await pendingSyncBatch('p'))!.batch;
  expect(batch.formatVersion).toBe(10);
  expect(batch.events[0].payload).toEqual({id:before.presets[0].id,mode:'syntax',preset:sample});
  expect(visibleSyncBatch(batch.batchId,10)).toBe(false);
  expect(visibleSyncBatch(batch.batchId,11)).toBe(true);
  expect(syncBatchSchema.safeParse({...batch,formatVersion:1,batchId:'old'}).success).toBe(false);
  const restored=await importBackup(await inspectBackup(await exportBackup('p')));
  expect((await readPreferences(restored,'syntax')).presets).toEqual(before.presets);
  expect((await readPreferences('q','syntax')).presets).toEqual([]);
});

it('ignores object key order when checking edits and queuing preset changes',async()=>{
  const initial=await readPreferences('p','syntax');
  const preset=fresh();
  const current=await writePreferences('p','syntax',initial,{...initial,presets:[preset]});
  const equivalent={disabled:[],presets:[preset]};
  expect(current).toEqual(equivalent);
  await writePreferences('p','syntax',current,equivalent);
  expect(await readSyncEvents('p')).toHaveLength(1);
  const next=await writePreferences('p','syntax',equivalent,{...equivalent,disabled:['review']});
  expect(next.disabled).toEqual(['review']);
  expect(await readSyncEvents('p')).toHaveLength(1);
  await expect(writePreferences('p','syntax',equivalent,current)).rejects.toThrow('TREE_DRAFT_CHANGED');
});

it.each(['syntax', 'morphology'] as const)('blocks stale %s preset changes after switching profiles', async mode => {
  await settings.put({ key: 'activeProfile', value: 'p' });
  const initial = await readPreferences('p', mode);
  const preset = mode === 'syntax' ? fresh() : { ...fresh(), theory: theoryPresets.distributed, language: 'auto' };
  const saved = await writePreferences('p', mode, initial, { ...initial, presets: [preset] });
  const events = await readSyncEvents('p');
  await settings.put({ key: 'activeProfile', value: 'q' });
  for (const presets of [[], [{ ...preset, name: 'Renamed' }]]) {
    await expect(writePreferences('p', mode, saved, { ...saved, presets })).rejects.toThrow('TREE_DRAFT_SCOPE_CHANGED');
  }
  expect(await readPreferences('p', mode)).toEqual(saved);
  expect(await readSyncEvents('p')).toEqual(events);
  expect(await readSyncEvents('q')).toEqual([]);
});

it('isolates modes, detects stale edits and never sends a name containing a credential',async()=>{
  const old=await readPreferences('p','morphology');
  const preset={...fresh(),theory:theoryPresets.distributed,language:'auto'};
  const prefs=await writePreferences('p','morphology',old,{...old,presets:[preset]});
  await expect(writePreferences('p','morphology',old,old)).rejects.toThrow('TREE_DRAFT_CHANGED');
  await expect(writePreferences('p','morphology',prefs,{...prefs,presets:[{...preset,name:'sk-credential000'}]})).rejects.toThrow();
  await expect(writePreferences('p','morphology',prefs,{...prefs,presets:[preset,{...preset,id:crypto.randomUUID()}]})).rejects.toThrow('TREE_PRESET_NAME');
  await writePreferences('p','morphology',prefs,{...prefs,disabled:['local']});
  expect(await readSyncEvents('p')).toHaveLength(1);
  expect((await pendingSyncBatch('p'))!.batch.events[0].payload).toMatchObject({preset:{language:'auto'}});
  expect((await readPreferences('p','syntax')).presets).toHaveLength(0);
  expect((await readPreferences('p','morphology')).presets).toEqual([preset]);
});

it('merges independent presets and prevents late or replayed changes from restoring a deletion',async()=>{
  const local=fresh(), peer=fresh();
  await appendSyncEvent('p',{type:'tree_preset',payload:{id:local.id,mode:'syntax',preset:sample}});
  async function incoming(counter:number,remove=false){
    const item=await validateSyncBatch({product:'Lingfern',formatVersion:10,profileId:'p',deviceId:'peer',
      batchId:'lf10-'+crypto.randomUUID(),events:[{type:'tree_preset',deviceId:'peer',counter,id:crypto.randomUUID(),
        occurredAt:new Date().toISOString(),payload:{mode:'syntax',id:peer.id,...(remove?{remove:true}:{preset:{...sample,name:'peer'+counter}})}}]});
    await receiveSyncBatch('p',item.batch,item.hash);
    return item;
  }
  const renamed=await incoming(3);
  await incoming(1);
  expect((await readPreferences('p','syntax')).presets.map(p=>p.name)).toContain('peer3');
  await incoming(4,true); await incoming(6);
  await receiveSyncBatch('p',renamed.batch,renamed.hash);
  expect((await readPreferences('p','syntax')).presets).toEqual([local]);
});
