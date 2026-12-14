import { zipSync } from 'fflate';
import { unpackZip } from '../data/zip';
import { limits, maxZip } from './limits';

export type Files = Record<string,Uint8Array>;
export type ArchiveJob = {pack:Files}|{unpack:Uint8Array};
export const assetName = /^assets\/[a-z][a-z0-9_-]{0,47}\.(?:svg|png|webp|jpg|jpeg)$/;

export function archive(job:ArchiveJob) {
  if('pack' in job)return zipSync(job.pack,{level:4});
  return unpackZip(job.unpack,{maxCompressed:maxZip,maxExpanded:limits.bytes,maxFiles:limits.assets+2,allowDirectories:true,
    allowName:(name,dir)=>dir ? name==='assets' : name==='work.json'||assetName.test(name),error:'GROWTH'});
}

