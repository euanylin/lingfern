import { decodeBase64, encodeBase64 } from '../shared/base64';
import { byteSize, checkWork, limits, pathCost, WorkError, type Work } from './work';

// Never mount a provider/file-supplied node. Only these parsed values reach
// createElementNS, even for previously saved art and remote events.
export type VectorNode = { tag: string; attrs: Record<string,string>; children: VectorNode[] };
export type Asset = { src: string; vector?: VectorNode; width: number; height: number; nodes: number; cost: number };
export type Prepared = { work: Work; resources: Record<string,Asset> };
const svgNS = 'http://www.w3.org/2000/svg';
const tags = ['svg','g','defs','linearGradient','radialGradient','stop','clipPath','mask','path','circle','rect','ellipse','line','polyline','polygon'];
const geometric = 'x y width height x1 x2 y1 y2 r rx ry cx cy fx fy offset opacity fill-opacity stroke-opacity stop-opacity stroke-width stroke-miterlimit'.split(' ');
const attributes = ['id','d','points','transform','gradientTransform','viewBox','fill','stroke','stop-color','fill-rule','clip-rule',
  'clip-path','mask','gradientUnits','stroke-linecap','stroke-linejoin','xmlns','maskUnits','maskContentUnits','clipPathUnits', ...geometric];
const enums: Record<string,string[]> = {
  'fill-rule':['evenodd','nonzero'], 'clip-rule':['evenodd','nonzero'],
  'stroke-linecap':['round','square','butt'], 'stroke-linejoin':['miter','round','bevel'],
  ...Object.fromEntries(['gradientUnits','maskUnits','maskContentUnits','clipPathUnits'].map(k=>[k,['objectBoundingBox','userSpaceOnUse']])),
};
const localPaint = /^url\(#([a-zA-Z_][\w-]{0,63})\)$/;
const numeric = (s: string, field: string) => {
  if(!/^[\d+eE.,\s-]+$/.test(s) || /^\s*,|,\s*$|,\s*,/.test(s))throw new WorkError(field);
  const list = s.trim().split(/[\s,]+/).map(Number);
  if (!s.trim() || list.some(n=>!Number.isFinite(n) || Math.abs(n)>8192)) throw new WorkError(field);
  return list;
};
const header = (s: string) => s.replace(/^\s*<\?xml\s[^?]*\?>/,'').trim();
export async function vectorAsset(raw: string, field: string): Promise<Asset> {
  const source = header(raw);
  if (byteSize(source)>limits.asset || (source.match(/</g)?.length ?? 0) > 2*limits.svgNodes) throw new WorkError(field,'large');
  if (!/^<svg[\s>]/.test(source) || /<!DOCTYPE|<!ENTITY|<\?|(?:href|src|style|on\w+)\s*=|<\s*(?:script|foreignObject|style|image|use)\b/i.test(source))
    throw new WorkError(field,'unsafe');
  const parser = new DOMParser();
  const xml = parser.parseFromString(source,'image/svg+xml');
  let root = xml.documentElement;
  if (root.localName !== 'svg' || xml.querySelector('parsererror')) throw new WorkError(field);
  // Setting xmlns after parsing leaves the children in the empty namespace.
  if (!root.getAttribute('xmlns')) {
    root.removeAttribute('xmlns');
    const declared = new XMLSerializer().serializeToString(root).replace(/^<svg/, '<svg xmlns="'+svgNS+'"');
    root = parser.parseFromString(declared,'image/svg+xml').documentElement;
    if (root.namespaceURI !== svgNS || root.querySelector('parsererror')) throw new WorkError(field);
  }
  if(root.getAttribute('xmlns:xlink')==='http://www.w3.org/1999/xlink')root.removeAttribute('xmlns:xlink');
  if(['1.0','1.1','2.0'].includes(root.getAttribute('version')??''))root.removeAttribute('version');
  for(const n of ['width','height']){
    const v=root.getAttribute(n);
    if(v?.endsWith('px'))root.setAttribute(n,v.slice(0,-2));
  }
  for(const node of root.querySelectorAll('title,desc')){
    if(node.childElementCount || node.attributes.length)throw new WorkError(field+'.'+node.tagName,'unsafe');
    node.remove();
  }
  const ids = new Map<string,string>(), refs: [string,string][] = [];
  let count = 0, cost = 0;
  function parse(node: Element, depth: number, inDefinition = false): VectorNode {
    const tag = node.tagName, key = field + '.' + tag;
    if (++count > limits.svgNodes || depth > limits.depth || node.attributes.length > 32) throw new WorkError(key,'large');
    if (!tags.includes(tag) || (tag==='svg' && depth>0) || node.namespaceURI && node.namespaceURI !== svgNS
        || [...node.childNodes].some(n=>n.nodeType === 3 && !!n.textContent?.trim())) throw new WorkError(key,'unsafe');
    const attrs: Record<string,string> = {};
    for (const {name,value} of node.attributes) {
      const v = value.trim(), where = key + '.' + name;
      if (!attributes.includes(name)) throw new WorkError(where,'unsafe');
      if (name==='xmlns') { if (v!==svgNS) throw new WorkError(where); continue; }
      if (name==='id') {
        if (!/^[A-Za-z_][\w-]{0,63}$/.test(v) || ids.has(v)) throw new WorkError(where);
        ids.set(v,tag);
      } else if (name==='d') cost += pathCost(v,where);
      else if (name==='viewBox' || name==='points') {
        const n = numeric(v,where); cost += n.length;
        if (name==='viewBox' ? n.length!==4 || n[2]<=0 || n[3]<=0 : n.length%2 || n.length<4) throw new WorkError(where);
      } else if (geometric.includes(name)) {
        if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?%?$/.test(v)) throw new WorkError(where);
        numeric(v.replace('%',''),where);
      } else if (name==='transform' || name==='gradientTransform') {
        if (v.length>256 || !/^(?:(?:matrix|translate|scale|rotate|skewX|skewY)\([\-\d.Ee+, \t]+\)[, ]*){1,6}$/.test(v)) throw new WorkError(where);
        const arity:Record<string,number[]>={matrix:[6],translate:[1,2],scale:[1,2],rotate:[1,3],skewX:[1],skewY:[1]};
        for(const match of v.matchAll(/(\w+)\(([^)]+)\)/g)){
          const n=numeric(match[2],where);
          if(!arity[match[1]].includes(n.length))throw new WorkError(where);
          cost+=n.length;
        }
      } else if (Object.hasOwn(enums,name)) {
        if (!enums[name].includes(v)) throw new WorkError(where);
      } else {
        const ref = v.match(localPaint);
        if (ref && !inDefinition && !['mask','clipPath','defs'].includes(tag)) refs.push([ref[1],name]);
        else if (['clip-path','mask'].includes(name) ? v !== 'none' :
          !/^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|[a-z]{1,24}|rgba?\([\d.% ,]+\))$/i.test(v)) throw new WorkError(where,'unsafe');
      }
      attrs[name] = v;
    }
    const inside = inDefinition || ['mask','clipPath','defs','linearGradient','radialGradient'].includes(tag);
    return {tag,attrs,children:[...node.children].map(child=>parse(child,depth+1,inside))};
  }
  // Validate the original as well as the purified copy, so unsupported content
  // cannot silently disappear. Local definitions cannot reference one another.
  parse(root,0);
  const { default: purify } = await import('dompurify');
  const clean = purify.sanitize(new XMLSerializer().serializeToString(root), {
    ALLOWED_TAGS:tags, ALLOWED_ATTR:attributes, ALLOW_DATA_ATTR:false, ALLOW_ARIA_ATTR:false, PARSER_MEDIA_TYPE:'application/xhtml+xml',
  });
  ids.clear(); refs.length=0; count=0; cost=0;
  const safe = parser.parseFromString(clean,'image/svg+xml').documentElement;
  if (safe.tagName!=='svg') throw new WorkError(field,'unsafe');
  const vector = parse(safe,0);
  if (cost>limits.numbers) throw new WorkError(field,'large');
  for (const [id, attr] of refs) {
    const kind = ids.get(id);
    if (!kind || !(attr==='mask'?kind==='mask':attr==='clip-path'?kind==='clipPath':['linearGradient','radialGradient'].includes(kind)))
      throw new WorkError(field + '.#' + id,'missing');
  }
  const view = vector.attrs.viewBox ? numeric(vector.attrs.viewBox,field) : [0,0,Number(vector.attrs.width),Number(vector.attrs.height)];
  if (!(view[2]>0 && view[3]>0)) throw new WorkError(field+'.viewBox');
  const shapes=safe.querySelectorAll('path[d],polygon[points],polyline[points],line,rect[width][height],circle[r],ellipse[rx][ry]');
  if(![...shapes].some(node=>!node.closest('defs,mask,clipPath,linearGradient,radialGradient')))throw new WorkError(field+'.svg','missing');
  vector.attrs.viewBox = view.join(' ');
  return {src:clean,vector,width:view[2],height:view[3],nodes:count,cost};
}

function bitmapInfo(bytes: Uint8Array, field: string) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const tag = (n:number) => String.fromCharCode(...bytes.subarray(n,n+4));
  if (bytes.length<24) throw new WorkError(field);
  if (view.getUint32(0)===0x89504e47 && view.getUint32(4)===0x0d0a1a0a && tag(12)==='IHDR') {
    for (let p=8;p+12<=bytes.length;p+=view.getUint32(p)+12) if (tag(p+4)==='acTL') throw new WorkError(field,'unsafe');
    return {mime:'image/png',width:view.getUint32(16),height:view.getUint32(20)};
  }
  if (tag(0)==='RIFF' && tag(8)==='WEBP' && bytes.length>=30) {
    const mime='image/webp';
    if (tag(12)==='VP8X' && !(bytes[20]&2)) return {mime,width:1+(view.getUint32(24,true)&0xffffff),height:1+(view.getUint32(26,true)>>>8)};
    if (tag(12)==='VP8 ') return {mime,width:view.getUint16(26,true)&0x3fff,height:view.getUint16(28,true)&0x3fff};
    if (tag(12)==='VP8L') return {mime,width:1+(view.getUint16(21,true)&0x3fff),height:1+((view.getUint32(21,true)>>>14)&0x3fff)};
  }
  if (view.getUint16(0)===0xffd8) {
    for(let i=2;i+9<=bytes.length && bytes[i]===255;) {
      const marker = bytes[i+1];
      if (marker===255) {i++;continue;}
      if ([192,193,194].includes(marker)) return {mime:'image/jpeg',width:view.getUint16(i+7),height:view.getUint16(i+5)};
      if (marker===218 || marker===217) break;
      i+=2+view.getUint16(i+2);
    }
  }
  throw new WorkError(field);
}
export async function bitmapAsset(bytes: Uint8Array, field: string, expected?: string): Promise<Asset> {
  const info = bitmapInfo(bytes,field);
  const {mime,width,height} = info;
  if (expected && expected!==mime || !width || !height) throw new WorkError(field);
  if (width>4096 || height>4096 || width*height>limits.pixels || bytes.length>limits.asset*.75) throw new WorkError(field,'large');
  const src = 'data:' + mime + ';base64,' + encodeBase64(bytes);
  const picture = new Image();
  picture.src = src;
  try { await picture.decode(); } catch { throw new WorkError(field,'damaged'); }
  if (picture.naturalHeight * picture.naturalWidth !== width*height) throw new WorkError(field,'damaged');
  return {src, width:picture.naturalWidth, height:picture.naturalHeight, nodes:1,cost:0};
}
export async function prepareWork(value: unknown): Promise<Prepared> {
  const work = checkWork(value);
  const resources: Record<string,Asset> = {};
  let nodes=0, pixels=0, cost=0;
  for (const [id,src] of Object.entries(work.assets ?? {})) {
    const field = 'assets.'+id;
    let asset: Asset;
    if (src.trim().startsWith('<')) asset = await vectorAsset(src,field);
    else {
      const match = /^data:(image\/(?:png|webp|jpeg));base64,([a-zA-Z0-9+/]+={0,2})$/.exec(src);
      if (!match) throw new WorkError(field,'unsafe');
      let bytes;
      try { bytes=decodeBase64(match[2]); } catch { throw new WorkError(field); }
      asset=await bitmapAsset(bytes,field,match[1]);
      pixels+=asset.width*asset.height;
    }
    const copies = work.parts.filter(p=>p.asset===id).length;
    nodes+=asset.nodes*copies; cost+=asset.cost*copies;
    if (nodes>limits.svgNodes || pixels>limits.pixels*2 || cost>limits.numbers) throw new WorkError(field,'large');
    resources[id]=asset;
    work.assets![id]=asset.src;
  }
  if(work.assets && byteSize(JSON.stringify(work))>limits.bytes)throw new WorkError('assets','large');
  return {work,resources};
}
