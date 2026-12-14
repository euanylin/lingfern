import { beforeEach, expect, it } from 'vitest';
import { db, profiles, syncEvents, syncClocks } from '../src/data/db';
import { activeGarden, commitGarden, projectGarden, readGarden } from '../src/data/garden';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { appendSyncEvent, confirmSyncBatch, pendingSyncBatch, readSyncEvents, receiveSyncBatch } from '../src/data/sync';
import { validateSyncBatch } from '../src/shared/sync';
import { cat } from '../src/growth/cat';
import { bostonFern } from '../src/growth/bostonFern';
const p='garden';
const work={...cat(),id:'miso',name:'Miso'};
const save={id:work.id,work,apply:true,look:{colors:{fur:'#128941'}}};
beforeEach(async()=>{
  await Promise.all(db.tables.map(t=>t.clear()));
  await profiles.put({id:p,createdAt:new Date().toISOString(),name:'Garden'});
});
it('keeps old profiles empty, serializes two writers, and refuses invalid replacements',async()=>{
  expect(await readGarden(p)).toMatchObject({selected:'boston-fern',stamp:''});
  const results=await Promise.allSettled([commitGarden(p,'',save),commitGarden(p,'',save)]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  const read=await readGarden(p);
  expect(read.works.get('miso')?.work).toEqual(work);
  await expect(commitGarden(p,read.stamp,{...save,work:{...work,parts:[]}})).rejects.toThrow();
  await expect(commitGarden(p,read.stamp,{...save,id:'cat',work:cat()})).rejects.toThrow();
  expect(await readGarden(p)).toEqual(read);
});
it('deduplicates immutable bytes and clears unreferenced pending resources on deletion',async()=>{
  await commitGarden(p,'',{id:'cat',apply:true,look:{idle:false}});
  const commit=async (edit: Parameters<typeof commitGarden>[2])=>commitGarden(p,(await readGarden(p)).stamp,edit);
  await commit(save);
  await commit({...save,look:{}});
  expect((await readSyncEvents(p,db,['growth_piece']))).toHaveLength(1);
  await commit({id:'miso',remove:true});
  const state=await readGarden(p);
  expect(state.selected).toBe('boston-fern');
  expect(state.looks.get('cat')).toEqual({idle:false});
  expect(state.works.size).toBe(0);
  expect((await readSyncEvents(p,db,['growth_piece']))).toHaveLength(0);
});
it.each([false, true])('keeps deletion and selection boundaries when reusing an artwork id (sealed: %s)', async sealed => {
  const commit = async (edit: Parameters<typeof commitGarden>[2]) => commitGarden(p, (await readGarden(p)).stamp, edit);
  await commit({ id: 'cat', apply: true, look: {} });
  await commit({ ...save, work: { ...work, revision: 10, name: 'Deleted work' } });
  if (sealed) {
    const batch = (await pendingSyncBatch(p))!;
    await confirmSyncBatch(p, batch.deviceId, batch.batchId, batch.hash);
  }
  await commit({ id: work.id, remove: true });
  await commit({ ...save, apply: false });
  await commit({ ...save, apply: false, work: { ...work, name: 'New work', revision: 2 } });
  const state = await readGarden(p);
  expect(state.works.get(work.id)?.work.name).toBe('New work');
  expect(state.selected).toBe('boston-fern');
  expect((await activeGarden(p)).selected).toBe(state.selected);
  const restored = await importBackup(await inspectBackup(await exportBackup(p)));
  expect(await readGarden(restored)).toEqual(state);
});
it('materializes only a checked complete version and can recover when missing pieces arrive out of order',async()=>{
  await commitGarden(p,'',save);
  const prev=await readGarden(p);
  await commitGarden(p,prev.stamp,{...save,work:{...bostonFern(),id:work.id,name:'Second',revision:2}});
  const all=await readSyncEvents(p);
  const parts=all.filter(e=>e.type==='growth_piece');
  expect(parts.length).toBeGreaterThanOrEqual(2);
  const partial=all.filter(e=>e.id!==parts.at(-1)!.id);
  expect((await projectGarden(partial.reverse())).works.get(work.id)?.work.name).toBe(work.name);
  const bad=all.map(e=>e.type==='growth_piece' && e.id===parts.at(-1)!.id?{...e,payload:{...e.payload,data:'AAAA'}}:e);
  expect(await projectGarden(bad)).toMatchObject({damaged:true,selected:work.id});
  expect((await projectGarden(all.reverse())).works.get(work.id)?.work.name).toBe('Second');
});
it('refuses an unrestorable archive until missing artwork arrives, without dropping the selection', async () => {
  await commitGarden(p, '', save);
  const piece = await syncEvents.where('[profileId+type]').equals([p, 'growth_piece']).first();
  await syncEvents.delete([p, piece!.id]);
  await expect(exportBackup(p)).rejects.toThrow('BACKUP_GROWTH_INCOMPLETE');
  expect((await readGarden(p)).damaged).toBe(true);
  await syncEvents.add(piece!);
  const copy = await importBackup(await inspectBackup(await exportBackup(p)));
  expect((await readGarden(copy)).works.get(work.id)?.work).toEqual(work);
});

it('survives profile archive, isolated GitHub protocol batches and duplicate delivery',async()=>{
  await commitGarden(p,'',save);
  const first=(await pendingSyncBatch(p))!;
  expect(first.batch.formatVersion).toBe(5);
  await expect(validateSyncBatch({...first.batch,formatVersion:1})).rejects.toThrow();
  await confirmSyncBatch(p,first.deviceId,first.batchId,first.hash);
  const copy=await importBackup(await inspectBackup(await exportBackup(p)));
  const original=await readGarden(p);
  expect(await readGarden(copy)).toEqual(original);
  await syncClocks.put({profileId:'peer',deviceId:'another',counter:0,logicalProfileId:p});
  await receiveSyncBatch('peer',first.batch,first.hash);
  await receiveSyncBatch('peer',first.batch,first.hash);
  expect(await readGarden('peer')).toEqual(original);
  expect(await syncEvents.where('profileId').equals('peer').count()).toBe(first.batch.events.length);
});

it('does not let a later choice from an older device downgrade the work',async()=>{
  await commitGarden(p,'',save);
  const first=await readSyncEvents(p);
  const old=first.find(e=>e.type==='growth_change')!;
  const next={...work,name:'Version 2',revision:2};
  await commitGarden(p,(await readGarden(p)).stamp,{...save,work:next,apply:false});
  const saved=await readGarden(p);
  expect(saved.works.get(work.id)?.work).toEqual(next);
  expect(saved.selected).toBe(work.id);
  await expect(commitGarden(p,saved.stamp,save)).rejects.toThrow('older');
  await expect(commitGarden(p,saved.stamp,{...save,work:{...next,name:'Different'}})).rejects.toThrow('older');
  const all=await readSyncEvents(p);
  const delayed={...old,id:crypto.randomUUID(),counter:100,deviceId:'second-device'};
  for(const order of [[...all,delayed],[delayed,...all.reverse()]]){
    const state=await projectGarden(order);
    expect(state.works.get(work.id)?.work).toEqual(next);
    expect(state.selected).toBe(work.id);
  }
  expect((await activeGarden(p)).works.get(work.id)?.work).toEqual(next);
});

it('uses the previous selection on a damaged index and permits a new save',async()=>{
  await commitGarden(p,'',{id:'rabbit',look:{},apply:true});
  await commitGarden(p,(await readGarden(p)).stamp,save);
  const row=(await readSyncEvents(p)).find(e=>e.type==='growth_change' && e.payload.id===work.id)!;
  await syncEvents.update([p,row.id],{payload:'bad data'});
  expect(await activeGarden(p)).toMatchObject({selected:'rabbit',damaged:true});
  await commitGarden(p,(await readGarden(p)).stamp,{id:'owl',look:{},apply:true});
  expect(await activeGarden(p)).toMatchObject({selected:'owl',damaged:true});
});

it('a split transfer can resume after an incomplete manifest and arrive in any order',async()=>{
  const large={...work,parts:work.parts.map((part,i)=>i?part:{...part,
    paths:Array.from({length:48},(_,index)=>({d:'M'+index+' 0'+' '.repeat(7900)+'L1 2L9 18Z',fill:'#a3b751'}))})};
  await commitGarden(p,'',{...save,work:large});
  const batches=[];
  for(;;){
    const current=await pendingSyncBatch(p);
    if(!current)break;
    batches.push(current);
    await confirmSyncBatch(p,current.deviceId,current.batchId,current.hash);
  }
  expect(batches.length).toBeGreaterThanOrEqual(3);
  await syncClocks.put({profileId:'peer',deviceId:'second-device',counter:0,logicalProfileId:p});
  for(const [i,{batch,hash}] of batches.reverse().entries()){
    await receiveSyncBatch('peer',batch,hash);
    if(i===0)expect(await activeGarden('peer')).toMatchObject({selected:'boston-fern',damaged:true});
  }
  const state=await activeGarden('peer');
  expect(state.damaged).toBe(false);
  expect(state.works.get(work.id)?.work).toEqual(large);
});


it('projects a sealed legacy fern selection and paint without rewriting the archive or old batch',async()=>{
  const look={colors:{stem:'#247655'},base:'pot' as const};
  await appendSyncEvent(p,{type:'growth_change',payload:{id:'fern',apply:true,look}});
  const first=(await pendingSyncBatch(p))!;
  await confirmSyncBatch(p,first.deviceId,first.batchId,first.hash);
  const copy=await importBackup(await inspectBackup(await exportBackup(p)));
  for(const profile of [p,copy]){
    const saved=await readGarden(profile);
    expect(saved).toMatchObject({selected:'boston-fern',damaged:false});
    expect(saved.looks.get('boston-fern')).toEqual(look);
    expect(saved.looks.has('fern')).toBe(false);
    expect((await activeGarden(profile)).selected).toEqual('boston-fern');
  }
  await commitGarden(p,(await readGarden(p)).stamp,{id:'boston-fern',apply:true,look:{base:'bowl'}});
  expect((await readGarden(p)).looks.get('boston-fern')).toEqual({base:'bowl'});
  const events=await readSyncEvents(p,db,['growth_change']);
  expect(events.map(event=>(event.payload as {id:string}).id)).toEqual(['fern','boston-fern']);
  expect((await validateSyncBatch(first.batch)).hash).toBe(first.hash);
});

