export function pause(signal:AbortSignal,ms:number) {
  return new Promise<void>((resolve,reject)=>{
    signal.throwIfAborted();
    const abort=()=>{clearTimeout(timer);reject(signal.reason);};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},ms);
    signal.addEventListener('abort',abort,{once:true});
  });
}

// Use only for idempotent operations. A timeout after submission does not prove
// that a model or external tool did not already execute.
export async function retryRead<T>(signal:AbortSignal,read:()=>Promise<T>) {
  for (let attempt=0;;attempt++) {
    signal.throwIfAborted();
    try { return await read(); }
    catch (error) {
      signal.throwIfAborted();
      const transient=error instanceof TypeError || error instanceof Error && (
        error.name==='TimeoutError' || /^SYNC_HTTP_(408|50[0234])$/.test(error.message)
        || error instanceof SyntaxError && error.message==='SYNC_RESPONSE_INVALID'
        || 'status' in error && !/^PROVIDER_(?:INVALID|AUTH|QUOTA|RATE|MODEL|BLOCKED)$/.test(error.message)
          && [408,500,502,503,504].includes(Number(error.status)));
      if (attempt>=2 || !transient) throw error;
      await pause(signal,400*2**attempt);
    }
  }
}
