import { normalizeWithPhonetics } from './graphemes.ts';
import type { TreeDiagram } from './tree-diagram';

// A shared label subscript links a moved constituent to its trace across saves and exports.
const MOVEMENT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';
const subscriptRun = /(?<=[₀-₉])_[₀-₉]+$|[₀-₉]+$/u;
// A trace is an empty node: the conventional "t", the empty-category glyph, or "e".
export const traceShape = /^(?:t|∅|e|⟨[^⟩]+⟩)(?:@[^@\s]+)?$/u;
const maxIndex = 99;
export const columnArrow = / (->|<-|<>)([1-9]\d{0,3})$/u;

// A pasted intermediate hop may carry a column address after its coindex.
export function writtenGapSuffix(label:string) {
  const match=/^(?:(?:t|e|∅|⟨[^⟩]+⟩)(_(?:[a-z]|[1-9]\d?))|\*T\*(-[1-9]\d*))$/u.exec(label.replace(columnArrow,''));
  return match?.[1] ?? match?.[2];
}

// Functional heads have no overt word in either X-bar or lexical BPS.
export const isTenseFeature = (label: string) => /^(?:past|pres|inf|modal|subj)$/u.test(label);
export function silentFeature(label: string, parent?: string) {
  return label === '∅' || label === 'C[∅]' || label === 'T[∅]' || label.startsWith('T[') && label.endsWith(']') && isTenseFeature(label.slice(2, -1))
    || !!parent && isTenseFeature(label) && /^(?:T|I)$/u.test(syntaxCategory(parent));
}

export function subscript(value: number) {
  return [...String(value)].map(digit => MOVEMENT_DIGITS[Number(digit)]).join('');
}

export function movementIndexMark(label: string) {
  const divider = label.indexOf('|');
  const match = subscriptRun.exec(divider < 0 ? label : label.slice(0, divider));
  if (!match) return;
  const digits = [...match[0].replace(/^_/u, '')].map(character => MOVEMENT_DIGITS.indexOf(character)).join('');
  const index = Number(digits);
  if (index >= 1 && index <= maxIndex) return { index, text: match[0], offset: match.index };
}

function splitIndex(label: string): { base: string; index?: number } {
  const mark = movementIndexMark(label);
  if (!mark) return { base: label };
  return { base: label.slice(0, mark.offset) + label.slice(mark.offset + mark.text.length), index: mark.index };
}

export function labelIndex(label: string): number | undefined {
  return movementIndexMark(label)?.index;
}

/** A lexical suffix and a separate coindex can coexist, as in CO₂_₁. */
export function withIndex(label: string, index: number, preserveLexicalSubscript = false): string {
  const base = preserveLexicalSubscript ? label : splitIndex(label).base;
  const divider = base.indexOf('|');
  const word = divider < 0 ? base : base.slice(0, divider);
  const suffix = divider < 0 ? '' : base.slice(divider);
  return `${word}${/[₀-₉]$/u.test(word) ? '_' : ''}${subscript(index)}${suffix}`;
}

export function withoutIndex(label: string): string {
  return splitIndex(label).base;
}

// Clipboard notation uses ^0 for the displayed head mark ⁰.
export function syntaxCategory(label: string) {
  return withoutIndex(label).split('|',1)[0].replace(/(?:\^0|⁰)$/u,'');
}

// Control indices may coincide with a subject's movement index.
export function nullPronoun(label: string) {
  return /^(?:PRO|pro)(?:_[a-z])?$/u.test(withoutIndex(label));
}

/** A trace is an empty category, by label shape, that carries a movement index. */
export function isTraceLabel(label: string): boolean {
  const { base, index } = splitIndex(label);
  return index !== undefined && traceShape.test(base);
}

function availableIndex(labels: Iterable<string>) {
  const used = new Set<number>();
  let highest = 0;
  for (const label of labels) {
    const index = labelIndex(label);
    if (index === undefined) continue;
    used.add(index);
    highest = Math.max(highest, index);
  }
  if (highest < maxIndex) return highest + 1;
  for (let index = 1; index <= maxIndex; index++) {
    if (!used.has(index)) return index;
  }
}

export function nextIndex(labels: Iterable<string>): number {
  const index=availableIndex(labels);
  if (index===undefined) throw new Error('TREE_MOVE_INDEX');
  return index;
}

type MovementNode = { id: string; label: string; children: string[] };
type PairOptions = { bare?: boolean };

// Only compare explicitly typed positions. A bare t under a predicate
// may itself be an argument, whereas [T t] marks a head position.
function movementLevel(label:string) {
  const name=withoutIndex(label).split('|',1)[0].replace(/(?:_[a-z]|-[1-9]\d*)$/u,'').replace(/(?:\^0|⁰)$/u,'');
  if (/^(?:V|v|T|C|I|Aux)$/u.test(name)) return 'head';
  if (/^(?:WHNP|WHPP|WHADVP|WHADJP|WhP|DP|NP|PP|AP|AdvP|ADVP|ADJP|ConjP)$/u.test(name)) return 'phrase';
}

type NodeMap = ReadonlyMap<string,MovementNode>;

// A unary POS chain and the negative clitic in [C [C is] [Adv n’t]]
// occupy a single position for the first-branching-ancestor test.
function branchingParent(id:string, nodes:NodeMap, parents:NodeMap) {
  let parent=parents.get(id);
  while (parent) {
    if (parent.children.length>1) {
      const last=nodes.get(parent.children.at(-1)!)!;
      const clitic=last.children.length===1 ? nodes.get(last.children[0])! : last;
      // Lexical bare projections can inherit the clitic itself as label.
      if (parent.children.length!==2 || clitic.children.length || !/^n['’]t$/iu.test(clitic.label) ||
        movementLevel(parent.label)!=='head' && parent.label!==clitic.label) break;
    }
    parent=parents.get(parent.id);
  }
  return parent;
}

// A candidate landing must c-command its lower occurrence in the
// source tree, before visibility settings collapse any projections.
export function movementPositions(upper:MovementNode, gap:MovementNode, nodes:NodeMap, parents:NodeMap) {
  if (gap.children.length) return false;
  const scope=branchingParent(upper.id,nodes,parents);
  if (!scope) return false;
  const lowerSlot=parents.get(gap.id);
  let parent=lowerSlot;
  while (parent && parent!==scope) {
    if (parent===upper) return false;
    parent=parents.get(parent.id);
  }
  if (!parent || !lowerSlot) return false;
  if (lowerSlot.children.length===1) {
    const upperSlot=upper.children.length ? upper : parents.get(upper.id)!;
    const from=movementLevel(lowerSlot.label);
    const to=upperSlot===upper || upperSlot.children.length===1 ? movementLevel(upperSlot.label) : undefined;
    if (from && to && from!==to) return false;
  }
  let head=upper;
  while (head.children.length===1) head=nodes.get(head.children[0])!;
  // [NN pro] can be the pronounced noun in "a pro".
  const lexicalPro=head.label==='pro' && /^(?:NN|N)$/u.test(parents.get(head.id)?.label ?? '');
  return lexicalPro || !nullPronoun(head.label) && !isTraceLabel(head.label) && !writtenGapSuffix(head.label);
}

// Dependency arcs, morphological correspondences and CCG combinators
// are not phrase movement, even if an imported label has a subscript.
export function supportsMovement(tree:TreeDiagram) {
  return tree.analysis?.mode !== 'morphology' && tree.kind !== 'dependency' &&
    tree.form !== 'dependency' && tree.form !== 'ccg';
}

// Coindices identify chains only when there is one antecedent and a trace
// or lower copy. Depth and storage order cannot distinguish lexical indices.
export function movementPairs(nodes: readonly MovementNode[], _root: string, { bare = false }: PairOptions = {}) {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const groups = new Map<number, MovementNode[]>();
  // A subtree's overt words can have traces elsewhere in the full graph.
  for (const node of nodes) {
    const index = labelIndex(node.label);
    if (index === undefined || nullPronoun(node.label)) continue;
    // Bare Merge repeats an inherited head on its projection above the same spelling.
    if (bare && node.children.some(child => byId.get(child)?.label === node.label)) continue;
    const group = groups.get(index);
    if (group) group.push(node);
    else groups.set(index, [node]);
  }
  const pairs: { trace: string; antecedent: string; index: number }[] = [];
  for (const [index, group] of groups) {
    if (group.length < 2) continue;
    const heads = group.filter(node => !isTraceLabel(node.label));
    if (heads.length !== 1) continue;
    for (const trace of group) if (trace !== heads[0] && !trace.children.length)
      pairs.push({trace:trace.id,antecedent:heads[0].id,index});
  }
  return pairs;
}

// Store manual placement in the trace ID so older readers can still open the tree.
export const manualTracePrefix = 'lfmove';
const manualTraceId = new RegExp('^' + manualTracePrefix + '[1-9][0-9]*$');
export const isManualTrace = (id: string) => manualTraceId.test(id);

// Resolve lexical indices after attachment and before folding. Leave manual chains alone.
export function anchorMovements(tree: TreeDiagram): TreeDiagram {
  if (!supportsMovement(tree) ||
    !tree.nodes.some(node => isTraceLabel(node.label))) return tree;
  const config = tree.analysis?.theory;
  const bare = config?.mode === 'syntax' ? !!config.lexical : tree.form === 'bare';
  const english = (tree.analysis?.language ?? 'en').split('-')[0] === 'en';
  const chains = movementPairs(tree.nodes,tree.root,{bare});
  const manual = new Set(chains.filter(pair => isManualTrace(pair.trace)).map(pair => pair.index));
  const pairs = manual.size ? chains.filter(pair => !manual.has(pair.index)) : chains;
  if (!pairs.length) return tree;
  type Node = TreeDiagram['nodes'][number];
  const nodes = new Map(tree.nodes.map(n=>[n.id,n]));
  const parents = new Map(tree.nodes.flatMap(n=>n.children.map(id=>[id,n] as const)));
  const category = (node:Node) => syntaxCategory(node.label);
  const labels = new Map<string,string>();
  const gaps = new Map<number,Set<string>>();
  for (const {trace,index} of pairs) {
    const ancestors = gaps.get(index) ?? new Set<string>();
    // Never choose an NP enclosing its own relative gap, including when
    // another trace of this chain occurs in the matrix clause.
    for (let n = parents.get(trace); n && !ancestors.has(n.id); n = parents.get(n.id)) ancestors.add(n.id);
    gaps.set(index,ancestors);
  }
  for (const {antecedent,index} of pairs) {
    if (labels.has(antecedent)) continue;
    const source = nodes.get(antecedent)!;
    let target = source;
    if (source.children.length) {
      // Earlier generated diagrams attached head indices to T, C, I or V.
      if (!/^(?:T|I|C|V|Aux)$/u.test(category(source)) || source.children.length !== 1) continue;
      const token = nodes.get(source.children[0])!;
      if (token.children.length || isTraceLabel(token.label) || silentFeature(token.label, source.label)) continue;
      target = token;
    } else {
      const word = category(source);
      let multiword = /\s/u.test(word);
      let wh = english && /^(?:who|whom|which|what|whose|whoever|whomever|whichever|whatever)$/iu.test(word);
      for (let n = parents.get(antecedent); n && !gaps.get(index)!.has(n.id); n = parents.get(n.id)) {
        const name = category(n);
        if (labelIndex(n.label) || /^(?:V|T|C|I|Aux|VP|vP|S|SQ|SBARQ?|CP|TP|IP)$/u.test(name)) break;
        multiword ||= n.children.length > 1;
        if (bare) {
          if (multiword && (name === word || wh || english && /^(?:and|or|nor|but)$/iu.test(name) ||
            english && /^how$/iu.test(word))) target = n;
          continue;
        }
        const whPhrase = /^(?:WHNP|WHADVP|WHADJP|WhP|WHPP)$/u.test(name);
        if (whPhrase) wh = true;
        if (whPhrase || /^(?:NP|DP|ConjP)$/u.test(name) || wh && name === 'PP' ||
          multiword && /^(?:ADVP|AdvP|ADJP|AP)$/u.test(name) ||
          name === 'AdvP' && english && /^(?:where|when|why|how)$/iu.test(word)) target = n;
        if (name === 'PP' && !wh || name === 'ConjP') break;
      }
    }
    if (target === source || labels.has(target.id)) continue;
    labels.set(source.id,withoutIndex(source.label));
    labels.set(target.id,withIndex(target.label,index,true));
  }
  // Relative gaps bind the noun, passives move the entire subject, and coordinated gaps share a
  // chain.
  if (gaps.size < pairs.length) {
    const assigned = new Map<string,number>();
    const used = tree.nodes.map(node=>node.label);
    for (const {trace,antecedent,index} of pairs) {
      const word = category(nodes.get(antecedent)!);
      let subject:Node | undefined;
      for (let n=parents.get(antecedent); n; n=parents.get(n.id)) {
        const tag=category(n);
        if (bare ? tag!==word : !/^(?:D|N|Det|NNP?S?|[ND][′']|NP|DP)$/u.test(tag)) break;
        if (gaps.get(index)!.has(n.id) && (bare || tag==='NP' || tag==='DP')) subject=n;
      }
      if (!subject) continue;
      let ancestor=parents.get(trace);
      while (ancestor && ancestor!==subject) ancestor=parents.get(ancestor.id);
      if (ancestor) continue;
      let mark=assigned.get(subject.id) ?? labelIndex(subject.label);
      if (!mark) {
        if (labels.has(subject.id)) continue;
        mark=availableIndex(used);
        if (mark===undefined) continue;
        const label=withIndex(subject.label,mark,true);
        assigned.set(subject.id,mark);
        labels.set(subject.id,label);
        used.push(label);
      }
      if (mark!==index) labels.set(trace,withIndex(nodes.get(trace)!.label,mark));
    }
  }
  if (!labels.size) return tree;
  return {...tree,nodes:tree.nodes.map(n=>labels.has(n.id) ? {...n,label:labels.get(n.id)!} : n)};
}

/** Normalizes an editor label while retaining lexical and movement subscripts. */
export function normalizeMovementLabel(label: string): string {
  return normalizeTreeInput(label).trim().replace(/\s+/g, ' ');
}

// NFKC would flatten movement subscripts. Normalize only the intervening text.
export function normalizeTreeInput(input: string): string {
  return input.replace(/[^₀-₉]+/gu, normalizeWithPhonetics);
}
