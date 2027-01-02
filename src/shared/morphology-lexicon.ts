import { extraGradable, internalPlurals } from './english-spelling';
import type { Category, Edge } from './morphology-engine';
export type { Category, Edge } from './morphology-engine';
import data from '../../content/morphology-en.json';
import { fallbackHeadword } from './tree-lexicon';

const categories = { N: 'N', V: 'V', J: 'Adj', R: 'Adv' } as const;
const dictionary = { N: 'noun', V: 'verb', Adj: 'adjective', Adv: 'adverb' } as const;
export const partsOfSpeech = Object.values(categories);
const set = (list: string) => new Set(list.split(' '));
// The compact POS index omits these hyphenated pairs from the dictionary.
const nouns = set(data.nouns + ' ex-serviceman ex-servicewoman g-man g-woman t-man t-woman by-and-by do-si-do give-and-go how-do-you-do to-do');
for (const base of internalPlurals.keys()) nouns.add(base);
const adverbs = set(data.adverbs);
const productive = set(data.productive);
// The compact index excludes the dictionary's hyphenated verb spellings.
export const doubles = set(data.doubles + ' ad-lib baby-sit belly-flop blue-pencil co-star court-martial flip-flop pistol-whip skinny-dip soft-pedal tut-tut window-shop');
export const gradable = set(data.gradable + ' ' + extraGradable);
export const paradigms = data.irregular;
export const edVariants = set(data.variants);
export const nounExceptions = data.plurals.split(' ');
let pluralBases: Set<string> | undefined, verbBases: Set<string> | undefined;
export function supportsInflection(base: string, pos: Category) {
  if (pos === 'N') return (pluralBases ??= set(data.pluralBases)).has(base);
  if (pos === 'V') return (verbBases ??= set(data.verbBases)).has(base);
  return pos === 'Adj' && gradable.has(base);
}

// A dictionary category is not a claim that the whole word is a free root.
// Keep explicit root labels for transparent teaching examples only.
const roots = {
  N: set('cat dog bird book pen boy girl child foot tooth goose sheep deer fish bear berry school class ball tree house sun moon day car friend nation art hope joy power beauty use care help king water apple orange door board flower snow rain leaf bottle mouse knife ox truck shelf cup tea paper case mail law work walk study play light lock hammer email'),
  V: set('be have govern develop agree employ move improve pay enjoy punish manage treat achieve establish arrange excite lock tie wrap pack fold do make write read teach sing paint play walk run jump build swim study try stop talk love work learn help use act wash clean drive bake dance go eat see break take come bring think drink give speak live believe accept predict avoid count comfort print open form inform protect create organize interpret understand'),
  Adj: set('happy sad kind dark light black white green blue red yellow small big long short old young tall fast slow nice hot cold pretty clear fair real possible legal regular patient honest safe quick soft quiet hard good bad easy lucky polite correct usual bright strong rich poor full ready certain able wise equal free'),
  Adv: set('now soon often here there'),
};
export function headword(word: string, pos: Category) {
  return roots[pos].has(word) || fallbackHeadword(word,dictionary[pos])
    || (pos === 'N' ? nouns.has(word) : pos === 'Adv' && adverbs.has(word));
}
export const inDictionary = (word: string) => partsOfSpeech.some(pos => headword(word,pos));
export const freeRoot = (word: string, pos: Category) => roots[pos].has(word);
export const productiveBase = (word: string) => productive.has(word);

// Look up only the rewrites matching this word's edge. Keeping lemmas in
// space-delimited blocks avoids constructing a 120k-node graph on each device.
type Rule = { from: Category; to: Category; affix: string; remove: string; add: string; members: string };
const index = new Map<string, Rule[]>();
const bySuffix = new Map<string, Rule[]>();
for (const [pair, affix, remove, add, words] of data.derivations) {
  const key = affix.endsWith('-') ? add[0] + '-' : '-' + add.at(-1);
  const [from, to] = [...pair].map(letter => categories[letter as keyof typeof categories]);
  const rule = { from, to, affix, remove, add, members: ' ' + words + ' ' };
  if (!index.has(key)) index.set(key, []);
  index.get(key)!.push(rule);
  if (affix.startsWith('-')) {
    const suffix = affix.slice(1);
    if (!bySuffix.has(suffix)) bySuffix.set(suffix,[]);
    bySuffix.get(suffix)!.push(rule);
  }
}

// Explicit segments can involve non-productive alternations. Use the very
// same spelling mapping in both directions (decide + -ion ↔ decision).
export function* suffixForms(base: string, suffix: string) {
  for (const {remove,add,members} of bySuffix.get(suffix) ?? []) {
    if (base.endsWith(remove) && members.includes(' ' + base + ' ')) yield base.slice(0,base.length-remove.length) + add;
  }
}

// Prefer the current English lexeme at every depth to avoid historical splits and accidental
// homographs.
const opaque = set([
  'happy easy heavy tidy probable grateful likely available immediate curious rugged only',
  'understand operate discover disappoint recover organize organise recognize recognise depend mistake display',
  'return report review repair research remove release record retire reserve engage impress discriminate calculate',
  'butter corner letter bully flower morning money family office community business department country university',
  'important importance opportunity interest present context news politics physics mathematics economics linguistics',
  'species series clothes headquarters scissors walkman stayman',
].join(' '));
export const lexicalStop = (word: string) => opaque.has(word);
const adjectivalModifiers = set('black white blue red yellow green grey gray brown pink silver gold dark light grand gentle high low long little hard soft hot cold quick slow new old small big wild smart');
const compounds = new Map<string, string>();
const inferred = new Set<string>();
for (const pair of data.inferred.split(' ')) {
  const [left,right] = pair.split('+');
  compounds.set(left + right,left);
  inferred.add(left + right);
}
const hyphenated = new Map<string,Category>();
for (const entry of data.hyphenated.split(' ')) {
  const [word,tag] = entry.split(':');
  hyphenated.set(word,tag === 'N' ? 'N' : 'Adj');
}
for (const pair of data.compounds.split(' ')) {
  const [left,right] = pair.split('+');
  compounds.set(left + right, left);
}
// Joined spellings and nested classroom examples outside the training split.
for (const pair of [
  'school yard','school book','shop keeper','school bag','hand bag','coffee shop','coffee cup','water bottle','rain coat',
  'baseball player','football player','basketball player','star fish','fire truck','work place','news paper','news stand',
  'home work','day dream','space ship','law maker','land owner','truck driver','school teacher','school bus','classroom teacher',
  'blackboard eraser','greenhouse worker','bookstore owner','sunflower seed','football field','dish washer','dishwasher door',
  'toothbrush holder','mail carrier','baby sitter','book seller','fire fighter','ice cream','book shelf','black board','sun flower',
  'air port','air plane','cell phone','week end','green house','grand son','sea food','sail boat','post man','post woman',
]) {
  const [left,right] = pair.split(' ');
  compounds.set(left + right,left);
}
export function splitCompound(word: string) {
  if (opaque.has(word) || /^(?:co|re|non|pre|mis|anti|ex|post|un)-/.test(word)) return;
  const category = hyphenated.get(word);
  if (category) {
    const [left,right] = word.split('-');
    const modifier = left === 'self' ? 'N' : left === 'well' || left.endsWith('ly') && headword(left,'Adv')
      ? 'Adv' : headword(left,'Adj') ? 'Adj' : headword(left,'N') ? 'N' : 'V';
    const head = headword(right,category) ? category : partsOfSpeech.find(pos => headword(right,pos));
    if (head) return {left,right,modifier,head,category,inferred:true} as const;
  }
  const left = compounds.get(word);
  if (!left) return;
  const right = word.slice(left.length);
  const head = headword(word,'N') ? 'N' : headword(word,'Adj') ? 'Adj' : headword(word,'V') ? 'V' : headword(word,'Adv') ? 'Adv' : 'N';
  const modifier = head !== 'N' && headword(left,'Adv') ? 'Adv' : adjectivalModifiers.has(left) ? 'Adj'
    : headword(left,'N') ? 'N' : headword(left,'Adj') ? 'Adj' : 'V';
  return {left,right,modifier,head,category:head,inferred:inferred.has(word)} as const;
}

export function parents(word: string): Edge[] {
  if (word.length < 3 || word.length > 48 || opaque.has(word)) return [];
  const result: Edge[] = [];
  for (const [prefix, key] of [[true, word[0] + '-'], [false, '-' + word.at(-1)]] as const) {
    for (const {affix,from,to,add,remove,members} of index.get(key) ?? []) {
      if (prefix ? !word.startsWith(add) : !word.endsWith(add)) continue;
      const base = prefix ? word.slice(add.length) : word.slice(0,-add.length) + remove;
      if (!members.includes(' ' + base + ' ')) continue;
      // Prefer unhappy + ness over un + happiness. Keep nested derivations such as -able + -ity
      // intact.
      const fused = /^-(?:ability|ibility|ization|isation|ification)$/.test(affix);
      const weight = fused ? 1 : prefix ? 6 : 7;
      const adverb = affix === '-ally' && base.endsWith('ic');
      result.push({ base, from, to, affix:adverb ? '-ly' : affix, surface:adverb ? 'ally' : prefix ? add : undefined, weight });
    }
  }
  const competesWithSuffix = result.some(edge => edge.affix.startsWith('-'));
  for (const edge of result) {
    if (competesWithSuffix && edge.affix.endsWith('-') && (edge.from === 'N' || edge.from === 'Adv')) edge.weight -= 3;
    if (headword(word,edge.to) && !headword(edge.base,edge.from)) edge.weight -= 4;
  }
  return result;
}
