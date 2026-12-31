import { decodeBase64 } from '../shared/base64';
import { graphemePrefix } from '../shared/graphemes';
import { archive, assetName, type ArchiveJob, type Files } from './archive';
import { maxZip } from './limits';
import { bitmapAsset, prepareWork, vectorAsset, type Prepared } from './assets';
import { byteSize, checkWork, format, JsonSyntaxError, limits, newId, WorkError, type Part, type Work } from './work';

const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8',{fatal:true});
const bitmapTypes: Record<string,string> = {png:'image/png', webp:'image/webp', jpeg:'image/jpeg', jpg:'image/jpeg'};

// Reuse the bounded backup decoder to check directories, sizes, CRC and actual inflated bytes.
function processArchive(job:{pack:Files}):Promise<Uint8Array>;
function processArchive(job:{unpack:Uint8Array}):Promise<Files>;
async function processArchive(job:ArchiveJob) {
  if(typeof Worker==='undefined')return archive(job);
  const worker=new Worker(new URL('./archive.worker.ts',import.meta.url),{type:'module'});
  try {
    return await new Promise<Files|Uint8Array>((resolve,reject)=>{
      worker.onmessage=({data})=>data.error?reject(new Error(data.error)):resolve(data.value);
      const fail=()=>reject(new WorkError('ZIP','damaged'));
      worker.addEventListener('error',fail);
      worker.addEventListener('messageerror',fail);
      worker.postMessage(job);
    });
  } finally {worker.terminate();}
}

export function workText(value:unknown){
  const pretty=JSON.stringify(value,null,2);
  return byteSize(pretty)<=limits.bytes?pretty:JSON.stringify(value);
}
export function parseJSON(text: string): unknown {
  if (byteSize(text)>limits.bytes) throw new WorkError('JSON','large');
  try { return JSON.parse(text); } catch (error) { throw new JsonSyntaxError(text,error); }
}

async function unpack(bytes: Uint8Array) {
  let files;
  try {
    files = await processArchive({unpack:bytes});
  } catch (e) { if(e instanceof WorkError)throw e; throw new WorkError('ZIP', e instanceof Error && e.message==='GROWTH_SIZE'?'large':'unsafe'); }
  if (!files['work.json']) throw new WorkError('work.json','missing');
  const work = checkWork(parseJSON(decoder.decode(files['work.json'])));
  const used = new Set(['work.json']);
  for (const [id,name] of Object.entries(work.assets ?? {})) {
    if (!name.startsWith('assets/')) continue;
    if (!assetName.test(name) || !files[name]) throw new WorkError(graphemePrefix(name,80),'missing');
    used.add(name);
    if (name.slice(7,name.lastIndexOf('.'))!==id) throw new WorkError('assets.'+id);
    work.assets![id] = name.endsWith('.svg') ? (await vectorAsset(decoder.decode(files[name]),name)).src :
      (await bitmapAsset(files[name],name,bitmapTypes[name.split('.').at(-1)!])).src;
  }
  for(const name of Object.keys(files)) if(!used.has(name)) throw new WorkError(name);
  return prepareWork(work);
}

export async function exportPackage(raw: Work) {
  const {work} = await prepareWork(raw);
  const files: Files = {}, paths:Record<string,string> = {};
  for (const [key,src] of Object.entries(work.assets ?? {})) {
    const svg = src.trim().startsWith('<');
    const name = 'assets/' + key + '.' + (svg ? 'svg' : src.slice(11,src.indexOf(';')));
    files[name] = svg ? encoder.encode(src) : decodeBase64(src.split(',')[1]);
    paths[key] = name;
  }
  files['work.json'] = encoder.encode(JSON.stringify(work.assets ? {...work,assets:paths} : work));
  // Separate asset paths can push a valid work over the extraction limit.
  const expanded=Object.values(files).reduce((size,file)=>size+file.byteLength,0);
  const pack=expanded<=limits.bytes ? files : {'work.json':encoder.encode(JSON.stringify(work))};
  const packed=await processArchive({pack});
  return new Blob([new Uint8Array(packed)],{type:'application/zip'});
}

export function imageLabel(name:string, fallback:string) {
  return graphemePrefix(name.replace(/\.[^.]+$/,'').trim(),64) || fallback;
}

export async function importWork(input: File | string, category: Work['category'], title: string): Promise<Prepared> {
  if (typeof input === 'string' ? byteSize(input)>limits.bytes : input.size>maxZip) throw new WorkError('file','large');
  const file = typeof input !== 'string';
  const name = file ? input.name : title;
  const ext = file ? name.split('.').at(-1)!.toLowerCase() : input.trim().startsWith('<') ? 'svg' : 'json';
  try {
    const bytes = file ? new Uint8Array(await input.arrayBuffer()) : encoder.encode(input);
    if (ext==='zip') return await unpack(bytes);
    if (ext==='json') return await prepareWork(parseJSON(decoder.decode(bytes)));
    if (ext!=='svg' && !Object.hasOwn(bitmapTypes,ext)) throw new WorkError(name);
    const {src} = ext==='svg' ? await vectorAsset(decoder.decode(bytes),name) : await bitmapAsset(bytes,name,bitmapTypes[ext]);
    return await prepareWork({format,version:1,revision:1,id:newId(),name:imageLabel(name,title),
      category,viewBox:[0,0,240,180],colors:{},stages:[{at:0,name:title}],thumbnail:0,assets:{image:src},parts:[{id:'image',asset:'image'}]});
  } catch (e) { if (e instanceof WorkError) throw e; throw new WorkError(name,'damaged'); }
}

// Only append to simple image sequences. A hand-authored timeline, pivot or
// motion track must not be silently replaced by the crossfade helper.
function stagePart(base:Work,p:Part,i:number,stages:Work['stages']):Part {
  return {...p,pivot:[base.viewBox[0]+base.viewBox[2]/2,base.viewBox[1]+base.viewBox[3]],
    frames:[
      ...(i ? [{at:stages[i-1].at,sx:.88,sy:.88,opacity:0}] : []),
      {at:stages[i].at,opacity:1},
      ...(i+1<stages.length ? [{at:stages[i+1].at,sx:1.03,sy:1.03,opacity:0}] : []),
    ]};
}
export function canAddStage(work:Work) {
  if(!work.assets || work.stages.length!==work.parts.length || work.parts.length>=12)return false;
  return work.parts.every((p,i)=>{
    if(!p.asset || p.paths || p.parent || p.motion || p.variant || p.effect)return false;
    if(work.parts.length===1)return !p.frames && !p.pivot;
    const expected=stagePart(work,p,i,work.stages);
    return JSON.stringify(expected.pivot)===JSON.stringify(p.pivot)
      && JSON.stringify(expected.frames)===JSON.stringify(p.frames);
  });
}
// Crossfade whole supplied stages. Never infer a skeleton or recolour a photo.
export async function addStage(base: Work, next: Work, label: string) {
  const source = next.assets?.image;
  if (!source || next.parts.length!==1 || !canAddStage(base)) throw new WorkError('assets.image');
  let n=base.parts.length;
  while(base.assets?.['stage-'+n] || base.parts.some(p=>p.id==='stage-'+n))n++;
  const id='stage-'+n;
  const stages = [...base.stages,{at:1,name:label}].map((s,i)=>({...s,at:i/base.parts.length}));
  const parts = [...base.parts,{id, asset:id}].map((p,i)=>stagePart(base,p,i,stages));
  return prepareWork({...base,stages,parts,thumbnail:1,assets:{...base.assets,[id]:source}});
}
