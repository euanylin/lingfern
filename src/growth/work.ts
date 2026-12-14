import { z } from 'zod';
import { hex, identifier, palette } from './appearance';

import { limits } from './limits';
export { limits };
export const format = 'lingfern.growth';
const text = (size: number) => z.string().min(1).max(size).regex(/^(?=.*\S)[^\u0000-\u001f\u007f]+$/);
const coord = z.number().min(-4096).max(4096);
const delta = z.number().min(-512).max(512);
const positive = z.number().min(1).max(4096);
const unit = z.number().min(0).max(1);
const time = z.number().min(0).max(2);
const scale = z.number().min(-3).max(3);
const point = z.tuple([coord, coord]);
const paint = z.union([hex, z.string().regex(/^\$[a-z][a-z0-9_-]{0,47}$/), z.literal('none')]);
const d = z.string().max(8192).regex(/^\s*[Mm][MmLlHhVvQqTtCcSsAaZzEe0-9.,+\s-]+$/);
const path = z.strictObject({
  d, fill: paint, stroke: paint.optional(), width: z.number().positive().max(40).optional(),
  opacity: unit.optional(),
  morph: z.strictObject({ d, from: time, to: time }).optional(),
});
const frame = z.strictObject({
  at: time, x: delta.optional(), y: delta.optional(), angle: z.number().min(-360).max(360).optional(),
  sx: scale.optional(), sy: scale.optional(), opacity: unit.optional(),
});
const motion = z.strictObject({
  trigger: z.enum(['idle', 'tap', 'grow']), ms: z.number().int().min(250).max(20_000),
  delay: z.number().int().min(0).max(5000).optional(), easing: z.enum(['sine', 'soft', 'blink']).optional(),
  angle: z.number().min(-45).max(45).optional(), x: delta.optional(), y: delta.optional(),
  sx: z.number().min(-1).max(.5).optional(), sy: z.number().min(-1).max(.5).optional(),
  bend: z.number().min(-15).max(15).optional(),
});
const part = z.strictObject({
  id: identifier, parent: identifier.optional(), pivot: point.optional(),
  paths: z.array(path).max(100).optional(), asset: identifier.optional(),
  frames: z.array(frame).min(1).max(16).optional(), motion: z.array(motion).min(1).max(3).optional(),
  variant: z.enum(['standard', 'alternate']).optional(), effect: z.literal(true).optional(),
});
export const workSchema = z.strictObject({
  format: z.literal(format), version: z.literal(1), id: identifier, revision: z.number().int().min(1).max(1_000_000),
  name: text(64), category: z.enum(['plant', 'animal']),
  author: text(100).optional(), source: text(300).optional(), license: text(160).optional(),
  viewBox: z.tuple([coord, coord, positive, positive]),
  stages: z.array(z.strictObject({ at: unit, name: text(64) })).min(1).max(12),
  thumbnail: time, colors: palette, assets: z.record(identifier, z.string().min(1).max(limits.asset)).meta({maxProperties:limits.assets}).optional(),
  parts: z.array(part).min(1).max(limits.parts),
});
export type Work = z.infer<typeof workSchema>;
export type Part = Work['parts'][number];
export type Ink = z.infer<typeof path>;
export type Frame = z.infer<typeof frame>;
export type Motion = z.infer<typeof motion>;
export type Point = [number, number];
export type Problem = 'invalid' | 'missing' | 'unsafe' | 'large' | 'version' | 'conflict' | 'damaged' | 'older' | 'secret';
export class WorkError extends Error {
  readonly field: string;
  readonly code: Problem;
  constructor(field: string, code: Problem = 'invalid') {
    super(field + ' · ' + code);
    this.field = field;
    this.code = code;
  }
}

export class JsonSyntaxError extends WorkError {
  readonly location?: {line:number;column:number};
  constructor(text:string,error:unknown){
    super('JSON');
    if(!(error instanceof SyntaxError))return;
    // Do not expose parser messages, which may contain excerpts of the file.
    const point=/line (\d+) (?:at )?column (\d+)/i.exec(error.message);
    if(point)this.location={line:Number(point[1]),column:Number(point[2])};
    else {
      const offset=/position (\d+)/i.exec(error.message)?.[1];
      const position=offset?Number(offset):/unexpected end/i.test(error.message)?text.length:missingValue(text);
      if(position===undefined)return;
      const prefix=text.slice(0,position).replace(/\r\n?/g,'\n');
      this.location={line:1+(prefix.match(/\n/g)?.length??0),column:prefix.length-prefix.lastIndexOf('\n')};
    }
  }
}

// Some engines only quote a fragment for a missing value. Skip quoted
// strings rather than treating punctuation inside SVG and names as JSON.
function missingValue(text:string){
  let previous='',quoted=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(quoted && char==='\\'){i++;continue;}
    if(char==='"')quoted=!quoted;
    if(quoted || /\s/.test(char))continue;
    if((previous===':' || previous===',') && /[,}\]]/.test(char))return i;
    if(previous==='[' && char===',')return i;
    previous=char;
  }
}

export const numberPattern = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[Ee][-+]?\d+)?/g;
const commandCount: Record<string, number> = { m:2, l:2, h:1, v:1, c:6, s:4, q:4, t:2, a:7, z:0 };
export function pathCost(value: string, field: string) {
  if (!d.safeParse(value).success || /,\s*,|,\s*[a-zA-Z]|[a-zA-Z]\s*,|,\s*$/.test(value)) throw new WorkError(field);
  const lex = new RegExp(numberPattern.source + '|[a-zA-Z]', 'g');
  const tokens:string[]=[];
  let end=0, draws=false;
  for(const match of value.matchAll(lex)){
    if (!/^[,\s]*$/.test(value.slice(end,match.index)))throw new WorkError(field);
    tokens.push(match[0]);
    end=match.index!+match[0].length;
  }
  if(value.slice(end).trim())throw new WorkError(field);
  let count = 0, size = 0, command = '';
  for (const token of [...tokens, 'z']) {
    const key = token.toLowerCase();
    if (Object.hasOwn(commandCount, key)) {
      if (size && (!count || count % size)) throw new WorkError(field);
      if (size && (command!=='m' || count>=4))draws=true;
      command = key; size = commandCount[key]; count = 0;
    } else {
      const n = Number(token);
      if (!size || !Number.isFinite(n) || Math.abs(n) > 8192) throw new WorkError(field);
      if (command === 'a' && (([3,4].includes(count % 7) && token !== '0' && token !== '1') || (count % 7 < 2 && n < 0))) throw new WorkError(field);
      count++;
    }
  }
  if(!draws)throw new WorkError(field);
  return tokens.length;
}
export const byteSize = (s: string) => new TextEncoder().encode(s).length;

// Structural and semantic checks run for every source, including backups and AI.
// The asset decoder makes the final checks before a work can be displayed.
export function checkWork(value: unknown): Work {
  if(value && typeof value==='object'){
    const parts=Reflect.get(value,'parts'),assets=Reflect.get(value,'assets'),colors=Reflect.get(value,'colors');
    if(Array.isArray(parts) && parts.length>limits.parts)throw new WorkError('parts','large');
    if(assets && typeof assets==='object' && Object.keys(assets).length>limits.assets)throw new WorkError('assets','large');
    if(colors && typeof colors==='object' && Object.keys(colors).length>16)throw new WorkError('colors','large');
    if(Array.isArray(parts))for(const [i,p] of parts.entries()) {
      if (!p || typeof p!=='object')continue;
      for (const [key,n] of Object.entries({paths:100,frames:16,motion:3})) {
        const list=Reflect.get(p,key);
        if(Array.isArray(list) && list.length>n)throw new WorkError('parts.'+i+'.'+key,'large');
      }
    }
  }
  const result = workSchema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = [...issue.path, ...('keys' in issue ? issue.keys : [])].join('.') || 'JSON';
    throw new WorkError(field.slice(0,100), field === 'version' ? 'version' : issue.code === 'too_big' ? 'large' : 'invalid');
  }
  const work = result.data;
  if (byteSize(JSON.stringify(work)) > limits.bytes) throw new WorkError('JSON', 'large');
  const { parts, stages, assets = {}, colors } = work;
  if (Object.keys(assets).length > limits.assets) throw new WorkError('assets', 'large');
  if (stages[0].at !== 0 || (stages.length > 1 && stages.at(-1)!.at !== 1)
    || stages.some((s,i) => i && s.at <= stages[i-1].at)) throw new WorkError('stages.at');
  let paths = 0, numbers = 0, motions = 0, dynamicTokens = 0;
  const depth = new Map<string,number>();
  const bound = new Set<string>(), refs = new Set<string>();
  let varies = false, changesAfterMaturity = false;
  const hasVariant=parts.some(p=>p.variant);
  const beginnings:Map<string,boolean>[] = hasVariant?[new Map(),new Map()]:[new Map()];
  const visible=beginnings.map(()=>false);
  for (const [index, p] of parts.entries()) {
    const field = `parts.${index} (${p.id})`;
    if (depth.has(p.id)) throw new WorkError(field + '.id');
    if (p.parent && !depth.has(p.parent)) throw new WorkError(field + '.parent', 'missing');
    const level = p.parent ? depth.get(p.parent)! + 1 : 1;
    if (level > limits.depth) throw new WorkError(field + '.parent', 'large');
    depth.set(p.id,level);
    if (p.asset) {
      if (!Object.hasOwn(assets,p.asset)) throw new WorkError('assets.' + p.asset,'missing');
      refs.add(p.asset);
    }
    if (!p.asset && !p.paths?.length && !parts.some(c => c.parent === p.id)) throw new WorkError(field + '.paths','missing');
    if (p.frames?.some((f,i,a) => i && f.at <= a[i-1].at)) throw new WorkError(field + '.frames.at');
    const poseKey=(f:Frame)=>[f.x??0,f.y??0,f.sx??1,f.sy??1,f.angle??0,f.opacity??1].join(',');
    p.frames?.forEach((frame,i,frames)=>{
      if (!i || poseKey(frames[i-1])===poseKey(frame))return;
      if(frames[i-1].at<1)varies=true;
      else changesAfterMaturity=true;
    });
    // Every supported variation must be visible even before the first lesson
    // and with all optional effects disabled.
    const first=p.frames?.[0];
    beginnings.forEach((parents,index)=>{
      const shown=(!p.parent || parents.get(p.parent)===true) && !p.effect
        && (!p.variant || p.variant===(index?'alternate':'standard')) && first?.opacity!==0 && first?.sx!==0 && first?.sy!==0;
      parents.set(p.id,shown);
      if(shown && (p.asset || p.paths?.some(path=>path.opacity!==0)))visible[index]=true;
    });
    const triggers = new Set<string>();
    for (const m of p.motion ?? []) {
      if (triggers.has(m.trigger) || !(m.x || m.y || m.sx || m.sy || m.angle || m.bend)
          || (m.trigger !== 'idle' && (m.ms > 3000 || (m.delay ?? 0) > 800))) throw new WorkError(field + '.motion');
      triggers.add(m.trigger);
      if (m.bend && (!p.paths?.length || p.paths.some(path => /[mlhvqtscAaHV]/.test(path.d)))) throw new WorkError(field + '.motion.bend');
      motions++;
    }
    for (const [n, line] of (p.paths ?? []).entries()) {
      const key = field + '.paths.' + n;
      paths++;
      const cost=pathCost(line.d,key + '.d');
      numbers+=cost;
      if (line.morph || p.motion?.some(m=>m.bend))dynamicTokens+=cost;
      if (line.fill === 'none' && (!line.stroke || line.stroke === 'none')) throw new WorkError(key + '.fill');
      if (line.width && (!line.stroke || line.stroke === 'none')) throw new WorkError(key + '.width');
      for (const c of [line.fill, line.stroke]) if (c?.startsWith('$')) {
        if (!Object.hasOwn(colors,c.slice(1))) throw new WorkError('colors.' + c.slice(1), 'missing');
        bound.add(c.slice(1));
      }
      if (line.morph) {
        if(line.d!==line.morph.d) {
          if(line.morph.from<1)varies=true;
          else changesAfterMaturity=true;
        }
        numbers += pathCost(line.morph.d,key + '.morph.d');
        const pattern = (s: string) => s.replace(numberPattern,'#').replace(/[\s,]/g,'');
        if (line.morph.from >= line.morph.to || /[Aa]/.test(line.d) || pattern(line.d) !== pattern(line.morph.d)) throw new WorkError(key + '.morph');
      }
      if (paths > limits.paths || numbers > limits.numbers || dynamicTokens>limits.dynamicTokens) throw new WorkError(key,'large');
    }
  }
  if (motions > limits.motions) throw new WorkError('motion','large');
  if (visible.includes(false)) throw new WorkError('parts[0].opacity','missing');
  if (stages.length===1 && (varies || changesAfterMaturity)) throw new WorkError('stages','missing');
  if (stages.length > 1 && !varies) throw new WorkError('parts.frames','missing');
  for (const id of Object.keys(colors)) if (!bound.has(id)) throw new WorkError('colors.' + id);
  for (const id of Object.keys(assets)) if (!refs.has(id)) throw new WorkError('assets.' + id);
  return work;
}

export function capabilities(work: Work) {
  const has = (trigger: Motion['trigger']) => work.parts.some(p => p.motion?.some(m => m.trigger === trigger));
  return { idle: has('idle'), tap: has('tap'), grow: has('grow'), growth: work.stages.length > 1,
    variant: work.parts.some(p => p.variant), effects: work.parts.some(p => p.effect), colors: Object.keys(work.colors) };
}
export const newId = () => 'work-' + crypto.randomUUID();
