import { treeDiagramSchema, type TreeDiagram } from './tree-diagram';
import { calendarDateHead, calendarMonth } from './tree-dates';
import { adverbialClause, contentHeadIndex, headIndex, relationalOf, selectsFiniteClause, selectsNominalPreposition, selectsObjectPP, selectsPrepositionalVerb, type RawNode } from './tree-forms';
import { bareActivityHomographs, fallbackHeadword, fallbackLemmas, fallbackPos, perceptionCompounds, personNouns } from './tree-lexicon';
import { isTraceLabel, labelIndex, withoutIndex } from './tree-movement';
import type { OtherHeads } from './tree-confidence';

export type Reading = { diagram: TreeDiagram; reading: string };
type Change = { before: string; after: string; replacement: RawNode };
const phrase = (label: string, ...children: RawNode[]): RawNode => ({ label, children });
const word = (node?: RawNode) => node?.children[0]?.label ?? '';
const clipped = (text: string) => text.length > 30 ? text.slice(0, 29) + '…' : text;
const surface = (node: RawNode): string => node.children.length ? node.children.map(surface).join(' ') : node.label.split('|',1)[0];

function readingsFor(diagram: TreeDiagram, primary: Set<string>, alternatives: Reading[]): Reading[] {
  if (!alternatives.length) return [];
  const readings = [{diagram,reading:[...primary].join(' · ').slice(0,200)},...alternatives];
  // The editor matches works by reading across projections. Number repeated
  // contrasts here, before switching a candidate changes the menu order.
  return readings.map(item => {
    const matches = readings.filter(r => r.reading === item.reading);
    if (matches.length === 1) return item;
    const position = matches.indexOf(item) + 1;
    return {...item, reading:item.reading.slice(0,196) + ' · ' + position};
  });
}

// Only propose an adjunct reading when both hosts are available. In
// particular, don't detach a required complement in "put the book on ...".
function optionalPP(verb: string, noun: string, text: string) {
  const [prep,...object] = text.toLowerCase().split(' '), v = verb.toLowerCase();
  if (!object.length || calendarDateHead(object) !== undefined || calendarMonth(object[0]) >= 0
    || /^(?:\d{4}|\d{1,2}:\d\d|noon|midnight|(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/.test(object[0])) return false;
  return /^(?:with|in|on|at|near|by|under|over|above|below|behind|beside|between|inside|outside|from|without)$/u.test(prep)
    && !/^(?:be|is|are|am|was|were|been|being|put|puts|putting|place|placed|places|placing)$/u.test(v)
    && !selectsObjectPP(v,prep) && !selectsPrepositionalVerb(v,prep) && !selectsNominalPreposition(noun.toLowerCase(),prep);
}

// A restrictive relative after "N of N" can identify either person. Require
// positive lexical evidence for both and matching number. Do not detach a
// relative from the sitter in a description such as "a portrait of a girl".
function possibleAntecedents(first: string, second: string, text: string) {
  const number = (noun: string) => personNouns.has(noun) ? 'singular'
    : fallbackLemmas(noun,'noun').some(lemma => personNouns.has(lemma)) ? 'plural' : undefined;
  const a = first.toLowerCase(), b = second.toLowerCase();
  if (a === b || !/^(?:who|whom|that) /iu.test(text) || /[,;:“”"()[\]]/u.test(text)) return false;
  const match = number(a);
  if (!match || match !== number(b)) return false;
  return match === 'singular' ? !/^(?:who|that) (?:are|were|have|do)\b/iu.test(text)
    : !/^(?:who|that) (?:is|was|has|does)\b/iu.test(text);
}

function nominalLabels(text: string, first: string, second: string, low: boolean, relative: boolean) {
  const note = (head: string) => clipped(text) + (relative ? ' · SBAR←NP (' : ' · PP←NP (') + clipped(head) + ')';
  return low ? {before:note(second),after:note(first)} : {before:note(first),after:note(second)};
}

function nominalModifier(first: string, second: string, prep: string) {
  return /^(?:from|with|by|near|in|on|under|at)$/u.test(prep) && relationalOf.test(first)
    && !selectsNominalPreposition(first,prep) && !selectsNominalPreposition(second,prep);
}

// In a relational nominal, a following adjunct can describe either noun.
function nominalAttachment(node:RawNode): Change|undefined {
  if (node.label!=='NP' || node.children.length!==2) return;
  const [first,tail] = node.children;
  if (first.label!=='NP' || tail.label!=='PP' && tail.label!=='SBAR') return;
  const low = tail.label==='PP' && word(tail.children[0]).toLowerCase()==='of';
  const [outer,complement] = low ? [first,tail] : first.children;
  if (outer?.label!=='NP' || complement?.label!=='PP' || complement.children.length!==2 || !low && first.children.length!==2) return;
  const [marker,object] = complement.children;
  if (word(marker).toLowerCase()!=='of' || object.label!=='NP') return;
  const [inner,adjunct] = low ? object.children : [object,tail];
  if (inner?.label!=='NP' || !adjunct || low && object.children.length!==2) return;
  const highN=outer.children.at(-1),lowN=inner.children.at(-1);
  if (!highN?.label.startsWith('NN') || !lowN?.label.startsWith('NN')) return;
  const a=word(highN),b=word(lowN);
  const relative = adjunct.label === 'SBAR';
  let text = surface(adjunct);
  if (relative) {
    if (adjunct.children[0]?.label !== 'WHNP' || adjunct.children[1]?.label !== 'S'
      || highN.label !== lowN.label || !/^NNS?$/u.test(highN.label)
      || [...outer.children,...inner.children].some(child => /^(?:CC|,|:|PRN)$/u.test(child.label))) return;
    text = text.split(' ').filter(token => !isTraceLabel(token)).map(withoutIndex).join(' ');
    if (!possibleAntecedents(a,b,text)) return;
  } else {
    const prep = word(adjunct.children[0]).toLowerCase();
    if (adjunct.label !== 'PP' || !nominalModifier(a.toLowerCase(),b.toLowerCase(),prep)) return;
  }
  const higher = phrase('NP',phrase('NP',outer,phrase('PP',marker,inner)),adjunct);
  const lower = phrase('NP',outer,phrase('PP',marker,phrase('NP',inner,adjunct)));
  return {...nominalLabels(text,a,b,low,relative),replacement:low ? higher : lower};
}

function ppLabels(text: string, verb: string, noun: string, nominal: boolean) {
  const pp = clipped(text) + ' · PP←';
  const vp = pp + 'VP (' + clipped(verb) + ')', np = pp + 'NP (' + clipped(noun) + ')';
  return nominal ? {before:np,after:vp} : {before:vp,after:np};
}

// A PP following a coordinated object can modify the event, the
// entire object, or just its last conjunct. Keep the chosen scope first.
function coordinatedAttachment(vp: RawNode, index: number): Change[] | undefined {
  const verb = vp.children[index - 1], object = vp.children[index];
  if (!verb?.label.startsWith('VB') || object.label !== 'NP') return;
  const split = (np: RawNode) => np.children.length === 2 && np.children[0].label === 'NP'
    && np.children[1].label === 'PP' ? np.children : undefined;
  const wide = split(object);
  const group = wide?.[0] ?? object;
  const [left, cc, end] = group.children;
  if (group.children.length !== 3 || left.label !== 'NP' || cc.label !== 'CC' || end.label !== 'NP') return;
  const narrow = split(end);
  if (narrow && wide) return;
  const right = narrow?.[0] ?? end;
  const pp = wide?.[1] ?? narrow?.[1] ?? vp.children[index + 1];
  if (pp?.label !== 'PP' || pp.children[1]?.label !== 'NP') return;
  const text = surface(pp);
  const a = left.children.at(-1), b = right.children.at(-1);
  if (!a?.label.startsWith('NN') || !b?.label.startsWith('NN')
    || !optionalPP(word(verb),word(a),text) || !optionalPP(word(verb),word(b),text)) return;
  const both = phrase('NP',left,cc,right);
  const choices = [
    [both, pp],
    [phrase('NP',both,pp)],
    [phrase('NP',left,cc,phrase('NP',right,pp))],
  ];
  const current = wide ? 1 : narrow ? 2 : 0;
  const labels = ppLabels(text,word(verb),surface(both),false);
  const notes = [labels.before,labels.after,ppLabels(text,word(verb),word(b),false).after];
  return choices.flatMap((replacement,i) => {
    if (i === current) return [];
    const children = vp.children.slice();
    children.splice(index,choices[current].length,...replacement);
    return [{ before:notes[current], after:notes[i], replacement:phrase('VP',...children) }];
  });
}

function attachment(vp: RawNode, index: number, nested: boolean): Change | undefined {
  const previous = vp.children[index];
  const insidePP = previous.label === 'PP' && previous.children.length === 2;
  const object = insidePP ? previous.children[1] : previous;
  if (object.label !== 'NP' || nested && object.children.length < 2) return;
  let cursor = index;
  while (cursor > 0 && vp.children[cursor].label === 'PP') cursor--;
  const verb = vp.children[cursor-1];
  if (!verb?.label.startsWith('VB') || vp.children[cursor].label !== 'NP') return;
  const pp = nested ? object.children.at(-1) : vp.children[index+1];
  if (pp?.label !== 'PP' || pp.children[1]?.label !== 'NP') return;
  const rest = nested ? object.children.slice(0,-1) : object.children;
  const np = rest.length === 1 && rest[0].label === 'NP' ? rest[0] : phrase('NP',...rest);
  let head = np;
  while (head.label === 'NP' && head.children.length) head = head.children[headIndex(head)];
  const text = surface(pp);
  if (!/^(NN|PRP)/.test(head.label) || !optionalPP(word(verb),word(head),text)) return;
  const children = vp.children.slice();
  const host = (n: RawNode) => insidePP ? phrase('PP',previous.children[0],n) : n;
  if (nested) children.splice(index,1,host(np),pp);
  else children.splice(index,2,host(phrase('NP',np,pp)));
  return { ...ppLabels(text,word(verb),word(head),nested), replacement:phrase('VP',...children) };
}

// A final time or reason clause may describe the reported event or
// the act of reporting. Move only that clause, preserving all gaps.
const adjunctMarker = /^(?:after|before|while|until|since|because)$/iu;
function clauseLabels(text: string, matrix: string, embedded: string, low: boolean) {
  const note = (verb: string) => clipped(text) + ' · SBAR←VP (' + clipped(verb) + ')';
  return low ? {before: note(embedded), after: note(matrix)} : {before: note(matrix), after: note(embedded)};
}

function adjunctAttachment(vp: RawNode): Change | undefined {
  const last = vp.children.at(-1);
  if (!last || last.label !== 'SBAR' && last.label !== 'S') return;
  const low = !adverbialClause(vp, last);
  const complement = low ? last : vp.children.at(-2);
  if (!complement || !['S', 'SBAR'].includes(complement.label)) return;
  const matrix = vp.children[contentHeadIndex(vp)];
  if (!matrix || !/^VB/u.test(matrix.label) || !selectsFiniteClause(word(matrix).toLowerCase())) return;
  if (vp.children.some(part => /^(?:CC|,|:|PRN)$/u.test(part.label))) return;
  const body = complement.label === 'SBAR' && word(complement.children[0]).toLowerCase() === 'that'
    && complement.children.length === 2 ? complement.children[1] : complement;
  const [subject, predicate] = body.children;
  if (!['S', 'SBAR'].includes(body.label) || body.children.length !== 2 || subject.label !== 'NP' || predicate.label !== 'VP') return;
  // Descend through auxiliaries but not another lexical clause or a coordination.
  const path = body === complement ? [body] : [complement, body];
  let host = predicate;
  while (host.children.at(-1)?.label === 'VP' && host.children[contentHeadIndex(host)] === host.children.at(-1)) {
    if (host.children.some(part => part.label === 'CC')) return;
    path.push(host);
    host = host.children.at(-1)!;
  }
  const adjunct = low ? host.children.at(-1) : last;
  if (!adjunct || adjunct.label !== 'SBAR' || !adjunctMarker.test(word(adjunct.children[0]))
    || adjunct.children[1]?.label !== 'S' || !adverbialClause(host, adjunct) || !adverbialClause(vp, adjunct)) return;
  const embedded = host.children[contentHeadIndex(host)];
  if (!embedded || !/^VB/u.test(embedded.label) || word(matrix).toLowerCase() === word(embedded).toLowerCase()) return;
  if (host.children.some(part => part !== adjunct && /^(?:VP|S|SBAR|CC|,|:|PRN)$/u.test(part.label))) return;
  const text = surface(adjunct);
  if (!adjunct.children[1].children.some(part => part.label === 'NP')
    || /(?:^|\s)(?:["“”‘’]|\x60\x60|'')(?=\s|$)/u.test(text)) return;
  let changed = { ...host, children: low ? host.children.slice(0, -1) : [...host.children, adjunct] };
  for (const ancestor of path.reverse()) changed = { ...ancestor, children: [...ancestor.children.slice(0, -1), changed] };
  const children = [...vp.children.slice(0, low ? -1 : -2), changed];
  if (low) children.push(adjunct);
  return { ...clauseLabels(text, word(matrix), word(embedded), low), replacement: { ...vp, children } };
}

// Hol-CCG assigns the modifier's category to the preposition as well as
// the phrase. Change both, keeping the model's verb features and NP trees.
function ccgAttachment(vp: RawNode): Change | undefined {
  if (!/^S(?:\[\w+\])?\\NP$/.test(vp.label) || vp.children.length !== 2) return;
  const [left,right] = vp.children;
  const nominal = right.label === 'NP';
  const branch = nominal ? right : left;
  if (branch.children.length !== 2 || !nominal && left.label !== vp.label) return;
  const [verb,object,modifier] = nominal ? [left,...right.children] : [...left.children,right];
  const np = 'NP\\NP', pred = '(S\\NP)\\(S\\NP)';
  if (!verb.label.endsWith('|('+vp.label+')/NP') || object.label !== 'NP'
    || modifier.label !== (nominal ? np : pred) || modifier.children.length !== 2) return;
  const [prep,complement] = modifier.children;
  if (!prep.label.endsWith('|('+modifier.label+')/NP') || complement.label !== 'NP') return;
  const noun = surface(object).split(' ').at(-1)!, text = surface(modifier);
  if (!optionalPP(surface(verb),noun,text)) return;
  const category = nominal ? pred : np;
  const pp = phrase(category,phrase(surface(prep)+'|('+category+')/NP'),complement);
  const replacement = nominal ? phrase(vp.label,phrase(vp.label,verb,object),pp)
    : phrase(vp.label,verb,phrase('NP',object,pp));
  return {...ppLabels(text,surface(verb),noun,nominal),replacement};
}

const perceptionVerb = /^(?:see|sees|saw|seen|watch|watches|watched|hear|hears|heard|notice|notices|noticed|observe|observes|observed)$/iu;

// A noun/verb homograph alone is not enough. The verb must be able to
// stand without a following object. Use the same evidence in both parsers.
function perceptionLabels(first: string, last: string, noun: boolean, determiner?: string) {
  const token = last.toLowerCase();
  if (!bareActivityHomographs.has(token)) return;
  if (determiner ? !perceptionCompounds.has(first.toLowerCase() + '_' + token)
    : first.toLowerCase() !== 'her' || !fallbackHeadword(token,'noun')) return;
  const text = (determiner ? determiner + ' ' : '') + first + ' ' + last;
  const n = text + (determiner ? ' · NP' : ' · PRP$ + NN');
  const v = text + (determiner ? ' · NP + VB' : ' · PRP + VB');
  return noun ? {before:n,after:v} : {before:v,after:n};
}

function perception(vp: RawNode): Change | undefined {
  const [verb,object,action] = vp.children;
  if (!object || !perceptionVerb.test(word(verb))) return;
  // An attested object or place may also describe an observed event.
  // Require an independently licensed intransitive verb, so e.g. a
  // building name does not imply an agent that is building something.
  const [first,second,third] = object.children;
  if (object.label === 'NP' && first?.label === 'DT' && second?.label === 'NN'
    && (vp.children.length === 2 && object.children.length === 3 && third.label === 'NN'
      || vp.children.length === 3 && object.children.length === 2 && action.label === 'VP'
        && action.children.length === 1 && action.children[0].label === 'VB')) {
    const head = third ?? action.children[0];
    const labels = perceptionLabels(word(second),word(head),!!third,word(first));
    if (!labels) return;
    const nominal = phrase('NP',first,second,phrase('NN',...head.children));
    const event = phrase('VP',verb,phrase('NP',first,second),phrase('VP',phrase('VB',...head.children)));
    return { ...labels,replacement:third ? event : phrase('VP',verb,nominal) };
  }
  if (vp.children.length !== 2) return;
  if (object.children.length !== 2) return;
  const noun = object.label === 'NP' && first.label === 'PRP$' && second.label === 'NN';
  const clause = object.label === 'S' && first.label === 'NP' && second.label === 'VP'
    && first.children.length === 1 && second.children.length === 1 && second.children[0].label === 'VB';
  if (!noun && !clause) return;
  const her = noun ? first : first.children[0], head = noun ? second : second.children[0];
  const labels = perceptionLabels(word(her),word(head),noun);
  if (!labels) return;
  const nominal = phrase('NP',phrase('PRP$',...her.children),phrase('NN',...head.children));
  const verbal = phrase('S',phrase('NP',phrase('PRP',...her.children)),phrase('VP',phrase('VB',...head.children)));
  return { ...labels,replacement:phrase('VP',verb,noun?verbal:nominal) };
}

function participle(node: RawNode): Change | undefined {
  const [first,second,...tail] = node.children;
  const subject = node.label === 'S' && second?.label === 'VP'
    && (second.children[0]?.label === 'MD' || second.children[0]?.label === 'VBD' && !/^(?:was|were)$/i.test(word(second.children[0])));
  const predicate = node.label === 'VP' && /^(?:are|were)$/i.test(word(first));
  if (!subject && !predicate) return;
  const target = subject ? first : second;
  if (target?.children.length !== 2) return;
  const [ing,rest] = target.children;
  const verb = target.label === 'VP' && ing.label === 'VBG' && rest.label === 'NP' && rest.children.length === 1;
  const noun = target.label === 'NP' && /^(?:VBG|JJ|NN)$/.test(ing.label);
  const plural = verb ? rest.children[0] : rest;
  if ((!verb && !noun) || plural.label !== 'NNS' || !/ing$/i.test(word(ing))
    || !fallbackPos(word(ing).toLowerCase())?.some(([pos])=>pos === 'verb')) return;
  const alternate = verb ? phrase('NP',ing,plural) : phrase('VP',phrase('VBG',...ing.children),phrase('NP',plural));
  const text = clipped(surface(target)), vp = text+' · VBG + NP', np = text+' · NP';
  return { before:verb?vp:np, after:verb?np:vp, replacement:subject
    ? phrase('S',alternate,second,...tail) : phrase('VP',first,alternate,...tail) };
}

// "Old men and women" allows the adjective to modify one conjunct or both.
function coordination(node: RawNode): Change | undefined {
  if (node.label !== 'NP' && node.label !== 'S') return;
  const [a,cc,b,...tail] = node.children;
  if (cc?.label !== 'CC' || !/^(and|or)$/i.test(word(cc)) || !b || tail.some(p=>p.label !== '.')) return;
  const unwrap = (n: RawNode) => n.label === 'S' && n.children.length === 1 ? n.children[0] : n;
  const left = unwrap(a), right = unwrap(b);
  if (left.label !== 'NP' || right.label !== 'NP' || right.children.length !== 1 || right.children[0].label !== 'NNS') return;
  const modifiers = left.children.slice(0,-1);
  if (left.children.at(-1)?.label !== 'NNS' || modifiers.length !== 1 && !(modifiers.length === 2 && modifiers[0].label === 'DT')) return;
  const adj = modifiers.at(-1)!;
  if (adj.label !== 'JJ' && !(adj.label === 'ADJP' && adj.children.length === 1 && adj.children[0].label === 'JJ')) return;
  const first = left.children.at(-1)!;
  const both = phrase('NP',phrase('NP',first),cc,right);
  const wide = phrase('NP',...modifiers,both);
  const prefix = clipped(surface(adj))+' · ';
  return {before:prefix+word(first),after:prefix+clipped(surface(both)),replacement:node.label === 'S' ? phrase('S',wide,...tail) : wide};
}

// Identity questions can be read in either direction. Offer a subject
// reading only for a name or definite person, never a personal pronoun.
function copulaRoles(node: RawNode): Change | undefined {
  const [wh, clause, ...tail] = node.children;
  if (wh?.label !== 'WHNP' || wh.children.length !== 1 || clause?.label !== 'SQ' || clause.children.length !== 3) return;
  const marker = word(wh.children[0]);
  const [copula, nominal, predicate] = clause.children;
  const gap = predicate.children[0];
  if (withoutIndex(marker).toLowerCase() !== 'who' || !/^(?:is|was|are|were|['’]s)$/iu.test(word(copula))
    || nominal.label !== 'NP' || predicate.label !== 'NP' || predicate.children.length !== 1
    || !isTraceLabel(gap.label) || labelIndex(gap.label) !== labelIndex(marker)) return;
  const [det, noun] = nominal.children;
  const proper = nominal.children.every(part => part.label === 'NNP');
  const head = word(noun).toLowerCase();
  const person = nominal.children.length === 2 && word(det).toLowerCase() === 'the'
    && (personNouns.has(head) || fallbackLemmas(head, 'noun').some(lemma => personNouns.has(lemma)));
  if (!proper && !person) return;
  return { before: 'Who · Pred', after: 'Who · Subj',
    replacement: phrase('SBARQ', wh, phrase('S', gap, phrase('VP', copula, nominal)), ...tail) };
}

// Change one decision at a time. Project from the same tagged sentence so
// transformations such as X-bar movement are recomputed for each reading.
export function syntaxReadings(root: RawNode, diagram: TreeDiagram, project: (node: RawNode) => TreeDiagram): Reading[] {
  const alternatives: Reading[] = [];
  const primary = new Set<string>();
  const seen = new Set<string>();
  function visit(node: RawNode, rebuild: (replacement: RawNode) => RawNode) {
    if (alternatives.length >= 5 || !node.children.length) return;
    const offer = (change?: Change) => {
      if (!change || alternatives.length >= 5) return;
      if (!seen.size) seen.add(JSON.stringify(diagram.nodes));
      const tree = rebuild(change.replacement);
      // Relocating an empty category changes only the unpronounced order.
      const tokens = (tree: RawNode) => surface(tree).split(' ').filter(token => !isTraceLabel(token)).join(' ');
      if (tokens(tree) !== tokens(root)) return;
      try {
        const next = project(tree);
        const key = JSON.stringify(next.nodes);
        if (seen.has(key)) return;
        seen.add(key);
        primary.add(change.before);
        alternatives.push({diagram:next,reading:change.after});
      } catch { /* A projection can exceed tree bounds. Keep the original analysis. */ }
    };
    if (node.label === 'SBARQ') offer(copulaRoles(node));
    if (node.label === 'VP') {
      node.children.forEach((_,index)=>{
        const coordinated = coordinatedAttachment(node,index);
        if (coordinated) { coordinated.forEach(offer); return; }
        offer(attachment(node,index,false));
        offer(attachment(node,index,true));
      });
      offer(perception(node));
      offer(adjunctAttachment(node));
    }
    if (diagram.form === 'ccg') offer(ccgAttachment(node));
    if (node.label==='NP') offer(nominalAttachment(node));
    offer(participle(node));
    offer(coordination(node));
    node.children.forEach((child,index)=>visit(child, replacement => {
      const children = node.children.slice();
      children[index] = replacement;
      return rebuild({...node,children});
    }));
  }
  visit(root, tree=>tree);
  return readingsFor(diagram,primary,alternatives);
}

// Installed UD parsers give heads directly, without a phrase tree.
export function dependencyReadings(diagram: TreeDiagram, otherHeads?: OtherHeads): Reading[] {
  type Node = TreeDiagram['nodes'][number];
  type Move = [node: Node, parent: Node, role: string];
  const nodes = new Map(diagram.nodes.map(n => [n.id, n]));
  const children = (node: Node) => node.children.map(id => nodes.get(id)!);
  const alternatives: Reading[] = [], primary = new Set<string>();
  const seen = new Set<string>();
  function offer(moves: Move[], labels: Pick<Change, 'before' | 'after'>) {
    const key = moves.map(([node,parent]) => node.id + ':' + parent.id).join(',');
    if (alternatives.length >= 5 || seen.has(key) || labels.before === labels.after) return;
    const changed = diagram.nodes.map(node => {
      const move = moves.find(([child]) => child === node);
      const kept = node.children.filter(id => !moves.some(([child]) => child.id === id));
      const added = moves.filter(([,parent]) => parent === node).map(([child]) => child.id);
      if (!move && !added.length && kept.length === node.children.length) return node;
      const placed = kept.concat(added).sort((a,b) => nodes.get(a)!.order! - nodes.get(b)!.order!);
      return { ...node, children:placed, ...(move && {role:move[2]}) };
    });
    const next = treeDiagramSchema.safeParse({ ...diagram, nodes: changed });
    if (!next.success) return;
    seen.add(key);
    primary.add(labels.before);
    alternatives.push({ diagram: next.data, reading: labels.after });
  }
  // A lexical contrast replaces one argument frame. Preserve determiners,
  // allow the two common clausal encodings and never move other dependents.
  function observedEvent(verb: Node, parts: Node[]) {
    if (!perceptionVerb.test(verb.label) || !verb.order) return;
    const tail = parts.filter(n => n.order! > verb.order! && n.role !== 'punct');
    const last = tail.at(-1);
    if (!last?.order) return;
    const noun = last.role === 'obj', clause = last.role === 'ccomp';
    if (noun || clause ? tail.length !== 1 : last.role !== 'xcomp' || tail.length !== 2 || tail[0].role !== 'obj') return;
    const inner = children(last);
    const first = noun ? inner.find(n => n.role === 'nmod:poss' || n.role === 'compound')
      : clause ? inner.find(n => n.role === 'nsubj') : tail[0];
    if (!first || first.order !== last.order - 1) return;
    const modifiers = noun ? inner.filter(n => n !== first) : children(first);
    const det = modifiers.find(n => n.role === 'det');
    if (modifiers.length !== Number(!!det) || det && (det.children.length || det.order !== verb.order + 1)
      || first.order !== verb.order + (det ? 2 : 1) || noun && (first.children.length || (first.role === 'compound') !== !!det)
      || !noun && inner.length !== Number(clause)) return;
    const labels = perceptionLabels(first.label,last.label,noun,det?.label);
    if (!labels) return;
    const moves: Move[] = noun ? [[first,verb,'obj'],[last,verb,'xcomp']]
      : [[first,last,det ? 'compound' : 'nmod:poss'],[last,verb,'obj']];
    if (det) moves.push([det,noun ? first : last,'det']);
    offer(moves,labels);
  }
  // Move a contiguous modifier, without leaving its own modifiers or
  // punctuation behind. Do not detach a phrase across a quotation.
  function span(head: Node, start: Node, corroboration?: OtherHeads) {
    const parts = [head];
    for (const part of parts) {
      if (parts.length > diagram.nodes.length) return;
      parts.push(...children(part));
    }
    parts.sort((a, b) => a.order! - b.order!);
    if (parts[0] !== start || parts.some((part, i) => part.order !== start.order! + i
      || part.role === 'punct' && /["'“”‘’]|\x60/u.test(part.label))) return;
    if (corroboration) {
      // A different head is useful evidence only if the two analyses
      // agree on the extent of the phrase that would be moved.
      const members = new Set(parts.map(part => part.id));
      for (const [id, edge] of corroboration) {
        if (id !== head.id && members.has(id) !== members.has(edge.parent)) return;
      }
      if (parts.some(n => n.role === 'parataxis' || n.role === 'punct' && n.label !== '-')) return;
    }
    return parts.map(part => part.label).join(' ');
  }
  for (const verb of diagram.nodes) {
    if (alternatives.length >= 5) break;
    const parts = children(verb);
    observedEvent(verb,parts);
    // Both dependency and phrase parsers can prefer either scope of a
    // postmodifier. Only move the whole, immediately following constituent.
    for (const noun of parts) {
      if (noun.role !== 'nmod' || !noun.order || !verb.order || noun.order <= verb.order) continue;
      const of = children(noun).find(n => n.role === 'case' && /^of$/iu.test(n.label));
      if (!of || of.order !== verb.order + 1 || of.order >= noun.order
        || children(noun).some(n => /^(?:conj|cc|punct|appos)$/u.test(n.role ?? ''))) continue;
      for (const host of [verb, noun]) for (const head of children(host)) {
        const relative = head.role === 'acl:relcl';
        if (!relative && head.role !== 'nmod' || !head.order || head.order <= noun.order) continue;
        const start = children(head).find(n => n.order === noun.order! + 1 &&
          (relative ? /^(?:nsubj(?::pass)?|obj)$/u.test(n.role ?? '') : n.role === 'case'));
        if (!start) continue;
        const text = span(head,start);
        if (!text || (relative ? !possibleAntecedents(verb.label,noun.label,text)
          : !nominalModifier(verb.label.toLowerCase(),noun.label.toLowerCase(),start.label.toLowerCase()))) continue;
        offer([[head,host === noun ? verb : noun,head.role!]],nominalLabels(text,verb.label,noun.label,host === noun,relative));
      }
    }
    const object = parts.find(node => node.role === 'obj');
    if (object?.order && object.order > (verb.order ?? 0)) {
      const conjuncts = children(object).filter(node => node.role === 'conj');
      const last = conjuncts.length === 1 ? conjuncts[0] : undefined;
      const cc = last && children(last).find(node => node.role === 'cc');
      const pair = last?.order && cc?.order && cc.order > object.order && cc.order < last.order
        && !children(last).some(child => /^(?:csubj|nsubj|cop|aux|conj)/u.test(child.role ?? '')) ? last : undefined;
      for (const host of pair ? [verb,object,pair] : [verb,object]) {
        const nominal = host !== verb;
        for (const head of children(host)) {
          if (head.role !== (nominal ? 'nmod' : 'obl')) continue;
          const prep = children(head).find(child => child.role === 'case');
          if (!prep?.order || !head.order || head.order <= prep.order) continue;
          const text = span(head, prep);
          if (!text || !optionalPP(verb.label,object.label,text)) continue;
          if (pair && cc && prep.order === pair.order! + 1 && optionalPP(verb.label,pair.label,text)) {
            const wide = ppLabels(text,verb.label,[object.label,cc.label,pair.label].join(' '),false);
            const label = (node:Node) => node === verb ? wide.before : node === object ? wide.after : ppLabels(text,verb.label,pair.label,false).after;
            for (const target of [verb,object,pair]) if (target !== host) {
              offer([[head,target,target === verb ? 'obl' : 'nmod']],{before:label(host),after:label(target)});
            }
          } else if (host !== pair && prep.order === object.order + 1) {
            offer([[head,nominal ? verb : object,nominal ? 'obl' : 'nmod']],
              ppLabels(text, verb.label, object.label, nominal));
          }
        }
      }
    }
    const complement = parts.find(node => node.role === 'ccomp');
    if (!verb.order || !complement?.order || complement.order <= verb.order
      || !selectsFiniteClause(verb.label.toLowerCase()) || verb.label.toLowerCase() === complement.label.toLowerCase()
      || !children(complement).some(child => child.role?.startsWith('nsubj'))) continue;
    for (const host of [verb, complement]) {
      const low = host === complement;
      for (const head of children(host)) {
        if (head.role !== 'advcl' || !head.order || head.order <= complement.order) continue;
        const dependents = children(head);
        if (!dependents.some(child => child.role?.startsWith('nsubj'))) continue;
        const marker = dependents.find(child => child.role === 'mark' && adjunctMarker.test(child.label));
        if (!marker?.order || marker.order <= complement.order || marker.order >= head.order) continue;
        if (diagram.nodes.some(node => node.order! > verb.order! && node.order! < marker.order!
          && node !== complement && /^(?:punct|parataxis|cc|ccomp|conj)$/u.test(node.role ?? ''))) continue;
        const text = span(head, marker);
        if (text) offer([[head,low ? verb : complement,'advcl']],clauseLabels(text, verb.label, complement.label, low));
      }
    }
  }
  // Two local models can license a less obvious attachment, for instance
  // after an oblique or an infinitive. Keep only one-edge contrasts where
  // both agree on the relation between the two hosts and the same marker.
  if (otherHeads && alternatives.length < 5) {
    const parents = new Map(diagram.nodes.flatMap(n => n.children.map(id => [id,n] as const)));
    for (const head of diagram.nodes) {
      if (alternatives.length >= 5) break;
      const edge = otherHeads.get(head.id);
      const host = parents.get(head.id), target = edge && nodes.get(edge.parent);
      if (!host || !edge || !target || host === target || seen.has(head.id + ':' + target.id)) continue;
      const low = parents.get(host.id) === target;
      const [upper,lower] = low ? [target,host] : [host,target];
      const link = otherHeads.get(lower.id);
      if (parents.get(lower.id) !== upper || link?.parent !== upper.id || link.role !== lower.role
        || !upper.order || !lower.order || upper.order >= lower.order || upper.label.toLowerCase() === lower.label.toLowerCase()) continue;
      const pp = lower.role === 'obl' || lower.role === 'obj';
      if (pp) {
        if (head.role !== (low ? 'nmod' : 'obl') || edge.role !== (low ? 'obl' : 'nmod')) continue;
      } else if (lower.role !== 'xcomp' && lower.role !== 'ccomp' || head.role !== 'advcl' || edge.role !== 'advcl') continue;
      const parts = children(head);
      const marker = parts.find(n => n.role === (pp ? 'case' : 'mark'));
      if (!marker?.order || marker.order !== lower.order + 1 || !head.order || head.order <= marker.order
        || otherHeads.get(marker.id)?.parent !== head.id
        || diagram.nodes.some(n => n.order! > upper.order! && n.order! < lower.order! &&
          /^(?:punct|conj|cc|parataxis)$/u.test(n.role ?? ''))) continue;
      const text = span(head,marker,otherHeads);
      if (!text) continue;
      if (pp && optionalPP(upper.label,lower.label,text)) {
        offer([[head,target,edge.role]],ppLabels(text,upper.label,lower.label,low));
      } else if (!pp && adjunctMarker.test(marker.label) && parts.some(n => n.role?.startsWith('nsubj'))) {
        offer([[head,target,edge.role]],clauseLabels(text,upper.label,lower.label,low));
      }
    }
  }
  return readingsFor(diagram,primary,alternatives);
}
