import { treeDiagramSchema, type Analysis, type Morphology, type TreeDiagram } from './tree-diagram';
import { readMorphologyBrackets } from './tree';
import { freeRoot, headword, inDictionary, partsOfSpeech, productiveBase, splitCompound, suffixForms, supportsInflection, type Category, type Edge } from './morphology-lexicon';
import { derivations, inflections, past, pastParticiple, plural, spelling } from './morphology-rules';
export { morphologyView } from './morphology-view';

export const exampleWord = 'ungrammatically';

type Part = { label: string; info: Morphology; children: Part[]; references?: { from: number; to: number; relation: string; range?: string }[] };
const part = (label: string, info: Morphology, ...children: Part[]): Part => ({ label, info, children });
const root = (form: string, pos?: string, bound = false) => part(form, { form, pos, roles: bound ? 'root, bound' : 'root, free' });
const asBase = (base: Part, stem = false): Part => ({
  ...base, info: { ...base.info, roles: [base.info.roles, 'base', stem && 'stem'].filter(Boolean).join(', ') },
});
function combine(label: string, info: Morphology, a: Part, b: Part, relation: string, range?: string, reverse = false) {
  return { ...part(label, info, a, b), references: [{ from: reverse ? 1 : 0, to: reverse ? 0 : 1, relation, range }] };
}
function affix(word: string, base: Part, form: string, pos: string, position: 'prefix' | 'suffix', features?: string, surface?: string) {
  const stem = asBase(base, !!features);
  const prefix = position === 'prefix';
  const realization = surface ?? form;
  const mapped = prefix ? word.slice(realization.length) : word.slice(0, -realization.length);
  if (mapped !== base.label) stem.info.surface = mapped;
  const aff = part(prefix ? form + '-' : '-' + form, { form, roles: position, surface: realization, features });
  return combine(word, { form: word, pos, operation: features ? 'inflection' : 'derivation', features },
    prefix ? aff : stem, prefix ? stem : aff, 'attaches', undefined, !prefix);
}
function diagram(tree: Part, analysis: Analysis): TreeDiagram {
  const nodes: TreeDiagram['nodes'] = [];
  const visit = (p: Part): string => {
    const id = 'n' + (nodes.length + 1);
    const node: TreeDiagram['nodes'][number] = { id, label: p.label, morph: { ...p.info }, children: [] };
    nodes.push(node);
    node.children = p.children.map(visit);
    for (const ref of p.references ?? []) {
      const from = nodes.find(item => item.id === node.children[ref.from])!.morph!;
      from.links = [...from.links ?? [], { target: node.children[ref.to], relation: ref.relation, range: ref.range }];
    }
    return id;
  };
  return treeDiagramSchema.parse({ root: visit(tree), nodes, analysis });
}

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

function zero(base: Part, pos: string, explicit: boolean, features?: string) {
  const info = { form: base.label, pos, features, operation: features ? 'zero inflection' : 'conversion' };
  const stem = asBase(base, !!features);
  return explicit ? combine(base.label, info, stem, part('∅', { form: '∅', roles: 'zero', features }), 'attaches', undefined, true)
    : part(base.label, info, stem);
}

type Candidate = { tree: Part; score: number; uncertain?: boolean };
type Step = { word: string; edge: Edge };
type Path = { word: string; pos?: Category; steps: Step[] };

function attach({word,edge}: Step, base: Part, explicit: boolean) {
  const {to,features,operation} = edge;
  if (operation === 'zero inflection') return zero(base,to,explicit,features);
  if (operation) return part(word,{form:word, pos:to, operation, features},asBase(base,true));
  const prefix = edge.affix.endsWith('-');
  const form = prefix ? edge.affix.slice(0,-1) : edge.affix.slice(1);
  const tree = affix(word,base,form,to,prefix ? 'prefix' : 'suffix',features,edge.surface);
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

// Adapted from Crosstem's derived_from breadth-first traversal (MIT, see
// public/licenses/english-morphology). Keep the entire typed path, not just
// the winning root. Visited sets must be path-local: two readings can
// converge on exactly the same lexeme, e.g. both parses of "unlockable".
function english(input: string, explicit: boolean): Candidate[] {
  const memo = new Map<string, Candidate[]>();
  function search(form: string, expected?: Category, depth = 0): Candidate[] {
    if (depth > 8 || form.length > 64) return [];
    const key = form + ':' + (expected ?? '') + ':' + (depth === 0);
    if (memo.has(key)) return memo.get(key)!;
    const found: Candidate[] = [];
    const partial: Candidate[] = [];
    memo.set(key,found);
    const resolve = (base: string, pos?: Category) => search(base,pos,depth+1)[0]?.tree;
    const queue: Path[] = [{word:form, pos:expected, steps:[]}];
    for (const {word,pos,steps} of queue) {
      const finish = (base: Part, bonus: number, uncertain = false, into = found) => {
        const tree = steps.reduceRight((stem,step) => attach(step,stem,explicit),base);
        const score = steps.reduce((value,{edge}) => value + edge.weight,bonus);
        into.push({ tree, score, uncertain: uncertain || steps.some(({edge}) => edge.inferred) });
      };
      const unusual = special(word,explicit,resolve).filter(tree => !pos || tree.info.pos === pos);
      if (unusual.length) {
        for (const tree of unusual) finish(tree,8);
        continue;
      }
      const pair = splitCompound(word);
      if (pair && (!pos || pos === pair.category)) {
        const left = resolve(pair.left,pair.modifier), right = resolve(pair.right,pair.head);
        if (left && right) {
          finish(compound(word,left,right,pair.category),9,pair.inferred);
          continue;
        }
      }
      const links = derivations(word,pos);
      const negativeAdjective = links.some(edge => edge.to === 'Adj' && edge.affix === 'un-');
      const outer = !depth && !steps.length ? inflections(word).filter(edge =>
        !negativeAdjective || edge.from !== 'V' || headword(edge.base,'V')) : [];
      // Irregular paradigms can coincide with an independent dictionary
      // headword (saw / see, rose / rise). Keep the attested plain reading
      // without promoting it above the established inflection by default.
      if (outer.some(edge=>edge.operation && edge.base !== word) && !links.length && !outer.some(edge=>edge.base === word)) {
        for (const category of partsOfSpeech) {
          // A dictionary also indexes many ordinary participles as adjectives.
          if (category === 'Adj' && outer.some(edge=>edge.features === pastParticiple)) continue;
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
        finish(part(word,{form:word,pos}),0,true,partial);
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
      if (steps.length >= 12) continue;
      for (const edge of [...outer,...links]) {
        if (queue.length >= 96 || steps.some(step => step.word === edge.base)) continue;
        if (edge.inferred && steps.filter(step => step.edge.inferred).length >= 3) continue;
        queue.push({word:edge.base, pos:edge.from, steps:[...steps,{word,edge}]});
      }
    }
    if (!found.length && partial.length) found.push(...partial);
    if (!found.length) {
      for (const pos of expected ? [expected] : partsOfSpeech) {
        if (headword(form,pos)) found.push({tree:part(form,{form,pos}),score:0,uncertain:true});
      }
    }
    return found.sort((a,b) => b.score - a.score);
  }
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

function fromSteps(text: string, analysis: Analysis) {
  const steps = text.split(/→|->/).map(item => item.trim());
  if (steps.length > 100 || steps.some(item => !item || item.length > 200 || /[+\s]/u.test(item))) throw Error('MORPH_INPUT');
  let tree = part(steps[0], { form: steps[0] });
  for (const token of steps.slice(1)) {
    const previous = tree.label;
    const candidates = analysis.language === 'en' ? english(token.toLowerCase(), analysis.convention === 'zero').map(candidate => candidate.tree) : [];
    const known = candidates.find(p => p.children.some(c => c.label === previous.toLowerCase()));
    if (known) {
      const index = known.children.findIndex(p => p.label === previous.toLowerCase());
      known.children[index] = { ...tree, info: { ...tree.info, ...known.children[index].info } };
      tree = known;
    } else if (analysis.language !== 'en' && (token === previous + previous || token === previous+'-'+previous)) {
      tree = combine(token,{form:token,operation:'reduplication'},asBase(tree),part(previous,{form:previous,roles:'copy'}),'copies','full',true);
    } else if (analysis.language !== 'en' && previous.includes('-') && previous.split('-').every(segment => segment.length === 1)) {
      const consonants = previous.split('-');
      let i = 0;
      const pattern = [...token].map(symbol => symbol === consonants[i] ? 'C'+(++i) : symbol).join('');
      if (i !== consonants.length) throw Error('MORPH_INPUT');
      tree = combine(token,{form:token,operation:'root and pattern'},asBase(tree),part(pattern,{roles:'pattern'}),'interleaves',pattern,true);
    } else if (token.startsWith(previous) && token !== previous) {
      tree = combine(token, { form: token }, asBase(tree), part(token.slice(previous.length), { roles: 'suffix' }), 'attaches', undefined, true);
    } else if (token.endsWith(previous) && token !== previous) {
      tree = combine(token, { form: token }, part(token.slice(0,-previous.length), { roles: 'prefix' }), asBase(tree), 'attaches');
    } else if (analysis.language !== 'en' && token.length > previous.length) {
      const length = token.length-previous.length;
      const positions = Array.from({length:previous.length-1},(_,i)=>i+1).filter(i => token.slice(0,i)+token.slice(i+length) === previous);
      // For single-consonant onsets, distinguish Tagalog -um- from an accidental overlap.
      const um = analysis.language === 'tl' && /^[^aeiou][aeiou]/iu.test(previous) && positions.includes(1) && token.slice(1,1+length) === 'um';
      if (positions.length === 1 || um) {
        const at = um ? 1 : positions[0], affix = token.slice(at,at+length);
        tree = combine(token,{form:token,operation:'infixation'},asBase(tree),part('⟨'+affix+'⟩',{form:affix,roles:'infix'}),'inside',previous.slice(0,at)+'|'+previous.slice(at),true);
      } else tree = part(token,{form:token,operation:'stem change'},asBase(tree));
    } else tree = part(token, { form: token }, asBase(tree));
  }
  return diagram(tree, { ...analysis, original: tree.label, uncertain: true });
}

function requiresContext(tree: Part): boolean {
  return ['circumfixation','reduplication','expressive insertion'].includes(tree.info.operation ?? '') || tree.children.some(requiresContext);
}

function segmentForms(tokens: string[]) {
  let forms = new Set([tokens[0]]);
  for (const next of tokens.slice(1)) {
    const candidates = new Set<string>();
    for (const base of forms) {
      for (const form of suffixForms(base,next)) candidates.add(form);
      if (base === 'in' && /^[bmlpr]/.test(next)) candidates.add((/^[bpm]/.test(next) ? 'im' : 'i' + next[0]) + next);
      candidates.add(spelling(base,next));
      candidates.add(base + next);
    }
    forms = new Set([...candidates].slice(0,8));
  }
  return forms;
}

// A supplied segment may be a whole constituent (unhappy + -ness). Do not
// attach it across a constituent boundary or discard its internal analysis.
function matchesSegments(tree: TreeDiagram, tokens: string[], roles: (string | undefined)[]) {
  const nodes = new Map(tree.nodes.map(node => [node.id,node]));
  let index = 0;
  function visit(id: string, realization?: string): boolean {
    const node = nodes.get(id)!;
    const token = tokens[index];
    const surface = realization ?? node.morph?.surface;
    if (token && (!roles[index] || node.morph?.roles === roles[index])
      && [node.morph?.form,surface,node.label.replace(/^-|-$/g,'')].includes(token)) {
      index++;
      return true;
    }
    if (!node.children.length) return false;
    // Outer spelling changes can reach through a prefix (un + happi + ness).
    const [left,right] = node.children;
    const prefix = nodes.get(left)!.morph;
    if (surface && prefix?.roles === 'prefix' && prefix.surface && surface.startsWith(prefix.surface)) {
      return visit(left) && visit(right,surface.slice(prefix.surface.length));
    }
    return node.children.every(child => visit(child));
  }
  return visit(tree.root) && index === tokens.length;
}

export function analyzeWord(input: string, options: Pick<Analysis, 'convention' | 'context' | 'pos'> & { language?:string } = { convention: 'standard' }): TreeDiagram[] {
  const text = input.trim();
  const analysis: Analysis = { ...options, language: options.language ?? 'en', mode: 'morphology', original: text };
  if (/^[[(]/.test(text)) {
    const parsed = readMorphologyBrackets(text);
    return [treeDiagramSchema.parse({ nodes: parsed.nodes, root: parsed.root, analysis: { ...analysis, original: parsed.nodes.find(n => n.id === parsed.root)!.label } })];
  }
  if (/→|->/.test(text)) return [fromSteps(text, analysis)];
  if (text.includes('+')) {
    const marked = text.split('+').map(token => token.trim());
    const roles = marked.map(token => token.startsWith('-') ? 'suffix' : token.endsWith('-') ? 'prefix' : undefined);
    const tokens = marked.map(token => token.replace(/^-|-$|^⟨|⟩$/g,''));
    if (tokens.length > 100 || tokens.some(token => !token || /\s/u.test(token))) throw Error('MORPH_INPUT');
    const flat = tokens.join('');
    if (flat.length > 200) throw Error('MORPH_INPUT');
    const normalized = tokens.map(token => token.normalize('NFC').toLowerCase());
    if (analysis.language === 'en') for (const form of new Set([flat,...segmentForms(normalized)])) {
      if (form.length > 200 || !/^[\p{L}\p{M}]+$/u.test(form)) continue;
      const exact = analyzeWord(form,options).filter(tree => matchesSegments(tree,normalized,roles));
      if (exact.length) return exact;
    }
    // A segmentation asserts boundaries only. Do not invent binary attachment.
    const parts = tokens.map((form,index) => part(marked[index],{form,roles:roles[index]}));
    return [diagram(part(flat, { form: flat }, ...parts), { ...analysis, original: flat, uncertain: true })];
  }
  if (!text || text.length > 200 || !/^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*(?:(?<=[sS])['’])?$/u.test(text)) throw Error('MORPH_INPUT');
  const word = text.normalize('NFC').toLowerCase();
  const parts = analysis.language === 'en' ? english(word, options.convention === 'zero') : [];
  if (!parts.length) return [diagram(part(text,{form:text,pos:options.pos}),{...analysis,uncertain:true})];
  const context = options.context?.toLowerCase() ?? '';
  const hint = options.pos?.trim().toLowerCase() ?? '';
  const perfect = /\b(?:has|have|had|been|participle)\b|过去分词|過去分詞/u.test(context);
  const pos = new Map([['noun','n'],['verb','v'],['adjective','adj'],['adverb','adv'],
    ['名词','n'],['动词','v'],['形容词','adj'],['副词','adv']]).get(hint) ?? hint;
  const ambiguous = new Map([['unlockable','locked'],['undoable','done'],['unfoldable','folded']]).get(word);
  const ranked = parts.map(({tree,score,uncertain}) => {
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
  }).sort((a,b) => b.priority - a.priority || b.score - a.score);
  // Identical roots can have distinct internal attachment. Disambiguate the
  // picker and the editor's repeat-generation key, without changing node IDs.
  const names = new Set<string>();
  const results: TreeDiagram[] = [];
  for (const {tree,reading,uncertain} of ranked) {
    let name = reading;
    if (ranked.some(item => item.tree !== tree && item.reading === reading)) {
      name = structure(tree) + ' · ' + reading;
    }
    name = name.slice(0,200);
    if (names.has(name)) continue;
    names.add(name);
    const display = !tree.children.length && !tree.info.roles && !tree.info.operation
      ? part(text,{...tree.info,form:text}) : tree;
    results.push(diagram(display,{ ...analysis,reading:name,uncertain:!!uncertain || ranked.length > 1 }));
    if (results.length === 6) break;
  }
  return results;
}

function structure(tree: Part): string {
  return tree.children.length ? '(' + tree.children.map(structure).join(' + ') + ')' : tree.label;
}
