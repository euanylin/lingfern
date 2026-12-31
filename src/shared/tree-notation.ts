import { maxDepth, maxLabel, maxNodes, maxTreeSourceLength, treeDiagramSchema, validTreeText, type TreeDiagram, type TreeForm } from './tree-diagram';
import { columnArrow, columnLinks, displayMovements, movementSteps } from './theory-view';
import { isTraceLabel, normalizeMovementLabel, normalizeTreeInput, nullPronoun, withIndex } from './tree-movement';

export type Raw = { label: string; children: Raw[]; writtenRole?: string };
// The built-in example must render identically before and after hydration.
function splitRole(label: string) {
  const arrow = columnArrow.exec(label);
  const match = /^(.*)@([^@\s]+)$/u.exec(arrow ? label.slice(0,arrow.index) : label);
  if (!match?.[1] || !match[2]) return { label };
  return { label: match[1] + (arrow?.[0] ?? ''), role: match[2] };
}

// Recognize a copied chain only when a trace/copy and its antecedent agree.
// Ordinary scripts (including repeated NP_1 labels) are not movement indices.
export function restoreWrittenMovements(tree: TreeDiagram) {
  type Entry = { node: TreeDiagram['nodes'][number]; label: string; index: number; trace: boolean };
  const entries = new Map<string,Entry>();
  for (const node of tree.nodes) {
    const text = node.label.replace(columnArrow,'');
    const match = /^([^|]+)_([1-9]\d?)(?=\||$)/u.exec(text);
    if (!match) continue;
    const index = Number(match[2]);
    const label = withIndex(match[1] + text.slice(match[0].length),index,true);
    entries.set(node.id,{node,label,index,trace:isTraceLabel(label)});
  }
  function restore(trace: Entry, head: Entry) {
    // The internal pair now supplies the edge, including on subsequent edits.
    head.node.label = head.label;
    trace.node.label = trace.label;
  }
  const explicit = new Set<string>();
  if (tree.nodes.some(node => columnArrow.test(node.label))) {
    const candidates: {from: Entry; to: Entry}[] = [];
    for (const {node,target,direction} of columnLinks(tree)) {
      explicit.add(node.id);
      const from = entries.get(direction === '<-' ? target.id : node.id);
      const to = entries.get(direction === '<-' ? node.id : target.id);
      // An incoming hop does not replace the intermediate gap's own
      // outgoing coindex. Its destination can still be a whole phrase.
      if (!(direction==='->' && from?.trace && to?.trace && from.index===to.index)) explicit.add(target.id);
      if (direction !== '<>' && from?.trace && to && !to.trace && from.index === to.index && !columnArrow.test(target.label))
        candidates.push({from,to});
    }
    if (candidates.length) {
      // Drop a redundant column instruction only if the inferred step
      // actually has both of its endpoints, including the next stop.
      const decoded = {...tree,nodes:tree.nodes.map(node=>{
        const entry = entries.get(node.id);
        return entry ? {...node,label:entry.label} : node;
      })};
      const visible = new Set(tree.nodes.map(node=>node.id));
      const steps = movementSteps(decoded,displayMovements(decoded),visible);
      for (const {from,to} of candidates) {
        if (steps.some(step=>step.trace===from.node.id && step.target===to.node.id)) restore(from,to);
      }
    }
  }
  // An explicit lexical link and a coindexed phrase can share a sentence.
  // Repeated category labels alone never license a movement.
  const heads = new Map<number,Entry | undefined>();
  for (const entry of entries.values()) {
    if (entry.trace || nullPronoun(entry.label)) continue;
    heads.set(entry.index,heads.has(entry.index) ? undefined : entry);
  }
  for (const trace of entries.values()) {
    const head = heads.get(trace.index);
    if ((trace.trace || nullPronoun(trace.label)) && head && !explicit.has(trace.node.id)
      && !columnArrow.test(head.node.label)) restore(trace,head);
  }
}

export function assign(raw: Raw, form: TreeForm, writtenRoles = true): TreeDiagram {
  const nodes: TreeDiagram['nodes'] = [];
  const walk = (node: Raw, depth: number): string => {
    if (nodes.length >= maxNodes) throw new Error('TREE_TOO_BIG');
    if (depth > maxDepth) throw new Error('TREE_TOO_BIG');
    const parts = writtenRoles && node.writtenRole === undefined ? splitRole(normalizeMovementLabel(node.label)) : { label: node.label, role: node.writtenRole };
    if (!parts.label || !validTreeText(parts.label)) throw new Error('TREE_PARSE');
    const slot = { id: `n${nodes.length + 1}`, label: parts.label, children: [] as string[], ...(parts.role ? { role: parts.role } : {}) };
    nodes.push(slot);
    slot.children = node.children.map(child => walk(child, depth + 1));
    return slot.id;
  };
  const tree = { root: walk(raw, 0), nodes, ...(form ? { form } : {}) };
  if (writtenRoles) {
    const marked = nodes.filter(n => columnArrow.test(n.label));
    if (marked.length && columnLinks(tree).length !== marked.length) throw new Error('TREE_PARSE_LINK');
  }
  // The written suffix is syntax, so check the stored length after decoding it.
  if (writtenRoles && nodes.some(node => /_[1-9]/u.test(node.label))) restoreWrittenMovements(tree);
  if (nodes.some(node => node.label.length > maxLabel)) throw new Error('TREE_PARSE');
  return treeDiagramSchema.parse(tree);
}

type BracketToken = string | { label: string; writtenRole?: string };
const tokenParts = (token: BracketToken) => typeof token === 'string' ? { label: token } : token;

function readQuoted(input: string, start: number) {
  let label = '', end = start + 1;
  for (;;) {
    const quote = input.indexOf('"', end);
    if (quote === -1) throw new Error('TREE_PARSE');
    label += input.slice(end, quote);
    end = quote + 1;
    if (input[end] !== '"') break;
    label += '"';
    end++;
  }
  if (!label) throw new Error('TREE_PARSE');
  return { label, end };
}

function scan(input: string) {
  const tokens: BracketToken[] = [];
  for (let index = 0; index < input.length;) {
    const char = input[index];
    if (/\s/u.test(char)) { index++; continue; }
    if ('()[]'.includes(char)) { tokens.push(char); index++; continue; }
    if (char === '"') {
      const field = readQuoted(input, index);
      index = field.end;
      if (input[index] === '_' || input[index] === '^') {
        const suffix = /^[_^][\p{L}\p{M}\p{Nd}]+/u.exec(input.slice(index));
        if (suffix) {
          field.label += suffix[0];
          index += suffix[0].length;
        }
      }
      // An external @ separates a literal label from an optional quoted edge role.
      if (input[index] === '@' && (!input[index + 1] || /[\s()[\]"]/u.test(input[index + 1]))) {
        index++;
        const role = input[index] === '"' ? readQuoted(input, index) : undefined;
        tokens.push({ label: field.label, writtenRole: role?.label ?? '' });
        if (role) index = role.end;
      } else tokens.push({ label: field.label });
      if (index < input.length && !/[\s()[\]]/u.test(input[index]))
        throw new Error(hasArrow.test(input.slice(index,index+2)) ? 'TREE_PARSE_LINK' : 'TREE_PARSE');
      continue;
    }
    let end = index + 1;
    while (end < input.length && !/[\s()[\]"]/u.test(input[end])) end++;
    tokens.push(input.slice(index, end));
    index = end;
  }
  return tokens;
}

const arrowToken = /^(?:->|<-|<>)[1-9]\d{0,3}$/u;
export const hasArrow = /->|<-|<>/u;
type Grouping = { merge:boolean; optional?:boolean };
function readNode(tokens: BracketToken[], start: number, depth = 0, grouping?: Grouping): { node: Raw; next: number } {
  if (depth > maxDepth) throw new Error('TREE_TOO_BIG');
  const token = tokens[start];
  if (!token || token === ')' || token === ']') throw new Error('TREE_PARSE');
  if (token !== '(' && token !== '[') return { node: { ...tokenParts(token), children: [] }, next: start + 1 };
  const close = token === '(' ? ')' : ']';
  const name = tokens[start + 1];
  if (!name || (typeof name === 'string' && '()[]'.includes(name))) throw new Error('TREE_PARSE');
  if (grouping && typeof name === 'string' && hasArrow.test(name)) throw new Error('TREE_PARSE_LINK');
  const children: Raw[] = [];
  let cursor = start + 2;
  while (tokens[cursor] !== close) {
    if (cursor >= tokens.length) throw new Error('TREE_PARSE');
    const item = tokens[cursor];
    if (!grouping || item === '[' || item === '(') {
      const child = readNode(tokens,cursor,depth+1,grouping);
      children.push(child.node);
      cursor = child.next;
      continue;
    }
    // A link terminates one leaf. Neither a constituent nor a second link
    // may serve as its source. Quotes delimit a single literal terminal.
    if (depth >= maxDepth) throw new Error('TREE_TOO_BIG');
    if (typeof item !== 'string') {
      children.push({...item,children:[]});
      cursor++;
    } else {
      const words: string[] = [];
      while (typeof tokens[cursor] === 'string') {
        const word = tokens[cursor] as string;
        if (/^[()[\]]$/u.test(word) || hasArrow.test(word)) break;
        words.push(word);
        cursor++;
      }
      if (!words.length) throw new Error(hasArrow.test(item) ? 'TREE_PARSE_LINK' : 'TREE_PARSE');
      const linked = arrowToken.test(String(tokens[cursor]));
      // In [S Kim saw Jo ->1] Jo is the source. In [NP the book ->1]
      // the multiword value is one terminal.
      const flat = /^(?:S|SQ|SINV|ROOT)$/u.test(tokenParts(name).label);
      const fixed = linked && !flat;
      if (!fixed && words.length > 1) grouping.optional = true;
      if (grouping.merge || fixed) children.push({label:words.join(' '),children:[]});
      else for (const label of words) children.push({label,children:[]});
    }
    const arrow = tokens[cursor];
    if (typeof arrow === 'string' && arrowToken.test(arrow)) {
      children.at(-1)!.label += ' ' + arrow;
      cursor++;
    }
  }
  const parts = tokenParts(name);
  if (grouping && token === '[' && typeof name === 'string') {
    // A subscript on the opening bracket names the constituent itself.
    parts.label = name.replace(/^_\{([^{}]+)\}$/u,'$1').replace(/^_(?=[A-Z])/u,'');
  }
  return { node: { ...parts, children }, next: cursor + 1 };
}

export function parseBrackets(input: string, grouping?: Grouping) {
  const tokens = scan(input);
  if (grouping && tokens.some(token => token === (tokens[0] === '(' ? '[' : '('))) throw new Error('TREE_PARSE');
  // Some Penn-style treebank files enclose a single parse in an unlabelled
  // pair of parentheses. Never unwrap two sibling trees as one sentence.
  if (grouping && tokens[0] === '(' && tokens[1] === '(' && tokens.at(-1) === ')') {
    tokens.pop();
    tokens.shift();
  }
  const parsed = readNode(tokens, 0, 0, grouping);
  if (parsed.next !== tokens.length) throw new Error('TREE_PARSE');
  return parsed.node;
}

// Morphological labels may contain literal movement indices, @ and IPA
// modifier letters. Only the bracket grammar is shared with syntax.
export function readMorphologyBrackets(text: string) {
  if (text.length > maxTreeSourceLength || !/^[[(]/.test(text)) throw new Error('TREE_PARSE');
  const { nodes, root } = assign(parseBrackets(text), 'constituency', false);
  return { nodes, root };
}

export function checkedTreeInput(input: string) {
  // Tabular word forms and relations are literal, including superscripts and spacing.
  const raw = input.trim();
  const text = raw.split('\n', 1)[0].trimEnd() === dependencyHeader ? raw : normalizeTreeInput(input).trim();
  if (!text || text.length > maxTreeSourceLength || !validTreeText(text.replace(/[\t\r\n]/gu, ''))) throw new Error('TREE_PARSE');
  return text;
}

// Preserve written structure and use PTB II conventions for sentences.
export const dependencyHeader = 'ID\tFORM\tHEAD\tDEPREL';
export const prefixedBrackets = /^#[^\r\n]*[\r\n]+\s*[[(]/u;
export const dependencyLine = /^(\d+)\s+(\S+)\s+(\d+)\s+(\S+)$/u;
export const autoStart = /^(?:ID=[^\r\n]+\r?\n[ \t]*)?\(\s*<[LT](?=\s|>)/u;

// An enumerator belongs to the following sentence even when the model splits it off.
export function proseListItem(source: string) {
  return /^(\[\d{1,3}\]|\((?:\d{1,3}|[a-z]|[ivxlcdm]{2,7})\)|(?:\d{1,3}|[a-z]|[ivxlcdm]{2,7})\)|\d{1,2}\.)[ \t]+(?=(?:["“‘][ \t]*)?\p{L})/u.exec(source);
}

const usageLabel = /^(?:obsolete|archaic|dated|colloquial|figurative|poetic|slang|formal|informal|transitive|intransitive|collective|conjunctive|uncountable|countable|considered collectively)$/u;
const regionLabel = /^(?:(?:US|UK|Canada|Australia|Ireland|New Zealand|(?:Northern|Southern) England)(?:, |$))+$/u;
const simpleGlossList = /^\p{Ll}+(?:[ -]\p{Ll}+){0,3}(?:, \p{Ll}+(?:[ -]\p{Ll}+){0,3})+\.?$/u;

// Require a full source span per qualifier. Cap standalone parses to protect the worker
// deadline.
export function glossParts(source: string) {
  const qualifiers: string[] = [];
  let body = source;
  while (qualifiers.length < 4) {
    const match = /^\(([^()\r\n]{1,120})\)(:?) +(?=[(\p{L}])/u.exec(body);
    if (!match) break;
    const [, label, colon] = match;
    const following = body.slice(match[0].length);
    const explicit = colon && /^[a-z]/u.test(label);
    const usage = label.split(/ (?:and|or) /u).every(part => usageLabel.test(part))
      || /^(?:chiefly|usually|especially) [a-z]+$/u.test(label) || /^(?:of|in|with) [a-z]/u.test(label);
    const regional = regionLabel.test(label);
    const list = /^[a-z][a-z -]*$/u.test(label) && simpleGlossList.test(following);
    if (!explicit && !list && !((usage || regional) && /^[A-Z(]/u.test(following))) break;
    qualifiers.push(match[0].trimEnd());
    body = following;
  }
  return qualifiers.length && /^\p{L}/u.test(body) ? [...qualifiers, body] : undefined;
}

function fixedTreeNotation(text: string) {
  const first = text.split('\n', 1)[0].trimEnd();
  return autoStart.test(text) || first === dependencyHeader
    || (dependencyLine.test(first) && text.split(/\r?\n/u).every(line => !line.trim() || dependencyLine.test(line.trim())));
}

export function hasFixedTreeForm(input: string) {
  return fixedTreeNotation(normalizeTreeInput(input).trim());
}

export function indentedWord(lines: string[]) {
  return lines.length === 2 ? /^\s+(\p{Ll}+)\s*$/u.exec(lines[1])?.[1] : undefined;
}

function writtenInputHint(text: string, isAdverb?: (word: string) => boolean) {
  if (fixedTreeNotation(text) || prefixedBrackets.test(text)) return true;
  // Treat inline editorial brackets as prose. Preserve explicit trees, category labels,
  // outlines and links.
  if (/^[[(]/u.test(text) && !text.includes('\n')) {
    const note = /^(?:\(([^()[\]\r\n]+)\)|\[([^()[\]\r\n]+)\])[,;:]?[ \t]+\p{L}/u.exec(text);
    const body = (note?.[1] ?? note?.[2])?.trim();
    if (body && !/["→]|->/u.test(body)
      && (/^[IA]\s+\p{Ll}/u.test(body) || !/^(?:[A-Z][A-Z0-9$'-]*|[a-z][A-Z]+)(?=\s|$)/u.test(body))
      && (note?.[1] || /^(?:\d{1,3}|(?:the|an?|this|these|that|those|we|you|they|she|he|it|in|at|after|before)\b.*)$/iu.test(body))) return false;
  }
  // Prefer bracket notation unless the subject or punctuation indicates prose.
  const subject = /^\(\s*(?:i|you|he|she|it|we|they|the|a|an|this|that|these|those|my|your|his|her|our|their)\b/iu.test(text);
  const framedText = text.replace(/(?<=\))[”"]$/u, '');
  const leadingAside = /^\(\s*\p{L}+\s*\)\s+\p{L}/u.test(text)
    || /^\(\s*(?:see|compare|note|the|a|an|we|they|she|he)\s+[^)]*\)\s*(?:\(|[a-z])/iu.test(text) && !/^\(\s*[A-Z][A-Z0-9$-]*(?=\s|\()/u.test(text);
  // A sentence may finish inside a quotation before the closing
  // parenthesis. Keep a label with a single quoted terminal explicit.
  const sentenceStop = /(?:[.!?]\s*\)|\)\s*[.!?]+)$/u.test(framedText)
    || /^\(\s*\p{L}[\p{L}’'-]*[,;:]?\s+\p{L}[^()\n]*[.!?]["”’']+\s*\)$/u.test(framedText)
      && (/^\(\s*\p{Lu}\p{Ll}/u.test(text) || /[,:]\s*["“‘']/u.test(text));
  const proseParentheses = leadingAside || Boolean(proseListItem(text) || glossParts(text))
    || text.startsWith('(') && /\)\s*[.!?]*$/u.test(framedText) && (subject || sentenceStop
      && !/^\(\s*(?:[A-Z][A-Z0-9$-]*|"[^"]*")(?=\s|[()])/u.test(text));
  // Keep multi-level outlines explicit. A single lowercase continuation can wrap English prose.
  const lines = text.split(/\r?\n/u);
  const wrappedProse = /^(?:\p{Lu}\p{L}*|i|we|you|he|she|it|they|the|this|that|these|those|a|an|my|your|his|her|our|their)[ \t]+[^\r\n]+\r?\n[ \t]+\p{Ll}/u.test(text)
  if (wrappedProse && !lines.slice(1).every(line => /^\s+\p{Ll}+(?:\s+\p{L}|[.!?]+\s*$)/u.test(line))) {
    const word = indentedWord(lines);
    if (word && (!isAdverb || isAdverb(word))) return undefined;
    return true;
  }
  return text.startsWith('[') || (text.startsWith('(') && !proseParentheses) || (!wrappedProse && /\n[\t ]+\S/u.test(text));
}

// A single indented word can be an outline or the end of a wrapped sentence.
// Defer that decision to the parser when the editor has no lexicon yet.
export function treeInputHint(input: string, isAdverb?: (word: string) => boolean) {
  return writtenInputHint(normalizeTreeInput(input).trim(), isAdverb);
}

export function syntaxInput(input:string) {
  // Preserve typeset indices before compatibility normalization flattens
  // them into letters or digits. Keep ordinary sentence input untouched.
  return checkedTreeInput(/^\s*[[(]/u.test(input) ? input
    .replace(/(?<=[\p{L}′'⁰⟩∅])[ᵢⱼₖₗₘₙ](?=[\s\])"]|$)/gu, s=>'_'+s.normalize('NFKC'))
    .replace(/(?<=[\p{L}′'])⁰(?=[_\s\])₀-₉]|$)/gu,'^0')
    .replace(/(?<=[\p{L}′'⟩])([_^])\{([\p{L}\p{Nd}]+)\}/gu,'$1$2') : input);
}

export const writtenWord = (text:string) => /^[[(]|[+→]|->/u.test(text.trim());

export function bracketInput(input:string) {
  if (!/^\s*[[(]/u.test(input)) return false;
  const text = normalizeTreeInput(input).trim();
  return !fixedTreeNotation(text) && writtenInputHint(text) === true;
}

export function drawBrackets(input:string, merge:boolean) {
  return assign(parseBrackets(syntaxInput(input),{merge}),'constituency');
}

// Quoted terminals and arrow-bound phrases already have fixed boundaries.
// Only offer a different segmentation if its column references remain valid.
export function regroupBrackets(input:string, merge:boolean) {
  if (!/[\])]\s*$/u.test(input) || !bracketInput(input)) return;
  try {
    const grouping:Grouping = {merge};
    const raw = parseBrackets(syntaxInput(input),grouping);
    if (grouping.optional) return assign(raw,'constituency');
  } catch { /* An incomplete or invalid edit has no alternative yet. */ }
}
