import { unzlibSync } from 'fflate';

export type WordPack = { language:string; size:number; packed:string };
const invalid=()=>{throw Error('MORPH_DATA')};

// The pre-cache validates each JS chunk. Also check the bounded, decoded
// dictionary before publishing an index to the synchronous analyzer.
export function decodeWordPack(id:string,pack:WordPack):unknown {
  try {
    const {size,packed}=pack;
    if(pack.language!==id || !Number.isSafeInteger(size) || size<1 || size>16*1024*1024 || packed.length>8*1024*1024)invalid();
    const binary=atob(packed);
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    const raw=unzlibSync(bytes,{out:new Uint8Array(size+1)});
    if(raw.length!==size)invalid();
    // fflate's synchronous decoder skips the zlib Adler-32 trailer.
    let a=1,b=0;
    for(let i=0;i<size;) {
      const end=Math.min(size,i+5552);
      while(i<end){a+=raw[i++];b+=a}
      a%=65521;b%=65521;
    }
    if(new DataView(bytes.buffer).getUint32(bytes.length-4)!==b*65536+a)invalid();
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  }catch(cause){throw Error('MORPH_DATA',{cause})}
}
