import { sequence, type Builtin } from './catalogue';
import { format, type Frame, type Ink, type Motion, type Part, type Point, type Work } from './work';

export const round = (n: number) => +n.toFixed(2);
export const xy = (x: number,y: number) => round(x) + ' ' + round(y);
export const fill = (d: string, color: string, opacity?: number): Ink => ({ d, fill:color, ...(opacity !== undefined && { opacity }) });
export const stroke = (d: string, color: string, width: number, opacity?: number): Ink => ({ ...fill(d,'none',opacity), stroke:color, width });
export function oval(x: number, y: number, w: number, h: number, color: string, opacity?: number): Ink {
  const k = .55228;
  return fill(`M${xy(x-w,y)}C${xy(x-w,y-k*h)} ${xy(x-k*w,y-h)} ${xy(x,y-h)} ${xy(x+k*w,y-h)} ${xy(x+w,y-k*h)} ${xy(x+w,y)} ${xy(x+w,y+k*h)} ${xy(x+k*w,y+h)} ${xy(x,y+h)} ${xy(x-k*w,y+h)} ${xy(x-w,y+k*h)} ${xy(x-w,y)}Z`,color,opacity);
}
export const white = '#ffffff', dark = '#102433';
export const shade = (d: string, opacity = .16) => fill(d,dark,opacity);
export const shine = (d: string, opacity = .3) => fill(d,white,opacity);
export function part(id: string, paths: Ink[], pivot: Point, rest: Partial<Part> = {}): Part {
  return { id, pivot, ...(paths.length && { paths }), ...rest };
}
export const idle = (angle: number, ms = 5400, delay = 0, extra: Partial<Motion> = {}): Motion => ({trigger:'idle',ms,delay,angle,...extra});
export const tap = (angle: number, y = 0, delay = 0, extra: Partial<Motion> = {}): Motion => ({trigger:'tap',ms:850,delay,angle,y,easing:'soft',...extra});
export const grow = (angle = 0, sy = .09, delay = 0): Motion => ({trigger:'grow',ms:1400,angle,sy,delay,easing:'soft'});
export function unfold(from: number, to: number, angle = 0, end = 1): Frame[] {
  return [{ at:from, sx:.02, sy:.02, angle, opacity:0 },
    { at:round(from + .32*(to-from)), sx:end*.48, sy:end*.6, angle:angle*.4, opacity:1 },
    { at:to, sx:end, sy:end }];
}

// Allow the full extension of horns, ears and wing tips at 150% motion.
// Each illustration uses one frame at every age, including during a tap.
const headroom: Partial<Record<Builtin,number>> = {
  'boston-fern':14, cactus:32, jackalope:45, rabbit:34,
  dragon:28, wyvern:30, unicorn:34, deer:36, griffin:24,
};
export function art(id: Builtin, category: Work['category'], colors: Work['colors'], parts: Part[]): Work {
  const count = category === 'plant' ? 6 : sequence(id) === 'coat' ? 5 : 6;
  const stages = Array.from({length:count},(_,i) => ({at:i/(count-1), name:sequence(id) + '-' + i}));
  // Frame a young shoot more closely, then ease back to leave room for the crown.
  const plant=category==='plant';
  const tree=['pine','maple','oak','ginkgo'].includes(id);
  const camera = plant ? (id==='boston-fern'?1.16:tree?1.32:1.38)
    : ['cerberus','dragon','long'].includes(id)?1.08:1.29;
  const mid=id==='boston-fern'?1.14:tree?1.12:1.04;
  const base=id==='lotus'?158:id==='boston-fern'?171:plant&&!tree?165:168;
  parts=parts.map(p=>p.parent||p.effect?p:{...p,parent:'canopy'});
  parts.unshift(part('canopy',[],[120,base],{frames:[
    {at:0,sx:camera,sy:camera},{at:tree?.22:plant?.19:.35,sx:mid,sy:mid},{at:tree?.45:plant?.37:.7},
  ]}));
  const used = new Set(parts.flatMap(p => p.paths?.flatMap(path => [path.fill, path.stroke]) ?? []));
  const top = headroom[id]??(plant?16:21);
  const bottom = id==='maidenhair'?21:id==='cactus'?12:id==='long'?6:id==='phoenix' || id==='kyubi'?8:['harefoot','staghorn','bamboo','sunflower','rose','wisteria'].includes(id)?10:0;
  const wide = id==='long'?31:id==='cactus'?28:0;
  return { format, version:1, id, revision:1, category, name:id, stages, thumbnail:1,
    viewBox:[-wide || 0,-top,240+2*wide,180+top+bottom],
    colors:Object.fromEntries(Object.entries(colors).filter(([key]) => used.has('$' + key))), parts };
}

// A tapered blade follows its midrib. Offset is normal to the stem, in canvas units.
export function blade(x: number,y: number, tx: number,ty: number, width: number, color: string, arc = 0) {
  const dx = tx-x, dy = ty-y, len = Math.hypot(dx,dy) || 1;
  const p = (t:number,n:number) => xy(x+dx*t-dy*n/len,y+dy*t+dx*n/len);
  return fill(`M${p(0,0)}C${p(.26,width+arc)} ${p(.62,width*.78+arc)} ${p(1,0)}C${p(.56,arc-width*.56)} ${p(.28,arc-width*.94)} ${p(0,0)}Z`,color);
}
