import { isTraceLabel, labelIndex, movementIndexMark, nextIndex, withIndex, subscript, withoutIndex } from './tree-movement';
import { auxiliaryKey } from './tree-auxiliary';
import { calendarDateHead } from './tree-dates';
import { fallbackLemmas, fallbackPos, fallbackVerbReadings, finiteClauseVerbs, objectInfinitiveVerbs } from './tree-lexicon';
import { lemmaCandidates } from './wordnet-pos';
import type { TreeForm } from './tree-diagram';

export type RawNode = { label: string; children: RawNode[] };

export const degreeAdverbs = ['very', 'so', 'too', 'quite', 'rather', 'extremely', 'fairly', 'absolutely', 'completely', 'really', 'almost'];
export const isDurationNoun = (word: string) => /^(?:time|minutes?|hours?|days?|nights?|weeks?|months?|years?)$/u.test(word);
export const isDurationTake = (word: string) => /^(?:take|takes|taking|took|taken)$/u.test(word);

export const isFiniteVerbPhrase = (node: RawNode) =>
  node.label === 'VP' && node.children.some(child => ['VBD', 'VBP', 'VBZ', 'MD'].includes(child.label));

// Prefer attested verb frames so "seed" cannot inherit the frame of "see".
export const selectsFiniteClause = (word: string) => finiteClauseVerbs.has(word)
  || !fallbackVerbReadings.has(word) && lemmaCandidates(word, undefined, 'verb').some(lemma => finiteClauseVerbs.has(lemma));

const reportingVerbs = new Set('sing say ask reply answer shout whisper write add report quote note explain tell announce comment recall read remark reveal warn argue state observe insist admit mock wonder exclaim beam'.split(' '));

export function isReportingVerb(word: string) {
  return /^(?:sang|sung)$/u.test(word) || [word, ...fallbackLemmas(word, 'verb')].some(lemma => reportingVerbs.has(lemma));
}

// These verbs can take an addressee NP before a finite content clause.
const recipientClauseVerbs = new Set(['advise', 'alert', 'ask', 'assure', 'convince', 'inform', 'notify', 'promise', 'remind', 'show', 'teach', 'tell', 'told', 'taught', 'warn']);
export const takesRecipientClause = (word: string) =>
  [word, ...lemmaCandidates(word, undefined, 'verb')].some(lemma => recipientClauseVerbs.has(lemma));

const doubleObjectVerbs = new Set('award bring buy give hand lend offer pass pay promise sell send serve show teach tell throw write'.split(' '));
export const takesDoubleObject = (word: string) =>
  [word, ...fallbackLemmas(word, 'verb')].some(lemma => doubleObjectVerbs.has(lemma));

const objectControlVerbs = new Set('allow ask beg convince encourage forbid force get instruct invite order persuade remind teach tell urge warn'.split(' '));
export const takesObjectControl = (word: string) => [word, ...fallbackLemmas(word, 'verb')].some(lemma => objectControlVerbs.has(lemma));

// WordNet's object-infinitive frames omit these attested belief predicates.
export const selectsObjectPredicate = (word: string) =>
  [word, ...fallbackLemmas(word, 'verb')].some(lemma => lemma === 'believe' || lemma === 'consider');

export const selectsObjectInfinitive = (word: string) => takesObjectControl(word) || selectsObjectPredicate(word)
  || [word, ...fallbackLemmas(word, 'verb')].some(lemma => objectInfinitiveVerbs.has(lemma));

const directionalGoalVerbs = new Set('bring carry come deliver drive escort fly go guide lead move return ride run rush send take transport travel walk'.split(' '));
const infinitiveVerbs = new Set('afford agree aim arrange attempt begin bother care choose consent continue dare decide decline expect fail forget hesitate hope intend learn manage mean need offer opt plan prefer prepare pretend promise refuse resolve seek seem start tend swear threaten try undertake volunteer vow wait want wish'.split(' '));

export function selectsInfinitive(word: string) {
  return infinitiveVerbs.has(word) || fallbackLemmas(word, 'verb').some(lemma => infinitiveVerbs.has(lemma));
}

export const isGoForm = (word: string) => /^(?:go|goes|going|went|gone)$/u.test(word);

export function modifiedTemporalClauseBody(node: RawNode | undefined) {
  if (node?.label !== 'SBAR') return;
  const [modifier, marker, body] = node.children;
  if (modifier?.label === 'RB' && marker?.label === 'IN' && /^(?:before|after)$/u.test(firstWord(marker)) && body?.label === 'S') {
    return body;
  }
}

export function infinitiveAfterModifier(node: RawNode, boundary = node.children.length): 'advcl' | 'xcomp' | undefined {
  const phrase = node.children[boundary - 1];
  if (node.label !== 'VP' || !phrase) return;
  const continuative = phrase.label === 'PRT' && firstWord(phrase) === 'on';
  const temporal = modifiedTemporalClauseBody(phrase);
  const preposition = phrase.label === 'PP' && phrase.children[1]?.label === 'NP' ? firstWord(phrase) : '';
  const directional = preposition === 'to' || preposition === 'from';
  if (!continuative && !temporal && (!preposition || !directional && preposition !== 'by' && !locativeObjectPrepositions.includes(preposition))) return;
  const head = node.children[contentHeadIndex(node)];
  if (!head || !/^VB/u.test(head.label)) return;
  const word = firstWord(head);
  if (continuative) return isGoForm(word) ? 'xcomp' : undefined;
  // "Called back shortly after we spoke to tell me" admits a matrix purpose adjunct.
  if (temporal) return temporal.children[0]?.label === 'NP' && temporal.children.some(isFiniteVerbPhrase)
    && /^(?:call|calls|called|calling)$/u.test(word) ? 'advcl' : undefined;
  if (directional) return [word, ...fallbackLemmas(word, 'verb')].some(lemma => directionalGoalVerbs.has(lemma)) ? 'advcl' : undefined;
  if (beForms.has(word) || haveDoForms.has(word) || preposition === 'by' && head.label !== 'VBN') return;
  if (selectsInfinitive(word)) return 'xcomp';
  if (takesObjectControl(word)) return head.label === 'VBN' || node.children.slice(0, boundary).some(child => child.label === 'NP') ? 'xcomp' : undefined;
  return 'advcl';
}

const isLeaf = (node: RawNode) => node.children.length === 0;
const tags = new Set(['CC', 'CD', 'DT', 'EX', 'IN', 'JJ', 'JJR', 'JJS', 'MD', 'NN', 'NNS', 'NNP', 'NNPS', 'PDT', 'POS',
  'PRP', 'PRP$', 'RB', 'RBR', 'RBS', 'RP', 'TO', 'UH', 'VB', 'VBD', 'VBG', 'VBN', 'VBP', 'VBZ', 'WDT', 'WP', 'WP$', 'WRB']);
const isTag = (label: string) => tags.has(label);
const isPreterminal = (node: RawNode) => node.children.length === 1 && node.children[0].children.length === 0 && isTag(node.label);
const isPunctuation = (label: string) => /^[.,;:!?()"“”‘’]$/.test(label) || ['``', "''", '-LRB-', '-RRB-'].includes(label);
const phrases = new Set(['NP', 'VP', 'PP', 'AP', 'ADJP', 'ADVP', 'S', 'SBAR', 'TP', 'CP', 'PRT', 'WHNP', 'WHADVP', 'WhP', 'ConjP']);

export function asAsideBody(node: RawNode | undefined) {
  if (node?.label !== 'SBAR' || node.children.length !== 2) return;
  const [marker, body] = node.children;
  if (marker.label !== 'IN' || auxiliaryKey(marker.children[0]?.label ?? '') !== 'as') return;
  if (body.label === 'S' && body.children[0]?.label === 'NP' && body.children.some(isFiniteVerbPhrase)) return body;
  if (body.label === 'ADJP' && body.children.length === 1 && body.children[0].label === 'JJ') return body;
  if (body.label !== 'VP') return;
  const verb = body.children.findIndex(child => child.label === 'VBN');
  if (verb >= 0 && body.children.every((child, index) =>
    index === verb || child.label === 'ADVP' || index > verb && child.label === 'PP')) return body;
}

export const discourseAdverb = /^(?:however|nevertheless|nonetheless|moreover|furthermore|therefore|consequently|otherwise|instead|meanwhile|indeed)$/iu;

export function isExceptivePhrase(node: RawNode) {
  const [other, complement] = node.children;
  return node.label === 'ADJP' && node.children.length === 2 && other.label === 'JJ' && firstWord(other) === 'other'
    && complement.label === 'PP' && firstWord(complement) === 'than' && complement.children[1]?.label === 'NP';
}

export function commaDelimitedAdjunct(node: RawNode | undefined) {
  if (node?.label !== 'PRN' || node.children.length !== 3 || node.children[0].label !== ',' || node.children[2].label !== ',') return;
  const adjunct = node.children[1];
  if (adjunct.label === 'ADVP' || adjunct.label === 'PP' || asAsideBody(adjunct)) return adjunct;
}

function dateHead(node: RawNode) {
  if (!['NP', 'NP-TMP'].includes(node.label) || !node.children.every(child => child.children.length === 1 && isLeaf(child.children[0]))) return;
  return calendarDateHead(node.children.map(child => child.children[0].label));
}

export function isNominalList(node: RawNode) {
  return node.label === 'NP' && node.children.length >= 3 && node.children.length % 2 === 1
    && node.children.every((child, index) => child.label === (index % 2 ? ',' : 'NP'));
}

function isNominalApposition(node: RawNode) {
  return node.label === 'NP' && node.children.length === 4
    && node.children.every((child, index) => child.label === (index % 2 ? ',' : 'NP'));
}
const wordOf = (node: RawNode) => isPreterminal(node) ? node.children[0] : node;

// Select English phrase heads by Penn Treebank category and position.
type Projection = readonly [edge: 'first' | 'last', ...preferred: RegExp[]];
const nominal: Projection = ['last', /^NN(?:P?S?)$|^(?:NX|NOM)$/u, /^(?:NP|PRP\$?|WHNP)$/u, /^(?:JJ[RS]?|ADJP|CD|QP)$/u, /^(?:DT|WDT|POS)$/u];
const clause: Projection = ['first', /^VP$/u, /^(?:S|SQ|SINV)$/u, /^(?:ADJP|NP|FRAG)$/u];
const question: Projection = ['first', /^(?:MD|VB[DGNPZ]?)$/u, /^VP$/u, /^(?:SQ|S|SINV)$/u];
const modifier: Projection = ['last', /^(?:RB[RS]?|WRB|ADVP)$/u, /^(?:JJ[RS]?|ADJP)$/u];
const adjectival: Projection = ['last', /^JJ[RS]?$/u, /^(?:ADJP|VB[GN]|NNP?S?)$/u];
const prepositional: Projection = ['first', /^(?:IN|TO|RP)$/u, /^(?:PP|NP)$/u];
const projections: Record<string, Projection> = {
  NP: nominal, 'NP-TMP': nominal, NOM: nominal, NX: nominal,
  S: clause, SINV: question, SQ: question,
  SBAR: ['first', /^(?:S|SQ|SINV|FRAG)$/u],
  SBARQ: ['first', /^(?:S|SQ|SINV)$/u],
  VP: ['first', /^(?:MD|TO|VB[DGNPZ]?)$/u, /^VP$/u, /^(?:JJ|NNP?)$/u],
  PP: prepositional, WHPP: prepositional,
  ADJP: adjectival, WHADJP: adjectival,
  ADVP: modifier, WHADVP: modifier,
  WHNP: ['last', /^NNP?S?$/u, /^(?:WP\$?|WDT|NP)$/u],
  PRT: ['last', /^RP$/u],
  QP: ['last', /^CD$/u, /^(?:QP|NNP?S?|JJ)$/u],
  FRAG: ['first', /^(?:VP|NP|PP|ADJP|ADVP|WHADVP|UH)$/u],
  EDITED: ['first', /^(?:S|SBAR|VP)$/u, /^(?:IN|DT)$/u],
  PRN: ['first', /^(?:S|NP|VP|PP|ADJP|ADVP)$/u],
};

export function headIndex(node: RawNode) {
  if (!node.children.length) return -1;
  const date = dateHead(node);
  if (date !== undefined) return date;
  if (isNominalList(node) || isNominalApposition(node)) return 0;
  const [edge, ...preferred] = Object.hasOwn(projections, node.label) ? projections[node.label] : ['last'] as const;
  for (const category of preferred) {
    const matches = (child: RawNode) => category.test(child.label);
    const index = edge === 'first' ? node.children.findIndex(matches) : node.children.findLastIndex(matches);
    if (index >= 0) return index;
  }
  const content = (child: RawNode) => !isPunctuation(child.label);
  const fallback = edge === 'first' ? node.children.findIndex(content) : node.children.findLastIndex(content);
  return fallback >= 0 ? fallback : edge === 'first' ? 0 : node.children.length - 1;
}

const verbal = new Set(['VB', 'VBD', 'VBG', 'VBN', 'VBP', 'VBZ', 'MD']);
const beForms = new Set(['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being']);
const haveDoForms = new Set(['have', 'has', 'had', "'d", 'do', 'does', 'did']);
const verbTargets = new Set(['VP']);
const predicateTargets = new Set(['VP', 'ADJP', 'NP', 'PP', 'ADVP']);
const wordKey = auxiliaryKey;

function copularClauseIndex(node: RawNode, head = headIndex(node)) {
  const verb = node.children[head];
  if (!verb || !isPreterminal(verb)) return -1;
  const word = firstWord(verb);
  if (!beForms.has(word) && word !== "'s") return -1;
  const subject = node.label === 'SQ' || node.label === 'SINV'
    ? node.children.findIndex((part, index) => index > head && part.label === 'NP') : -1;
  const index = node.children.findIndex((part, index) => index > Math.max(head, subject) && (
    ['NP', 'ADJP', 'PP', 'VP', 'SBAR', 'S'].includes(part.label)
    || part.label === 'ADVP' && (locativeAdverb.test(firstWord(part)) || /^(?:now|then|today|yesterday|tomorrow)$/u.test(firstWord(part)))
  ));
  const part = node.children[index];
  if (part && (part.label === 'VP' && part.children[0]?.label === 'TO'
    || part.label === 'SBAR' && part.children[0]?.label === 'IN' && ['that', 'whether'].includes(firstWord(part))
    || part.label === 'S' && part.children[0]?.label === '``')) return index;
  return -1;
}

// Dependencies and CCG use the predicate head. Phrase projections retain the syntactic head.
export function contentHeadIndex(node: RawNode): number {
  const head = headIndex(node);
  const child = node.children[head];
  if (!child || !isPreterminal(child)) return head;
  const word = wordKey(child.children[0].label);
  const targets = child.label === 'MD' || child.label === 'TO' || haveDoForms.has(word) ? verbTargets
    : beForms.has(word) || word === "'s" || word === 's' && child.label === 'VBZ' ? predicateTargets : undefined;
  if (!targets) return head;
  // A medial adverb modifies the selected predicate ("is still available").
  if (targets === predicateTargets) {
    const clause = copularClauseIndex(node, head);
    if (clause >= 0) return clause;
    const predicate = node.children.findIndex((part, i) => i > head && ['VP', 'NP', 'ADJP'].includes(part.label));
    if (predicate >= 0) return predicate;
  }
  for (let index = head + 1; index < node.children.length; index++) {
    const part = node.children[index];
    // An overt object before the next predicate licenses lexical have or do.
    if (node.label === 'VP' && part.label === 'NP' && haveDoForms.has(word)) return head;
    if (targets.has(part.label)) return index;
  }
  return head;
}

export function reportingPredicate(node: RawNode | undefined) {
  const layers: { phrase: RawNode; head: RawNode }[] = [];
  while (node?.label === 'VP') {
    const head = node.children[contentHeadIndex(node)];
    if (!head) break;
    layers.push({ phrase: node, head });
    if (isPreterminal(head)) {
      if (verbal.has(head.label) && isReportingVerb(wordKey(firstWord(head)))) return { verb: head, layers };
      break;
    }
    node = head;
  }
}

export function invertedReportingQuestion(node: RawNode | undefined) {
  if (node?.label !== 'SQ') return;
  const [auxiliary, ...rest] = node.children;
  const negation = rest[0]?.label === 'RB' && wordKey(firstWord(rest[0])) === "n't" ? rest[0] : undefined;
  const [subject, ...body] = negation ? rest.slice(1) : rest;
  const predicate = body.at(-1);
  const adverbs = body.slice(0, -1);
  if (auxiliary && verbal.has(auxiliary.label) && auxiliaryWord.test(wordKey(firstWord(auxiliary)))
    && subject?.label === 'NP' && predicate && adverbs.every(part => part.label === 'ADVP')
    && reportingPredicate(predicate)) return { auxiliary, negation, subject, predicate, adverbs };
}

export function isImperativeVerbPhrase(node: RawNode | undefined): boolean {
  if (node?.label !== 'VP') return false;
  const [head, object, ...rest] = node.children.filter(part => part.label !== 'ADVP');
  if (head?.label === 'VB') return true;
  if (head?.label !== 'VBP' || rest.length) return false;
  const word = wordKey(firstWord(head));
  if (word === 'do' && isImperativeVerbPhrase(object)) return true;
  return ['do', 'have'].includes(word) && object?.label === 'NP'
    && !/^(?:i|we|you|he|she|they)$/u.test(wordKey(firstWord(object)));
}

function lexicalHead(node: RawNode): string {
  if (isPreterminal(node)) return node.children[0].label;
  if (!node.children.length) return node.label;
  return lexicalHead(node.children[headIndex(node)]);
}

const specifiers = new Set(['DT', 'PDT', 'PRP$', 'CD', 'WDT']);
export const fusedDeterminerHeads = new Set(['another', 'both', 'each', 'either', 'neither']);

// Keep complement frames shared with the chart's attachment and extraction checks.
const locativeObjectPrepositions = ['on', 'in', 'at', 'into', 'onto', 'under', 'inside', 'beside', 'behind', 'between'];
const locativeObjectVerbs = new Set(['put', 'place', 'set']);
const locativeAdverb = /^(?:here|there|somewhere|anywhere|nowhere|everywhere|in|out|up|down|home|inside|outside|upstairs|downstairs|nearby|abroad)$/u;
const objectBeforePp: Record<string, readonly string[]> = {
  put: locativeObjectPrepositions, place: locativeObjectPrepositions, set: locativeObjectPrepositions,
  carry: locativeObjectPrepositions, store: locativeObjectPrepositions, rub: ['on', 'against', 'with'],
  ask: ['for'], accuse: ['of'], deprive: ['of'], provide: ['with'], protect: ['from'], compare: ['with', 'to'],
  introduce: ['to'], send: ['to'], tell: ['about'], inform: ['about'], warn: ['about'], remind: ['of'],
  buy: ['for'], sell: ['for'],
};
const verbPrepositions: Record<string, readonly string[]> = {
  agree: ['on', 'to', 'with'], apologize: ['for'], ask: ['for'], believe: ['in'], belong: ['to'], coincide: ['with'], consist: ['of'],
  count: ['on'], deal: ['with'], depend: ['on', 'upon'], listen: ['to'], look: ['at', 'after', 'for'],
  object: ['to'], refer: ['to'], rely: ['on', 'upon'], speak: ['about'], talk: ['about'], wait: ['for'],
};

function selectsPreposition(frames: Record<string, readonly string[]>, verb: string, prep: string) {
  return [verb, ...fallbackLemmas(verb, 'verb')].some(lemma =>
    Object.hasOwn(frames, lemma) && frames[lemma].includes(prep));
}

export function selectsObjectPP(verb: string, prep: string) {
  return selectsPreposition(objectBeforePp, verb, prep);
}

export function selectsPrepositionalVerb(verb: string, prep: string) {
  return selectsPreposition(verbPrepositions, verb, prep);
}

const nominalFrames: Record<string, RegExp> = {
  about: /^(?:story|stories|rumou?rs?|reports?|questions?|ideas?|debates?|concerns?|books?)$/u,
  of: /^(?:possibilit(?:y|ies)|risk|method|process|act|cost|chance|means|idea|practice|art|fear|task)s?$/u,
  with: /^(?:relationships?|connections?|associations?|conflicts?|disagreements?)$/u,
  to: /^(?:introductions?|solutions?|answers?|approaches|approach|responses?|access)$/u,
  on: /^(?:effects?|impacts?|papers?|reports?|work)$/u,
  in: /^(?:interests?|differences?|changes?)$/u,
};

export const unitSymbol = /^(?:mm|cm|km|kg)$/u;

export function selectsNominalPreposition(noun: string, prep: string) {
  return prep === 'of' && unitSymbol.test(noun) || Object.hasOwn(nominalFrames, prep) && nominalFrames[prep].test(noun);
}

export const relationalOf = /^(?:portraits?|pictures?|photographs?|photos?|images?|drawings?|statues?|students?|professors?|teachers?|members?|owners?|parts?|pieces?|species)$/u;
export const propositionalNoun = /^(?:claims?|facts?|ideas?|beliefs?|news|assumptions?|evidence|support|possibilit(?:y|ies)|hopes?|fears?|rumou?rs?|suggestions?|hypothes[ie]s|promises?|proposals?|assurances?|predictions?)$/u;

const adjectivePrepositions: Record<string, RegExp> = {
  about: /^(?:anxious|careful|concerned|curious|happy|serious|sorry|worried)$/u,
  for: /^(?:eligible|famous|late|ready|responsible|sorry|suitable)$/u,
  in: /^(?:interested|involved|rich)$/u,
  of: /^(?:afraid|aware|capable|certain|fond|full|jealous|proud|sure|tired|worthy)$/u,
  on: /^(?:dependent|intent|keen)$/u,
  to: /^(?:accustomed|close|equal|faithful|kind|opposed|related|similar)$/u,
  with: /^(?:angry|bored|busy|familiar|happy|pleased|satisfied)$/u,
};

export function selectsAdjectivePreposition(adjective: string, prep: string) {
  return (prep === 'of' && selectsEvaluativeOf(adjective))
    || Object.hasOwn(adjectivePrepositions, prep) && adjectivePrepositions[prep].test(adjective);
}

const evaluativeOfAdjectives = new Set('brave careless clever considerate foolish generous good irresponsible kind mean nice polite rude selfish silly smart stupid thoughtful unreasonable'.split(' '));
const extrapositionAdjectives = new Set('awkward easy essential difficult hard important impossible natural necessary possible rare reasonable surprising tough unfair unusual'.split(' '));
const forInfinitiveAdjectives = new Set(['anxious', 'eager', 'keen', 'ready', 'willing']);
export const selectsEvaluativeOf = (word: string) => evaluativeOfAdjectives.has(word);
const licensesAdjectivalExtraposition = (word: string) => selectsEvaluativeOf(word) || extrapositionAdjectives.has(word);
export const selectsAdjectivalForClause = (word: string) => licensesAdjectivalExtraposition(word) || forInfinitiveAdjectives.has(word);

// X-bar trees label terminals with lexical categories, not Penn Treebank part-of-speech tags.
const xbarTerminals: Record<string, string> = {
  DT: 'Det', PDT: 'Det', PRP$: 'Det', POS: 'D',
  JJ: 'A', JJR: 'A', JJS: 'A',
  NN: 'N', NNS: 'N', NNP: 'N', NNPS: 'N', PRP: 'N',
  VB: 'V', VBD: 'V', VBG: 'V', VBN: 'V', VBP: 'V', VBZ: 'V',
  MD: 'T', IN: 'P', TO: 'T', RP: 'Prt', CC: 'Conj', CD: 'Num',
  RB: 'Adv', RBR: 'Adv', RBS: 'Adv', WRB: 'Adv', EX: 'D',
  WDT: 'Wh', WP: 'Wh', WP$: 'Wh', UH: 'Int',
};

// PTB phrase labels that X-bar renames.
const xbarPhrases: Record<string, string> = { ADJP: 'AP', ADVP: 'AdvP', NOM: "N'" };

const xbarTerminal = (label: string) => Object.hasOwn(xbarTerminals, label) ? xbarTerminals[label] : label;

// A coordination projects a conjunction phrase rather than piling the conjuncts under one X.
function coordinationIndex(node: RawNode) {
  if (node.children.length < 3) return -1;
  const index = node.children.findIndex(child => child.label === 'CC');
  return index > 0 && index < node.children.length - 1 ? index : -1;
}

function leftConjunctIndex(node: RawNode, coordinator: number) {
  return node.children.slice(0, coordinator).findLastIndex(child => !isPunctuation(child.label));
}

function conjunctionPhrase(node: RawNode, index: number): RawNode {
  const conjunction = node.children[index];
  // Preserve pre-conjunct material such as "not" in "not sing or dance".
  const left = Math.max(0, leftConjunctIndex(node, index));
  const leading = node.children.slice(0, left);
  const first = leading.length
    ? { label: node.label, children: [...leading, node.children[left]] }
    : node.children[left];
  const separators = node.children.slice(left + 1, index);
  const right = { ...node, children: node.children.slice(index + 1) };
  const coordinated = coordinationIndex(right) > 0;
  const second = coordinated ? right : right.children[0];
  return {
    label: 'ConjP',
    children: [
      asXbar(first),
      ...separators.map(asXbar),
      { label: "Conj'", children: [{ label: 'Conj', children: [wordOf(conjunction)] }, asXbar(second)] },
      ...(coordinated ? [] : right.children.slice(1).map(asXbar)),
    ],
  };
}

function hasTraceAt(node: RawNode, index: number): boolean {
  return isTraceLabel(node.label) && labelIndex(node.label) === index || node.children.some(child => hasTraceAt(child, index));
}

function baseNP(node: RawNode): RawNode {
  // Unwrap determiner scope for integrated modifiers. Keep comma and coordination boundaries.
  let parts = node.children;
  const integrated = (part: RawNode) => ['PP', 'SBAR', 'VP', 'S', 'ADJP'].includes(part.label);
  while (parts.length > 1 && parts[0].label === 'NP' && parts.slice(1).every(integrated)
    && !parts[0].children.some(child => child.label === 'POS' || child.label === 'CC' || isPunctuation(child.label))) {
    const inner = parts[0].children;
    if (!inner.length || !inner.some(child => /^NN/u.test(child.label) || child.label === 'NP')) break;
    parts = [...inner, ...parts.slice(1)];
  }
  // A genitive clitic projects a determiner phrase over the possessor: DP -> NP D'.
  const marker = parts.findIndex(child => child.label === 'POS');
  if (marker > 0) {
    if (marker === parts.length - 1) return {
      label: 'DP', children: [baseNP({ label: 'NP', children: parts.slice(0, marker) }),
        { label: "D'", children: [asXbar(parts[marker])] }],
    };
    parts = [{ label: 'NP', children: parts.slice(0, marker + 1) }, ...parts.slice(marker + 1)];
  }
  const children = parts.map(asXbar);
  const head = headIndex({ ...node, children: parts });
  if (head < 0) return { label: 'NP', children };
  const headLabel = parts[head].label;
  if (headLabel === 'NP' || headLabel === 'S' || headLabel === 'SBAR') return { label: 'NP', children };
  const nominalHead = lexicalHead(parts[head]);
  const noun = wordKey(withoutIndex(nominalHead));
  const indexOfHead = labelIndex(nominalHead);
  const hasSpecifier = head > 0 && (specifiers.has(parts[0].label) || children[0].label === 'DP');
  const bar: RawNode = { label: "N'", children: [children[head]] };
  let projection = bar;
  for (let index = head + 1; index < parts.length; index++) {
    const part = parts[index], word = firstWord(part);
    const introducer = part.children[0]?.label;
    const contentClause = part.label === 'SBAR' && propositionalNoun.test(noun)
      && (introducer === 'IN' && ['that', 'whether'].includes(word) || ['NP', 'S'].includes(introducer))
      && (indexOfHead === undefined || !hasTraceAt(part, indexOfHead));
    const complement = part.label === 'PP' && (selectsNominalPreposition(noun, word) || word === 'of' && relationalOf.test(noun)) || contentClause;
    if (complement && projection === bar) bar.children.push(children[index]);
    else projection = { label: "N'", children: [projection, children[index]] };
  }
  for (let index = head - 1; index >= (hasSpecifier ? 1 : 0); index--) {
    const part = parts[index];
    const modifier = /^JJ/u.test(part.label) ? phraseToBar({ label: 'ADJP', children: [part] }, 'A', 'AP') : children[index];
    projection = { label: "N'", children: [modifier, projection] };
  }
  return { label: 'NP', children: [...(hasSpecifier ? [children[0]] : []), projection] };
}

function isProjectionAdjunct(node: RawNode, index: number, head: number, category: string) {
  const part = node.children[index];
  if (['NP-TMP', 'PRN', 'ADJX'].includes(part.label)) return true;
  const word = wordKey(withoutIndex(lexicalHead(node.children[head])));
  if (category === 'V') {
    const predicativeHead = beForms.has(word) || word === "'s" || word === '\0head';
    // A copular adverbial or PP can itself be the predicate. Medial adverbs are modifiers.
    if (predicativeHead && ['ADVP', 'PP'].includes(part.label)) {
      const predicates = node.children.slice(head + 1);
      if (!predicates.some(child => ['NP', 'VP', 'ADJP'].includes(child.label))) {
        const predicate = predicates.find(child => child.label === 'PP') ?? predicates.findLast(child => child.label === 'ADVP');
        if (predicate === part) return false;
      }
    }
    const takesLocation = () => locativeObjectVerbs.has(word) || fallbackLemmas(word, 'verb').some(lemma => locativeObjectVerbs.has(lemma));
    if (part.label === 'ADVP') {
      if (locativeAdverb.test(wordKey(withoutIndex(lexicalHead(part))))) return !takesLocation();
      if (part.children.length === 1 && isTraceLabel(part.children[0].label) && takesLocation()) {
        return node.children.some(child => child.label === 'PP' && selectsObjectPP(word, firstWord(child))
          || child.label === 'ADVP' && locativeAdverb.test(firstWord(child))
          || child.label === 'PRT' && /^(?:away|back|down|up|in|out|off|on)$/u.test(firstWord(child)));
      }
      return true;
    }
    if (part.label === 'PP') {
      if (part.children.length === 1 && isTraceLabel(part.children[0].label)) return !Object.hasOwn(objectBeforePp, word);
      const prep = firstWord(part);
      return !selectsPrepositionalVerb(word, prep) && !selectsObjectPP(word, prep);
    }
    if (part.label === 'S' || part.label === 'SBAR' || part.label === 'VP') {
      return copularClauseIndex(node, head) !== index && dependencyRole(node, part, head, false) === 'advcl';
    }
  }
  if (category === 'A' && part.label === 'PP') {
    return !selectsAdjectivePreposition(word, firstWord(part));
  }
  if (category === 'P' && isClockAdverbial(part)) return false;
  return part.label === 'ADVP' || part.label === 'RB';
}

// XP -> (specifier) X'; complements attach at the head's bar level and adjuncts outside it.
function phraseToBar(node: RawNode, category: string, phrase: string): RawNode {
  // A single child of the same kind adds no projection, so reuse it.
  if (node.children.length === 1 && (node.children[0].label === phrase || node.children[0].label === node.label)) return asXbar(node.children[0]);
  const head = headIndex(node);
  const children = node.children.map(child => isTraceLabel(child.label) && ['VP', 'PP'].includes(node.label) ? { label: 'NP', children: [child] } : asXbar(child));
  if (head < 0) return { label: phrase, children };
  if (category === 'P' && isPreterminal(node.children[head])) children[head] = { label: 'P', children: node.children[head].children };
  const headChild = node.children[head];
  // A phrase that recurses on its own category is an adjunction, so it keeps both phrase layers.
  const recursive = headChild.label === phrase || headChild.label === node.label;
  const before = children.slice(0, head);
  if (recursive && !['A', 'Adv'].includes(category)) return { label: phrase, children };
  const barLabel = `${category}'`;
  const inner: RawNode = { label: barLabel, children: [children[head]] };
  let bar = recursive && children[head].children.length === 1 && children[head].children[0].label === barLabel
    ? children[head].children[0] : inner;
  for (let index = head + 1; index < children.length; index++) {
    if (bar === inner && !isProjectionAdjunct(node, index, head, category)) inner.children.push(children[index]);
    else bar = { label: barLabel, children: [bar, children[index]] };
  }
  // A pre-head adverb is not a specifier of V: it adjoins to the verb phrase.
  if (category === 'V' && before.length) return { label: phrase, children: [...before, { label: phrase, children: [bar] }] };
  if (category === 'A' || category === 'Adv') {
    const degree = head === 1 && /^RB/u.test(node.children[0].label) && degreeAdverbs.includes(firstWord(node.children[0]));
    if (degree) return { label: phrase, children: [before[0], bar] };
    for (const modifier of before.reverse()) bar = { label: barLabel, children: [modifier, bar] };
    return { label: phrase, children: [bar] };
  }
  return { label: phrase, children: [...before, bar] };
}

function removeVerb(node: RawNode): { verb?: RawNode; rest?: RawNode } {
  for (let index = 0; index < node.children.length; index++) {
    const child = node.children[index];
    if (verbal.has(child.label)) return { verb: child, rest: without(node, index) };
    if (['VP', 'MD', 'TO', ''].includes(child.label)) {
      const inner = removeVerb(child);
      if (!inner.verb) continue;
      const children = [...node.children];
      if (inner.rest) children[index] = inner.rest;
      else children.splice(index, 1);
      const rest = children.length ? { label: node.label, children } : undefined;
      const collapsed = rest && rest.children.length === 1 && rest.children[0].label === node.label ? rest.children[0] : rest;
      return { verb: inner.verb, rest: collapsed };
    }
  }
  return {};
}

function without(node: RawNode, index: number): RawNode | undefined {
  const children = node.children.filter((_, position) => position !== index);
  return children.length ? { label: node.label, children } : undefined;
}

const auxiliaryWord = /^(be|am|is|are|was|were|been|being|have|has|had|do|does|did|will|would|can|could|may|might|shall|should|must)$/i;

function leftmostVerb(node: RawNode): RawNode | undefined {
  for (const child of node.children) {
    if (child.label === 'CC' || child.label === 'CONJP') return;
    if (verbal.has(child.label)) return child;
    if (['VP', 'TO'].includes(child.label)) {
      const found = leftmostVerb(child);
      if (found) return found;
    }
  }
  return undefined;
}

// T carries the finite auxiliary when one is present, otherwise the tense feature.
function tenseOf(verb: RawNode | undefined) {
  if (!verb) return '∅';
  if (verb.label === 'VBD') return 'past';
  if (verb.label === 'VBZ' || verb.label === 'VBP') return 'pres';
  if (verb.label === 'MD') return 'modal';
  return 'inf';
}

const raisesToT = (verb: RawNode, phrase: RawNode) => verb.label === 'MD'
  || (isPreterminal(verb) && (auxiliaryWord.test(wordKey(verb.children[0].label)) || ["'s", "'d"].includes(wordKey(verb.children[0].label)))
    && phrase.children[contentHeadIndex(phrase)]?.label === 'VP')
  || (isPreterminal(verb) && (beForms.has(wordKey(verb.children[0].label)) || verb.children[0].label === "'s")
    && (phrase.children.some(child => predicateTargets.has(child.label)) || copularClauseIndex(phrase) >= 0));

// A declarative clause becomes TP; an auxiliary raises to T, as in X-bar analyses.
function clauseToTp(node: RawNode, keepAuxiliary = false): RawNode {
  const subjectClause = clausalSubject(node);
  const vpIndex = node.children.findIndex(child => child.label === 'VP' && child !== subjectClause);
  if (vpIndex < 0) {
    const mapped = node.children.map(child => isTraceLabel(child.label) ? { label: 'NP', children: [child] } : asXbar(child));
    // Avoid wrapping a lone TP in a second TP.
    if (mapped.length === 1 && ['TP', 'CP'].includes(mapped[0].label)) return mapped[0];
    return { label: 'TP', children: keepAuxiliary ? [...mapped, { label: "T'", children: [{ label: 'T', children: [] }] }] : mapped };
  }
  // An infinitival VP already projects a tense layer.
  if (node.children.length === 1) return asXbar(node.children[0]);
  const mapped = node.children.map(child => isTraceLabel(child.label) ? { label: 'NP', children: [child] } : asXbar(child));
  const vp = node.children[vpIndex];
  // Keep the auxiliary inside its infinitival clause, as in "him to be honest".
  if (vp.children[0]?.label === 'TO' && mapped[vpIndex].label === 'TP') {
    const subjectAt = node.children.slice(0, vpIndex).findIndex(child => child.label === 'NP');
    const offset = subjectAt >= 0 ? subjectAt : -1;
    const lead = mapped.filter((_, index) => index < vpIndex && (offset < 0 || index < offset));
    const trailing = mapped.filter((_, index) => index > vpIndex);
    return { label: 'TP', children: [...lead, ...(offset >= 0 ? [mapped[offset]] : []), ...mapped[vpIndex].children, ...trailing] };
  }
  const verb = leftmostVerb(vp);
  let rest: RawNode | undefined = vp;
  let tChildren: RawNode[];
  // Keep clause adverbs in front of the raised auxiliary.
  const hoisted: RawNode[] = [];
  // A head inside one conjunct cannot raise across the whole coordination.
  const coordinated = vp.children.some(child => child.label === 'CC' || child.label === 'CONJP');
  if (!keepAuxiliary && verb && (!coordinated || vp.children.includes(verb)) && raisesToT(verb, vp)) {
    const lower = (current: RawNode): RawNode => current === verb ? { label: 'VB', children: [{ label: '\0head', children: [] }] } : { label: current.label, children: current.children.map(lower) };
    rest = verb.label === 'MD' || ['do', 'does', 'did'].includes(wordKey(firstWord(verb))) ? removeVerb(vp).rest : lower(vp);
    tChildren = [wordOf(verb)];
    // Leave any following negator inside the tense layer.
    const leading = vp.children.findIndex(child => verbal.has(child.label) || child.label === 'MD');
    let hoistCount = 0;
    if (leading > 0) while (hoistCount < leading && ['ADVP', 'PP'].includes(vp.children[hoistCount].label)) hoistCount++;
    for (let index = 0; index < hoistCount; index++) {
      if (!rest || rest.label !== 'VP' || !rest.children.length) break;
      if (!['ADVP', 'PP'].includes(rest.children[0].label)) break;
      hoisted.push(asXbar(rest.children[0]));
      rest = rest.children.length > 1 ? { label: 'VP', children: rest.children.slice(1) } : undefined;
    }
  } else tChildren = [{ label: tenseOf(verb), children: [] }];
  const subjectIndex = node.children.slice(0, vpIndex).findIndex(child => child.label === 'NP' || child === subjectClause || isTraceLabel(child.label));
  const subjectOffset = subjectIndex >= 0 ? subjectIndex : -1;
  // Medial adverbs stay between the subject and the overt verb.
  const between = subjectOffset >= 0 ? mapped.filter((_, index) => index > subjectOffset && index < vpIndex) : [];
  const before = mapped.filter((_, index) => index < vpIndex && (subjectOffset < 0 ? true : index < subjectOffset));
  const after = mapped.filter((_, index) => index > vpIndex);
  // In inversion the fronted auxiliary leaves a silent T before the negator.
  const tBar: RawNode = { label: "T'", children: [{ label: 'T', children: tChildren }, ...(keepAuxiliary ? between : []), ...(rest ? [asXbar(rest)] : [])] };
  return { label: 'TP', children: [...before, ...(subjectOffset >= 0 ? [mapped[subjectOffset]] : []), ...(keepAuxiliary ? [] : between), ...hoisted, tBar, ...after] };
}

// A subordinate clause becomes CP; its body keeps the same TP analysis as a root clause.
function clauseToCp(node: RawNode): RawNode {
  const clauseAt = node.children.findIndex(child => ['S', 'SBAR', 'SQ', 'SBARQ'].includes(child.label));
  const front = clauseAt >= 0 ? node.children.slice(0, clauseAt) : node.children.slice(0, 1);
  if (clauseAt === 1 && /^(?:had|should|were)$/u.test(firstWord(front[0])) && verbal.has(front[0].label)
    && node.children[1].children[0]?.label === 'NP') {
    const inverted = questionToCp({ label: 'SQ', children: [front[0], ...node.children[1].children] });
    return { ...inverted, children: [...inverted.children, ...node.children.slice(2).map(asXbar)] };
  }
  const complementizer = front.find(child => child.label === 'IN');
  const wh = front.find(child => ['WHNP', 'WHADVP', 'WHADJP', 'WHPP', 'WDT', 'WP', 'WP$'].includes(child.label));
  const boundary = clauseAt >= 0 ? clauseAt : complementizer || wh ? 1 : 0;
  const prefix = node.children.slice(0, boundary);
  const headAt = complementizer ? prefix.indexOf(complementizer) : prefix.length;
  const body = clauseAt >= 0 ? node.children[clauseAt] : { label: 'S', children: node.children.slice(boundary) };
  const cHead = complementizer ? wordOf(complementizer) : { label: '∅', children: [] };
  const cBar: RawNode = { label: "C'", children: [
    { label: 'C', children: [cHead] }, ...prefix.slice(headAt + 1).map(asXbar), asXbar(body),
    ...(clauseAt >= 0 ? node.children.slice(clauseAt + 1).map(asXbar) : []),
  ] };
  return { label: 'CP', children: [...prefix.slice(0, headAt).map(asXbar), cBar] };
}

// A question becomes CP: the fronted auxiliary sits in C, and the rest is the same TP analysis.
function questionToCp(node: RawNode): RawNode {
  const wh = node.children.find(child => ['WHNP', 'WHADVP', 'WHADJP', 'WHPP', 'WDT'].includes(child.label) || child.label === 'PP' && child.children.some(item => item.label === 'WHNP'));
  // The rest of the question is one clause; a fronted auxiliary raises out of its left edge.
  const whAt = wh ? node.children.indexOf(wh) : -1;
  const front = node.children.slice(0, whAt + 1);
  const remainder = node.children.slice(whAt + 1);
  const embedded = remainder.findIndex(child => ['S', 'SQ'].includes(child.label));
  const hasOuterClause = node.label === 'SBARQ' && embedded >= 0;
  if (hasOuterClause) front.push(...remainder.slice(0, embedded));
  const trailing = hasOuterClause ? remainder.slice(embedded + 1) : [];
  let body: RawNode = hasOuterClause ? remainder[embedded] : { label: 'S', children: remainder };
  while (body.label === 'S' && body.children.length === 1 && ['S', 'SQ'].includes(body.children[0].label)) body = body.children[0];
  const subject = body.children.findIndex(child => child.label === 'NP');
  const auxAt = body.children.findIndex((child, index) => (subject < 0 || index < subject)
    && ['MD', 'VBD', 'VBZ', 'VBP', 'VB'].includes(child.label) && (child.label === 'MD' || auxiliaryWord.test(wordKey(firstWord(child))) || ["'s", "'d", 'ca', 'wo', 'sha'].includes(wordKey(firstWord(child)))));
  const aux = body.children[auxAt];
  if (auxAt > 0) {
    front.push(...body.children.slice(0, auxAt));
    body = { ...body, children: body.children.slice(auxAt) };
  }
  let clause = clauseToTp({ label: 'S', children: body.children.filter(child => child !== aux) }, aux !== undefined);
  const subjectAt = body.children.findIndex(child => child.label === 'NP');
  const tail = body.children.slice(subjectAt + 1).filter(child => child !== aux);
  const possessive = invertedPossession({ label: 'SQ', children: body.children });
  const word = aux && firstWord(aux);
  const verbalAuxiliary = aux && word && (
    beForms.has(word) && (tail.some(child => predicateTargets.has(child.label))
      || copularClauseIndex({ label: 'VP', children: [aux, ...tail] }, 0) >= 0)
    || ['have', 'has', 'had'].includes(word) && tail.some(child => child.label === 'VP')
  );
  if (aux && subjectAt >= 0 && (possessive || verbalAuxiliary)) {
    const head = possessive ? { label: aux.label, children: [{ label: '\0head', children: [] }] } : aux;
    clause = clauseToTp({ label: 'S', children: [
      ...body.children.slice(0, subjectAt).filter(child => child !== aux), body.children[subjectAt],
      { label: 'VP', children: [head, ...tail.filter(child => !isPunctuation(child.label))] },
      ...tail.filter(child => isPunctuation(child.label)),
    ] }, possessive);
  }
  // A fronted auxiliary leaves a T position; V-origin auxiliaries also keep their lower head.
  if (aux) {
    const t = clause.children.find(child => child.label === "T'")?.children[0];
    if (t?.label === 'T') t.children = [{ label: '\0head', children: [] }];
  }
  const cBar: RawNode = { label: "C'", children: [{ label: 'C', children: aux ? [wordOf(aux)] : [{ label: '∅', children: [] }] }, clause] };
  return { label: 'CP', children: [...front.map(asXbar), cBar, ...trailing.map(asXbar)] };
}

function asXbar(node: RawNode): RawNode {
  if (isPreterminal(node)) return { label: xbarTerminal(node.label), children: node.children };
  if (isLeaf(node)) return node;
  if (node.children.length === 1 && isTraceLabel(node.children[0].label)) return { label: Object.hasOwn(xbarPhrases, node.label) ? xbarPhrases[node.label] : node.label, children: node.children };
  if (node.label === 'NP' && node.children.length === 1 && node.children[0].label === 'EX') return asXbar(node.children[0]);
  const coordination = coordinationIndex(node);
  if (coordination >= 0) return conjunctionPhrase(node, coordination);
  switch (node.label) {
    // A statement that wraps a question keeps the question's CP analysis.
    case 'S': {
      const [opening, quoted, closing] = node.children;
      if (node.children.length === 3 && opening.label === '``' && quoted.label === 'S' && closing.label === "''") {
        const body = asXbar(quoted);
        return { ...body, children: [asXbar(opening), ...body.children, asXbar(closing)] };
      }
      const content = node.children.filter(child => !isPunctuation(child.label));
      const question = content.at(-1);
      const prefix = content.slice(0, -1);
      if (question && (prefix.length === 0 && ['SQ', 'SBARQ'].includes(question.label)
        || question.label === 'SQ' && prefix.every(child => ['ADVP', 'ADJX', 'DT', 'PP'].includes(child.label)))) {
        const cp = asXbar(question);
        return { ...cp, children: node.children.flatMap(child => child === question ? cp.children : [asXbar(child)]) };
      }
      return clauseToTp(node);
    }
    case 'SQ': case 'SBARQ': return questionToCp(node);
    case 'SINV': {
      const subject = node.children.findIndex(child => child.label === 'NP');
      const auxiliary = node.children.slice(0, Math.max(0, subject)).some(child => verbal.has(child.label)
        && (child.label === 'MD' || auxiliaryWord.test(firstWord(child))));
      if (auxiliary) return questionToCp(node);
      return { label: node.label, children: node.children.map(asXbar) };
    }
    case 'SBAR': return clauseToCp(node);
    case 'NP': case 'NP-TMP': return baseNP(node);
    case 'VP': {
      // The infinitival marker heads a tense phrase, not a preposition phrase inside V'.
      if (node.children[0]?.label === 'TO' && node.children[1]?.label === 'VP') {
        const rest = node.children.slice(1);
        const body = rest.length === 1 ? rest[0] : { label: 'VP', children: rest };
        return { label: 'TP', children: [{ label: "T'", children: [{ label: 'T', children: [wordOf(node.children[0])] }, asXbar(body)] }] };
      }
      return phraseToBar(node, 'V', 'VP');
    }
    case 'PP': {
      const predicate = absolutePredicate(node);
      if (!predicate) return phraseToBar(node, 'P', 'PP');
      const [marker, subject] = node.children;
      const smallClause = { label: 'SC', children: [asXbar(subject), asXbar(predicate)] };
      return { label: 'PP', children: [{ label: "P'", children: [asXbar(marker), smallClause] }] };
    }
    case 'WHADJP':
    case 'ADJP': {
      // A participle under an adjective phrase is an adjectival passive, so it is an A, not a V.
      const adjective = node.children.length === 1 && (node.children[0].label === 'VBN' || node.children[0].label === 'VBG');
      return phraseToBar(adjective ? { label: 'ADJP', children: node.children.map(child => ({ label: 'JJ', children: child.children })) } : node, 'A', 'AP');
    }
    case 'WHADVP': case 'ADVP': return phraseToBar(node, 'Adv', 'AdvP');
    case 'WHNP': return phraseToBar(node, 'Wh', 'WhP');
    // A pied-piped wh-phrase keeps its preposition as head: PP -> P' -> P + wh-phrase.
    case 'WHPP': {
      const preposition = node.children.find(child => child.label === 'IN' || child.label === 'TO');
      const rest = node.children.filter(child => child !== preposition);
      return { label: 'PP', children: [{ label: "P'", children: [...(preposition ? [{ label: 'P', children: [wordOf(preposition)] }] : []), ...rest.map(asXbar)] }] };
    }
    default: return { label: Object.hasOwn(xbarPhrases, node.label) ? xbarPhrases[node.label] : node.label, children: node.children.map(asXbar) };
  }
}

// Resolve only the head positions introduced by this conversion, keeping existing chains intact.
function xbarMovement(input: RawNode, indicesByTrace: Set<number>) {
  const root = structuredClone(input);
  const movedHeads = new Map<string, string>();
  const indexedLabels: string[] = [];
  const scan = (node: RawNode) => {
    const mark = movementIndexMark(node.label);
    if (mark) {
      indexedLabels.push(node.label);
      if (mark.text.startsWith('_')) indexedLabels.push(withoutIndex(node.label));
    }
    node.children.forEach(scan);
  };
  scan(root);
  const pair = (head: RawNode | undefined, gap: RawNode | undefined) => {
    if (!head || !gap || gap.label !== '\0head') return;
    const candidate = labelIndex(head.label);
    const existing = candidate !== undefined && indicesByTrace.has(candidate) ? candidate : undefined;
    const coindex = existing ?? nextIndex(indexedLabels);
    head.label = withIndex(head.label, coindex, existing === undefined);
    if (existing === undefined) indexedLabels.push(head.label);
    indicesByTrace.add(coindex);
    gap.label = `t${subscript(coindex)}`;
    movedHeads.set(gap.label, withoutIndex(head.label));
  };
  const findGap = (node: RawNode): RawNode | undefined => {
    if (['TP', 'CP'].includes(node.label)) return;
    if (node.label === '\0head') return node;
    for (const child of node.children) { const found = findGap(child); if (found) return found; }
  };
  const walk = (node: RawNode) => {
    node.children.forEach(walk);
    if (node.label === 'TP') {
      for (const bar of node.children.filter(child => child.label === "T'")) {
        const head = bar.children.find(child => child.label === 'T')?.children[0];
        const vp = bar.children.find(child => child.label === 'VP' || child.label === 'ConjP');
        if (head && head.label !== '\0head' && vp) pair(head, findGap(vp));
      }
    }
    if (node.label === 'CP') {
      const bar = node.children.find(child => child.label === "C'");
      const head = bar?.children.find(child => child.label === 'C')?.children[0];
      const tp = bar?.children.find(child => child.label === 'TP');
      const gap = tp?.children.find(child => child.label === "T'")?.children.find(child => child.label === 'T')?.children[0];
      pair(head, gap);
      const vp = tp?.children.find(child => child.label === "T'")?.children.find(child => child.label === 'VP' || child.label === 'ConjP');
      if (head && vp) pair(head, findGap(vp));
    }
  };
  walk(root);
  return { root, movedHeads, indicesByTrace };
}

function traceIndicesIn(root: RawNode): Set<number> {
  const indices = new Set<number>();
  const walk = (node: RawNode) => {
    if (isLeaf(node) && isTraceLabel(node.label)) indices.add(labelIndex(node.label)!);
    if (!isPreterminal(node)) node.children.forEach(walk);
  };
  walk(root);
  return indices;
}

function withoutTracedIndex(label: string, indices: ReadonlySet<number>) {
  const index = labelIndex(label);
  return index !== undefined && indices.has(index) ? withoutIndex(label) : label;
}

// Bare Merge keeps the same functional heads as X-bar, without bar-level labels or unary shells.
const bareHeads: Record<string, string[]> = {
  TP: ["T'", 'T'], "T'": ['T'], CP: ["C'", 'C'], "C'": ['C'],
  VP: ["V'", 'V', 'VP'], "V'": ['V', "V'"], NP: ["N'", 'N', 'NP'], "N'": ['N', "N'"],
  PP: ["P'", 'P'], "P'": ['P', "P'"], AP: ["A'", 'A'], "A'": ['A', "A'"],
  AdvP: ["Adv'", 'Adv'], "Adv'": ['Adv', "Adv'"], WhP: ["Wh'", 'Wh'], "Wh'": ['Wh', "Wh'"],
  ConjP: ["Conj'", 'Conj'], "Conj'": ['Conj'], DP: ["D'", 'D'], "D'": ['D'],
};
function asBare(node: RawNode, movedHeads: ReadonlyMap<string, string>, indicesByTrace: ReadonlySet<number>): RawNode {
  if (isLeaf(node)) return node;
  if (node.label === 'T' && node.children.length === 1 && ['past', 'pres', 'inf', 'modal'].includes(node.children[0].label)) return { label: `T[${node.children[0].label}]`, children: [] };
  if (node.label === 'C' && node.children.length === 1 && node.children[0].label === '∅') return { label: 'C[∅]', children: [] };
  const preferred = Object.hasOwn(bareHeads, node.label) ? bareHeads[node.label] : [];
  const head = preferred.map(label => node.children.findIndex(child => child.label === label)).find(index => index >= 0) ?? headIndex(node);
  const parts = node.children.map(child => asBare(child, movedHeads, indicesByTrace));
  let projection = parts[head];
  // Projection labels carry the head's identity, not another occurrence of its movement index.
  const label = movedHeads.get(projection.label) ?? (isLeaf(projection) ? withoutTracedIndex(projection.label, indicesByTrace) : projection.label);
  for (const part of parts.slice(head + 1)) projection = { label, children: [projection, part] };
  for (const part of parts.slice(0, head).reverse()) projection = { label, children: [part, projection] };
  return projection;
}

// TAG elementary trees and foot nodes require an elementary grammar.

// Keep lexical leaves and collapse unary chains after removing punctuation and tags.
const concreteNoise = new Set(['.', ',', ':', ';', '!', '?', '``', "''", '-LRB-', '-RRB-']);
function asAst(node: RawNode): RawNode {
  if (isPreterminal(node)) return node.children[0];
  if (isLeaf(node)) return node;
  const mapped = node.children.map(asAst);
  const kept = node.children.flatMap((child, index) => concreteNoise.has(child.label) ? [] : [mapped[index]]);
  let current: RawNode = { label: node.label, children: kept.length ? kept : mapped };
  while (current.children.length === 1 && current.children[0].children.length && phrases.has(current.label) && phrases.has(current.children[0].label)) current = current.children[0];
  return current;
}

// Derive a parent category only when its child categories combine.
type Category = { kind: 'atom'; name: string } | { kind: 'apply'; result: Category; argument: Category; direction: '/' | '\\' };

const atom = (name: string): Category => ({ kind: 'atom', name });
// Only the coordinator's category uses variables; every other atom must match itself.
const typeVariables = new Set(['X', 'Y']);

function parseCategory(text: string): Category | undefined {
  let index = 0;
  function skip() { while (/\s/u.test(text[index] ?? '')) index++; }
  function part(): Category | undefined {
    skip();
    if (text[index] === '(') {
      index++;
      const inner = expression();
      skip();
      if (!inner || text[index] !== ')') return undefined;
      index++;
      return inner;
    }
    const match = /^[A-Za-z0-9$_.]+/u.exec(text.slice(index));
    if (!match) return undefined;
    index += match[0].length;
    return atom(match[0]);
  }
  function expression(): Category | undefined {
    let left = part();
    if (!left) return undefined;
    skip();
    while (text[index] === '/' || text[index] === '\\') {
      const direction = text[index++] as '/' | '\\';
      const right = part();
      if (!right) return undefined;
      left = { kind: 'apply', result: left, argument: right, direction };
      skip();
    }
    return left;
  }
  const parsed = expression();
  skip();
  return parsed && index === text.length ? parsed : undefined;
}

function printCategory(category: Category): string {
  if (category.kind === 'atom') return category.name;
  const left = category.result.kind === 'apply' ? `(${printCategory(category.result)})` : printCategory(category.result);
  const right = category.argument.kind === 'apply' ? `(${printCategory(category.argument)})` : printCategory(category.argument);
  return `${left}${category.direction}${right}`;
}

function substitute(category: Category, name: string, value: Category): Category {
  if (category.kind === 'atom') return category.name === name ? value : category;
  return { kind: 'apply', result: substitute(category.result, name, value), argument: substitute(category.argument, name, value), direction: category.direction };
}

function substituteAll(category: Category, bindings: Map<string, Category>): Category {
  let current = category;
  for (const [name, value] of bindings) current = substitute(current, name, value);
  return current;
}

// A concrete atom matches itself; X and Y are variables, as in the coordinator's (X\X)/X.
function unify(pattern: Category, value: Category, bindings: Map<string, Category>): boolean {
  if (pattern.kind === 'atom') {
    if (!typeVariables.has(pattern.name)) return value.kind === 'atom' && value.name === pattern.name;
    const bound = bindings.get(pattern.name);
    if (bound) return printCategory(bound) === printCategory(value);
    bindings.set(pattern.name, value);
    return true;
  }
  if (value.kind !== 'apply' || value.direction !== pattern.direction) return false;
  return unify(pattern.result, value.result, bindings) && unify(pattern.argument, value.argument, bindings);
}

function applyCategory(left: Category, right: Category): Category | undefined {
  if (left.kind === 'apply' && left.direction === '/') {
    const bindings = new Map<string, Category>();
    if (unify(left.argument, right, bindings)) return substituteAll(left.result, bindings);
  }
  if (right.kind === 'apply' && right.direction === '\\') {
    const bindings = new Map<string, Category>();
    if (unify(right.argument, left, bindings)) return substituteAll(right.result, bindings);
  }
  return undefined;
}

// Composition preserves an unsatisfied argument. The backward case is crossed.
function composeCategory(left: Category, right: Category, backward = false): Category | undefined {
  if (left.kind !== 'apply' || left.direction !== '/' || right.kind !== 'apply' || right.direction !== (backward ? '\\' : '/')) return;
  const outer = backward ? right : left;
  const inner = backward ? left : right;
  const bindings = new Map<string, Category>();
  if (!unify(outer.argument, inner.result, bindings)) return;
  return { kind: 'apply', result: substituteAll(outer.result, bindings), argument: substituteAll(inner.argument, bindings), direction: '/' };
}

const category = (text: string) => parseCategory(text) ?? atom(text);

const determiners = new Set(['DT', 'PDT', 'PRP$', 'CD']);
const prenominal = new Set(['JJ', 'JJR', 'JJS', 'ADJP', 'NN', 'NNS', 'NNP', 'NNPS', 'VBG', 'VBN']);
const quotedImperative = '\0quotedImperative';

// Assign lexical categories from both the tag and its syntactic slot.
function tagCategory(tag: string, parent: RawNode, before: boolean, use: string | undefined, index?: number): Category {
  if (isPunctuation(tag)) return category(['``', '-LRB-', '(', '“'].includes(tag) || before ? 'X/X' : 'X\\X');
  if (tag === 'VBG' && parent.label === 'PP') tag = 'IN';
  // A noun is nominal (N) once prenominal material precedes it; otherwise it is a whole NP.
  const hasPremodifier = parent.children.some((child, position) => position < (index ?? 0) && (determiners.has(child.label) || prenominal.has(child.label) || child.label === 'NP'));
  switch (tag) {
    case 'DT':
      if (parent.label === 'NP' && parent.children.length === 1
        && (/^(?:this|that|these|those)$/u.test(firstWord(parent.children[0])) || fusedDeterminerHeads.has(firstWord(parent.children[0])))) return category('NP');
      return category('NP/N');
    case 'CD': return category(parent.label === 'NP' && parent.children.length === 1 ? 'NP' : 'NP/N');
    case 'PDT': return category(parent.label === 'NP' && parent.children.length === 1 && fusedDeterminerHeads.has(firstWord(parent.children[0])) ? 'NP' : 'NP/N');
    case 'PRP$': return category('NP/N');
    case 'POS': return category('(NP/N)\\NP');
    case 'JJ': case 'JJR': case 'JJS': {
      const predicative = parent.label === 'ADJP' && use !== 'NP';
      if (predicative && index !== undefined && firstWord(parent.children[index]) === 'worth'
        && parent.children[index + 1]?.label === 'NP') return category('(S\\NP)/NP');
      return category(predicative ? 'S\\NP' : 'N/N');
    }
    case 'NN': case 'NNS': case 'NNP': case 'NNPS': return category(hasPremodifier || parent.label === 'NOM' ? 'N' : 'NP');
    case 'PRP': case 'EX': return category('NP');
    case 'CC': return category('(X\\X)/X');
    case 'WP': case 'WDT':
      // A wh-phrase inside a pied-piped PP is a plain NP ("with whom", "to what extent").
      if (parent.label === 'WHNP' && use === 'WHPP') return category(parent.children.length > 1 && tag === 'WDT' ? 'NP/N' : 'NP');
      // A preposition takes a WH object as NP, including in nominal modifiers.
      if (parent.label === 'PP') return category('NP');
      // Standing alone it is the relative pronoun, a nominal modifier: (NP\NP)/(S\NP).
      return category('(NP\\NP)/(S\\NP)');
    case 'WRB': return category('(S\\NP)\\(S\\NP)');
    case 'MD': return category('(S\\NP)/(S\\NP)');
    case 'TO': return category(parent.label === 'WHPP' ? '((S\\NP)\\(S\\NP))/NP' : '(S\\NP)/(S\\NP)');
    case 'RB': case 'RBR': case 'RBS':
      if (parent.label === 'ADJP') return category(use === 'NP' ? '(N/N)/(N/N)' : '(S\\NP)/(S\\NP)');
      return category(before ? '(S\\NP)/(S\\NP)' : '(S\\NP)\\(S\\NP)');
    case 'RP': return category('(S\\NP)\\(S\\NP)');
    case 'IN':
      // A pied-piped PP modifies the noun in a relative, and the predicate elsewhere.
      if (parent.label === 'WHPP') return category(use === 'NP' ? '(NP\\NP)/NP' : '((S\\NP)\\(S\\NP))/NP');
      if (parent.label === 'SBAR') return category('S/S');
      if (parent.label === 'PP' && use !== undefined && ['NP', 'WHNP'].includes(use)) return category('(NP\\NP)/NP');
      if (use === 'NP') return category('(NP\\NP)/NP');
      if (use === 'VP') return category(before && parent.label === 'PP' ? '((S\\NP)/(S\\NP))/NP' : '((S\\NP)\\(S\\NP))/NP');
      return category('PP/NP');
    case 'VB': case 'VBD': case 'VBG': case 'VBN': case 'VBP': case 'VBZ':
      return index === undefined ? category('S\\NP') : verbCategory(parent, index);
    default: return parseCategory(tag) ?? atom(tag);
  }
}

// A verb takes the first complement it is followed by; an auxiliary or modal takes the predicate.
function verbCategory(parent: RawNode, index: number, result = category('S\\NP'), subjectClause?: RawNode, passivePreposition?: RawNode): Category {
  for (const child of parent.children.slice(index + 1).reverse()) {
    const argument = child === subjectClause ? category('S\\NP') : child === passivePreposition ? category('PP/NP') : child.label === 'PP' && child.children.some(part => isTraceLabel(part.label)) ? category('PP') : child.label === 'NP' || isTraceLabel(child.label) ? category('NP')
      : ['ADJP', 'VP', quotedImperative].includes(child.label) ? category('S\\NP')
      : ['S', 'SBAR'].includes(child.label) ? category('S') : undefined;
    if (argument) result = { kind: 'apply', result, argument, direction: '/' };
  }
  return result;
}

function phraseCategory(node: RawNode, use: string | undefined, before: boolean): Category {
  switch (node.label) {
    case 'NP': case 'NOM': case 'PRP': return category('NP');
    // A question is still a clause in CCG.
    case 'S': case 'SQ': case 'SBARQ': return category('S');
    case 'WHPP': return category('(S\\NP)\\(S\\NP)');
    case 'VP': case quotedImperative: return category('S\\NP');
    case 'PP': return category(use === 'NP' ? 'NP\\NP' : use === 'VP' ? '(S\\NP)\\(S\\NP)' : 'PP');
    case 'ADJP': return category(use === 'NP' ? 'N/N' : 'S\\NP');
    case 'ADVP': return category(before ? '(S\\NP)/(S\\NP)' : '(S\\NP)\\(S\\NP)');
    case 'SBAR': return category(node.children.some(child => ['WHNP', 'WHADVP', 'WDT'].includes(child.label)) || use === 'NP' ? 'NP\\NP' : 'S');
    case 'WHNP': return category('(NP\\NP)/(S\\NP)');
    default: return atom(node.label);
  }
}

type Derived = { node: RawNode; category?: Category; postposedAside?: true };

function bareNominalArgument(part: Derived): Derived {
  if (part.category?.kind !== 'atom' || part.category.name !== 'N') return part;
  return { node: { label: 'NP', children: [part.node] }, category: category('NP') };
}

const isCcgTerminal = (node: RawNode) => isPreterminal(node) || node.children.length === 1 && isLeaf(node.children[0]) && (/[/\\]/u.test(node.label) || ['Deg', 'PR'].includes(node.label) || isPunctuation(node.label));
const zeroObjectRelative = '\0zeroObjectRelative';

function ccgClockHour(node: RawNode): RawNode | undefined {
  if (node.label === 'CD' && isPreterminal(node)) return lexicalLabel(node.children[0].label, 'NP');
  if (node.label !== 'QP') return undefined;
  const [modifier, inner] = node.children;
  if (node.children.length === 1) return ccgClockHour(modifier);
  if (node.children.length !== 2 || !isPreterminal(modifier)) return undefined;
  const hour = ccgClockHour(inner);
  return hour && { label: 'NP', children: [lexicalLabel(modifier.children[0].label, 'NP/NP'), hour] };
}

// An unresolved application retains its children, never a fabricated parent category.
function deriveCcg(node: RawNode, use?: string, before = false, insideAside = false): Derived {
  if (node.label === zeroObjectRelative) {
    const clause = deriveCcg({ label: 'S', children: node.children });
    // CCGbank licenses a silent object relative as a nominal modifier.
    if (clause.category && printCategory(clause.category) === 'S/NP') {
      return { node: { label: 'NP\\NP', children: [clause.node] }, category: category('NP\\NP') };
    }
    return { node: { label: '?', children: [clause.node] } };
  }
  if (isCcgTerminal(node)) {
    const lexical = tagCategory(node.label, node, true, use);
    return { node: lexicalLabel(node.children[0].label, printCategory(lexical)), category: lexical };
  }
  if (isLeaf(node)) {
    const parsed = parseCategory(node.label) ?? atom(node.label);
    return { node, category: parsed };
  }
  if (clockExpression(node)) {
    const hour = ccgClockHour(node.children[0]);
    if (hour) {
      const result = node.label === 'QP' || use === 'PP' ? category('NP') : phraseCategory(node, use, before);
      const clock: Category = { kind: 'apply', result, argument: category('NP'), direction: '\\' };
      return { node: { label: printCategory(result), children: [hour, lexicalLabel(node.children[1].children[0].label, printCategory(clock))] }, category: result };
    }
  }
  const head = contentHeadIndex(node);
  // A projection keeps the use its parent chose; other phrases start their own.
  // A relative clause keeps its nominal use so a pied-piped phrase inside it stays nominal.
  const inherited = node.label === 'SBAR' && use === 'NP'
    ? 'NP'
    : ['PP', 'ADJP', 'WHPP', 'WHNP'].includes(node.label) ? use : node.label;
  // The direction of an aside follows the predicate outside its commas.
  const aside = use === 'VP' ? commaDelimitedAdjunct(node) : undefined;
  const [first, second] = node.children;
  const degree = node.children.length === 2 && first.label === 'RB' && isPreterminal(first)
    && degreeAdverbs.includes(firstWord(first)) && second.label === 'ADVP';
  // A degree word takes the following adverb's type, whose direction comes from the host predicate.
  const adverb = node.label === 'ADVP' && (insideAside || degree) ? phraseCategory(node, use, before) : undefined;
  const asBody = insideAside ? asAsideBody(node) : undefined;
  const exceptive = use === 'S' && before && node.label === 'ADJX' && node.children[0] && isExceptivePhrase(node.children[0])
    ? node.children[0] : undefined;
  // A comma at the edge of the clause delimits an S modifier, not a VP modifier.
  const edge = use === 'S' && node.children.length === 2
    ? node.label === 'ADJX' && before && node.children[1].label === ',' ? node.children[0]
      : node.label === 'PRN' && !before && node.children[0].label === ',' ? node.children[1] : undefined
    : undefined;
  const edgeAdverb = edge && (edge.label === 'ADVP' && edge.children.length === 1 ? edge.children[0] : edge);
  const edgeModifier = edgeAdverb?.label === 'RB' && discourseAdverb.test(edgeAdverb.children[0]?.label ?? '')
    ? category(before ? 'S/S' : 'S\\S') : undefined;
  const nominalList = isNominalList(node);
  const items: Derived[] = node.children.map((child, index) => {
    // A wh-phrase inside a pied-piped preposition is an object, not a clause modifier.
    const childUse = (node.label === 'WHPP' || node.label === 'PP') && child.label === 'WHNP' ? 'WHPP'
      : node.label === 'PP' && isClockAdverbial(child) ? 'PP' : inherited;
    if (child === edge && edgeModifier) {
      return { node: lexicalLabel(edgeAdverb!.children[0].label, printCategory(edgeModifier)), category: edgeModifier };
    }
    if (nominalList && child.label === ',') return { node: lexicalLabel(',', '(NP\\NP)/NP'), category: category('(NP\\NP)/NP') };
    if (child === exceptive) return deriveCcg(child, 'S', true, true);
    if (child === aside) return deriveCcg(child, 'VP', before, true);
    if (adverb && index === head && child.label === 'ADVP') return deriveCcg(child, 'VP', before, insideAside);
    if (node.label === 'VP' && index === head + 1 && verbal.has(node.children[head]?.label)
      && child.label === 'PRT' && child.children.length === 1 && child.children[0].label === 'RP'
      && node.children[index + 1]?.label === 'NP') {
      // A particle in this order modifies the still unsaturated verb before its object combines.
      const verb = verbCategory(node, head);
      const lexical: Category = { kind: 'apply', result: verb, argument: verb, direction: '\\' };
      return { node: lexicalLabel(firstWord(child), printCategory(lexical)), category: lexical };
    }
    if (!isCcgTerminal(child)) return deriveCcg(child, childUse, index < head);
    const preposition = insideAside && node.label === 'PP' && child.label === 'IN' && index === head;
    // An as-clause takes its finite clause or reduced predicate and modifies the host VP.
    const lexical: Category = insideAside && use === 'S' && index === 0 && isExceptivePhrase(node)
      ? category('(S/S)/PP')
      : asBody && index === 0
      ? { kind: 'apply', result: category(before ? '(S\\NP)/(S\\NP)' : '(S\\NP)\\(S\\NP)'),
        argument: category(asBody.label === 'S' ? 'S' : 'S\\NP'), direction: '/' }
      : adverb && /^RB[RS]?$/u.test(child.label)
      ? index === head ? adverb : { kind: 'apply', result: adverb, argument: adverb, direction: index < head ? '/' : '\\' }
      : tagCategory(child.label, node, preposition ? before : index < head, inherited, index);
    return { node: lexicalLabel(child.children[0].label, printCategory(lexical)), category: lexical };
  });
  if (items.length === 1) {
    // An adverb phrase is syncretic with its adverb, so the adverb inherits the phrase's position.
    if (node.label === 'ADVP' && isPreterminal(node.children[0])) {
      const lexical = phraseCategory(node, use, before);
      return { node: lexicalLabel(node.children[0].children[0].label, printCategory(lexical)), category: lexical };
    }
  }
  const working = [...items];
  while (working.length > 1) {
    let merged = false;
    for (const composition of [false, true]) {
      for (let index = 0; index + 1 < working.length; index++) {
        const left = working[index].category, right = working[index + 1].category;
        let result = left && right ? composition ? composeCategory(left, right, working[index + 1].postposedAside) : applyCategory(left, right) : undefined;
        let leftNode = working[index].node;
        if (!composition && !result && node.label === 'NP' && index === 0 && right && printCategory(right) === 'NP\\NP') {
          const nominal = bareNominalArgument(working[index]);
          if (nominal !== working[index]) {
            result = applyCategory(nominal.category!, right);
            leftNode = nominal.node;
          }
        }
        if (composition && !result && left?.kind === 'atom' && left.name === 'NP' && right) {
          const raised = category('S/(S\\NP)');
          result = composeCategory(raised, right);
          if (result) leftNode = { label: printCategory(raised), children: [leftNode] };
        }
        if (!result) continue;
        working.splice(index, 2, { node: { label: printCategory(result), children: [leftNode, working[index + 1].node] }, category: result });
        merged = true;
        break;
      }
      if (merged) break;
    }
    if (merged) continue;
    const left = working.shift()!, right = working.shift()!;
    working.unshift({ node: { label: '?', children: [left.node, right.node] } });
  }
  if (node.label === 'NP') return bareNominalArgument(working[0]);
  return aside && !before ? { ...working[0], postposedAside: true } : working[0];
}

// CCG represents extraction through categories, not constituency movement traces.
function withoutMovement(node: RawNode, indicesByTrace: ReadonlySet<number> = traceIndicesIn(node)): RawNode | undefined {
  if (isLeaf(node) && (isTraceLabel(node.label) || /^∅(?:@[^@\s]+)?$/u.test(node.label))) return;
  if (isLeaf(node)) return { label: withoutTracedIndex(node.label, indicesByTrace), children: [] };
  if (isCcgTerminal(node)) return { label: node.label, children: [{ label: withoutTracedIndex(node.children[0].label, indicesByTrace), children: [] }] };
  const children = node.children.flatMap(child => {
    const overt = withoutMovement(child, indicesByTrace);
    return overt ? [overt] : [];
  });
  return children.length ? { label: node.label, children } : undefined;
}

function isQuotedClause(node: RawNode | undefined) {
  return node && ['S', 'SBARQ', quotedImperative].includes(node.label)
    && node.children[0]?.label === '``' && node.children.at(-1)?.label === "''";
}

export function isQuotedWhQuestion(node: RawNode) {
  while (node.label === 'S') {
    const clauses = node.children.filter(part => !isPunctuation(part.label));
    if (clauses.length !== 1) return false;
    node = clauses[0];
  }
  return node.label === 'SBARQ' && node.children.some(part => /^WH/u.test(part.label)
    || part.label === 'PP' && part.children.some(child => child.label === 'WHNP'));
}

function isDirectReportingObject(argument: RawNode, verb: RawNode) {
  const word = firstWord(verb);
  return argument.label === 'NP' && (takesRecipientClause(word) || /^(?:quote[ds]?|quoting)$/u.test(word)
    || argument.children.length === 1 && /^(?:it|this|that)$/u.test(firstWord(argument)));
}

export function quotedReportingArguments(root: RawNode) {
  const [speech, first, second] = root.children;
  if (root.label === 'S' && speech?.label === 'NP' && first?.label === 'VP') {
    const quote = first.children.at(-1);
    if (quote && isQuotedClause(quote) && reportingPredicate(first)) return { speech: quote, subject: speech, object: undefined };
  }
  if (!['S', 'SINV'].includes(root.label) || !isQuotedClause(speech)) return;
  const inverted = root.label === 'SINV';
  const question = !inverted ? invertedReportingQuestion(first) : undefined;
  const subject = question?.subject ?? (inverted ? second : first);
  if (subject?.label !== 'NP') return;
  const report = reportingPredicate(question?.predicate ?? (inverted ? first : second));
  if (!report) return;
  const [verb, complement, ...rest] = report.layers.at(-1)!.phrase.children.filter(part => part.label !== 'ADVP');
  const object = verb === report.verb && complement && !rest.length && isDirectReportingObject(complement, verb) ? complement : undefined;
  return { speech, subject, object };
}

export function presentReportingAside(root: RawNode) {
  const [, first, second] = root.children;
  const inverted = root.label === 'SINV';
  const subject = inverted ? second : first;
  const predicate = inverted ? first : second;
  if (subject?.label !== 'NP' || predicate?.label !== 'VP') return;
  const typed = structuredClone(predicate);
  if (!typeReportingPredicate(typed, inverted ? 'S/NP' : 'S\\NP', subject)) return;
  return presentTree({ label: 'S', children: inverted ? [typed, subject] : [subject, typed] }, 'ccg');
}

function hasCommandPredicate(node: RawNode): boolean {
  if (node.children.some(child => child.label === '.' && firstWord(child).includes('?'))) return false;
  const parts = node.children.filter(child => !isPunctuation(child.label));
  if (parts.length === 1 && parts[0].label === 'S') return hasCommandPredicate(parts[0]);
  return parts.slice(0, -1).every(part => part.label === 'ADVP') && isImperativeVerbPhrase(parts.at(-1));
}

function typeCommandParticle(quote: RawNode) {
  let predicate = quote.children.find(part => part.label === 'S' || part.label === 'VP');
  while (predicate?.children.some(part => part.label === 'VP')) predicate = predicate.children.find(part => part.label === 'VP');
  if (predicate?.label !== 'VP') return;
  const verb = predicate.children.findIndex(part => part.label === 'VB');
  const particle = predicate.children[verb + 1];
  if (verb < 0 || particle?.label !== 'PRT' || particle.children[0]?.label !== 'RP') return;
  const [token, nested] = particle.children;
  if (nested ? nested.label !== 'NP' || particle.children.length !== 2 : predicate.children[verb + 2]?.label !== 'NP') return;
  // A pre-object particle is consumed before the verb takes its object.
  predicate.children.splice(verb + 1, 1, { label: 'PR', children: token.children }, ...(nested ? [nested] : []));
  predicate.children[verb].label = '(' + printCategory(verbCategory(predicate, verb)) + ')/PR';
}

function quoteAttachment(speech: RawNode) {
  // A command keeps its bare VP type and needs no inserted subject.
  return speech.label === quotedImperative ? 'S\\(S\\NP)' : 'S\\S';
}

function typeReportingPredicate(predicate: RawNode, frame: string, subject: RawNode) {
  const report = reportingPredicate(predicate);
  if (!report) return false;
  const categories = new Map<RawNode, string>();
  const subjectIndex = labelIndex(lexicalHead(subject));
  for (const { phrase, head } of report.layers) {
    // Only the gap bound by the passive subject is already saturated.
    const passiveGap = head.label === 'VBN' && subjectIndex !== undefined
      ? phrase.children.find(part => isTraceLabel(part.label) && labelIndex(part.label) === subjectIndex) : undefined;
    const content = phrase.children.filter(child => child.label !== 'ADVP' && child !== passiveGap);
    const [first, second] = content;
    let argument: RawNode | undefined;
    let lexical = frame;
    if (head === report.verb) {
      if (first !== head || content.length > 2) return false;
      argument = second;
      if (argument) {
        if (isDirectReportingObject(argument, head)) lexical = '(' + frame + ')/NP';
        else if (argument.label === 'PP' && argument.children.length === 2 && argument.children[1].label === 'NP'
          && isPreterminal(argument.children[0]) && wordKey(firstWord(argument.children[0])) === 'to') {
          lexical = '(' + frame + ')/PP';
          categories.set(argument.children[0], 'PP/NP');
        } else if (passiveGap && firstWord(head) === 'quoted' && argument.label === 'PP' && argument.children.length === 2
          && argument.children[0].label === 'IN' && firstWord(argument.children[0]) === 'as' && argument.children[1].label === 'VP') {
          lexical = '(' + frame + ')/PP';
          categories.set(argument.children[0], 'PP/(S\\NP)');
        } else return false;
      }
      categories.set(head, lexical);
    } else if (first !== head || content.length !== 1) {
      if (!first || !verbal.has(first.label) || second !== head || content.length !== 2) return false;
      categories.set(first, '(' + frame + ')/(' + frame + ')');
    }
    for (const modifier of phrase.children.filter(child => child.label === 'ADVP')) {
      const [adverb] = modifier.children;
      if (modifier.children.length !== 1 || !/^RB[RS]?$/u.test(adverb.label)) return false;
      const at = phrase.children.indexOf(modifier);
      const slash = at < phrase.children.indexOf(head) ? '/' : '\\';
      const target = argument && at < phrase.children.indexOf(argument) ? lexical : frame;
      categories.set(adverb, '(' + target + ')' + slash + '(' + target + ')');
    }
  }
  for (const [word, label] of categories) word.label = label;
  return true;
}

function typeWhOperator(wh: RawNode, pied: boolean, operator: Category) {
  const lexical = wh.children.find(child => (pied ? ['IN', 'TO'] : ['WP', 'WP$', 'WDT']).includes(child.label));
  if (!lexical) return;
  for (const nominal of wh.children.filter(child => child !== lexical).reverse()) {
    const overt = withoutMovement(nominal);
    const argument = overt && deriveCcg(overt, pied ? 'WHPP' : undefined).category;
    if (argument) operator = { kind: 'apply', result: operator, argument, direction: '/' };
  }
  lexical.label = printCategory(operator);
}

function typeCopularWh(wh: RawNode, clause: RawNode | undefined) {
  if (clause?.label !== 'SQ' || clause.children.length !== 2) return;
  const [copula, nominal] = clause.children;
  const word = wordKey(firstWord(copula));
  if (!isCcgTerminal(copula) || !(beForms.has(word) || word === "'s") || nominal.label !== 'NP') return;
  const [bare] = nominal.children;
  if (nominal.children.length === 1 && bare.label === 'NN') {
    const readings = new Map(fallbackPos(wordKey(firstWord(bare))));
    if ((readings.get('adjective') ?? 0) > (readings.get('noun') ?? 0) + (readings.get('verb') ?? 0)) {
      // A bare predicative adjective leaves the subject slot open ("What was wrong?").
      typeWhOperator(wh, false, category('S/(S\\NP)'));
      copula.label = '(S\\NP)/(S\\NP)';
      nominal.label = 'ADJP';
      bare.label = 'S\\NP';
      return;
    }
  }
  // The overt nominal saturates one position; the fronted WH phrase fills the other.
  typeWhOperator(wh, false, category('S/(S/NP)'));
  copula.label = '(S/NP)/NP';
}

// Read licensed wh gaps before removing empty categories from the lexical frontier.
function ccgExtraction(input: RawNode): RawNode {
  const root = structuredClone(input);
  const gapParent = (node: RawNode, index: number): RawNode | undefined => {
    if (node.children.some(child => isTraceLabel(child.label) && labelIndex(child.label) === index)) return node;
    for (const child of node.children) { const found = gapParent(child, index); if (found) return found; }
  };
  const selector = (part: RawNode, target: RawNode): RawNode | undefined => {
    if (part.label === 'VP' && part.children.includes(target)) return part;
    for (const child of part.children) { const found = selector(child, target); if (found) return found; }
  };
  const walk = (node: RawNode, parent?: RawNode) => {
    node.children.forEach(child => walk(child, node));
    if (node.label === 'S' && isQuotedClause(node) && hasCommandPredicate(node)) {
      node.label = quotedImperative;
      typeCommandParticle(node);
    }
    const [speech, first, second] = node.children;
    if (['S', 'SINV'].includes(node.label) && isQuotedClause(speech)) {
      const inverted = node.label === 'SINV';
      const subject = inverted ? second : first, predicate = inverted ? first : second;
      const frame = '(' + quoteAttachment(speech) + ')' + (inverted ? '/' : '\\') + 'NP';
      if (subject?.label === 'NP' && predicate?.label === 'VP'
        && typeReportingPredicate(predicate, frame, subject)) node.label = 'S';
    }
    if (node.label === 'VP') {
      // An aside between a verb and its object modifies the predicate.
      const object = node.children.findIndex((child, index) => index > 0 && child.label === 'NP'
        && child.children.length > 1 && commaDelimitedAdjunct(child.children[0]));
      if (object > 0 && node.children.slice(0, object).some(child => verbal.has(child.label))) {
        const [aside] = node.children[object].children.splice(0, 1);
        node.children.splice(object, 0, aside);
      }
    }
    if (node.label === 'VP' && parent?.label === 'VP' && parent.children.some(child => verbal.has(child.label) && beForms.has(wordKey(firstWord(child))))) {
      const predicate = node.children.findIndex(child => child.label === 'VBN');
      const stranded = node.children.find(child => child.label === 'PP' && child.children.some(part => isTraceLabel(part.label)));
      const preposition = stranded?.children.find(child => ['IN', 'TO'].includes(child.label));
      if (predicate >= 0 && preposition) {
        // CCGbank passes the passive PP's missing NP to the participle as PP/NP.
        node.children[predicate].label = printCategory(verbCategory(node, predicate, category('S\\NP'), undefined, stranded));
        preposition.label = 'PP/NP';
      }
    }
    if (node.label === 'S') {
      // After a completed clause, an exemplifying supplement can modify the whole clause.
      const supplement = node.children.find((child, index) => child.label === 'S' && child.children.length === 1
        && node.children[index - 1]?.label === ',' && node.children.slice(0, index - 1).some(isFiniteVerbPhrase));
      const [marker, argument] = supplement?.children[0]?.children ?? [];
      if (supplement?.children[0].label === 'VP' && marker?.label === 'VBG'
        && wordKey(firstWord(marker)) === 'including' && argument?.label === 'NP' && supplement.children[0].children.length === 2) {
        marker.label = '(S\\S)/NP';
      }
      const clauses = node.children.filter(child => !isPunctuation(child.label));
      const markers = clauses.map(clause => clause.label === 'S' && clause.children.length === 2 && clause.children[1].label === 'S' ? clause.children[0] : undefined);
      const degrees = markers.map(marker => marker?.label === 'CMP' && marker.children.length === 2 && marker.children[0].label === 'DT' && wordKey(firstWord(marker)) === 'the' && marker.children[1].children.length === 1 ? marker.children[1].children[0] : undefined);
      // Paired constructional types keep either half from deriving a sentence on its own.
      if (clauses.length === 2 && degrees.every(degree => degree && isPreterminal(degree) && (['JJR', 'RBR'].includes(degree.label) || ['more', 'less', 'fewer'].includes(wordKey(firstWord(degree)))))) {
        markers.forEach((marker, index) => { marker!.children[0].label = index === 0 ? '((S/Corr)/S)/Deg' : '(Corr/S)/Deg'; degrees[index]!.label = 'Deg'; });
      }
    }
    if (['SBAR', 'SBARQ'].includes(node.label)) {
      const wh = node.children.find(child => child.label === 'WHNP' || child.label === 'WHPP' || child.label === 'WHADVP' || child.label === 'PP' && child.children.some(item => item.label === 'WHNP'));
      const pied = wh !== undefined && ['PP', 'WHPP'].includes(wh.label);
      const nominal = pied ? wh.children.find(child => child.label === 'WHNP') : wh;
      const relative = node.label === 'SBAR' && parent !== undefined && ['NP', 'NOM'].includes(parent.label);
      const prior = !wh && relative ? parent.children.slice(0, parent.children.indexOf(node)) : [];
      const antecedent = prior.length ? lexicalHead({ label: 'NP', children: prior }) : undefined;
      const index = labelIndex(nominal ? firstWord(nominal) : antecedent ?? '');
      const gap = index === undefined ? undefined : gapParent(node, index);
      if (!gap && node.label === 'SBARQ' && wh?.label === 'WHNP') {
        typeCopularWh(wh, node.children.find(child => child.label === 'SQ'));
      }
      const zeroObject = !wh && (gap?.label === 'VP' || gap?.label === 'PP');
      if (zeroObject) node.label = zeroObjectRelative;
      // Locative/temporal wh adverbs bind a PP argument in the CCG representation.
      if (wh?.label === 'WHADVP' && ['where', 'when'].includes(withoutIndex(firstWord(wh)).toLocaleLowerCase('en')) && gap?.label === 'ADVP') gap.label = 'PP';
      // An extracted adjunct can scope over a complete clause without adding verb valency.
      if (wh?.label === 'WHADVP' && gap?.label === 'ADVP') {
        const adverb = wh.children.find(child => child.label === 'WRB');
        if (adverb) {
          let operator = category(relative ? '(NP\\NP)/S' : 'S/S');
          for (const modifier of wh.children.filter(child => child !== adverb).reverse()) {
            const overt = withoutMovement(modifier);
            const argument = overt && deriveCcg(overt, 'WHADVP', false).category;
            if (argument) operator = { kind: 'apply', result: operator, argument, direction: '/' };
          }
          adverb.label = printCategory(operator);
        }
      }
      if (wh?.label === 'WHADVP' && gap?.label === 'ADJP') {
        const degree = wh.children.find(child => child.label === 'WRB');
        if (degree) degree.label = wh.children.some(child => child.label === 'ADJP') ? '(S/(S/(S\\NP)))/(S\\NP)' : 'S/(S/(S\\NP))';
        const predicate = selector(node, gap);
        const head = predicate?.children.findIndex(child => verbal.has(child.label)) ?? -1;
        if (predicate && head >= 0) predicate.children[head].label = printCategory(verbCategory(predicate, head));
      }
      if (wh?.label === 'WHADVP' && gap?.label === 'PP') {
        const adverb = wh.children.find(child => child.label === 'WRB');
        if (adverb) adverb.label = `${relative ? '(NP\\NP)' : 'S'}/(S/PP)`;
      }
      // A matrix/embedded interrogative yields S; a nominal relative modifies NP.
      if ((wh || zeroObject) && gap && ['S', 'SQ', 'VP', 'PP'].includes(gap.label)) {
        const directClause = node.children.find(child => ['S', 'SQ', 'VP'].includes(child.label));
        const longSubject = gap.label === 'S' && gap !== directClause;
        const object = gap.label === 'VP' || gap.label === 'PP' || longSubject;
        const operator = category(`${relative ? '(NP\\NP)' : 'S'}/${pied ? '(S/PP)' : object ? '(S/NP)' : '(S\\NP)'}`);
        if (wh) typeWhOperator(wh, pied, operator);
        if (longSubject) {
          const bridge = selector(node, gap);
          const predicate = bridge?.children.findIndex(child => verbal.has(child.label) && child.label !== 'MD') ?? -1;
          // CCGbank's subject-extraction lexical category changes argument order, not English composition rules.
          if (bridge && predicate >= 0) bridge.children[predicate].label = printCategory(verbCategory(bridge, predicate, category('(S\\NP)/NP'), gap));
        } else if (gap.label === 'PP') {
          const bridge = selector(node, gap);
          const predicate = bridge?.children.findIndex(child => verbal.has(child.label) && child.label !== 'MD') ?? -1;
          if (bridge && predicate >= 0) bridge.children[predicate].label = printCategory(verbCategory(bridge, predicate));
          const preposition = gap.children.find(child => ['IN', 'TO'].includes(child.label));
          if (preposition) preposition.label = 'PP/NP';
        } else if (object) {
          const predicate = gap.children.findIndex(child => verbal.has(child.label) && child.label !== 'MD');
          if (predicate >= 0) gap.children[predicate].label = printCategory(verbCategory(gap, predicate));
        }
      }
    }
    if (node.label === 'SQ') {
      const speech = parent?.children[0];
      const report = parent?.label === 'S' && parent.children[1] === node && isQuotedClause(speech) ? invertedReportingQuestion(node) : undefined;
      if (report && speech) {
        const predicate = { ...report.predicate, children: [...report.adverbs, ...report.predicate.children] };
        if (typeReportingPredicate(predicate, 'S\\NP', report.subject)) {
          // The inverted auxiliary first consumes its subject and then the bare predicate.
          const auxiliaryType = '((' + quoteAttachment(speech) + ')/(S\\NP))/NP';
          report.auxiliary.label = auxiliaryType;
          if (report.negation) report.negation.label = '(' + auxiliaryType + ')\\(' + auxiliaryType + ')';
          node.children = [report.auxiliary, ...(report.negation ? [report.negation] : []), report.subject, predicate];
          return;
        }
      }
      if (!node.children.some(child => child.label === 'NP')) return;
      const auxiliary = node.children.find(child => verbal.has(child.label) && auxiliaryWord.test(wordKey(firstWord(child))));
      if (auxiliary) {
        const wh = parent?.label === 'SBARQ' ? parent.children.find(child => ['WHNP', 'WHPP', 'PP', 'WHADVP'].includes(child.label)) : undefined;
        const pied = wh !== undefined && ['PP', 'WHPP'].includes(wh.label);
        const nominal = pied ? wh.children.find(child => child.label === 'WHNP') : wh;
        const index = nominal && labelIndex(firstWord(nominal));
        const gap = index === undefined ? undefined : gapParent(node, index);
        const locative = wh?.label === 'WHADVP' && ['where', 'when'].includes(withoutIndex(firstWord(wh)).toLocaleLowerCase('en')) && gap?.label === 'ADVP';
        const object = gap !== undefined && gap !== node && ['VP', 'S', 'PP'].includes(gap.label);
        auxiliary.label = locative ? '(S/PP)/(S/PP)' : gap?.label === 'ADJP' ? '(S/(S\\NP))/NP' : wh?.label === 'WHADVP' && gap?.label === 'PP' ? '(S/PP)/NP' : object ? pied ? '(S/PP)/(S/PP)' : '(S/NP)/(S/NP)' : 'S/S';
      }
    }
  };
  walk(root);
  return root;
}

function asCcg(node: RawNode) {
  const overt = withoutMovement(ccgExtraction(node), traceIndicesIn(node));
  if (!overt) throw new Error('TREE_PARSE');
  const derived = deriveCcg(overt);
  const expected = phraseCategory(overt, undefined, false);
  // A locally valid application can still fail to derive the input's root category.
  return derived.category && printCategory(derived.category) !== printCategory(expected)
    ? { label: '?', children: [derived.node] }
    : derived.node;
}

// Feature structures give each phrase its lexical head and each terminal its part of speech.
function asFeature(node: RawNode, indicesByTrace: ReadonlySet<number>, category = isPreterminal(node) ? xbarTerminal(node.label) : ''): RawNode {
  if (isPreterminal(node)) return lexicalLabel(node.children[0].label, category);
  if (isLeaf(node)) return node;
  // Punctuation carries no feature bundle.
  if (isPunctuation(node.label)) return { label: node.label, children: node.children.map(child => asFeature(child, indicesByTrace)) };
  const terminal = (child: RawNode) => node.label === 'ADJP' && (child.label === 'VBN' || child.label === 'VBG') ? 'A'
    : node.label === 'WHPP' && (child.label === 'IN' || child.label === 'TO') ? 'P'
    : xbarTerminal(child.label);
  return { label: clamp(`${node.label}|HEAD ${withoutTracedIndex(lexicalHead(node), indicesByTrace)}`), children: node.children.map(child => asFeature(child, indicesByTrace, isPreterminal(child) ? terminal(child) : undefined)) };
}

function lexicalLabel(word: string, category: string): RawNode {
  const label = word + '|' + category;
  if (label.length <= 200) return { label, children: [] };
  return { label: category, children: [{ label: word, children: [] }] };
}

function clamp(value: string) {
  if (value.length <= 200) return value;
  return value.slice(0, 197).replace(/[\uD800-\uDBFF]$/u, '') + '...';
}

export function presentTree(node: RawNode, form: TreeForm): RawNode {
  if (form === 'xbar' || form === 'bare') {
    const { root, movedHeads, indicesByTrace } = xbarMovement(asXbar(node), traceIndicesIn(node));
    return form === 'xbar' ? root : asBare(root, movedHeads, indicesByTrace);
  }
  if (form === 'tag') return node;
  if (form === 'cst') return node;
  if (form === 'ast') return asAst(node);
  if (form === 'ccg') return asCcg(node);
  if (form === 'feature') return asFeature(node, traceIndicesIn(node));
  return node;
}

export type DependencyRow = { word: string; head: number; role: string };

function firstWord(node: RawNode): string {
  let current = node;
  while (current.children.length) current = current.children[0];
  return wordKey(current.label);
}

const clausalComplements = new Set(['that', 'if', 'whether']);
const interrogativeVerbs = new Set('ask check decide determine discover establish examine explain find forget investigate know learn remember see test understand verify wonder'.split(' '));
const contentAdjectives = /^(?:afraid|aware|certain|clear|confident|convinced|glad|happy|obvious|positive|sorry|sure|uncertain|unclear|unaware|unsure)$/u;
const isExpletive = (node: RawNode) => node.children.length === 1 && node.children[0].label === 'EX';

export const bareComplementVerbs = ['let', 'lets', "let's", 'lets us', 'make', 'makes', 'made', 'help', 'helps', 'helped', 'have', 'has', 'had', 'get', 'gets', 'got', 'watch', 'watches', 'watched', 'hear', 'heard', 'see', 'saw', 'seen', 'feel', 'feels', 'felt', 'notice', 'notices', 'noticed', 'observe', 'observes', 'observed'];

function controlledClause(clause: RawNode, governor: string) {
  if (!['S', 'SBAR'].includes(clause.label) || clause.children[0]?.label !== 'NP'
    || clause.children[1]?.label !== 'VP' || clause.children.length !== 2) return false;
  const first = clause.children[1].children[0];
  if (!first) return false;
  if (first.label === 'TO') return selectsObjectInfinitive(governor);
  return ['VB', 'VBG'].includes(first.label) && bareComplementVerbs.includes(governor);
}

function isContentClause(clause: RawNode, selected: boolean): boolean {
  if (clause.label === 'S') return clause.children.some(isFiniteVerbPhrase);
  if (clause.label !== 'SBAR') return false;
  if (clause.children.length === 3 && clause.children[0].label === 'SBAR' && clause.children[1].label === 'CC' && clause.children[2].label === 'SBAR') {
    return isContentClause(clause.children[0], selected) && isContentClause(clause.children[2], selected);
  }
  const marker = clause.children[0]?.label;
  const word = withoutIndex(firstWord(clause));
  return clausalComplements.has(word) && (word !== 'if' || selected) || selected
    && (['WHNP', 'WHPP', 'WHADJP', 'WHADVP'].includes(marker) || marker === 'NP' && clause.children.some(isFiniteVerbPhrase)
      || marker === 'S' && clause.children.length === 1 && clause.children[0].children.some(isFiniteVerbPhrase));
}

function invertedPossession(node: RawNode) {
  return node.label === 'SQ' && /^(?:have|has|had)$/u.test(firstWord(node))
    && node.children.filter(child => child.label === 'NP' && !isExpletive(child)).length === 2;
}

export function selectsContentClause(phrase: RawNode, clause: RawNode) {
  if (phrase.label !== 'VP' || clause.label !== 'SBAR') return false;
  let head = phrase.children[contentHeadIndex(phrase)];
  while (head?.label === 'VP') {
    phrase = head;
    head = phrase.children[contentHeadIndex(phrase)];
  }
  if (!head) return false;
  const verb = withoutIndex(firstWord(head));
  const interrogative = [verb, ...lemmaCandidates(verb, undefined, 'verb')].some(lemma => interrogativeVerbs.has(lemma));
  const recipient = takesRecipientClause(verb);
  const marker = withoutIndex(firstWord(clause));
  if (marker === 'when') {
    const object = phrase.children.find(part => part.label === 'NP' && part !== head);
    return (interrogative || recipient) && (!object || recipient && !/^questions?$/iu.test(withoutIndex(lexicalHead(object))));
  }
  const adjective = head.label === 'ADJP' && contentAdjectives.test(wordKey(withoutIndex(lexicalHead(head))));
  return isContentClause(clause, selectsFiniteClause(verb) || recipient || interrogative || adjective);
}

// Follow only the auxiliary spine. A passive inside a lexical complement belongs to that clause.
function auxiliaryComplement(node: RawNode) {
  const inner = node.children.find(part => part.label === 'VP');
  const verb = node.children.find(part => verbal.has(part.label) || part.label === 'TO');
  return { inner, verb };
}

function firstVerbPhrase(node: RawNode) {
  while (node.children[0]?.label === 'VP') node = node.children[0];
  return node;
}

function copularPredicateClause(phrase: RawNode | undefined) {
  while (phrase) {
    const clause = phrase.children[copularClauseIndex(phrase)];
    if (clause) return clause;
    const head: RawNode | undefined = phrase.children[contentHeadIndex(phrase)];
    if (head?.label !== 'VP' || phrase.label === 'VP' && phrase.children.some(child => child.label === 'NP')) return;
    phrase = head;
  }
}

export function passiveParticiple(node: RawNode | undefined): RawNode | undefined {
  if (!node || !['VP', 'SQ'].includes(node.label)) return undefined;
  const { inner, verb } = auxiliaryComplement(node);
  if (!verb) return passiveParticiple(inner);
  if (!inner || verb.label === 'TO') return undefined;
  const word = firstWord(verb);
  const first = firstVerbPhrase(inner);
  if (beForms.has(word) && auxiliaryComplement(first).verb?.label === 'VBN') return first;
  if (verb.label === 'MD' || beForms.has(word) || haveDoForms.has(word) || word === "'s" || word === "'d") {
    return passiveParticiple(inner);
  }
  return undefined;
}

const passivePredicate = (node: RawNode) => passiveParticiple(node) !== undefined;
const namingPredicate = /^(?:call(?:s|ed|ing)?|name[ds]?|naming|consider(?:s|ed|ing)?|elect(?:s|ed|ing)?|appoint(?:s|ed|ing)?|baptized|christened|dubbed|labelled|labeled|nicknamed|termed|titled)$/u;

function clausalSubject(node: RawNode) {
  if (node.label !== 'S') return undefined;
  const startAt = node.children.findIndex(part => !['ADJP', 'ADVP', 'ADJX', 'CC'].includes(part.label));
  const [subject, predicate, ...rest] = node.children.slice(startAt);
  if (!subject || predicate?.label !== 'VP' || rest.some(child => !isPunctuation(child.label))) return undefined;
  // A clausal subject can govern two coordinated finite predicates.
  const first = firstVerbPhrase(predicate);
  if (!isFiniteVerbPhrase(first)) return undefined;
  const spine = subject.label === 'VP' ? firstVerbPhrase(subject) : subject;
  const start = spine.children.find(part => part.label !== 'ADVP')?.label ?? '';
  if (subject.label === 'VP' && ['TO', 'VBG'].includes(start)) return subject;
  if ((subject.label === 'SBAR' || subject.label === 'S')
    && (['that', 'whether', 'for'].includes(firstWord(subject)) || ['WHNP', 'WHADVP', 'WHADJP', 'WHPP', 'TO'].includes(start))) return subject;
  return undefined;
}

function participialSupplement(node: RawNode | undefined) {
  const vp = node?.children[0];
  return node?.label === 'S' && vp?.label === 'VP' && vp.children[0]?.label === 'VBG';
}

function absolutePredicate(node: RawNode | undefined) {
  if (node?.label !== 'PP' || node.children.length !== 3) return;
  const [marker, subject, predicate] = node.children;
  if (marker.label !== 'IN' || !/^(?:with|without)$/u.test(firstWord(marker)) || subject.label !== 'NP') return;
  if (predicate.label === 'ADJP' || predicate.label === 'VP' && /^(?:VBG|VBN)$/u.test(predicate.children[headIndex(predicate)]?.label ?? '')) return predicate;
}

function forInfinitive(node: RawNode) {
  return node.label === 'SBAR' && node.children[0]?.label === 'IN' && firstWord(node.children[0]) === 'for'
    && node.children[1]?.label === 'S' && node.children[1].children.some(part => part.label === 'VP' && firstWord(part) === 'to');
}

function isNumericQuantity(node: RawNode): boolean {
  return node.label === 'CD' || node.label === 'QP' && node.children.some(isNumericQuantity);
}

function extrapositionIn(clause: RawNode) {
  if (clause.label !== 'S') return;
  const subject = clause.children.find(part => part.label === 'NP');
  if (subject?.children.length !== 1 || subject.children[0].label !== 'PRP' || firstWord(subject) !== 'it') return;
  const predicate = clause.children.find(part => part.label === 'VP');
  if (!predicate) return;
  const infinitival = (part: RawNode) => part.label === 'VP' && firstWord(part) === 'to' || forInfinitive(part);
  let lexicalPredicate = predicate;
  let lexicalHeadNode = lexicalPredicate.children[contentHeadIndex(lexicalPredicate)];
  while (lexicalHeadNode?.label === 'VP' && !infinitival(lexicalHeadNode)) {
    lexicalPredicate = lexicalHeadNode;
    lexicalHeadNode = lexicalPredicate.children[contentHeadIndex(lexicalPredicate)];
  }
  if (lexicalHeadNode && isDurationTake(firstWord(lexicalHeadNode))) {
    const parts = lexicalPredicate.children;
    const infinitive = parts.find((part, index) => infinitival(part) && parts[index - 1]?.label === 'NP'
      && isDurationNoun(wordKey(lexicalHead(parts[index - 1]))));
    if (infinitive) return { subject, infinitive };
  }
  const head = predicate.children[headIndex(predicate)];
  const word = head && firstWord(head);
  if (!word || !beForms.has(word) && word !== "'s") return;
  let adjective = predicate.children.find(part => part.label === 'ADJP');
  if (!adjective || !licensesAdjectivalExtraposition(wordKey(lexicalHead(adjective)))) return;
  let infinitive = predicate.children.find(infinitival);
  while (adjective && !infinitive) {
    infinitive = adjective.children.find(infinitival);
    adjective = adjective.children.find(part => part.label === 'ADJP');
  }
  if (infinitive) return { subject, infinitive };
}

function clausalPreposition(pp: RawNode) {
  return absolutePredicate(pp) || pp.children.some(item => item.label === 'VP' || item.label === 'SBAR');
}

function dependencyRole(parent: RawNode, child: RawNode, head: number, existentialBe: boolean, reducedNominal = false): string {
  const label = child.label;
  const parentLabel = parent.label;
  const headLabel = parent.children[head]?.label;
  const coordinator = coordinationIndex(parent);
  // An empty category carries its role in its own label, so a moved object is still an object.
  const empty = /^∅@([^@\s]+)$/u.exec(label);
  if (empty) return empty[1];
  if (label === '∅') return parentLabel === 'VP' ? 'obj' : 'dep';
  // A movement trace stands for the argument the moved constituent filled at its base position.
  if (isTraceLabel(label)) return parentLabel === 'VP' ? 'obj' : parentLabel === 'PP' ? 'pobj' : 'nsubj';
  if (parentLabel === 'INTJ' && label === 'UH') return 'discourse';
  if (label === 'EDITED') return 'reparandum';
  if (label === 'CC') return 'cc';
  // A coordinated conjunct inherits the role its own kind would take, but is marked as such.
  if (coordinator >= 0 && parent.children[parent.children.indexOf(child) - 1]?.label === 'CC') return 'conj';
  if (isNominalList(parent) && child.label === 'NP' && child !== parent.children[0]) return 'conj';
  if (isNominalApposition(parent) && child === parent.children[2]) return 'appos';
  if (parentLabel === 'S' && participialSupplement(child) && parent.children[parent.children.indexOf(child) - 1]?.label === ',') return 'advcl';
  if (label === 'ADJX') {
    const head = child.children[headIndex(child)];
    const adjunct = head?.label;
    return adjunct === 'PP' ? clausalPreposition(head) ? 'advcl' : 'obl'
      : adjunct === 'CC' ? 'cc' : adjunct === 'UH' ? 'discourse'
      : ['SBAR', 'S', 'VP', 'ADJP'].includes(adjunct) ? 'advcl' : 'advmod';
  }
  if (label === 'NP-TMP') return parentLabel === 'NP' || parentLabel === 'NP-TMP' ? 'nmod:unmarked' : 'obl:unmarked';
  if (label === 'NP' && parentLabel === 'ADVP' && headLabel === 'RB' && wordKey(lexicalHead(parent)) === 'ago') return 'obl:unmarked';
  if (label === 'WHPP') return parentLabel === 'NP' ? 'nmod' : 'obl';
  if (isPunctuation(label)) return 'punct';
  if (dateHead(parent) !== undefined) return 'nmod:unmarked';
  if (['S', 'SINV'].includes(parentLabel) && ['S', 'FRAG', 'SBARQ'].includes(label) && child.children[0]?.label === '``') {
    const report = parent.children.find(part => part.label === 'VP');
    return label !== 'FRAG' || report && !child.children.some(part => part.label === 'INTJ') && selectsFiniteClause(lexicalHead(report)) ? 'ccomp' : 'parataxis';
  }
  if (label === 'PRN') {
    const content = child.children.find(item => !isPunctuation(item.label));
    if (!content) return 'punct';
    if (asAsideBody(content)) return 'advcl';
    return content?.label === 'ADVP' ? 'advmod' : parentLabel === 'NP' && content?.label === 'NP' ? 'appos' : 'parataxis';
  }
  if (label === 'POS') return 'case';
  if (label === 'RP') return 'compound:prt';
  if (label === 'EX') return 'expl';
  if (label === 'CD') return 'nummod';
  if (label === 'PRP$' || label === 'WP$') return 'nmod:poss';
  if (label === 'DT' || label === 'PDT') {
    const following = parent.children[parent.children.indexOf(child) + 1];
    if (parentLabel === 'NP' && /^(?:all|both)$/u.test(firstWord(child)) && ['DT', 'PRP$'].includes(following?.label)) return 'det:predet';
    return 'det';
  }
  if (label === 'QP' && parentLabel === 'ADJP') return 'advmod';
  if (label === 'QP' && (parentLabel === 'NP' || isClockAdverbial(parent))) return isNumericQuantity(child) ? 'nummod' : 'amod';
  // A relative pronoun fills the object slot when the clause has an overt subject.
  if (label === 'WDT' || label === 'WP') {
    if (parentLabel !== 'SBAR') return 'det';
    const clause = parent.children.find(item => item.label === 'S' || item.label === 'VP');
    const hasSubject = clause ? clause.children.some(item => item.label === 'NP' || item.label === 'PRP') : false;
    return hasSubject ? 'obj' : 'nsubj';
  }
  if (/^JJ/u.test(label)) return 'amod';
  if (/^RB/u.test(label) || label === 'WRB') return 'advmod';
  if (label === 'MD') return 'aux';
  if (label === 'TO') return parentLabel === 'PP' || parentLabel === 'WHPP' ? 'case' : 'mark';
  if (/^VB/u.test(label)) {
    if (parentLabel === 'NP' && (label === 'VBG' || label === 'VBN')) return 'amod';
    const word = isPreterminal(child) ? wordKey(child.children[0].label) : '';
    if (parentLabel === 'PP' && label === 'VBG'
      && /^(?:according|concerning|considering|including|regarding)$/u.test(word)) return 'case';
    if ((beForms.has(word) || word === "'s" || word === 's' && label === 'VBZ')
      && (['ADJP', 'NP', 'PP', 'ADVP'].includes(headLabel) || copularClauseIndex(parent, parent.children.indexOf(child)) === head)) return 'cop';
    return beForms.has(word) && auxiliaryComplement(firstVerbPhrase(parent.children[head])).verb?.label === 'VBN' ? 'aux:pass' : 'aux';
  }
  if (label === 'IN' && parentLabel === 'PP' && (headLabel === 'VP' || headLabel === 'SBAR' || absolutePredicate(parent))) return 'mark';
  if (label === 'IN') return parentLabel === 'QP' ? 'advmod' : parentLabel === 'PP' || parentLabel === 'WHPP' ? 'case' : 'mark';
  if (label === 'NP' || label === 'PRP') {
    // An NP that is nothing but the expletive "there" is not a subject.
    if (isExpletive(child)) return 'expl';
    if (existentialBe) return 'nsubj';
    if (absolutePredicate(parent)) return 'nsubj';
    if (parentLabel === 'ADJP' && wordKey(lexicalHead(parent)) === 'worth') return 'obj';
    if (parentLabel === 'QP' && wordKey(lexicalHead(child)) === 'times') return 'obl:unmarked';
    if (['S', 'SBAR', 'SQ', 'SINV', 'SBARQ'].includes(parentLabel)) {
      if (invertedPossession(parent) && child !== parent.children.find(part => part.label === 'NP')) return 'obj';
      const predicate = parentLabel === 'SQ' ? parent : parent.children.find(item => item.label === 'VP');
      const complement = copularPredicateClause(predicate);
      const utterance = complement?.children.find(part => part.label === 'S') ?? complement;
      if (utterance && !utterance.children.some(part => part.label === 'FRAG')) return 'nsubj:outer';
      return predicate && passivePredicate(predicate) ? 'nsubj:pass' : 'nsubj';
    }
    if (parentLabel === 'VP') {
      const objects = parent.children.filter(item => item.label === 'NP');
      const verb = wordKey(lexicalHead(parent));
      if (namingPredicate.test(verb) && (objects.length > 1 || parent.children.some(part => isTraceLabel(part.label)) && headLabel === 'VBN')) {
        return child === objects.at(-1) ? 'xcomp' : 'obj';
      }
      if (reducedNominal && headLabel === 'VBN' && namingPredicate.test(verb)) return 'xcomp';
      if (objects.length === 1 && /^(?:becom(?:e|es|ing)|became|remain(?:s|ed|ing)?)$/u.test(verb)) return 'xcomp';
      if (objects.length === 1 && takesRecipientClause(verb) && parent.children.some(part => selectsContentClause(parent, part))) return 'iobj';
      if (objects.length === 1 && parent.children.slice(parent.children.indexOf(child) + 1).some(part => isTraceLabel(part.label))
        && takesDoubleObject(verb)) return 'iobj';
      return objects.length > 1 && child === objects[0] ? 'iobj' : 'obj';
    }
    if (child.children.some(item => item.label === 'POS')) return 'nmod:poss';
    return 'nmod';
  }
  if (parentLabel === 'NP' && label === 'NNP' && parent.children.every(part => part.label === 'NNP')) return 'flat';
  if ((label === 'NN' || label === 'NNS' || label === 'NNP' || label === 'NNPS') && parentLabel === 'NP') return 'compound';
  if (label === 'PP') {
    if (clausalPreposition(child)) return parentLabel === 'NP' || parentLabel === 'NP-TMP' ? 'acl' : 'advcl';
    if (parentLabel === 'NP' || parentLabel === 'NP-TMP' || parentLabel === 'WHNP') return 'nmod';
    const preposition = firstWord(child).toLocaleLowerCase('en');
    // A passive by-agent may modify a local or matrix passive predicate.
    const predicate = parent.children.find(item => item.label === 'VP');
    const participialHead = parent.children.some(item => ['VBN', 'VBD'].includes(item.label) && item.label === 'VBN');
    if (preposition === 'by' && ((predicate && passivePredicate(predicate)) || participialHead)) return 'obl:agent';
    return 'obl';
  }
  if (child === clausalSubject(parent)) {
    return parent.children.some(passivePredicate) ? 'csubj:pass' : 'csubj';
  }
  if (label === 'SBAR') {
    if (parentLabel === 'NP') {
      const hasOperator = child.children.some(item => ['WHNP', 'WHADVP', 'WHADJP', 'WHPP'].includes(item.label));
      const antecedent = labelIndex(lexicalHead(parent));
      const predicate = child.children.find(item => item.label === 'VP' || item.label === 'S');
      const hasGap = (item: RawNode): boolean => item.children.some(part =>
        (isTraceLabel(part.label) && labelIndex(part.label) === antecedent) || (['S', 'VP', 'PP', 'ADVP'].includes(part.label) && hasGap(part)));
      return hasOperator || (antecedent !== undefined && predicate && hasGap(predicate)) ? 'acl:relcl' : 'acl';
    }
    if (forInfinitive(child) && (parentLabel === 'ADJP' || parentLabel === 'VP')) return 'ccomp';
    if (parentLabel === 'VP' && controlledClause(child, withoutIndex(lexicalHead(parent)).toLocaleLowerCase('en'))) return 'xcomp';
    return selectsContentClause(parent, child) ? 'ccomp' : 'advcl';
  }
  if (label === 'S') return parentLabel === 'VP' && controlledClause(child, firstWord(parent.children[head])) ? 'xcomp'
    : parentLabel === 'VP' || parentLabel === 'SBAR' ? 'ccomp'
    : parentLabel === 'S' && (parent.children.some(item => item.label === ':' || item.label === '.')
      || parent.children[0]?.label === 'S' && parent.children[1]?.label === ',') ? 'parataxis' : 'advcl';
  if (label === 'VP') {
    // An overt theme licenses a supplementary activity after a distribution or publication verb.
    if (parentLabel === 'VP' && child.children[headIndex(child)]?.label === 'VBG'
      && parent.children.slice(head + 1, parent.children.indexOf(child)).some(part => part.label === 'NP')) {
      const verb = firstWord(parent.children[head]);
      if ([verb, ...fallbackLemmas(verb, 'verb')].some(lemma => /^(?:distribute|publish|print|issue|mail)$/u.test(lemma))) return 'advcl';
    }
    if (parentLabel === 'VP' && /^(?:spend|spends|spent|spending)$/u.test(firstWord(parent.children[head]))
      && child.children[headIndex(child)]?.label === 'VBG'
      && parent.children.some(part => part.label === 'NP' && isDurationNoun(wordKey(lexicalHead(part))))) return 'advcl';
    const afterModifier = child.children[0]?.label === 'TO' && infinitiveAfterModifier(parent, parent.children.indexOf(child));
    if (afterModifier) return afterModifier;
    if (parentLabel === 'VP' && child.children[0]?.label === 'TO'
      && /^(?:call|calls|called|calling|train|trains|trained|training)$/u.test(firstWord(parent.children[head]))
      && !parent.children.some(part => part.label === 'NP')) return 'advcl';
    if (parentLabel === 'VP' && firstWord(child) === 'using' && parent.children[head]?.label === 'VBN'
      && !/^(?:begun|continued|kept|started|stopped)$/u.test(firstWord(parent.children[head]))) return 'advcl';
    return parentLabel === 'NP' ? 'acl' : 'xcomp';
  }
  if (label === 'ADJP') return parentLabel === 'NP' ? 'amod' : 'xcomp';
  if (label === 'ADVP') return 'advmod';
  if (label === 'WHNP' || label === 'WHADVP') {
    // Use an overt subject to distinguish subject and object extraction.
    const clause = parent.children.find(item => ['SQ', 'S', 'SBARQ', 'VP'].includes(item.label));
    const hasSubject = clause ? clause.children.some(item => item.label === 'NP' || item.label === 'PRP') : false;
    if (label === 'WHADVP') {
      if (parentLabel === 'VP' && child.children.length === 1 && selectsFiniteClause(lexicalHead(parent))) return 'ccomp';
      return 'advmod';
    }
    const predicate = clause?.children.find(item => item.label === 'VP');
    return hasSubject ? 'obj' : predicate && passivePredicate(predicate) ? 'nsubj:pass' : 'nsubj';
  }
  if (label === 'PRT') return 'compound:prt';
  return 'dep';
}

// UD attaches prepositions to their objects and auxiliaries or copulas to their predicates.
function clockExpression(node: RawNode) {
  const [hour, clock] = node.children;
  return (node.label === 'ADVP' || node.label === 'QP') && node.children.length === 2 && ['CD', 'QP'].includes(hour.label)
    && clock.label === 'RB' && isPreterminal(clock) && auxiliaryKey(clock.children[0].label) === "o'clock";
}

export const isClockAdverbial = (node: RawNode) => node.label === 'ADVP' && clockExpression(node);

function dependencyHeadIndex(node: RawNode): number {
  if (invertedPossession(node)) return headIndex(node);
  const coordination = coordinationIndex(node);
  if (coordination >= 0) return Math.max(0, leftConjunctIndex(node, coordination));
  if (node.label === 'NP' && node.children.every(part => part.label === 'NNP')) return 0;
  if (asAsideBody(node)?.label === 'ADJP') return 1;
  if (['S', 'SINV'].includes(node.label) && node.children[0]?.children[0]?.label === '``') {
    const report = node.children.findIndex(child => child.label === 'VP' || child.label === 'SQ');
    if (report >= 0) return report;
  }
  // A clause is headed by its predicate: the verb is the head, not the subject or the marker.
  if (node.label === 'SBAR' || node.label === 'S' || node.label === 'SQ' || node.label === 'SBARQ') {
    const subject = clausalSubject(node);
    const clause = node.children.findIndex(child => child !== subject && (child.label === 'S' || child.label === 'VP'));
    if (clause >= 0) return clause;
    if (node.label === 'SBAR' && node.children[0]?.label === 'IN' && firstWord(node.children[0]) === 'than' && node.children[1]?.label === 'ADVP') return 1;
  }
  if (node.label === 'SQ') {
    let subject = false;
    const predicate = node.children.findIndex(child => {
      if (child.label === 'NP') { if (!subject) { subject = true; return false; } return true; }
      return ['ADJP', 'PP', 'ADVP'].includes(child.label);
    });
    if (predicate >= 0) return predicate;
  }
  if (node.label === 'PP' || node.label === 'WHPP') {
    const predicate = absolutePredicate(node);
    if (predicate) return node.children.indexOf(predicate);
    const object = node.children.findIndex(child => child.label === 'NP' || child.label === 'PRP' || child.label === 'WHNP' || isClockAdverbial(child));
    if (object >= 0) return object;
    const clause = node.children.findIndex(child => child.label === 'VP' || child.label === 'SBAR');
    if (clause >= 0) return clause;
  }
  if (node.label === 'WHADVP') {
    const predicate = node.children.findIndex(child => ['ADJP', 'ADVP'].includes(child.label));
    if (predicate >= 0) return predicate;
  }
  if (node.label === 'WHNP') {
    const nominal = node.children.findIndex(child => child.label === 'NOM' || child.label === 'NP');
    if (nominal >= 0) return nominal;
  }
  return contentHeadIndex(node);
}

// Post-order collection keeps words in surface order while linking each dependent to its head.
export function phraseDependencies(node: RawNode): DependencyRow[] {
  const rows: DependencyRow[] = [];
  const fillers = new Map<number, number>();
  const indexedWords = new Map<number, number>();
  const traceIndices = new Set<number>();
  const extraposedInfinitives = new WeakSet<RawNode>();
  const gaps: { index: number; head: number; role: string; caseRow?: number }[] = [];
  const recordWord = (word: string, role = 'root') => {
    const row = rows.length;
    rows.push({ word, head: -1, role });
    const index = labelIndex(word);
    if (index !== undefined) indexedWords.set(index, row);
    return row;
  };
  const walk = (current: RawNode, existential = false, inSeries = false, reducedNominal = false): number => {
    if (isTraceLabel(current.label)) {
      traceIndices.add(labelIndex(current.label)!);
      return -1;
    }
    if (/^∅(?:@[^@\s]+)?$/u.test(current.label)) return -1;
    if (isPreterminal(current)) return recordWord(current.children[0].label);
    const extraposition = extrapositionIn(current);
    if (extraposition) extraposedInfinitives.add(extraposition.infinitive);
    if (!current.children.length) {
      const empty = /^(.*)@([^@\s]+)$/u.exec(current.label);
      return recordWord(empty?.[1] ?? current.label, empty?.[2]);
    }
    const there = existential || (['S', 'SQ', 'SBAR'].includes(current.label) && current.children.some(isExpletive));
    const be = there && ['VP', 'SQ'].includes(current.label)
      ? current.children.findIndex(child => verbal.has(child.label) && (beForms.has(firstWord(child)) || firstWord(child) === "'s")) : -1;
    // A later VP can modify the overt associate or add a supplement without replacing existential be.
    const existentialBe = be >= 0 && current.children.slice(be + 1).find(part =>
      part.label === 'VP' || part.label === 'NP' && !isExpletive(part))?.label !== 'VP';
    const head = existentialBe ? be : dependencyHeadIndex(current);
    const cc = coordinationIndex(current);
    const clauseCoordination = cc >= 0 && current.label === 'S' && current.children[cc - 1].label === 'S' && current.children[cc + 1].label === 'S';
    const commaSeries = inSeries && current.label === 'S' && current.children[0]?.label === 'S'
      && current.children[1]?.label === ',' && current.children[2]?.label === 'S';
    const verbSeries = current.label === 'VP' && current.children[0]?.label === 'VP'
      && current.children[1]?.label === ',' && current.children[2]?.label === 'VP';
    const starts: number[] = [];
    const heads = current.children.map(child => {
      starts.push(rows.length);
      return walk(child, there && child.label === 'VP', child.label === 'S' && (clauseCoordination || commaSeries),
        current.label === 'NP' && child.label === 'VP');
    });
    const headRow = heads[Math.max(0, head)] >= 0 ? heads[Math.max(0, head)] : heads.find(row => row >= 0) ?? -1;
    if (headRow < 0) return -1;
    if (current.label === 'WHNP' || current.label === 'WHADVP') {
      const index = labelIndex(firstWord(current));
      if (index !== undefined) fillers.set(index, headRow);
    }
    current.children.forEach((child, position) => {
      const typedGap = ['PP', 'ADVP', 'ADJP'].includes(child.label) && child.children.find(part => isTraceLabel(part.label));
      if (['VP', 'SQ'].includes(current.label) && typedGap) {
        const index = labelIndex(typedGap.label)!;
        const copula = current.children.some(part => /^VB/u.test(part.label) && (beForms.has(wordKey(firstWord(part))) || firstWord(part) === "'s"));
        const predicate = copula && (child.label === 'ADJP' || child.label === 'PP' && child.children.every(part => isTraceLabel(part.label)));
        gaps.push({ index, head: headRow, role: predicate ? 'predicate' : child.label === 'ADJP' ? 'xcomp' : child.label === 'PP' ? 'obl' : 'advmod', caseRow: child.label === 'PP' && heads[position] >= 0 ? heads[position] : undefined });
      }
      const index = labelIndex(child.label);
      if (index === undefined || !isTraceLabel(child.label)) return;
      if (current.label === 'VP') {
        const recipient = current.children.slice(position + 1).some(part => part.label === 'NP')
          && takesDoubleObject(withoutIndex(firstWord(current.children[head])));
        gaps.push({ index, head: headRow, role: recipient ? 'iobj' : 'obj' });
      }
      if (['S', 'SQ'].includes(current.label)) {
        const predicate = current.label === 'SQ' ? current : current.children.find(part => part.label === 'VP');
        gaps.push({ index, head: headRow, role: predicate && passivePredicate(predicate) ? 'nsubj:pass' : 'nsubj' });
      }
    });
    heads.forEach((row, index) => {
      if (row < 0 || row === headRow) return;
      if (rows[row].head < 0) {
        // UD attaches a coordinator to the following conjunct, not the first conjunct.
        const label = current.children[index].label;
        let governor = headRow;
        if (label === 'CC' && (index > 0 || current.label !== 'S') && heads[index + 1] >= 0) {
          governor = heads[index + 1];
          // A comma separating coordinated clauses introduces the following conjunct.
          if (['S', 'VP'].includes(current.label) && current.children[index - 1]?.label === current.label && current.children[index + 1].label === current.label
            && rows[row - 1]?.role === 'punct' && rows[row - 1].word === ',') {
            rows[row - 1].head = governor;
          }
        }
        if (verbSeries && index === 1) governor = heads[2];
        if (label === ',' && current.label === 'S') {
          const left = current.children[index - 1], right = current.children[index + 1];
          if (commaSeries && index === 1 || participialSupplement(right)) governor = heads[index + 1];
          // A fronted subordinate ends at the comma. In "if ..., then ..." the comma introduces the consequent.
          if (left?.label === 'SBAR' && right?.label === 'S' && heads[index - 1] >= 0
            && /^(?:if|when|unless|while|whenever|although|though|because|after|before|once|since|until|as soon as)$/u.test(firstWord(left))
            && firstWord(right) !== 'then') governor = heads[index - 1];
        }
        if (label === ',' && current.label === 'NP') {
          if (current.children[index + 1]?.label === 'CC' && heads[index + 2] >= 0) governor = heads[index + 2];
          const relative = current.children.findIndex((part, at) => Math.abs(at - index) === 1 && (part.label === 'SBAR' || part.label === 'VP' && current.children[0]?.label === 'NP'));
          if (relative >= 0 && heads[relative] >= 0) governor = heads[relative];
        }
        rows[row].head = governor;
        const part = current.children[index];
        rows[row].role = (commaSeries || verbSeries) && index === 2 ? 'conj' : part === extraposition?.subject ? 'expl'
          : extraposedInfinitives.has(part) ? 'csubj' : dependencyRole(current, part, head, existentialBe, reducedNominal);
        if (rows[row].role === 'xcomp' && controlledClause(current.children[index], firstWord(current.children[head]))) {
          // The overt controller is the matrix object. Basic UD leaves the inherited subject implicit.
          const object = rows.slice(starts[index], row).find(token => token.head === row && /^(?:nsubj|nsubj:pass)$/u.test(token.role));
          if (object) { object.head = governor; object.role = 'obj'; }
        }
        // A comma immediately introducing a postposed adverbial belongs to that clause.
        const boundary = starts[index] - 1;
        if (label === 'SBAR' && index > 0 && rows[row].role === 'advcl' && rows[boundary]?.word === ','
          && /^(?:because|although|though|unless|whereas|even though)$/u.test(firstWord(current.children[index]))) {
          rows[boundary].head = row;
        }
      }
    });
    // Anchor a coordination series on its first conjunct regardless of chart order.
    if (cc >= 0 || verbSeries) {
      const at = verbSeries ? 2 : cc + 1;
      const right = current.children[at], nested = coordinationIndex(right);
      if (right.label === current.label && nested >= 0 && (verbSeries || firstWord(right.children[nested]) === firstWord(current.children[cc]))) {
        for (let i = starts[at]; i < (starts[at + 1] ?? rows.length); i++) {
          if (rows[i].head === heads[at] && rows[i].role === 'conj') rows[i].head = headRow;
        }
      }
    }
    return headRow;
  };
  walk(node);
  for (const index of traceIndices) {
    const row = indexedWords.get(index);
    if (row !== undefined) rows[row].word = withoutIndex(rows[row].word);
  }
  // A fronted wh-nominal depends on the predicate at its gap, including embedded clauses.
  for (const gap of gaps) {
    const passiveSubject = indexedWords.get(gap.index);
    if (gap.caseRow !== undefined && passiveSubject !== undefined && rows[passiveSubject].role === 'nsubj:pass') {
      rows[gap.caseRow].head = passiveSubject; rows[gap.caseRow].role = 'case';
    }
    const row = fillers.get(gap.index);
    if (row !== undefined && row !== gap.head) {
      if (gap.role === 'predicate' || gap.caseRow === gap.head) {
        const originalHead = rows[gap.head].head, originalRole = rows[gap.head].role;
        for (const dependent of rows) if (dependent !== rows[row] && dependent.head === gap.head) dependent.head = row;
        rows[row].head = originalHead; rows[row].role = originalRole;
        rows[gap.head].head = row; rows[gap.head].role = gap.caseRow === gap.head ? 'case' : 'cop';
        continue;
      }
      rows[row].head = gap.head; rows[row].role = gap.role;
      if (gap.caseRow !== undefined && gap.caseRow !== row) { rows[gap.caseRow].head = row; rows[gap.caseRow].role = 'case'; }
    }
  }
  return rows;
}

export function rowsToDependency(rows: DependencyRow[]) {
  const root = rows.findIndex(row => row.head < 0);
  // A stray orphan joins the root as an ordinary dependent, so only one row stays the root.
  return rows.map((row, index) => ({ ...row, head: index === root ? -1 : row.head < 0 ? root : row.head, role: index === root ? row.role : row.role === 'root' ? 'dep' : row.role }));
}
