// Conservative repairs for the bundled English dependency model.
import type { TreeDiagram } from './tree';
import { fallbackPos, finiteClauseVerbs } from './tree-lexicon';

export type ModelDependencyRow = { index: number; word: string; head: number; role: string; pos: string; lemma: string; tag: string };

// An enumerator belongs to the following sentence even when the model splits it off.
export function proseListItem(source: string) {
  return /^(\((?:\d{1,3}|[a-z]|[ivxlcdm]{2,7})\)|(?:\d{1,3}|[a-z]|[ivxlcdm]{2,7})\)|\d{1,2}\.)[ \t]+(?=[\p{L}])/u.exec(source);
}

const usageLabel = /^(?:obsolete|archaic|dated|colloquial|figurative|poetic|slang|formal|informal|transitive|intransitive|collective|conjunctive|uncountable|countable|considered collectively)$/u;
const regionLabel = /^(?:(?:US|UK|Canada|Australia|Ireland|New Zealand|(?:Northern|Southern) England)(?:, |$))+$/u;
const simpleGlossList = /^\p{Ll}+(?:[ -]\p{Ll}+){0,3}(?:, \p{Ll}+(?:[ -]\p{Ll}+){0,3})+\.?$/u;

// Each qualifier must have its own complete source span. Limit the number of
// standalone parses so a sequence of labels cannot exhaust the worker deadline.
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

type Children = ModelDependencyRow[][];
type HasSubject = (row: ModelDependencyRow) => boolean;

function promoteFollowingClause(rows: ModelDependencyRow[], children: Children, subject: HasSubject) {
  // A subjectless opening participle is sometimes tagged as a finite root.
  // Promote a single independent clause after its comma, keeping its arguments.
  const first = rows[0];
  if (first?.role === 'root' && first.pos === 'VERB' && /(?:ed|en|ing)$/iu.test(first.word) && !subject(first)) {
    const following = children[first.index].filter(child => child.role === 'parataxis' && child.pos === 'VERB' && subject(child));
    const clause = following[0];
    if (following.length !== 1 || !children[first.index].some(child => child.role === 'obl')) return;
    const mainSubject = children[clause.index].find(child => child.role.startsWith('nsubj') && child.index < clause.index);
    const comma = mainSubject && rows.slice(1, mainSubject.index - 1).reverse().find(row => row.word === ',' && row.head === first.index);
    if (!comma) return;
    first.head = clause.index;
    first.role = 'advcl';
    clause.head = 0;
    clause.role = 'root';
    comma.head = clause.index;
    const last = rows.at(-1)!;
    if (last.role === 'punct' && last.head === first.index && /^[.!?]$/u.test(last.word)) last.head = clause.index;
  }
}

function attachPairedPunctuation(rows: ModelDependencyRow[], children: Children) {
  // A single connected parenthetical owns both delimiters.
  const opening: ModelDependencyRow[] = [];
  const matches: Record<string, string> = { ')': '(', ']': '[', '”': '“' };
  for (const row of rows) {
    if (['(', '[', '“'].includes(row.word)) opening.push(row);
    if (!Object.hasOwn(matches, row.word)) continue;
    const left = opening.pop();
    if (!left || left.word !== matches[row.word] || left.role !== 'punct' || row.role !== 'punct' || children[left.index].length || children[row.index].length) continue;
    const interior = rows.slice(left.index, row.index - 1).filter(token => token.role !== 'punct');
    const external = interior.filter(token => token.head <= left.index || token.head >= row.index);
    if (external.length === 1 && /^(?:appos|parataxis|acl:relcl)$/u.test(external[0].role)) {
      left.head = row.head = external[0].index;
    }
  }
}

function attachComma(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow) {
  const previous = rows[row.index - 2], next = rows[row.index];
  if (previous?.role === 'advmod' && /^(?:however|nevertheless|therefore|moreover|consequently)$/u.test(previous.lemma)
      && rows[0].role === 'mark' && rows[rows[0].head - 1]?.role === 'advcl'
      && previous.head === row.head && rows[previous.index - 2]?.word === ',' && row.index < head.index) row.head = previous.index;
  if (next?.role === 'cc') {
    const conjunct = rows[next.head - 1];
    if (conjunct?.role === 'conj' && conjunct.head === head.index && conjunct.index > next.index) row.head = conjunct.index;
  }
  if (next && /^(?:which|who|whom|whose)$/iu.test(next.word)) {
    const relative = rows[next.head - 1];
    if (relative?.role === 'acl:relcl' && relative.head === head.index && head.index < row.index && head.role === 'nsubj' && relative.index > row.index) row.head = relative.index;
  }
}

function isIntransitiveCall(head: ModelDependencyRow, children: Children) {
  return head.lemma === 'call' && !children[head.index].some(child => ['obj', 'iobj'].includes(child.role)
    || /^(?:on|upon)$/u.test(child.lemma) || children[child.index].some(marker => marker.role === 'case' && /^(?:on|upon)$/u.test(marker.lemma)));
}

function attachParallelInfinitive(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  if (row.role !== 'conj' || row.tag !== 'VB' || isIntransitiveCall(head, children)) return;
  const hasTo = (verb: ModelDependencyRow) => children[verb.index].some(child => child.lemma === 'to' && child.role === 'mark');
  if (!hasTo(row) || hasTo(head) || children[row.index].some(child => child.role.startsWith('nsubj'))) return;
  const coordinator = children[row.index].find(child => child.role === 'cc' && child.index < row.index);
  if (!coordinator) return;
  const candidates = rows.slice(head.index, coordinator.index - 1).filter(verb => {
    // Explicitly parallel purpose adjuncts can share the first clause as head.
    if (verb.tag !== 'VB' || !hasTo(verb) || !['acl', 'xcomp', 'advcl'].includes(verb.role)) return false;
    const parent = rows[verb.head - 1];
    return parent === head || verb.role === 'acl' && parent?.role === 'obj' && parent.head === head.index;
  });
  if (candidates.length !== 1) return;
  const first = candidates[0];
  if (rows.slice(first.index, coordinator.index - 1).some(token => token.pos === 'VERB' && hasTo(token))) return;
  row.head = first.index;
  const comma = rows[coordinator.index - 2];
  if (comma?.word === ',' && comma.role === 'punct' && comma.head === head.index) comma.head = row.index;
}

function refineAdjunct(rows: ModelDependencyRow[], row: ModelDependencyRow, head: ModelDependencyRow, children: Children) {
  const dependents = children[row.index];
  const marker = (lemma: string, role: string) => dependents.some(child => child.lemma === lemma && child.role === role);
  if (row.role === 'obj' && head.pos === 'VERB' && row.index > head.index) {
    const hasObject = children[head.index].some(child => child !== row && child.role === 'obj' && child.index < row.index);
    if (hasObject && /^(?:episode|day|night|week|month|year|morning|afternoon|evening)$/u.test(row.lemma)
        && dependents.some(child => child.role === 'det' && /^(?:this|that|every)$/u.test(child.lemma))) row.role = 'obl:unmarked';
    if (row.lemma === 'step' && marker('every', 'det') && dependents.some(child => child.lemma === 'way' && child.role === 'nmod')
        && /^(?:stand|stay|help|support|be|fight|guide|follow)$/u.test(head.lemma)) row.role = 'obl:unmarked';
  }
  if (row.role === 'xcomp' && row.pos === 'VERB' && marker('to', 'mark') && rows[row.index - 2]?.lemma === 'to') {
    // Intransitive phone calls can introduce a purpose clause. An overt
    // addressee still licenses the object-control analysis.
    const trainingPurpose = head.lemma === 'train' && !children[head.index].some(child => child.role === 'obj' && child.index < row.index);
    const activity = trainingPurpose || /^(?:travel|hurry|practice|practise|campaign|compete)$/u.test(head.lemma)
      || head.lemma === 'work' && children[head.index].some(child => child.role === 'mark' && child.lemma === 'to');
    if (isIntransitiveCall(head, children) || activity) row.role = 'advcl';
  }
  if (row.role === 'conj' && row.word.toLowerCase() === 'provided' && !dependents.some(child => /^(?:cc|nsubj|aux)(?::|$)/u.test(child.role))
      && rows[row.index]?.lemma === 'that' && dependents.some(child => child.role === 'ccomp' && child.index > row.index)) row.role = 'advcl';
  if (row.role === 'nmod' && marker('to', 'case') && head.lemma === 'advance' && head.role === 'obl'
      && children[head.index].some(child => child.role === 'case' && child.lemma === 'in') && rows[head.head - 1]?.pos === 'VERB') {
    row.role = 'obl';
    row.head = head.head;
  }
}

export function refineModelAttachments(rows: ModelDependencyRow[]) {
  // Consult the original model dependents when deciding whether to change an edge.
  const children = Array.from({ length: rows.length + 1 }, () => [] as ModelDependencyRow[]);
  for (const row of rows) children[row.head].push(row);
  const subject = (row: ModelDependencyRow) => children[row.index].some(child => /^(?:nsubj|csubj)(?::|$)/u.test(child.role));
  attachPairedPunctuation(rows, children);
  for (const row of rows) {
    const head = rows[row.head - 1];
    if (!head) continue;
    const previous = rows[row.index - 2], next = rows[row.index];
    // Contracted had/would cannot supply passive voice on its own.
    if (row.role === 'aux:pass' && /^['’]d$/iu.test(row.word)) {
      row.role = 'aux';
      if (!children[head.index].some(child => child.role === 'aux:pass' || child.role === 'aux' && /^(?:be|get)$/u.test(child.lemma))) {
        for (const subject of children[head.index]) {
          if (/^[nc]subj:pass$/u.test(subject.role)) subject.role = subject.role.replace(/:pass$/u, '');
        }
      }
    }
    // A finite conjunct can be attached below an argument of the preceding predicate.
    if (row.role === 'conj' && ['obj', 'obl'].includes(head.role) && !subject(head) && subject(row)
        && (row.pos === 'VERB' || children[row.index].some(child => child.role === 'cop'))
        && children[row.index].some(child => child.role === 'cc')
        && rows[head.head - 1]?.pos === 'VERB' && head.index < row.index) {
      row.head = head.head;
    }
    // "was examined and treated with ..." can put the participle under its own following PP.
    if (row.role === 'conj' && row.pos === 'VERB' && head.role === 'obl' && row.index < head.index
        && children[row.index].some(child => child.role === 'cc')
        && children[head.index].some(child => child.role === 'case' && child.index > row.index)
        && children[head.head].some(child => child.role === 'aux:pass')) {
      row.head = head.head;
      head.head = row.index;
    }
    if (row.role === 'mark' && row.lemma === 'that' && previous?.lemma === 'do' && previous.role === 'advcl'
        && previous.head === row.head && subject(previous) && next?.role === 'nsubj' && next.head === row.head
        && !children[previous.index].some(child => child.role === 'obj')) {
      row.head = previous.index;
      row.role = 'obj';
    }
    if (row.role === 'obl' && subject(row) && finiteClauseVerbs.has(head.lemma) && head.index < row.index
        && children[row.index].some(child => child.role === 'cop' && /^(?:VBD|VBP|VBZ)$/u.test(child.tag))) row.role = 'ccomp';
    if (row.role === 'acl:relcl' && row.tag === 'VBP' && /^(?:pair|group|number|set)$/u.test(head.lemma) && head.tag === 'NN') {
      const who = children[row.index].find(child => child.role === 'nsubj' && child.lemma === 'who');
      const nominal = who && rows[who.index - 2];
      if (nominal?.tag === 'NNS' && nominal.head === head.index && nominal.role === 'nmod'
          && children[nominal.index].some(child => child.role === 'case' && child.lemma === 'of')) row.head = nominal.index;
    }
    if (row.role === 'advmod' && /^(?:longer|more|less|fewer)$/iu.test(row.word) && head.role === 'xcomp'
        && head.pos === 'ADJ' && children[row.index].some(child => child.lemma === 'no')
        && next?.lemma === 'than' && next.role === 'case' && next.head === head.index) {
      row.head = head.head;
      head.head = row.index;
      head.role = 'obl';
    }
    if (row.role === 'obl' && (head.role === 'nsubj' || head.role === 'obj') && /^(?:both|each|either|few|many|most|neither|none|several|some)$/iu.test(head.word)
        && children[row.index].some(child => child.role === 'case' && child.lemma === 'of')) row.role = 'nmod';
    if (row.role === 'advcl' && /^(?:know|ask|wonder|discover|determine)$/u.test(head.lemma)
        && children[row.index].some(child => child.pos === 'ADV' && /^(?:when|where|why|how)$/u.test(child.lemma)
          && /^(?:exactly|precisely)$/u.test(rows[child.index - 2]?.lemma ?? ''))) row.role = 'ccomp';
    if (row.role === 'punct' && row.pos === 'SYM' && /^[$£€¥]$/u.test(row.word) && next === head
        && head.pos === 'NUM' && ['nmod', 'obj', 'obl'].includes(head.role)) {
      row.head = head.head;
      row.role = head.role;
      head.head = row.index;
      head.role = 'nummod';
      for (const child of children[head.index]) if (child.role === 'case' && child.index < row.index) child.head = row.index;
    }
    if (row.role === 'nummod' && /^[a-z]+$/u.test(row.word) && row.index < head.index && head.pos === 'NOUN') {
      const readings = fallbackPos(row.word);
      if (readings?.length === 1 && readings[0][0] === 'adjective') row.role = 'amod';
    }
    if (row.role === 'compound' && row.index < head.index && head.pos === 'NOUN'
        && /^(?:minimum|maximum)$/u.test(row.lemma)) row.role = 'amod';
    attachParallelInfinitive(rows, row, head, children);
    refineAdjunct(rows, row, head, children);
    if (row.role === 'punct' && row.word === ',') attachComma(rows, row, head);
  }
  promoteFollowingClause(rows, children, subject);
}

// Some out-of-vocabulary words ending in -nt are split as if the suffix meant "not".
export function joinFalseNegations(rows: ModelDependencyRow[], joined: Set<number>) {
  return rows.filter((row, i) => {
    const stem = rows[i - 1];
    if (row.word !== 'nt' || row.lemma !== 'not' || !joined.has(i - 1) || !stem || stem.head !== row.head
        || !['amod', 'compound'].includes(stem.role) || rows.some(child => child.head === row.index)) return true;
    const word = stem.word + row.word;
    if (fallbackPos(stem.word) || !fallbackPos(word)) return true;
    stem.word = word;
    return false;
  });
}

type SenseLookup = (word: string) => Promise<{ senses: { id: string; pos: string }[] }>;

export async function refineDictionaryAttachments(diagram: TreeDiagram, installed: () => Promise<boolean>, lookup: SenseLookup) {
  const byId = new Map(diagram.nodes.map(node => [node.id, node]));
  const candidates = diagram.nodes.flatMap(parent => {
    const siblings = parent.children.map(id => byId.get(id)!);
    const passive = siblings.some(node => node.role === 'aux:pass');
    return siblings.flatMap(node => {
      if (node.role === 'obl' && passive) {
        const dependents = node.children.map(id => byId.get(id)!);
        if (dependents.some(child => child.role === 'case' && child.label.toLowerCase() === 'by')
            && dependents.some(child => child.role === 'det' && /^(?:the|an?)$/iu.test(child.label))) return [{ node, agent: true }];
      }
      if (node.role !== 'amod' || node.children.length || node.order! >= parent.order! || !/^[a-z]+$/u.test(node.label)) return [];
      const readings = fallbackPos(node.label);
      return readings?.length === 1 && readings[0][0] === 'noun' ? [{ node, agent: false }] : [];
    });
  });
  if (!candidates.length || !await installed().catch(() => false)) return diagram;
  await Promise.all(candidates.map(async ({ node, agent }) => {
    const entry = await lookup(node.label).catch(() => undefined);
    // Person senses identify a by-agent. Concrete artifacts and places can be
    // attributive nouns, while an evaluative reading leaves the model's amod intact.
    if (entry?.senses.length && entry.senses.every(sense => sense.pos === 'noun'
        && (agent ? /%1:18:/u : /%1:(?:06|15):/u).test(sense.id))) {
      node.role = agent ? 'obl:agent' : 'compound';
    }
  }));
  return diagram;
}
