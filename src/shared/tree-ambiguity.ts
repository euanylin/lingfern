import { treeDiagramSchema, type TreeDiagram } from './tree-diagram';
import { calendarDateHead, calendarMonth } from './tree-dates';
import { headIndex, relationalOf, selectsNominalPreposition, selectsObjectPP, selectsPrepositionalVerb, type RawNode } from './tree-forms';
import { fallbackHeadword, fallbackPos } from './tree-lexicon';

export type Reading = { diagram: TreeDiagram; reading: string };
type Change = { before: string; after: string; replacement: RawNode };
const phrase = (label: string, ...children: RawNode[]): RawNode => ({ label, children });
const word = (node?: RawNode) => node?.children[0]?.label ?? '';
const clipped = (text: string) => text.length > 30 ? text.slice(0, 29) + '…' : text;
const surface = (node: RawNode): string => node.children.length ? node.children.map(surface).join(' ') : node.label.split('|',1)[0];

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

// In a relational nominal, a following adjunct can describe either noun.
function nominalAttachment(node:RawNode): Change|undefined {
  if (node.label!=='NP' || node.children.length!==2) return;
  const [first,tail] = node.children;
  if (first.label!=='NP' || tail.label!=='PP') return;
  const low = word(tail.children[0]).toLowerCase()==='of';
  const [outer,complement] = low ? [first,tail] : first.children;
  if (outer?.label!=='NP' || complement?.label!=='PP' || complement.children.length!==2) return;
  const [marker,object] = complement.children;
  if (word(marker).toLowerCase()!=='of' || object.label!=='NP') return;
  const [inner,adjunct] = low ? object.children : [object,tail];
  if (inner?.label!=='NP' || adjunct?.label!=='PP' || low && object.children.length!==2) return;
  const prep = word(adjunct.children[0]).toLowerCase();
  if (!/^(?:from|with|by|near|in|on|under|at)$/u.test(prep)) return;
  const highN=outer.children.at(-1),lowN=inner.children.at(-1);
  if (!highN?.label.startsWith('NN') || !lowN?.label.startsWith('NN')) return;
  const a=word(highN),b=word(lowN);
  if (!relationalOf.test(a.toLowerCase()) || selectsNominalPreposition(a.toLowerCase(),prep) || selectsNominalPreposition(b.toLowerCase(),prep)) return;
  const note = (head:string)=>clipped(surface(adjunct))+' · PP←NP ('+clipped(head)+')';
  const higher = phrase('NP',phrase('NP',outer,phrase('PP',marker,inner)),adjunct);
  const lower = phrase('NP',outer,phrase('PP',marker,phrase('NP',inner,adjunct)));
  return low ? {before:note(b),after:note(a),replacement:higher} : {before:note(a),after:note(b),replacement:lower};
}

function ppLabels(text: string, verb: string, noun: string, nominal: boolean) {
  const pp = clipped(text) + ' · PP←';
  const vp = pp + 'VP (' + clipped(verb) + ')', np = pp + 'NP (' + clipped(noun) + ')';
  return nominal ? {before:np,after:vp} : {before:vp,after:np};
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

// A perception verb licenses both a possessive NP and an object followed
// by a bare infinitive. The final word must independently license both uses.
function perception(vp: RawNode): Change | undefined {
  const [verb,object] = vp.children;
  if (vp.children.length !== 2 || !/^(?:see|sees|saw|seen|watch|watches|watched|hear|hears|heard|notice|notices|noticed)$/i.test(word(verb))) return;
  const [first,second] = object.children;
  if (object.children.length !== 2) return;
  const noun = object.label === 'NP' && first.label === 'PRP$' && second.label === 'NN';
  const clause = object.label === 'S' && first.label === 'NP' && second.label === 'VP'
    && first.children.length === 1 && second.children.length === 1 && second.children[0].label === 'VB';
  if (!noun && !clause) return;
  const her = noun ? first : first.children[0], head = noun ? second : second.children[0];
  const token = word(head).toLowerCase();
  if (word(her).toLowerCase() !== 'her' || !fallbackHeadword(token,'noun') || !fallbackHeadword(token,'verb')) return;
  const nominal = phrase('NP',phrase('PRP$',...her.children),phrase('NN',...head.children));
  const verbal = phrase('S',phrase('NP',phrase('PRP',...her.children)),phrase('VP',phrase('VB',...head.children)));
  const n = surface(nominal) + ' · PRP$ + NN', v = surface(nominal) + ' · PRP + VB';
  return { before:noun?n:v, after:noun?v:n, replacement:phrase('VP',verb,noun?verbal:nominal) };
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
      if (surface(tree) !== surface(root)) return;
      try {
        const next = project(tree);
        const key = JSON.stringify(next.nodes);
        if (seen.has(key)) return;
        seen.add(key);
        primary.add(change.before);
        alternatives.push({diagram:next,reading:change.after});
      } catch { /* A projection can exceed tree bounds. Keep the original analysis. */ }
    };
    if (node.label === 'VP') {
      node.children.forEach((_,index)=>{
        offer(attachment(node,index,false));
        offer(attachment(node,index,true));
      });
      offer(perception(node));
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
  return alternatives.length ? [{diagram,reading:[...primary].join(' · ').slice(0,200)},...alternatives] : [];
}

// Installed UD parsers give heads directly, without a phrase tree.
export function dependencyReadings(diagram: TreeDiagram): Reading[] {
  const nodes = new Map(diagram.nodes.map(n=>[n.id,n]));
  for (const verb of diagram.nodes) {
    const object = verb.children.map(id=>nodes.get(id)!).find(node=>node.role === 'obj');
    if (!object || !object.order || object.order <= (verb.order ?? 0)) continue;
    for (const host of [verb,object]) {
      const nominal = host === object;
      for (const id of host.children) {
        const head = nodes.get(id)!;
        if (head.role !== (nominal?'nmod':'obl')) continue;
        const parts = head.children.map(child=>nodes.get(child)!);
        const prep = parts.find(child=>child.role === 'case');
        if (!prep || prep.order !== object.order+1 || !head.order || head.order <= prep.order) continue;
        const text = [head,...parts].sort((a,b)=>a.order!-b.order!).map(node=>node.label).join(' ');
        if (!optionalPP(verb.label,object.label,text)) continue;
        const {before,after} = ppLabels(text,verb.label,object.label,nominal);
        const to = nominal ? verb : object;
        const changed = diagram.nodes.map(node=>node.id === host.id ? {...node,children:node.children.filter(child=>child!==id)}
          : node.id === to.id ? {...node,children:[...node.children,id].sort((a,b)=>nodes.get(a)!.order!-nodes.get(b)!.order!)}
          : node.id === id ? {...node,role:nominal?'obl':'nmod'} : node);
        const next = treeDiagramSchema.safeParse({...diagram,nodes:changed});
        if (next.success) return [{diagram,reading:before},{diagram:next.data,reading:after}];
      }
    }
  }
  return [];
}
