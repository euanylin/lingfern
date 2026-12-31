import { archive, type ArchiveJob } from './archive';

self.addEventListener('messageerror',()=>self.postMessage({error:'GROWTH_ZIP'}));
self.addEventListener('message',({data}:MessageEvent<ArchiveJob>)=>{
  try { self.postMessage({value:archive(data)}); }
  catch (error) { self.postMessage({error:error instanceof Error?error.message:'GROWTH_ZIP'}); }
});

