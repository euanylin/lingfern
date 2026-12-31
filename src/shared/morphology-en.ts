import { internalPlurals } from './english-spelling';
import { asBase, attach, combine, part, root, searchMorphology, zero, type Candidate, type Category, type Part, type Step, type WordOptions, type WordRules } from './morphology-engine';
import { analyzeMorphology } from './morphology-input';
import { freeRoot, headword, inDictionary, parents, partsOfSpeech, productiveBase, splitCompound, suffixForms, supportsInflection } from './morphology-lexicon';
import { derivations, inflections, past, pastParticiple, plural, spelling } from './morphology-rules';

const pronouns = [
  ['I','me','Person=1 Number=Sing'], ['we','us','Person=1 Number=Plur'],
  ['he','him','Person=3 Number=Sing Gender=Masc'], ['she','her','Person=3 Number=Sing Gender=Fem'],
  ['they','them','Person=3'],
] as const;
const fragments: Record<string, [string, string]> = {
  brunch: ['blend', 'breakfast → br + lunch → unch'], smog: ['blend','smoke → sm + fog → og'],
  motel: ['blend','motor → mo + hotel → tel'], lab: ['clipping','laboratory → lab'],
  exam: ['clipping','examination → exam'], ad: ['clipping','advertisement → ad'], flu: ['clipping','influenza → flu'],
};

function englishAttachment(step: Step, base: Part, explicit: boolean) {
  const tree = attach(step,base,explicit);
  const {to,affix} = step.edge;
  const prefix = affix.endsWith('-');
  const form = affix.slice(0,-1);
  if (prefix && ['im','il','ir'].includes(form)) tree.children[0].info.form = 'in';
  if (prefix && form === 'un') tree.info.gloss = to === 'V' ? 'reverse' : 'not';
  return tree;
}

function compound(word: string, left: Part, right: Part, pos = right.info.pos) {
  const head = pos === right.info.pos ? { ...right, info: { ...right.info, roles:[right.info.roles,'head'].filter(Boolean).join(', ') } } : right;
  return combine(word,{ form:word, pos, operation:'compound' },left,head,'modifies');
}

// These operations do not correspond to deleting a prefix or suffix. Keep
// their links separate from dominance so manual and generated trees round-trip.
function special(word: string, explicit: boolean, resolve: (form: string, pos?: Category) => Part | undefined): Part[] {
  for (const [subject,object,features] of pronouns) {
    if (word !== subject.toLowerCase() && word !== object) continue;
    const form = word === object ? object : subject;
    const node = root(form,'Pron');
    node.info.features = features + (word === object ? ' Case=Acc' : ' Case=Nom');
    node.info.operation = 'pronominal inflection';
    node.info.sources = subject + ' ↔ ' + object;
    return form === 'her' ? [node,part(word,{form:word,pos:'Det',features:features + ' Poss=Yes',operation:'possessive'})] : [node];
  }
  if (['bottle','mail','water','hammer','email'].includes(word)) {
    return [root(word,'N'),zero(root(word,'N'),'V',explicit)];
  }
  if (Object.hasOwn(fragments,word)) {
    const [operation,sources] = fragments[word];
    return [part(word,{form:word,pos:'N',operation,sources})];
  }
  if (word === 'cranberry' || word === 'huckleberry') {
    return [compound(word,root(word.slice(0,-5),undefined,true),root('berry','N'))];
  }
  if (word === 'embolden' || word === 'enlighten' || word === 'enliven') {
    const stem = word.slice(2,-2);
    const surface = word.slice(0,2) + '-…-en';
    return [combine(word,{ form:word, pos:'V', operation:'circumfixation', note:'Possible analysis. The status of this pattern in English is disputed.' },
      asBase(root(stem,'Adj')),part(surface,{form:'en-…-en', roles:'circumfix', surface}),'around','0…' + stem.length,true)];
  }
  const insertion = /^(fan|abso|un)-(damn|bloody|fricking|fucking)-(tastic|lutely|believable)$/.exec(word);
  if (insertion && ['fantastic','absolutely','unbelievable'].includes(insertion[1] + insertion[3])) {
    const base = insertion[1] + insertion[3], pos = base === 'absolutely' ? 'Adv' : 'Adj';
    // Expressive insertion splits a phonological host, often inside a
    // morpheme. Keep the host intact so the range indexes that exact form.
    const host = part(base,{form:base,pos});
    return [combine(word,{form:word,pos,operation:'expressive insertion',gloss:'intensification'},
      asBase(host),part('⟨' + insertion[2] + '⟩',{form:insertion[2],roles:'infix'}),'inside',insertion[1] + '·' + insertion[3],true)];
  }
  const echo = /^([a-z]+)-([a-z]+)$/.exec(word);
  if (echo) {
    const [,first,second] = echo;
    const copied = first.replace(/^[^aeiou]*/, '');
    const full = first === second;
    if (full || (copied && second === 'shm' + copied)) {
      const base = resolve(first);
      if (!base) return [];
      const replica = part(second,{form:second, roles:'reduplicant', surface:second});
      const gloss = full ? 'contrastive focus' : 'dismissive echo';
      return [combine(word,{form:word,pos:base.info.pos,operation:'reduplication',gloss},
        full ? replica : asBase(base), full ? asBase(base) : replica, 'copies',full ? 'full' : copied,!full)];
    }
  }
  return [];
}

function english(input: string, explicit: boolean): Candidate[] {
  const search = (form: string) => searchMorphology(form,explicit,({word,pos,steps,initial,resolve,finish}) => {
    const unusual = special(word,explicit,resolve).filter(tree => !pos || tree.info.pos === pos);
    if (unusual.length) {
      for (const tree of unusual) finish(tree,8);
      return [];
    }
    const pair = splitCompound(word);
    if (pair && (!pos || pos === pair.category)) {
      const left = resolve(pair.left,pair.modifier), right = resolve(pair.right,pair.head);
      if (left && right) {
        finish(compound(word,left,right,pair.category),9,pair.inferred);
        return [];
      }
    }
    const links = derivations(word,pos);
    const negativeAdjective = links.some(edge => edge.to === 'Adj' && edge.affix === 'un-');
    const outer = initial ? inflections(word).filter(edge =>
      !negativeAdjective || edge.from !== 'V' || headword(edge.base,'V')) : [];
    // Keep independent headwords such as "saw" and "rose" below the default irregular
    // inflection.
    if (outer.some(edge=>edge.operation && edge.base !== word) && !links.length && !outer.some(edge=>edge.base === word)) {
      for (const category of partsOfSpeech) {
        // A dictionary also indexes many ordinary participles as adjectives.
        if (category === 'Adj' && outer.some(edge=>edge.features === pastParticiple)
          && !/^(?:mown|proven|shaven|stuck)$/.test(word)) continue;
        if (headword(word,category)) finish(part(word,{form:word,pos:category}),0,true);
      }
    }
    // "reread" has a citation form as well as identically written past
    // forms. Without a tense hint prefer the derivation alone.
    if (links.length && outer.some(edge => edge.base === word)) {
      for (const link of links) if (link.to === 'V') link.weight += 12;
    }
    const leaf = steps.at(-1)?.edge;
    // A speculative inner edge can dead-end. In that case retain the
    // supported outer path and leave its base unresolved.
    if (links.length && leaf && !leaf.inferred && (!leaf.features || headword(word,leaf.from))) {
      finish(part(word,{form:word,pos}),0,true,true);
    }
    // Never license an unknown base via a productive ending alone. An
    // attested source relation can supply a base missing from WordNet.
    if (!links.length && (!outer.length || outer.some(edge => edge.base === word))) {
      const roots = partsOfSpeech.filter(category => freeRoot(word,category));
      for (const category of pos ? [pos] : roots.length ? roots : partsOfSpeech) {
        const known = headword(word,category);
        if (!known && (!leaf || leaf.inferred)) continue;
        // A rare paradigm alone cannot displace a dictionary headword,
        // e.g. nake + -ed for the common adjective naked.
        if (!known && leaf?.features && (inDictionary(form) || !supportsInflection(word,category))) continue;
        const free = freeRoot(word,category);
        const node = free ? root(word,category) : part(word,{form:word,pos:category});
        const citation = !steps.length && outer.length ? 14 : 0;
        finish(node,citation + (free ? 3 : 0) + (productiveBase(word) ? 1 : 0),!free && (!steps.length || !known || !!leaf?.features));
      }
    }
    return [...outer,...links];
  },englishAttachment,(form,expected) => {
    const found: Candidate[] = [];
    for (const pos of expected ? [expected] : partsOfSpeech) {
      if (headword(form,pos)) found.push({tree:part(form,{form,pos}),score:0,uncertain:true});
    }
    return found;
  });
  // A word in isolation cannot distinguish possessive 's from contracted
  // auxiliaries. Only offer the possessive reading for a supported noun.
  const possessive = /^([a-z]+(?:-[a-z]+)*)(['’]s|(?<=s)['’])$/.exec(input);
  if (possessive && !/^(?:he|she|it|that|there|who|what|let|here|how|where|when|why)$/.test(possessive[1])) {
    const [,base,surface] = possessive;
    const candidates = search(base).filter(({tree}) => tree.info.pos === 'N');
    if (candidates.length) return candidates.map(({tree,score}) => ({
      tree: combine(input,{form:input,pos:'N',operation:'possessive',features:'Case=Gen'},asBase(tree),
        part(surface,{form:"'s",surface,roles:'clitic',features:'Case=Gen'}),'attaches',undefined,true),
      score,uncertain:true,
    }));
  }
  return search(input);
}

function requiresContext(tree: Part): boolean {
  return ['circumfixation','reduplication','expressive insertion'].includes(tree.info.operation ?? '') || tree.children.some(requiresContext);
}

function segmentForms(tokens: string[]) {
  let forms = new Set([tokens[0]]);
  for (const next of tokens.slice(1)) {
    const candidates = new Set<string>();
    for (const base of forms) {
      const literal = base + next, regular = spelling(base,next);
      const indexed = [...suffixForms(base,next)];
      if (next !== 's') {
        // A surface stem may belong to a different word (hop + -ing vs hope).
        if (/^(?:ed|ing|er|est)$/.test(next) && regular === base + base.at(-1) + next
          && !indexed.includes(literal) && !inflections(literal).some(edge => edge.base === base)) candidates.add(regular);
        // Prefer a dictionary spelling over an unlisted variant or a speculative join.
        if (!inDictionary(literal)) for (const form of indexed) if (inDictionary(form)) candidates.add(form);
        candidates.add(literal);
      }
      for (const form of indexed) candidates.add(form);
      if (base === 'in' && /^[bmlpr]/.test(next)) candidates.add((/^[bpm]/.test(next) ? 'im' : 'i' + next[0]) + next);
      candidates.add(regular);
      if (next === 's') candidates.add(literal);
    }
    forms = new Set([...candidates].slice(0,8));
  }
  return forms;
}

export function isEnglishWord(input:string, convention:string) {
  const word = input.trim().toLowerCase();
  return /^[a-z'’-]+$/.test(word) && english(word,convention==='zero').length > 0;
}

// A hypothetical prefix on a known base (e.g. re- + lecture) is weaker
// evidence for language selection than an attested whole word.
export function englishEvidence(input:string, convention:string) {
  const word = input.trim().toLowerCase();
  if (!isEnglishWord(word,convention)) return false;
  if (inDictionary(word) || parents(word).length || splitCompound(word)) return true;
  // Some English verbs and nouns have an attested paradigm even though
  // their internal derivation is inferred, e.g. recolonise and nonane.
  if (derivations(word).some(edge=>edge.inferred && edge.affix.endsWith('-')) &&
      !supportsInflection(word,'V') && !supportsInflection(word,'N')) return 'inferred';
  return true;
}

function rank(word: string, parts: Candidate[], options: WordOptions) {
  const context = options.context?.toLowerCase() ?? '';
  const hint = options.pos?.trim().toLowerCase() ?? '';
  const perfect = /\b(?:has|have|had|been|participle)\b|过去分词|過去分詞/u.test(context);
  const pos = new Map([['noun','n'],['verb','v'],['adjective','adj'],['adverb','adv'],
    ['名词','n'],['动词','v'],['形容词','adj'],['副词','adv']]).get(hint) ?? hint;
  const ambiguous = new Map([['unlockable','locked'],['undoable','done'],['unfoldable','folded']]).get(word);
  return parts.map(({tree,score,uncertain}) => {
    const negative = tree.info.gloss === 'not';
    const reverse = tree.children.some(p => p.info.gloss === 'reverse') && tree.info.pos === 'Adj';
    const reading = ambiguous
      ? negative ? 'cannot be ' + ambiguous : 'can be un' + ambiguous
      : [tree.info.pos, tree.info.operation, tree.info.features, tree.info.gloss].filter(Boolean).join(' · ');
    const preferred = negative && /cannot|can.t|not able|无法锁|不能锁|鎖不上|锁不上/.test(context)
      || reverse && /can be un|open|解锁|解鎖|打开/.test(context)
      || tree.info.features === past && /yesterday|过去式|過去式/.test(context)
      || tree.info.features === plural && /plural|two|many|several|复数|複數/.test(context)
      || tree.info.pos === 'V' && /^(?:to|i|they|he|she|it|we|you)\s/.test(context)
      || tree.info.pos === 'N' && /^(a |the |an )/.test(context)
      || tree.info.pos === 'Det' && /\bher\s+\w+/.test(context);
    const mismatch = !!pos && pos !== tree.info.pos?.toLowerCase();
    const priority = (preferred ? 1 : 0) + (perfect && tree.info.features === pastParticiple ? 2 : 0) - (mismatch ? 4 : 0);
    return {score,priority,tree,reading,uncertain:mismatch || uncertain || requiresContext(tree)};
  });
}

const englishRules: WordRules = {
  language:'en', accepts:word => /^[a-z'’-]+$/.test(word), analyze:english, rank, segmentForms, allowHyphenatedSegments:true,
};
export function analyzeEnglishWord(input: string, options: WordOptions = {convention:'standard'}) {
  let prefer = input.includes('+');
  if (/\+\s*-?s\s*$/i.test(input)) {
    // The plural may be inside the compound. Do not draw a suffix on its last word.
    const base = /^([a-z]+(?:-[a-z]+)*)\s*\+\s*-?s$/i.exec(input.trim())?.[1].toLowerCase();
    const form = base && internalPlurals.get(base);
    if (form) return analyzeMorphology(form,options,englishRules);
    // A literal join such as leafs can be a verb even if a noun was requested.
    const hint = options.pos?.trim().toLowerCase();
    prefer = hint === 'n' || hint === 'noun' || hint === '名词' ||
      !hint && /plural|two|many|several|复数|複數/iu.test(options.context ?? '');
  }
  return analyzeMorphology(input,options,prefer ? {...englishRules,preferSegmentForms:true} : englishRules);
}

// In auto mode a literal join can be a non-word in both lexicons. Only a
// licensed reconstruction settles which language the segments belong to.
export function tryEnglishSegments(input:string, options:WordOptions) {
  const result = analyzeEnglishWord(input,options);
  if (result[0].analysis?.reading || !/^[\p{Script=Latin}\p{M}+\s'’⟨⟩-]+$/u.test(input)) return result;
}
