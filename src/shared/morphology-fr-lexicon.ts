import data from '../../content/morphology-fr.json';
import type { Category, Edge } from './morphology-engine';

const categories: Record<string,Category> = {N:'N',V:'V',J:'Adj',R:'Adv'};
type Rule = {
  from: Category; to: Category; drop: string; add: string; affix: string; features: string; inferred:boolean;
};
type Pattern = { tags: Category[]; simple: boolean; rules: Set<Rule> };
const prefixes = new Map<string,Rule[]>(), endings = new Map<string,Rule[]>();
const lexicon = new Map<string,Pattern>();
const compounds = new Map<string,{left:string; right:string; pos:Category}>();

// Each inverse rewrite is only licensed by its lemma's paradigm. Matching
// a sequence of letters alone never licenses a stem, even for a common suffix.
const rules = data.rules.map(row => {
  const [pair,drop,add,affix,features] = row.split('\t');
  const rule = {from:categories[pair[0]],to:categories[pair[1]],drop,add,affix,features,inferred:pair.endsWith('?')};
  if (!rule.from || !rule.to || features === undefined) throw Error('MORPH_DATA');
  const lookup = affix.endsWith('-') ? prefixes : endings;
  if (!lookup.has(add)) lookup.set(add,[]);
  lookup.get(add)!.push(rule);
  return rule;
});
for (const row of data.patterns) {
  const [key,entries] = row.split('\t');
  const [pos,...ids] = key.split(' ');
  const family = ids.map(id=>rules[Number(id)]);
  if (!entries || family.some(rule=>!rule)) throw Error('MORPH_DATA');
  const pattern = {tags:[...pos].map(code=>categories[code]).filter(Boolean),simple:pos.includes('*'),rules:new Set(family)};
  for (const lemma of entries.split(' ')) lexicon.set(lemma,pattern);
}
for (const entry of data.compounds) {
  const [word,left,right,tag] = entry.split(' ');
  compounds.set(word,{left,right,pos:categories[tag]});
}
export const frenchEntry = (word:string) => lexicon.get(word);
export const frenchCompound = (word:string) => compounds.get(word);

function* parents(word:string) {
  for (let i = 0; i <= word.length; i++) {
    const part = word.slice(i);
    for (const rule of endings.get(part) ?? []) {
      const base = word.slice(0,i) + rule.drop;
      if (lexicon.get(base)?.rules.has(rule)) yield {rule,base};
    }
    for (const rule of prefixes.get(word.slice(0,i)) ?? []) {
      const base = word.slice(i);
      if (lexicon.get(base)?.rules.has(rule)) yield {rule,base};
    }
  }
}

export function isFrenchWord(source: string) {
  const word = source.trim().normalize('NFC').toLowerCase();
  return word.length <= 64 && (lexicon.has(word) || !parents(word).next().done || productive(word).length>0);
}

// Productive uses require an independently known base. Keep these paths
// tentative and never use arbitrary suffix stripping to identify a lemma.
function productive(word:string):Edge[] {
  if (word.length >= 8 && /[ai]bilité$/.test(word)) {
    const base = word.slice(0,-5) + 'le';
    if (lexicon.get(base)?.tags.includes('Adj')) return [{base,from:'Adj',to:'N',affix:'-ité',inferred:true,weight:4}];
  }
  if (word.endsWith('ment')) {
    const stem = word.slice(0,-4);
    const feminine = [...parents(stem)].find(({rule})=>rule.to==='Adj' && rule.features.includes('Gender=Fem Number=Sing'));
    const bases = [
      feminine?.base,
      /[eiéu]$/.test(stem) ? stem : undefined,
      /[ae]m$/.test(stem) ? stem.slice(0,-1)+'nt' : undefined,
    ];
    const adjective = bases.find(base=>base && lexicon.get(base)?.tags.includes('Adj'));
    if (adjective) return [{base:adjective,from:'Adj',to:'Adv',affix:'-ment',inferred:true,weight:4}];
  }
  const negative = /^(in(?=[^bpmrl])|im(?=[bmp])|ir(?=r)|il(?=l))(.{4,}able)$/.exec(word);
  if (negative && lexicon.get(negative[2].slice(0,-4)+'er')?.tags.includes('V')) {
    return [{base:negative[2],from:'Adj',to:'Adj',affix:negative[1]+'-',inferred:true,weight:4}];
  }
  if (word.length >= 8 && word.endsWith('able')) {
    const base = word.slice(0,-4)+'er';
    if (lexicon.get(base)?.tags.includes('V')) return [{base,from:'V',to:'Adj',affix:'-able',inferred:true,weight:4}];
  }
  return [];
}

export function frenchEdges(word: string, pos: Category | undefined, inflect: boolean) {
  const result: Edge[] = [];
  for (const {base,rule} of parents(word)) {
    const {from,to,features,affix} = rule;
    if (pos && pos !== to || features && !inflect) continue;
    if (!features) {
      // Prefer the outer category-changing suffix to a prefix attached
      // outside the whole nominalisation. Keep both when both are evidenced.
      const nominalPrefix = affix.endsWith('-') && (to === 'N' || to === 'Adv');
      const preferred = affix === 'mal-' || from === 'V' && affix === '-eur' ||
        from === 'Adj' && affix === '-iser' || from === 'N' && affix === '-able';
      const weight = nominalPrefix ? 2 : preferred ? 9 : 7;
      result.push({base,from,to,affix,inferred:rule.inferred,weight:rule.inferred ? 4 : weight});
      continue;
    }
    const operation = affix ? undefined : base === word ? 'zero inflection'
      : base === 'être' || base === 'aller' && /^(v|ir)/.test(word) ? 'suppletion' : 'stem change';
    result.push({base,from,to,affix,features,operation,weight:base === word ? -1 : 8});
  }
  if (!result.length && !lexicon.has(word)) return productive(word).filter(edge=>!pos || edge.to===pos);
  // A guessed stem rewrite should not beat a documented base of the
  // same suffix solely by adding a layer to the graph.
  for (const edge of result) {
    if (edge.inferred && result.some(other=>!other.inferred && other.to===edge.to && other.affix===edge.affix)) edge.weight -= 8;
  }
  return result;
}

// Explicit segment input can give either the citation form or its surface.
// Try only attested alternations, then verify constituent order in the tree.
export function frenchSegmentForms(tokens:string[]) {
  let forms = new Set([tokens[0]]);
  for (const token of tokens.slice(1)) {
    const next = new Set<string>();
    for (const base of forms) {
      next.add(base + token);
      if (base === 'in' && /^[bpmrl]/.test(token)) next.add('i' + (/^[bpm]/.test(token) ? 'm' : token[0]) + token);
      for (const rule of lexicon.get(base)?.rules ?? []) {
        if (rule.affix === '-' + token) next.add(base.slice(0,base.length-rule.drop.length) + rule.add);
      }
    }
    forms = new Set([...next].slice(0,12));
  }
  return forms;
}
