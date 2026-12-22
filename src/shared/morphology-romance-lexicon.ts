import type { Category, Edge } from './morphology-engine';

export type RomanceLanguage = 'it' | 'es' | 'pt';
type Inventory = {language:string; rules:string[]; patterns:string[]; compounds:string[]};
type Rule = {
  from:Category; to:Category; drop:string; add:string; affix:string; features:string; inferred:boolean;
};
type Pattern = {tags:Category[]; simple:boolean; rules:Set<Rule>};
const categories:Record<string,Category>={N:'N',J:'Adj',V:'V',R:'Adv'};
const irregular=/^(essere|avere|fare|andare|ser|estar|ir|haber)$/;
export const unaccent=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'');

export function createParadigms(language:RomanceLanguage,data:Inventory) {
  const it=language==='it', pt=language==='pt';
  const entries=new Map<string,Pattern>(), prefixes=new Map<string,Rule[]>(), endings=new Map<string,Rule[]>();
  const compounds=new Map<string,{left:string;right:string;first:Category;last:Category}>();
  const adjectives=new Map<string,string[]>();
  const adverbStem=(base:string)=>it?base.replace(/([lr])e$/,'$1').replace(/o$/,'a'):
    (pt?unaccent(base):base).replace(/o$/,'a');
  function negativePrefix(base:string) {
    if (/^[bp]/.test(base) || it && base.startsWith('m'))return 'im';
    if (base.startsWith('r'))return 'ir';
    if (base.startsWith('l'))return it?'il':'i';
    return pt && /^[mn]/.test(base)?'i':'in';
  }
  if (language!==data.language || !data.rules.length || !data.patterns.length)throw Error('MORPH_DATA');
  const rules=data.rules.map(row=>{
    const [pair,drop,add,affix,features,extra]=row.split('\t');
    if (!/^[NVJR]{2}\??$/.test(pair) || features===undefined || extra!==undefined ||
        !affix && !features || affix && !/^(?:-\p{L}+|\p{L}+-)$/u.test(affix))throw Error('MORPH_DATA');
    const rule={from:categories[pair[0]],to:categories[pair[1]],drop,add,affix,features,inferred:pair.endsWith('?')};
    const lookup=affix.endsWith('-')?prefixes:endings;
    if (!lookup.has(add)) lookup.set(add,[]);
    lookup.get(add)!.push(rule);
    return rule;
  });
  for(const row of data.patterns) {
    const [key,words,extra]=row.split('\t');
    if(!/^[NVJR]+\*?(?: [0-9a-z]+)*$|^\*$/.test(key) || !words || extra!==undefined)throw Error('MORPH_DATA');
    const [tags,...ids]=key.split(' ');
    const family=ids.map(id=>rules[parseInt(id,36)]);
    if (family.some(rule=>!rule)) throw Error('MORPH_DATA');
    const pattern={tags:[...tags].map(k=>categories[k]).filter(Boolean),simple:tags.includes('*'),rules:new Set(family)};
    for(const word of words.split(' ')) {
      if (!word || entries.has(word))throw Error('MORPH_DATA');
      entries.set(word,pattern);
      if (tags.includes('J')) {
        // -mente selects a feminine form, and Portuguese loses written
        // stress here. Keep the citation form as the underlying adjective.
        const stem=adverbStem(word);
        if(!adjectives.has(stem))adjectives.set(stem,[]);
        adjectives.get(stem)!.push(word);
      }
    }
  }
  for (const pair of data.compounds) {
    const [word,left,right,pos,extra]=pair.split(' ');
    if(!left || !right || !word.endsWith(right) || !/^[NVJR]{2}$/.test(pos) || extra!==undefined)throw Error('MORPH_DATA');
    compounds.set(word,{left,right,first:categories[pos[0]],last:categories[pos[1]]});
  }

  // Inverting an affix is never enough. The recovered base must have
  // that exact spelling change in its paradigm.
  function* parents(word:string) {
    for(let i=0;i<=word.length;i++) {
      const front=word.slice(0,i), back=word.slice(i);
      for(const rule of endings.get(back)??[]) {
        const base=front+rule.drop;
        if (entries.get(base)?.rules.has(rule)) yield {base,rule};
      }
      for(const rule of prefixes.get(front)??[]) {
        const base=rule.drop+back;
        if (entries.get(base)?.rules.has(rule)) yield {base,rule};
      }
    }
  }
  function productive(word:string):Edge[] {
    const inferred=(base:string,affix:string,from:Category,to:Category):Edge=>({base,affix,from,to,weight:4,inferred:true});
    const negative=/^(in|im|ir(?=r)|il(?=l)|i(?=[lmn])|des|dis)(.{4,})$/.exec(word);
    const licensed=(prefix:string,base:string)=>negativePrefix(base)===prefix || prefix===(it?'dis':'des');
    if(word.length>=8 && word.endsWith('mente')) {
      const stems=adjectives.get(word.slice(0,-5))??[];
      if(stems.length) return stems.map(base=>inferred(base,'-mente','Adj','Adv'));
      if (negative) {
        const [,prefix,positive]=negative;
        const bases=adjectives.get(positive.slice(0,-5))??[];
        return bases.filter(base=>licensed(prefix,base)).map(base=>inferred(prefix+base,'-mente','Adj','Adv'));
      }
    }
    const nominal=it?'ità':pt?'idade':'idad';
    if(word.length>=7 && word.endsWith(nominal)) {
      const stem=word.slice(0,-nominal.length);
      const candidates=it?[stem+'e',stem+'o',stem]:pt?[stem.replace(/bil$/,'vel').replace(/c$/,'z'),stem.replace(/abil$/,'ável').replace(/ibil$/,'ível'),stem,stem+'o']:
        [stem.replace(/bil$/,'ble').replace(/c$/,'z'),stem,stem+'o'];
      const base=candidates.find(s=>entries.get(s)?.tags.includes('Adj')) ??
        candidates.find(s=>negative && s.startsWith(negative[1]) && licensed(negative[1],s.slice(negative[1].length)) &&
          entries.get(s.slice(negative[1].length))?.tags.includes('Adj'));
      if (base) return [inferred(base,'-'+nominal,'Adj','N')];
    }
    if (negative && entries.get(negative[2])?.tags.includes('Adj') && licensed(negative[1],negative[2])) {
      return [inferred(negative[2],negative[1]+'-','Adj','Adj')];
    }
    return [];
  }
  function edges(word:string,pos:Category|undefined,initial:boolean) {
    const result:Edge[]=[];
    for(const {base,rule} of parents(word)) {
      const {from,to,affix,features,inferred}=rule;
      if (pos && pos!==to || features && !initial) continue;
      if (features) {
        const operation=affix?undefined:word===base?'zero inflection':irregular.test(base)?'suppletion':'stem change';
        result.push({base,from,to,affix,features,operation,inferred,weight:word===base?-1:8});
      } else {
        const outer=affix.endsWith('-') && (to==='Adv' || to==='N' || affix==='inter-' && to==='V');
        const deverbal=from==='V' && to==='Adj' && /(?:bi?le|vel)$/.test(affix);
        result.push({base,from,to,affix,inferred,weight:outer?2:(inferred?4:7)+(deverbal?2:0)});
      }
    }
    if (!result.length && !entries.has(word)) return productive(word).filter(edge=>!pos || pos===edge.to);
    return result;
  }

  function joins(left:string,right:string,forms:Set<string>) {
    forms.add(left+right);
    if (left==='in')forms.add(negativePrefix(right)+right);
    if (right==='mente' && entries.get(left)?.tags.includes('Adj')) {
      forms.add(adverbStem(left)+right);
    }
    for(const rule of entries.get(left)?.rules??[]) {
      if(rule.affix==='-'+right)forms.add(left.slice(0,left.length-rule.drop.length)+rule.add);
    }
    for(const rule of entries.get(right)?.rules??[]) {
      if(rule.affix===left+'-')forms.add(rule.add+right.slice(rule.drop.length));
    }
  }

  // Allow either side to attach first. In inter- + nazione + -ale it
  // is the right-hand pair that must become nazionale before prefixation.
  // The common input layer verifies every boundary against the final tree.
  function segmentForms(tokens:string[]) {
    if(tokens.length>13)return [];
    const table=tokens.map(token=>[new Set([token])]);
    for(let width=2;width<=tokens.length;width++) {
      for(let i=0;i<=tokens.length-width;i++) {
        const forms=new Set<string>();
        partitions: for(let n=1;n<width;n++) {
          for(const left of table[i][n-1])for(const right of table[i+n][width-n-1]) {
            joins(left,right,forms);
            if(forms.size>=24)break partitions;
          }
        }
        table[i].push(forms);
      }
    }
    return table[0][tokens.length-1];
  }
  return {entries,compounds,edges,segmentForms,has:(word:string)=>
    entries.has(word)||!parents(word).next().done||productive(word).length>0};
}
