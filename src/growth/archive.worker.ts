import { archive, type ArchiveJob } from './archive';

self.addEventListener('message',({data}:MessageEvent<ArchiveJob>)=>{
  try { self.postMessage({value:archive(data)}); }
  catch (error) { self.postMessage({error:error instanceof Error?error.message:'GROWTH_ZIP'}); }
});

