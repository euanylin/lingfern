// Hue is a continuous angle. Saturation and brightness are fractions, so
// converting an imported colour to the controls and back keeps all 24 bits.
export type Hsv = {h:number;s:number;v:number};
export const rgb = (value:string) => [1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
export const toHex = (channels:number[]) => '#'+channels.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');

export function toHsv(value:string, lastHue=0):Hsv {
  const [r,g,b]=rgb(value);
  const max=Math.max(r,g,b), delta=max-Math.min(r,g,b);
  if(!delta)return {h:lastHue,s:0,v:max/255};
  const sector=max===r?(g-b)/delta:max===g?(b-r)/delta+2:(r-g)/delta+4;
  return {h:((sector+6)%6)*60,s:delta/max,v:max/255};
}

export function fromHsv({h,s,v}:Hsv) {
  return toHex([5,3,1].map(offset=>{
    const k=(offset+h/60)%6;
    return 255*v*(1-s*Math.max(0,Math.min(k,4-k,1)));
  }));
}

