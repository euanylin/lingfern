import { acceptsEnglishSForm, englishSForm, internalPlurals, needsK, requiresDoubling } from './english-spelling';
import { fallbackLemmas } from './tree-lexicon';
import { doubles, edVariants, gradable, headword, inDictionary, lexicalStop, nounExceptions, paradigms, parents, splitCompound, type Category, type Edge } from './morphology-lexicon';

export const plural = 'Number=Plur';
export const past = 'Tense=Past';
export const pastParticiple = 'VerbForm=Part Tense=Past';
const progressive = 'VerbForm=Part Aspect=Prog';
const present = 'Person=3 Number=Sing Tense=Pres';
const comparative = 'Degree=Cmp', superlative = 'Degree=Sup';
const irregular = new Map<string, Edge[]>();
const irregularPast = new Set(['be']);
const blockedPlurals = new Set('child ox dormouse forefoot deer sheep news linguistics physics mathematics politics economics series species clothes headquarters'.split(' '));
const vowelChange = new Set('sang sung swam swum ran wrote ate drank drunk gave flew broke drove came fell took saw spoke sat rode rose threw grew knew won began begun chose froze found stood'.split(' '));

function register(word: string, base: string, from: Category, features: string, operation = 'irregular inflection') {
  if (!word || !base) return;
  const entries = irregular.get(word) ?? [];
  if (!entries.some(item => item.base === base && item.features === features)) {
    entries.push({base,from,to:from,features,operation,affix:'',weight:11});
    irregular.set(word,entries);
  }
}
for (const row of paradigms) {
  const [base, simple, participle] = row.split(':');
  if (simple && !edVariants.has(base)) irregularPast.add(base);
  for (const [forms,features] of [[simple,past],[participle,pastParticiple]]) {
    for (const word of forms.split(' ')) {
      const operation = word === 'went' ? 'suppletion'
        : word === base && word !== 'read' ? 'zero inflection'
        : word === 'read' || vowelChange.has(word) ? 'ablaut' : 'irregular inflection';
      register(word,base,'V',features,operation);
    }
  }
}
for (const [word, features] of [
  ['is','Tense=Pres Person=3 Number=Sing'], ['am','Tense=Pres Person=1 Number=Sing'],
  ['was','Tense=Past Number=Sing Person=1,3'], ['are','Tense=Pres'], ['were',past],
]) register(word,'be','V',features,'suppletion');
register('been','be','V',pastParticiple);
register('has','have','V',present);
// Additional WordNet forms include variants of otherwise regular verbs.
for (const [base,simple,participle] of [
  ['bid','bade','bidden'], ['dive','dove',''], ['heave','hove','hove'], ['plead','pled','pled'],
  ['sneak','snuck','snuck'], ['stick','stuck','stuck'], ['shit','shat','shat'],
  ['mow','','mown'], ['prove','','proven'], ['saw','','sawn'], ['shave','','shaven'], ['tread','','trodden'],
]) {
  register(simple,base,'V',past);
  register(participle,base,'V',pastParticiple);
}
for (const [base, cmp, sup] of [['good','better','best'],['bad','worse','worst'],['far','farther','farthest'],['far','further','furthest']]) {
  register(cmp,base,'Adj',comparative,'suppletion');
  register(sup,base,'Adj',superlative,'suppletion');
}
const changedPlurals = [['mouse','mice'],['goose','geese'],['tooth','teeth'],['foot','feet'],['woman','women'],['man','men']];
for (const [base,word] of changedPlurals) {
  register(word,base,'N',plural,'ablaut');
  blockedPlurals.add(base);
}
register('people','person','N',plural,'suppletion');

// A paired noun can establish the head even if the compound index lacks
// the internal boundary (spokesman, spokeswoman).
function compoundHead(base: string) {
  if (base.includes(' ')) {
    base = base.slice(base.lastIndexOf(' ') + 1);
    if (blockedPlurals.has(base)) return base;
  }
  if (base.endsWith('man') && headword(base,'N')) {
    const female = base.endsWith('woman');
    const other = base.slice(0,female ? -5 : -3) + (female ? 'man' : 'woman');
    if (headword(other,'N')) return female ? 'woman' : 'man';
  }
  return splitCompound(base)?.right;
}

const doubling = (base: string) => doubles.has(base) || /^(?:run|swim|stop|sit|cut|plan|put|big|hot|sad|forget|admit|refer|occur|prefer)$/.test(base);
for (const [base,form] of internalPlurals) register(form,base,'N',plural);

// Verify inverse rules and user-supplied underlying segments by forward spelling.
export function spelling(base: string, suffix: string) {
  if (suffix === 's') return englishSForm(base);
  if (suffix === 'ing' && base.endsWith('ie')) return base.slice(0,-2) + 'ying';
  if (suffix === 'ly' && base.endsWith('ll')) return base + 'y';
  if (suffix === 'ly' && base === 'day') return 'daily';
  if (suffix === 'ly' && /(?:true|due|whole)$/.test(base)) return base.slice(0,-1) + 'ly';
  if (suffix === 'ly' && /[^aeiou]le$/.test(base)) return base.slice(0,-2) + 'ly';
  if (suffix === 'ly' && /ic$/.test(base) && base !== 'public') return base + 'ally';
  if (suffix === 'ity' && /ble$/.test(base)) return base.slice(0,-2) + 'ility';
  if (suffix === 'ity' && base.endsWith('ous')) return base.slice(0,-2) + 'sity';
  if (suffix === 'cy' && /(?:ate|nt)$/.test(base)) return base.replace(/te?$/, 'cy');
  if (suffix === 'ation' && base.endsWith('ify')) return base.slice(0,-1) + 'ication';
  if (/[^aeiou]y$/.test(base) && /^(ness|ful|ed|er|est|ly|able|al|ous)$/.test(suffix)) return base.slice(0,-1) + 'i' + suffix;
  if (suffix === 'ian' && base.endsWith('y')) return base.slice(0,-1) + suffix;
  if (/^(?:ing|ed)$/.test(suffix) && (base.endsWith('ic') || needsK(base))) return base + 'k' + suffix;
  if (/e$/.test(base) && /^[aei]/.test(suffix) && !(suffix === 'ing' && (/(?:ee|oe|ye)$/.test(base) || base === 'be'))
    && !(suffix === 'able' && /(?:ce|ge|ee|ie)$/.test(base))) return base.slice(0,-1) + suffix;
  if (doubling(base) && /^(?:ed|ing|er|est|able|y)$/.test(suffix)) return base + base.at(-1) + suffix;
  return base + suffix;
}

function verbVariant(base: string, suffix: string, word: string) {
  if (suffix === 'ing' && /^(?:age|binge|queue|singe|swinge|tinge)$/.test(base)) return word === base + 'ing';
  return /^(?:ed|ing)$/.test(suffix) && /^(?:arc|talc)$/.test(base) && word === base + 'k' + suffix;
}

for (const pair of nounExceptions) {
  const [base,form] = pair.split(':');
  if (form.endsWith('children') || /(?:^| )oxen$/.test(form) || spelling(base,'s') === form) continue;
  // Optional sibilant and -ves variants are still overt plurals.
  const surface = form === base + 'es' ? 'es' : form.endsWith('ves') && /fe?$/.test(base) ? 's' : undefined;
  if (surface) {
    const edge: Edge = {base,from:'N',to:'N',affix:'-s',surface,features:plural,weight:10};
    irregular.set(form,[...irregular.get(form) ?? [],edge]);
  } else register(form,base,'N',plural);
}

const regular: [string, Category, string][] = [
  ['s','N',plural], ['s','V',present], ['ing','V',progressive], ['ed','V',past],
  ['er','Adj',comparative], ['est','Adj',superlative],
];
export function inflections(word: string): Edge[] {
  const result = [...irregular.get(word) ?? []];
  if (word.endsWith('children') || /(?:^| )oxen$/.test(word)) {
    const base = /(?:^| )oxen$/.test(word) ? word.slice(0,-2) : word.slice(0,-3);
    result.push({base, from:'N', to:'N', affix:'-en', features:plural, surface:word.slice(base.length), weight:12});
  }
  for (const [single,multiple] of changedPlurals) {
    if (!word.endsWith(multiple) || word === multiple) continue;
    const base = word.slice(0,-multiple.length) + single;
    if (compoundHead(base) !== single) continue;
    const existing = result.findIndex(edge => edge.features === plural && edge.base === base);
    if (existing >= 0) result.splice(existing,1);
    result.push({base,from:'N',to:'N',affix:'',operation:'ablaut',features:plural,weight:12});
  }
  if (/^(?:deer|sheep|fish)$/.test(word)) result.push({base:word, from:'N', to:'N', affix:'', features:plural, operation:'zero inflection', weight:1});
  if (lexicalStop(word) || /^(?:during|something|nothing|everything|anything|spring|ceiling|number|thing|summer|river|winter|dinner|offer)$/.test(word)) return result;
  for (const [suffix,pos,features] of regular) {
    if (!word.endsWith(suffix) || word.length <= suffix.length + 1) continue;
    const stem = word.slice(0,-suffix.length);
    const candidates = new Set([stem, ...fallbackLemmas(word,pos === 'N' ? 'noun' : pos === 'V' ? 'verb' : 'adjective')]);
    if (suffix === 's' && word.endsWith('zzes')) candidates.add(word.slice(0,-3));
    if (suffix === 's' && stem.endsWith('ve')) {
      candidates.add(stem.slice(0,-2) + 'f');
      candidates.add(stem.slice(0,-2) + 'fe');
    }
    if (suffix === 'ing' && stem.endsWith('y')) candidates.add(stem.slice(0,-1) + 'ie');
    if (stem.endsWith('ck')) candidates.add(stem.slice(0,-1));
    for (const base of candidates) {
      if (base.length < 2 || base.length === 2 && !/^(?:be|go|do|ox)$/.test(base) && !(pos === 'V' && base === 'up')) continue;
      if (suffix === 's') {
        if (!acceptsEnglishSForm(base,word,pos === 'V' ? 'V' : 'N')) continue;
      } else if (spelling(base,suffix) !== word && !verbVariant(base,suffix,word)
        && !(base.endsWith('l') && doubles.has(base) && !requiresDoubling(base) && word === base + suffix)) continue;
      if (features === past && word.endsWith('eed') && headword(word,'V')) continue;
      // An independently listed noun can still be a comparative (thinner).
      // Avoid promoting rare comparative spellings over lexical verbs (trigger).
      if (pos === 'Adj' && (!gradable.has(base) || base === 'good' || base === 'bad'
        || !headword(word,'Adj') && headword(word,'V'))) continue;
      if (features === past && irregularPast.has(base) && !/^(?:lie|fix|light|hang|shine|fit|forecast|dive|bless|speed|wake|knit|learn|spell|work|bet|output|quit|shit|wet)$/.test(base)) continue;
      if (features === present && (base === 'be' || base === 'have')) continue;
      if (features === plural && (blockedPlurals.has(base) || blockedPlurals.has(compoundHead(base) ?? ''))) continue;
      const surface = suffix === 's' && word.endsWith('es') && !base.endsWith('e') && !base.endsWith('f') ? 'es' : suffix;
      const edge = { base, from:pos, to:pos, affix:'-' + suffix, features, surface, weight:headword(base,pos) ? 10 : 4 };
      result.push(edge);
      if (features === past) result.push({...edge, features:pastParticiple});
    }
  }
  // Rare inflected variants are useful outside the dictionary. Do not
  // compete with a known lemma of the same class (thinke vs think).
  const known = new Set(result.filter(edge => headword(edge.base,edge.from)).map(edge => edge.from));
  return result.filter(edge => !known.has(edge.from) || headword(edge.base,edge.from));
}

// Only productive rules may supply an unattested intermediate. The graph must still confirm the
// base category.
const suffixes: [string, Category, Category, boolean?][] = [
  ['ness','Adj','N',true], ['ly','Adj','Adv',true], ['able','V','Adj',true],
  ['less','N','Adj',true], ['ful','N','Adj'], ['ment','V','N'], ['ity','Adj','N'],
  ['ation','V','N'], ['ize','Adj','V'], ['ise','Adj','V'], ['ify','Adj','V'],
  ['en','Adj','V'], ['ship','N','N'], ['hood','N','N'],
];
const prefixes: [string, Category, boolean?][] = [
  ['un','Adj',true], ['un','V'], ['re','V',true], ['mis','V',true], ['over','V',true],
  ['non','Adj',true], ['non','N',true],
  ['dis','Adj'], ['inter','Adj'],
];
export function derivations(word: string, pos?: Category): Edge[] {
  if (word.length < 4 || word.length > 48 || lexicalStop(word)) return [];
  const result = parents(word).filter(edge => !pos || edge.to === pos);
  // A participial adjective inside a compound (hard-working) can have a
  // separate noun entry. Preserve the requested class of its head.
  if (!result.length && pos === 'Adj' && /(?:ed|ing)$/.test(word) && headword(word,'Adj')) {
    const verb = inflections(word).find(edge => edge.from === 'V' && edge.affix && headword(edge.base,'V'));
    if (verb) return [{base:verb.base,from:verb.from,to:pos,affix:verb.affix,weight:3,inferred:true}];
  }
  // Decompose compressed dictionary affixes via a supported intermediate
  // instead of making -ability / -ization permanent indivisible leaves.
  const specific = result.filter(edge => {
    if (/^-(?:ability|ibility|ization|isation|ification)$/.test(edge.affix)) return false;
    if (edge.from === 'Adv' && edge.affix.endsWith('-') && result.some(e => e.affix === '-ly')) return false;
    if (/^(?:un|im|in|il|ir)-$/.test(edge.affix) && edge.from === 'N'
      && result.some(e => e.affix === '-ness' || e.affix === '-ity')) return false;
    return true;
  });
  if (specific.length) {
    // A recorded edge can otherwise hide the competing order in un-X-able.
    // Require a real reversing verb as well as a supported positive adjective.
    if (/^un[a-z]+able$/.test(word) && (!pos || pos === 'Adj')) {
      const positive = word.slice(2);
      for (const edge of derivations(positive,'Adj')) {
        if (edge.affix !== '-able' || edge.from !== 'V' || !headword(edge.base,'V')) continue;
        const reverse = 'un'+edge.base;
        if (!headword(reverse,'V') || !derivations(reverse,'V').some(link=>link.affix === 'un-' && link.base === edge.base)) continue;
        if (!specific.some(link=>link.base === positive)) specific.push({base:positive,from:'Adj',to:'Adj',affix:'un-',weight:3,inferred:true});
        if (!specific.some(link=>link.base === reverse)) specific.push({...edge,base:reverse,weight:2,inferred:true});
      }
    }
    return specific;
  }
  const hyphen = /^(co|re|pre|post|mis|non|anti|ex|un)-([a-z]+)$/.exec(word);
  if (hyphen) {
    const [,prefix,base] = hyphen;
    const categories: Category[] = /^(re|mis)$/.test(prefix) ? ['V'] : prefix === 'un' ? ['Adj','V'] : ['N','Adj','V'];
    for (const from of categories) {
      if (!headword(base,from)) continue;
      const to = prefix === 'anti' && from === 'N' ? 'Adj' : from;
      if (!pos || pos === to) result.push({base,from,to,affix:prefix+'-',surface:prefix+'-',weight:3,inferred:true});
    }
    return result;
  }
  const listed = inDictionary(word);
  if (word.startsWith('anti') && word.length >= 7 && (!pos || pos === 'Adj') && headword(word.slice(4),'N')
    && (!listed || headword(word,'Adj'))) {
    result.push({base:word.slice(4),from:'N',to:'Adj',affix:'anti-',weight:3,inferred:true});
  }
  for (const [prefix,category,productive] of prefixes) {
    if (!word.startsWith(prefix) || (pos && pos !== category)) continue;
    const base = word.slice(prefix.length);
    const reversible = prefix === 'un' && category === 'V' && /^re/.test(base) && headword(base,'V');
    if (base.length < 3 || !productive && !reversible && !headword(word,category)) continue;
    if (prefix === 're' && headword(word,'V') && word !== 'reform') continue;
    if (listed && !headword(word,category)) continue;
    if (category === 'V' && /(?:ed|ing|s)$/.test(base) && !headword(base,'V')) continue;
    if (!headword(base,category) && !parents(base).some(e => e.to === category)
      && !(category === 'Adj' && /(?:able|less|ful)$/.test(base))) continue;
    result.push({base,from:category,to:category,affix:prefix + '-',weight:3,inferred:true});
  }
  for (const [suffix,from,to,productive] of suffixes) {
    if (!word.endsWith(suffix) || (pos && pos !== to)) continue;
    const known = headword(word,to);
    if (listed && !known && !result.length) continue;
    if (!known && !productive && !result.length && !/(?:ability|ibility|ization|isation)$/.test(word)) continue;
    const raw = word.slice(0,-suffix.length);
    const bases = new Set([raw, raw + 'e', raw.replace(/i$/,'y'), raw.replace(/bil$/,'ble'), raw.replace(/ic$/,'y')]);
    if (raw.at(-1) === raw.at(-2)) bases.add(raw.slice(0,-1));
    if (suffix === 'ly') {
      if (raw.endsWith('l')) bases.add(raw + 'l');
      bases.add(raw + 'le');
      bases.add(raw.replace(/ical$/,'ic'));
    }
    for (const base of bases) {
      if (base.length < 3 || base === word || spelling(base,suffix) !== word) continue;
      if (suffix === 'ly' && /(?:ly$|^(?:fast|good)$)/.test(base)) continue;
      if (suffix === 'ness' && !known && /(?:ed|ing)$/.test(base) && splitCompound(base)?.category !== 'Adj') continue;
      if (!headword(base,from) && !parents(base).some(e => e.to === from) && splitCompound(base)?.category !== from
        && !(from === 'V' && /^(?:unre|re|mis|over).{4,}$/.test(base))
        && !(from === 'Adj' && /(?:able|ible|less|ful)$/.test(base))) continue;
      result.push({base,from,to,affix:'-' + suffix,weight:known ? 4 : 2,inferred:true});
    }
  }
  return result.some(edge => edge.inferred) ? result.filter(edge => edge.inferred) : result;
}
