import { decodeBase64, encodeBase64 } from '../shared/base64';
import { sha256Hex as digest } from '../shared/digest';
import { isChatRemoved, removeTargetChats, sameConversation, storeChat, type Conversation } from './assistantChats';
import { db, profiles, settings, syncClocks, syncEvents } from './db';
import { appendSyncEvent, type StoredEvent } from './sync';
import { canonicalJson, compareSyncEvents, syncEventSchema, type SyncEvent } from '../shared/sync';
import { defaultId, isBuiltin, restoredId } from '../growth/catalogue';
import { appearanceSchema, type Appearance } from '../growth/appearance';
import { prepareWork, type Prepared } from '../growth/assets';
import { limits, WorkError, type Work } from '../growth/work';

type Change = Extract<SyncEvent,{type:'growth_change'}>;
type Save = Exclude<Change['payload'],{remove:true}>;
type Art = NonNullable<Save['art']>;
export type Garden = {
  selected:string; looks:Map<string,Appearance>; works:Map<string,Prepared>; stamp:string; damaged:boolean;
};
export function emptyGarden(): Garden {
  return { selected:defaultId,looks:new Map(),works:new Map(),stamp:'',damaged:false };
}
const encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
const pieceSize=126000;
const byteBudget=16_000_000;
async function pack(work: Work, pieces: Map<string,string>): Promise<Art> {
  async function split(text:string) {
    const bytes=encoder.encode(text), keys:string[]=[];
    for (let i=0;i<bytes.length;i+=pieceSize) {
      const chunk=bytes.slice(i,i+pieceSize), key=await digest(chunk);
      pieces.set(key,encodeBase64(chunk)); keys.push(key);
    }
    return keys;
  }
  const { assets, ...body }=work;
  const refs:Art['assets']={};
  for (const [id,src] of Object.entries(assets??{})) refs[id]=await split(src);
  return {revision:work.revision,body:await split(canonicalJson(body)),assets:refs};
}

async function restore(id:string, art:Art, pieces:Map<string,string[]>) {
  let bytes=0;
  async function join(keys:string[]) {
    const chunks:Uint8Array[]=[];
    let size=0;
    for (const key of keys) {
      let part;
      for (const candidate of pieces.get(key)??[]) {
        try {
          const data=decodeBase64(candidate);
          if (await digest(data)===key) {part=data;break;}
        } catch { /* A valid redundant copy may follow. */ }
      }
      if (!part || (bytes+=part.byteLength)>limits.bytes) throw new WorkError(key,'damaged');
      chunks.push(part);size+=part.length;
    }
    const data = new Uint8Array(size);
    let index=0;
    for(const chunk of chunks){data.set(chunk,index);index+=chunk.length;}
    return decoder.decode(data);
  }
  const body=JSON.parse(await join(art.body));
  if (!body || body.id!==id || (art.revision!==undefined && body.revision!==art.revision) || 'assets' in body) throw new WorkError(id,'damaged');
  const assets:Record<string,string>={};
  for(const [key,refs] of Object.entries(art.assets)) assets[key]=await join(refs);
  return prepareWork({...body,...(Object.keys(assets).length && {assets})});
}
// Include arrivals as well as manifests. A missing chunk completing a remote
// version while an editor is open must also invalidate that editor's base.
const stamp=(events:readonly SyncEvent[])=>events.filter(e=>e.type==='growth_change'||e.type==='growth_piece')
  .map(e=>e.id).sort().join('/');

function checkedRow({id,deviceId,counter,occurredAt,type,payload}:SyncEvent) {
  return syncEventSchema.safeParse({id,deviceId,counter,occurredAt,type,payload});
}

// Apply events in logical order. Ignore incomplete revisions to preserve the last usable
// selection and appearance.
export async function projectGarden(events: readonly SyncEvent[]): Promise<Garden> {
  const garden=emptyGarden(), pieces=new Map<string,string[]>(), changes:Change[]=[];
  for(const row of events) {
    if(row.type!=='growth_change' && row.type!=='growth_piece') continue;
    const checked=checkedRow(row);
    if(!checked.success){garden.damaged=true;continue;}
    const e=checked.data;
    if(e.type==='growth_change') changes.push(e);
    if(e.type==='growth_piece'){
      const {hash,data}=e.payload;
      if(!pieces.has(hash))pieces.set(hash,[]);
      pieces.get(hash)!.push(data);
    }
  }
  changes.sort(compareSyncEvents);
  garden.stamp=stamp(events);
  let chosen=false;
  const closed=new Set<string>();
  for(const event of changes.reverse()){
    const value=event.payload, id=restoredId(value.id);
    if('remove' in value){
      if(!chosen && value.fallback)chosen=true;
      closed.add(id);
      continue;
    }
    if(closed.has(id)) {
      if(!chosen && value.apply)chosen=true;
      continue;
    }
    // Resolve selection and colors by logical time. Keep the newest complete artwork since the
    // last deletion.
    const revision=garden.works.get(id)?.work.revision??0;
    if(value.art && (value.art.revision===undefined || value.art.revision>revision)) {
      try {
        const next=await restore(id,value.art,pieces);
        if(next.work.revision>revision)garden.works.set(id,next);
      }
      catch { garden.damaged=true; continue; }
    }
    if(!garden.looks.has(id))garden.looks.set(id,value.look);
    if(!chosen && value.apply) {garden.selected=id;chosen=true;}
  }
  return garden;
}

const rows=(profileId:string):Promise<StoredEvent[]>=>syncEvents.where('[profileId+type]')
  .anyOf([[profileId,'growth_change'],[profileId,'growth_piece']]).toArray();
export async function readGarden(profileId:string) {
  return projectGarden(await rows(profileId));
}

// Decode only Today's selection until the gallery opens. Retain the last complete version.
export async function activeGarden(profileId:string) {
  const events = await syncEvents.where('[profileId+type]').equals([profileId,'growth_change']).toArray() as Change[];
  if (!events.length) return emptyGarden();
  if(events.some(row=>!checkedRow(row).success))return readGarden(profileId);
  const active = events.slice().sort(compareSyncEvents).reverse().find(e=>
    'apply' in e.payload ? e.payload.apply : e.payload.fallback);
  const id = active && 'apply' in active.payload ? restoredId(active.payload.id) : defaultId;
  const candidates = events.filter(e=>restoredId(e.payload.id)===id);
  if (isBuiltin(id)) return projectGarden(candidates);
  const needed = new Set(candidates.flatMap(row=>hashes(row.payload)));
  const pieces = await syncEvents.where('[profileId+type]').equals([profileId,'growth_piece'])
    .filter(row=>needed.has(row.payload?.hash)).toArray();
  const result = await projectGarden([...candidates,...pieces]);
  return result.damaged || result.selected!==id ? readGarden(profileId) : result;
}

type GardenEdit = {id:string; remove:true} | {id:string; work?:Work; look:Appearance; apply:boolean; chat?:Conversation; chatTarget?:string; previousChat?:Conversation};
function hashes(value:Change['payload']){
  return 'art' in value && value.art ? [...value.art.body,...Object.values(value.art.assets).flat()] : [];
}

// Only compact unsealed local edits. Uploaded batches, recovery history and
// chunks still referenced by another work are immutable.
async function compact(profileId:string, events:StoredEvent[], next:Change['payload'], preserve:boolean) {
  const removed=new Set<string>(), referenced=new Set(hashes(next));
  let keepPrior=!('remove' in next), keepSelection=!('remove' in next) && !next.apply;
  const ordered=events.slice().sort(compareSyncEvents);
  // A queued chat may predate later offline edits. Keep the first save
  // after deletion so peers can still place the chat on the new work.
  const deletion=keepPrior?ordered.findLastIndex(row=>row.type==='growth_change' && row.payload.id===next.id && 'remove' in row.payload):-1;
  const first=deletion<0?undefined:ordered.find((row,i)=>i>deletion && row.type==='growth_change' && row.payload.id===next.id);
  for(const row of ordered.reverse()) {
    if(row.type!=='growth_change')continue;
    const p=row.payload;
    // Deletions separate reused IDs from older revisions and may reset the selection.
    if(!preserve && restoredId(p.id)===next.id && !row.batchId && !('remove' in p)) {
      if (row!==first && !keepPrior && !(keepSelection && p.apply)) {removed.add(row.id);continue;}
      keepPrior=false;
      if(p.apply)keepSelection=false;
    }
    for (const hash of hashes(p))referenced.add(hash);
  }
  const kept=new Map<string,Set<string>>();
  for(const row of events)if(row.type==='growth_piece'){
    if(!preserve && !row.batchId && !referenced.has(row.payload.hash)) {removed.add(row.id);continue;}
    let data=kept.get(row.payload.hash);
    if(!data){data=new Set();kept.set(row.payload.hash,data);}
    data.add(row.payload.data);
  }
  if(removed.size)await syncEvents.bulkDelete([...removed].map(id=>[profileId,id]));
  return kept;
}

export async function commitGarden(profileId:string, expected:string, edit:GardenEdit) {
  const pieces=new Map<string,string>();
  let payload:Change['payload'];
  if(edit.id!==restoredId(edit.id))throw new WorkError('id');
  if('remove' in edit) payload=edit;
  else {
    if (isBuiltin(edit.id) ? !!edit.work : edit.work?.id!==edit.id) throw new WorkError('id');
    const look=appearanceSchema.parse(edit.look);
    const art=edit.work ? await pack((await prepareWork(edit.work)).work,pieces) : undefined;
    payload={id:edit.id,apply:edit.apply,look,...(art && {art})};
  }
  // Digest and decode outside the transaction. Recheck the exact immutable
  // event set inside it, including late-arriving pieces.
  let preserve=false;
  if(expected && !isBuiltin(edit.id)) {
    const snapshot=await readGarden(profileId);
    if(snapshot.stamp!==expected)throw new WorkError('revision','conflict');
    preserve=snapshot.damaged;
    if('remove' in payload){
      if(snapshot.selected===edit.id)payload={...payload,fallback:true};
    } else if ('work' in edit && edit.work) {
      const previous=snapshot.works.get(edit.id)?.work;
      if(previous && (edit.work.revision<previous.revision ||
        edit.work.revision===previous.revision && canonicalJson(edit.work)!==canonicalJson(previous)))
        throw new WorkError('revision','older');
    }
  }
  return db.transaction('rw',[profiles,settings,syncEvents,syncClocks,...('remove' in edit?[db.table('syncBatches')]:[])],async ()=>{
    if(!await profiles.get(profileId))throw new WorkError('profile','conflict');
    const current=await rows(profileId);
    if(stamp(current)!==expected)throw new WorkError('revision','conflict');
    const valid=current.filter(row=>checkedRow(row).success);
    const kept=await compact(profileId,valid,payload,preserve || valid.length!==current.length);
    let bytes=[...kept.values()].reduce((sum,set)=>sum+[...set].reduce((n,s)=>n+s.length,0),0);
    for(const [hash,data] of pieces) if(!kept.get(hash)?.has(data)){
      bytes+=data.length;
      if(bytes>byteBudget)throw new WorkError('assets','large');
      await appendSyncEvent(profileId,{type:'growth_piece',payload:{hash,data}});
    }
    await appendSyncEvent(profileId,{type:'growth_change',payload});
    const scope={profileId,area:'growth' as const,target:edit.id};
    if ('remove' in edit) await removeTargetChats(scope);
    else if (edit.work && edit.chat) {
      // Saving a copy must respect a deletion on the source artwork.
      const copying = edit.chatTarget && edit.chatTarget !== edit.id;
      if (copying && await isChatRemoved({...scope,target:edit.chatTarget},edit.chat.id)) return;
      const previous = copying ? undefined : edit.previousChat;
      if (sameConversation(previous,edit.chat)) return;
      try { await storeChat(scope,edit.chat,previous); }
      catch (error) {
        if (error instanceof Error && error.message === 'CHAT_CHANGED') throw new WorkError('revision','conflict');
        throw error;
      }
    }
  });
}
