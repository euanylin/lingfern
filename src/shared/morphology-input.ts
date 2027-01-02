import { graphemePrefix } from './graphemes';
import { maxRankedReadings, treeDiagramSchema, type Analysis, type TreeDiagram } from './tree-diagram';
import { readMorphologyBrackets } from './tree';
import { resolveLanguage } from './tree-language';
import { asBase, combine, diagram, part, type Part, type WordOptions, type WordReading, type WordRules } from './morphology-engine';

export function wordSample(input:string) {
  return input.split(/→|->/u).at(-1)!.trim().normalize('NFC');
}

export function readWrittenBrackets(text:string,options:WordOptions) {
  const parsed = readMorphologyBrackets(text);
  const original = parsed.nodes.find(n=>n.id===parsed.root)!.label;
  const sample = parsed.nodes.filter(n=>!n.children.length).map(n=>n.label).join(' ');
  const analysis:Analysis = {...options,...resolveLanguage(options.language ?? 'auto',sample),mode:'morphology',original};
  return [treeDiagramSchema.parse({...parsed,analysis})];
}

const fold=(text:string)=>text.normalize('NFC').toLowerCase();

function fromSteps(text: string, analysis: Analysis, rules?: WordRules) {
  const normalize=rules?.normalize??fold;
  const steps = text.split(/→|->/).map(item => item.trim());
  if (steps.length > 100 || steps.some(item => !item || item.length > 200 || item.includes('+') ||
    /\s/u.test(item) && !rules?.extraInput?.(item))) throw Error('MORPH_INPUT');
  let tree = part(steps[0], { form: steps[0] });
  for (const token of steps.slice(1)) {
    const previous = tree.label;
    const label = normalize(previous);
    const candidates = rules && analysis.language.split('-')[0].toLowerCase() === rules.language
      ? rules.analyze(normalize(token),analysis.convention === 'zero').map(candidate => candidate.tree) : [];
    const view = rules?.stepView ?? ((tree:Part) => tree);
    const known = candidates.find(p => view(p).children.some(c => c.label === label));
    if (known) {
      const host = view(known);
      const index = host.children.findIndex(p => p.label === label);
      const base=view(tree);
      host.children[index] = { ...base, info: { ...base.info, ...host.children[index].info } };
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

// A supplied segment may be a whole constituent (unhappy + -ness). Do not
// attach it across a constituent boundary or discard its internal analysis.
function matchesSegments(tree: TreeDiagram, tokens: string[], roles: (string | undefined)[], rules: WordRules) {
  const nodes = new Map(tree.nodes.map(node => [node.id,node]));
  let index = 0;
  function visit(id: string, realization?: string): boolean {
    const node = nodes.get(id)!;
    const token = tokens[index];
    const surface = realization ?? node.morph?.surface;
    const role=roles[index];
    if (token && (!role || node.morph?.roles === role || rules.segmentRole?.(role,node.morph?.roles))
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

// Without a matching dictionary, preserve the explicitly written structure.
export function analyzeMorphology(input: string, options: WordOptions, rules?: WordRules, withStructures = false): TreeDiagram[] {
  const text = input.trim();
  const normalize=rules?.normalize??fold;
  const choice = options.language ?? 'auto';
  const selected = choice.split('-')[0].toLowerCase() === rules?.language;
  const metadata = (original:string, sample = original):Analysis =>
    ({ ...options, ...resolveLanguage(choice,sample), mode: 'morphology', original });
  if (/^[[(]/.test(text)) return readWrittenBrackets(text,options);
  if (/→|->/.test(text)) {
    const analysis = metadata(text,text.replace(/→|->/gu,' '));
    if (choice === 'auto' && rules && rules.language !== 'en') analysis.language = rules.language;
    return [fromSteps(text,analysis,rules)];
  }
  if (text.includes('+')) {
    const marked = text.split('+').map(token => token.trim());
    const roles = marked.map(token => token.startsWith('-') ? 'suffix' : token.endsWith('-') ? 'prefix' : undefined);
    const tokens = marked.map(token => token.replace(/^-|-$|^⟨|⟩$/g,''));
    if (tokens.length > 100 || tokens.some(token => !token || /\s/u.test(token) && !rules?.extraInput?.(token))) throw Error('MORPH_INPUT');
    const flat = tokens.join('');
    if (flat.length > 200) throw Error('MORPH_INPUT');
    const normalized = tokens.map(normalize);
    if (rules && (selected || choice === 'auto' && rules.accepts(rules.normalize?.(flat)??flat.toLowerCase()))) {
      const spellings=rules.segmentForms(normalized);
      const match = (tree: TreeDiagram) => matchesSegments(rules.segmentView?.(tree) ?? tree,normalized,roles,rules);
      const compounds = ['de','fi','hu'].includes(rules.language);
      for (const form of new Set(rules.preferSegmentForms?[...spellings,flat]:[flat,...spellings])) {
        if (form.length > 200 || !/^[\p{L}\p{M}]+$/u.test(form) &&
          !(rules.allowHyphenatedSegments && /^[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)+$/u.test(form)) &&
          !(rules.allowApostropheSegments && /^[\p{L}\p{M}]+['’][\p{L}\p{M}]+$/u.test(form)) &&
          !rules.extraInput?.(form)) continue;
        const exact = compounds ? readWord(form,match) : analyzeMorphology(form,options,rules).filter(match);
        if (exact.length) return exact;
      }
    }
    // A segmentation asserts boundaries only. Do not invent binary attachment.
    const parts = tokens.map((form,index) => part(marked[index],{form,roles:roles[index]}));
    return [diagram(part(flat, { form: flat }, ...parts), { ...metadata(flat), uncertain: true })];
  }
  if (!text || text.length > 200 || !/^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*(?:(?<=[sS])['’])?$/u.test(text) &&
    !rules?.extraInput?.(text)) throw Error('MORPH_INPUT');
  return readWord(text);

  function readWord(text: string, match?: (tree: TreeDiagram) => boolean): TreeDiagram[] {
    const word = normalize(text);
    // A supported derivation is stronger evidence than n-grams from one word.
    const parts = rules && (selected || choice === 'auto' && rules.accepts(word))
      ? rules.analyze(word, options.convention === 'zero') : [];
    const analysis = metadata(text);
    if (!rules || !parts.length) return match ? [] : [diagram(part(text,{form:text,pos:options.pos}),{...analysis,uncertain:true})];
    analysis.language = selected ? choice : rules.language;
    const ranked = rules.rank(word,parts,options).sort((a,b) => b.priority - a.priority || b.score - a.score);
    // Identical roots can have distinct internal attachment. Disambiguate the
    // picker and the editor's repeat-generation key, without changing node IDs.
    const names = new Set<string>();
    const results: TreeDiagram[] = [];
    const alternates: WordReading[] | undefined = withStructures && !match ? [] : undefined;
    const append = ({tree,reading,uncertain}: WordReading) => {
      let name = reading;
      if (ranked.some(item => item.tree !== tree && item.reading === reading)) {
        name = structure(tree) + ' · ' + reading;
      }
      name = graphemePrefix(name, 200);
      if (names.has(name)) return;
      names.add(name);
      const display = !tree.children.length && !tree.info.roles && !tree.info.operation
        ? part(text,{...tree.info,form:text}) : tree;
      const candidate = diagram(display,{ ...analysis,reading:name,uncertain:!!uncertain || ranked.length > 1 },rules.indexed);
      if (match && !match(candidate)) return;
      results.push(candidate);
      return true;
    };
    for (const entry of ranked) {
      if (append(entry) && entry.alternate) alternates?.push(entry.alternate);
      // If the picker has no matching compound, keep looking for the written boundaries.
      if (results.length && names.size >= maxRankedReadings) break;
    }
    // Extra structures belong to visible readings. They never occupy a ranked slot.
    if (alternates) for (const entry of alternates) {
      if (results.length >= maxRankedReadings + 2) break;
      append(entry);
    }
    return results;
  }
}

function structure(tree: Part): string {
  return tree.children.length ? '(' + tree.children.map(structure).join(' + ') + ')' : tree.label;
}
