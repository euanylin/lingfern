import { isTenseFeature, isTraceLabel, labelIndex, movementIndexMark, nextIndex, withIndex, subscript, withoutIndex } from './tree-movement';
import { auxiliaryKey } from './tree-auxiliary';
import { adverbialPP } from './tree-dependency-words';
import { bracketPairs, isPunctuation } from './tree-punctuation';
import { calendarDateHead, calendarMonth } from './tree-dates';
import { numericRange } from './tree-dependency-words';
import { alternatingCompounds, artifactNouns, directObjectFrames, fallbackLemmas, fallbackPos, fallbackVerbReadings, finiteClauseVerbs, gerundCompounds, gerundSelectors, objectInfinitiveVerbs } from './tree-lexicon';
import { lemmaCandidates } from './wordnet-pos';
import type { TreeForm } from './tree-diagram';

export type RawNode = { label: string; children: RawNode[] };

export const degreeAdverbs = ['very', 'so', 'too', 'quite', 'rather', 'extremely', 'fairly', 'absolutely', 'completely', 'really', 'almost'];
export const isDurationNoun = (word: string) => /^(?:time|seconds?|minutes?|hours?|days?|nights?|weeks?|months?|years?)$/u.test(word);
export const pathNoun = /^(?:alleys?|avenues?|bridges?|chimneys?|corridors?|doors?|doorways?|floors?|halls?|hallways?|hills?|ladders?|lanes?|mountains?|paths?|platforms?|ramps?|rivers?|roads?|roofs?|routes?|shores?|slopes?|stages?|stairs?|stairways?|steps?|streets?|tracks?|trails?)$/u;

// Passive voice alone cannot turn a deadline, measure, location or
// means of transport into an agent. Both automatic routes use this test.
export function byAdjunct(word: string) {
  return isDurationNoun(word) || calendarMonth(word) >= 0 || pathNoun.test(word)
    || /^(?:\d.*|.*days?|noon|midnight|morning|afternoon|evening|end|then|now|hand|way|means|mail|email|phone|car|bus|train|air|window|sea|percent|%)$/u.test(word);
}
export const isDurationTake = (word: string) => /^(?:take|takes|taking|took|taken)$/u.test(word);

export const isFiniteVerbPhrase = (node: RawNode) =>
  node.label === 'VP' && node.children.some(child => ['VBD', 'VBP', 'VBZ', 'MD'].includes(child.label));

// Prefer attested verb frames so "seed" cannot inherit the frame of "see".
export const selectsFiniteClause = (word: string) => finiteClauseVerbs.has(word)
  || !fallbackVerbReadings.has(word) && lemmaCandidates(word, undefined, 'verb').some(lemma => finiteClauseVerbs.has(lemma));

const reportingVerbs = new Set('sing say ask reply answer shout whisper write add report quote note explain tell announce comment recall read remark reveal warn argue state observe insist admit mock wonder exclaim beam cry yell murmur scream mutter protest caution declare respond continue repeat'.split(' '));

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

const objectControlVerbs = new Set('allow ask beg convince encourage forbid force get hire instruct invite order persuade remind teach tell urge warn'.split(' '));
export const takesObjectControl = (word: string) => [word, ...fallbackLemmas(word, 'verb')].some(lemma => objectControlVerbs.has(lemma));

// WordNet's object-infinitive frames omit these attested belief predicates.
export const selectsObjectPredicate = (word: string) =>
  [word, ...fallbackLemmas(word, 'verb')].some(lemma => lemma === 'believe' || lemma === 'consider');
export const adjectiveObjectVerbs = new Set('believe call consider deem declare find get judge keep leave make paint pronounce prove render'.split(' '));

export const selectsObjectInfinitive = (word: string) => takesObjectControl(word) || selectsObjectPredicate(word)
  || /^(?:need|needs|needed|needing)$/u.test(word)
  || [word, ...fallbackLemmas(word, 'verb')].some(lemma => objectInfinitiveVerbs.has(lemma));

// Perception and causation allow an object followed by a selected
// participle. Most transitive verbs have no such second argument.
const objectActivities = new Set('catch feel find get have hear imagine keep leave notice observe overhear see send smell spot start stop watch'.split(' '));
export const selectsObjectActivity = (word: string) =>
  objectActivities.has(word) || fallbackLemmas(word, 'verb').some(lemma => objectActivities.has(lemma));

const directionalGoalVerbs = new Set('bring carry come deliver drive escort fly go guide lead move return ride run rush send take transport travel walk'.split(' '));
const infinitiveVerbs = new Set('afford agree aim arrange attempt begin bother care choose consent continue dare decide decline expect fail forget hesitate hope intend learn manage mean need offer opt plan prefer prepare pretend promise refuse resolve seek seem start strive struggle tend swear threaten try undertake volunteer vow wait want wish'.split(' '));

export function selectsInfinitive(word: string) {
  return infinitiveVerbs.has(word) || fallbackLemmas(word, 'verb').some(lemma => infinitiveVerbs.has(lemma));
}

// An action or acquisition can be complete before a purpose infinitive.
// Its object (overt or extracted) belongs to that verb.
const purposeVerbs = new Set('borrow build buy collect earn gather open purchase rent save sell spend write'.split(' '));
export const purposeActions = new Set('climb contact create design dive drive expand fly hike hunt journey lean march move rearrange run sail swim travel walk work'.split(' '));
export const useVerb = /^(?:use[ds]?|using)$/u;
export function purposeInfinitive(word: string, predicate?: RawNode) {
  // Instrumental use selects an object, habitual used to does not.
  if (useVerb.test(word)) return !!predicate?.children.some(part => part.label === 'NP' || isTraceLabel(part.label));
  // A motion verb may take a purpose clause without acquiring an
  // object slot. Keep prospective "going to" and continuative "go on".
  const motion = predicate && !predicate.children.some(part => part.label === 'PRT'
    || part.label === 'NP' && /^(?:drive[sn]?|driving|drove|move[ds]?|moving)$/u.test(word));
  if (motion && word !== 'going' && isGoForm(word)) {
    const action = predicate.children.find(part => part.label === 'VP' && markedInfinitive(part));
    // Evidential "go to show/prove" does not describe motion.
    const verb = action?.children.find(part => part.label === 'VP')?.children.find(part => part.label === 'VB');
    return !verb || !/^(?:show|prove|demonstrate|illustrate|confirm)$/u.test(firstWord(verb));
  }
  return [word, ...fallbackLemmas(word, 'verb')].some(lemma => purposeVerbs.has(lemma) || motion && purposeActions.has(lemma));
}

export const isGoForm = (word: string) => /^(?:go|goes|going|went|gone)$/u.test(word);

export function modifiedTemporalClauseBody(node: RawNode | undefined) {
  if (node?.label !== 'SBAR') return;
  const [modifier, marker, body] = node.children;
  if (modifier?.label === 'RB' && (marker?.label === 'IN' || marker?.label === 'WHADVP' && marker.children.length === 1)
    && /^(?:before|after|when|while|since|until|as|because)$/u.test(firstWord(marker)) && body?.label === 'S') {
    return body;
  }
}

export function infinitiveAfterModifier(node: RawNode, boundary = node.children.length): 'advcl' | 'xcomp' | undefined {
  const phrase = node.children[boundary - 1];
  if (node.label !== 'VP' || !phrase) return;
  if (phrase.label === 'NP') {
    const predicate = node.children[0];
    if (!predicate || !/^VB/u.test(predicate.label)) return;
    const verb = firstWord(predicate);
    if (purposeInfinitive(verb, node)) return 'advcl';
    if (/^need(?:s|ed|ing)?$/u.test(verb)) {
      const noun = wordKey(lexicalHead(phrase));
      if ([noun, ...fallbackLemmas(noun, 'noun')].some(word => artifactNouns.has(word))) return 'advcl';
    }
    return;
  }
  const continuative = phrase.label === 'PRT' && firstWord(phrase) === 'on';
  const temporal = modifiedTemporalClauseBody(phrase);
  const preposition = phrase.label === 'PP' && phrase.children[1]?.label === 'NP' ? firstWord(phrase) : '';
  // A deictic interval can intervene before the purpose clause.
  if (/^(?:around|at|by|before|after|during)$/u.test(preposition)
    && /^(?:this|that|last|next)$/u.test(firstWord(phrase.children[1]))
    && isDurationNoun(wordKey(lexicalHead(phrase.children[1])))) return 'advcl';
  const directional = preposition === 'to' || preposition === 'from';
  if (!continuative && !temporal && (!preposition || !directional && preposition !== 'by' && !locativeObjectPrepositions.includes(preposition))) return;
  const head = node.children[contentHeadIndex(node)];
  if (!head || !/^VB/u.test(head.label)) return;
  const word = firstWord(head);
  if (continuative) return isGoForm(word) ? 'xcomp' : undefined;
  // "Called back shortly after we spoke to tell me" admits a matrix purpose adjunct.
  if (temporal) return /^(?:before|after)$/u.test(firstWord(phrase.children[1]))
    && temporal.children[0]?.label === 'NP' && temporal.children.some(isFiniteVerbPhrase)
    && /^(?:call|calls|called|calling)$/u.test(word) ? 'advcl' : undefined;
  if (directional) return [word, ...fallbackLemmas(word, 'verb')].some(lemma => directionalGoalVerbs.has(lemma)) ? 'advcl' : undefined;
  if (beForms.has(word) || haveDoForms.has(word) || preposition === 'by' && head.label !== 'VBN') return;
  if (selectsInfinitive(word)) return 'xcomp';
  if (takesObjectControl(word)) return head.label === 'VBN' || node.children.slice(0, boundary).some(child => child.label === 'NP') ? 'xcomp' : undefined;
  return 'advcl';
}

const isLeaf = (node: RawNode) => node.children.length === 0;
const tags = new Set(['CC', 'CD', 'DT', 'EX', 'IN', 'JJ', 'JJR', 'JJS', 'MD', 'NN', 'NNS', 'NNP', 'NNPS', 'PDT', 'POS',
  'PRP', 'PRP$', 'RB', 'RBR', 'RBS', 'RP', 'TO', 'UH', 'NFP', 'VB', 'VBD', 'VBG', 'VBN', 'VBP', 'VBZ', 'WDT', 'WP', 'WP$', 'WRB']);
const isTag = (label: string) => tags.has(label);
const isPreterminal = (node: RawNode) => node.children.length === 1 && node.children[0].children.length === 0 && isTag(node.label);
const phrases = new Set(['NP', 'VP', 'PP', 'AP', 'ADJP', 'ADVP', 'S', 'SBAR', 'TP', 'CP', 'PRT', 'WHNP', 'WHADVP', 'WHADJP', 'WHPP', 'WhP', 'ConjP']);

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

export function gerundCompound(modifier: string, head: string, afterSelector = false) {
  return modifier.endsWith('ing') && !!head && [head, ...fallbackLemmas(head, 'noun')]
    .some(noun => gerundCompounds.has(modifier + '_' + noun)
      && !(afterSelector && alternatingCompounds.has(modifier + '_' + noun)));
}

// OEWN's via-ger inventory is not exhaustive. Include common additional
// selectors from https://learnenglish.britishcouncil.org/free-resources/grammar/english-grammar-reference/verbs-followed-ing-form
const otherGerundSelectors = new Set('detest dislike fancy hate love mind miss practice practise'.split(' '));
export function selectsGerund(governor: string) {
  return [governor, ...fallbackLemmas(governor, 'verb')].some(lemma => gerundSelectors.has(lemma) || otherGerundSelectors.has(lemma));
}

// A lexicalized object or location is evidence for parallel nouns.
// With no such evidence, require two verbs that each license an object.
export function parallelGerunds(governor: string, a: string, first: string, b: string, second: string) {
  if (!a.endsWith('ing') || !b.endsWith('ing')) return;
  const left = gerundCompound(a, first), right = gerundCompound(b, second);
  if (left || right) {
    if ((left || artifactNouns.has(first)) && (right || artifactNouns.has(second))) return 'NP';
    return;
  }
  if (selectsGerund(governor) && [a, b].every(word => fallbackLemmas(word, 'verb').some(lemma => directObjectFrames.has(lemma)))) return 'VP';
}

export const filledPause = /^(?:[Uu]h+|[Uu]m+|[Ee]rm+|[Hh]mm+)$/u;
export const pairedPause = (open: string, filler: string, close: string) =>
  filledPause.test(filler) && (/^(?:,|—|–|--)$/u.test(open) ? close === open : bracketPairs.has(open) && close === bracketPairs.get(open));
export const discourseAdverb = /^(?:however|nevertheless|nonetheless|moreover|furthermore|therefore|consequently|otherwise|instead|meanwhile|indeed)$/iu;

export function isExceptivePhrase(node: RawNode) {
  const [other, complement] = node.children;
  return node.label === 'ADJP' && node.children.length === 2 && other.label === 'JJ' && firstWord(other) === 'other'
    && complement.label === 'PP' && firstWord(complement) === 'than' && complement.children[1]?.label === 'NP';
}

export function commaDelimitedAdjunct(node: RawNode | undefined) {
  if (node?.label !== 'PRN' || node.children.length !== 3 || node.children[0].label !== node.children[2].label) return;
  if (node.children[1].label === 'ADJP' && [',', ':'].includes(node.children[0].label)) return node.children[1];
  if (node.children[0].label !== ',' && node.children[0].label !== ':') return;
  const adjunct = node.children[1];
  if (adjunct.label === 'ADVP' || adjunct.label === 'PP' || adjunct.label === 'S' || asAsideBody(adjunct)) return adjunct;
}

function dateHead(node: RawNode) {
  if (!['NP', 'NP-TMP'].includes(node.label) || !node.children.every(child => child.children.length === 1 && isLeaf(child.children[0]))) return;
  return calendarDateHead(node.children.map(child => child.children[0].label));
}

// Labeled entities, e.g. page 12 or Figure B, use an identifier, not
// a quantity. https://universaldependencies.org/en/dep/nmod-desc.html
const numberedKinds = new Set(('chapter page part volume section article clause paragraph figure table example line item question exercise problem equation'
  + ' version model type method factor level stage phase step grade class game episode season room floor gate terminal platform door route flight track district number no. fig. vol.'
  + ' appendix attachment exhibit panel category group option plan point vitamin letter variable sample condition').split(' '));
export function numberedEntity(word: string, number: string) {
  if (!/^(?:\d|[A-Z]$)/u.test(number)) return false;
  const noun = word.toLowerCase();
  return (numberedKinds.has(noun) || numberedKinds.has(noun.replace(/(ss)es$|s(?=\.?$)/u, '$1')))
    && (/^[A-Z]$/u.test(number) || /^\d+(?:\.\d+)*[a-z]?$/iu.test(number) || !!numericRange(number));
}

function identifyingNumber(parent: RawNode, number: RawNode) {
  if (parent.label !== 'NP' || number.label !== 'CD' && number.label !== 'NNP' || parent.children.at(-1) !== number) return false;
  const name = parent.children.at(-2);
  return !!name && /^NN/u.test(name.label) && isPreterminal(number) && numberedEntity(firstWord(name), number.children[0].label);
}

function commaConjuncts(node: RawNode) {
  return (node.label === 'NP' || node.label === 'ADJP') && node.children.length >= 3 && node.children.length % 2 === 1
    && node.children.every((child, index) => child.label === (index % 2 ? ',' : node.label));
}

export function isNominalList(node: RawNode) {
  return node.label === 'NP' && commaConjuncts(node);
}

function isNominalApposition(node: RawNode) {
  if (node.label !== 'NP') return false;
  if (node.children.length === 3 && node.children[1].label === ':') {
    return node.children[0].label === 'NP' && node.children[2].label === 'NP';
  }
  return node.children.length === 4 && node.children.every((child, index) => child.label === (index % 2 ? ',' : 'NP'));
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
  WHNP: ['last', /^(?:NNP?S?|NOM|NX|NP)$/u, /^(?:WP\$?|WDT)$/u],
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
  if (commaConjuncts(node) || isNominalApposition(node)) return 0;
  if (node.label === 'NP' && node.children.at(-1)?.label === 'NNP' && identifyingNumber(node, node.children.at(-1)!)) return node.children.length - 2;
  if (node.label === 'ADVP' && adverbialAmount(node)) return node.children.length - 1;
  if (node.label === 'ADVP' && postposedDegree(node)) return 0;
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
const haveDoForms = new Set(['have', 'has', 'had', 'having', "'d", 'do', 'does', 'did']);
const verbTargets = new Set(['VP']);
const predicateTargets = new Set(['VP', 'ADJP', 'NP', 'WHNP', 'PP', 'ADVP']);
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
  if (part && (part.label === 'VP' && infinitiveMarker(part) >= 0
    || part.label === 'SBAR' && (part.children[0]?.label === 'IN' && ['that', 'whether'].includes(firstWord(part))
      || /^WH/u.test(part.children[0]?.label) && part.children.some(child => child.label === 'S' && child.children.some(isFiniteVerbPhrase)))
    || part.label === 'S' && (part.children[0]?.label === '``' || node.children[index - 1]?.label === ':'))) return index;
  return -1;
}

// Stance, frequency and degree modifiers can precede a locative
// predicate. Locatives themselves ("here", "away") are not on this list.
export const medialAdverb = (word: string) =>
  /^(?:not|n't|still|already|just|also|even|only|often|never|always|sometimes|almost|indeed|now|once|yet|no longer)$/u.test(word)
  || /ly$/u.test(word) && word !== 'early';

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
    const predicate = node.children.findIndex((part, i) => i > head && ['VP', 'NP', 'ADJP', 'WHADVP'].includes(part.label));
    if (predicate >= 0) return predicate;
    // A stance, frequency or degree adverb intervening between the
    // copula and a PP is not itself the locative predicate.
    const adverb = node.children[head + 1], location = node.children[head + 2];
    if (adverb?.label === 'ADVP' && location?.label === 'PP' && !frequencyAdverb(adverb)) {
      const word = wordKey(lexicalHead(adverb));
      if (medialAdverb(word) || word === 'longer' && firstWord(adverb) === 'no') return head + 2;
    }
  }
  for (let index = head + 1; index < node.children.length; index++) {
    const part = node.children[index];
    // An overt object before the next predicate licenses lexical have or do.
    if (node.label === 'VP' && part.label === 'NP' && haveDoForms.has(word)) return head;
    // Obligation have selects an infinitive. Perfect have selects
    // a participle and continues to raise to T.
    if (part.label === 'VP' && /^(?:have|has|having|had)$/u.test(word)
      && (markedInfinitive(part) || part.children[0]?.label === 'TO' || elidedInfinitive(part))) return head;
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
  const [head, object, ...rest] = node.children.filter(part => part.label !== 'ADVP' && !isPunctuation(part.label));
  if (head?.label === 'VB') return true;
  if (head?.label !== 'VBP' || rest.length) return false;
  const word = wordKey(firstWord(head));
  if (word === 'do' && object?.label === 'SBAR' && object.children[0]?.label === 'IN') return true;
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
export const locativeAdverb = /^(?:here|there|away|back|off|somewhere|anywhere|nowhere|everywhere|in|out|up|down|home|inside|outside|upstairs|downstairs|nearby|abroad)$/u;
const objectBeforePp: Record<string, readonly string[]> = {
  put: locativeObjectPrepositions, place: locativeObjectPrepositions, set: locativeObjectPrepositions,
  carry: locativeObjectPrepositions, store: locativeObjectPrepositions, rub: ['on', 'against', 'with'],
  ask: ['for'], accuse: ['of'], deprive: ['of'], provide: ['with'], protect: ['from'], compare: ['with', 'to'],
  introduce: ['to'], give: ['to'], send: ['to'], say: ['about'], tell: ['about'], inform: ['about'], warn: ['about'], remind: ['of'],
  buy: ['for'], sell: ['for'], mistake: ['for'], intend: ['for'], make: ['of', 'from'],
  confuse: ['with'], associate: ['with'], connect: ['with', 'to'], distinguish: ['from'], separate: ['from'],
  classify: ['as'], consider: ['as'], describe: ['as'], identify: ['as'], know: ['as'], label: ['as'],
  name: ['as'], recognize: ['as'], regard: ['as'], see: ['as'], treat: ['as'], view: ['as'],
};
const verbPrepositions: Record<string, readonly string[]> = {
  agree: ['on', 'to', 'with'], apologize: ['for'], ask: ['for'], believe: ['in'], belong: ['to'], coincide: ['with'], consist: ['of'],
  count: ['on'], deal: ['with'], depend: ['on', 'upon'], listen: ['to'], look: ['at', 'after', 'for'],
  object: ['to'], refer: ['to'], rely: ['on', 'upon'], speak: ['about'], talk: ['about'], wait: ['for'], work: ['on', 'with'],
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

// Nominal selection is shared by the chart, dependency model and X-bar
// projection. Store lemmas once so the same frame covers inflected nouns.
const relationalPairs = new Set('link gap contrast comparison distinction difference division border boundary relation relationship connection correlation interaction association conflict dispute agreement disagreement negotiation talk tie balance tension contact cooperation competition communication trade'.split(' '));
const nominalFrames: Record<string, ReadonlySet<string>> = {
  between: relationalPairs,
  among: relationalPairs,
  about: new Set('story rumor rumour report question idea debate concern book information detail news decision discussion conversation doubt advice knowledge article paper film song'.split(' ')),
  at: new Set('attempt effort look glance'.split(' ')),
  for: new Set('evidence support respect reason demand request requirement need opportunity plan proposal application justification responsibility search basis criteria criterion potential method strategy funding payment preference preparation explanation desire candidate substitute replacement'.split(' ')),
  of: new Set('possibility risk method process act cost chance means idea practice art fear task'.split(' ')),
  with: new Set('relationship connection association conflict agreement disagreement contact compliance accordance problem experience difficulty trouble interaction interview discussion conversation meeting negotiation link tie cooperation communication'.split(' ')),
  to: new Set('introduction solution answer approach response access reference contribution reaction threat objection alternative relation right assistance commitment opposition connection link respect regard challenge barrier invitation'.split(' ')),
  on: new Set('effect impact paper report work restriction influence emphasis focus information debate attack research study article pressure limit dependence reliance advice'.split(' ')),
  in: new Set('interest difference change increase decrease decline delay growth reduction progress involvement role participation investment improvement belief confidence trust faith success advance variation expertise experience'.split(' ')),
  over: new Set('control power authority dispute debate concern conflict influence advantage'.split(' ')),
  into: new Set('insight investigation inquiry research entry division'.split(' ')),
  against: new Set('attack charge claim case campaign protest sanction discrimination violence action evidence protection resistance struggle'.split(' ')),
  from: new Set('departure protection freedom withdrawal recovery distance absence separation exclusion exemption'.split(' ')),
};

export const unitSymbol = /^(?:mm|cm|km|kg)$/u;
export const rateUnit = (word: string) => isDurationNoun(word) || unitSymbol.test(word)
  || /^(?:times|seconds?|dollars?|euros?|pounds?|cents?|yen|miles?|kilomet(?:re|er)s?|met(?:re|er)s?|lit(?:re|er)s?|gallons?|grams?|kilograms?)$/u.test(word);
export const numeralScales = ['hundred', 'thousand', 'million', 'billion', 'trillion'];
const lengthUnit = /^(?:feet|foot|inch(?:es)?|yards?|miles?|(?:milli|centi|kilo)?met(?:re|er)s?|mm|cm|km|″|′′|")$/u;
export function degreeMeasure(unit: string, adjective: string) {
  if (isDurationNoun(unit) || /^(?:seconds?|decades?|centur(?:y|ies))$/u.test(unit)) {
    return /^(?:old(?:er)?|young(?:er)?|long(?:er)?|short(?:er)?|late(?:r)?|early|earlier|overdue)$/u.test(adjective);
  }
  if (/^(?:kilograms?|pounds?|grams?|ounces?|kg|lbs?)$/u.test(unit)) return /^(?:heavy|heavier|light(?:er)?)$/u.test(adjective);
  return lengthUnit.test(unit)
    && /^(?:high(?:er)?|tall(?:er)?|long(?:er)?|deep(?:er)?|thick(?:er)?|wide(?:r)?|short(?:er)?|low(?:er)?)$/u.test(adjective);
}

export function selectsNominalPreposition(noun: string, prep: string) {
  if (prep === 'of' && unitSymbol.test(noun)) return true;
  if (!Object.hasOwn(nominalFrames, prep)) return false;
  const frame = nominalFrames[prep];
  return frame.has(noun) || noun.endsWith('s') && fallbackLemmas(noun, 'noun').some(lemma => frame.has(lemma));
}

export const relationalOf = /^(?:portraits?|pictures?|photographs?|photos?|images?|drawings?|statues?|students?|professors?|teachers?|members?|owners?|parts?|pieces?|species)$/u;
export const propositionalNoun = /^(?:claims?|facts?|ideas?|beliefs?|news|assumptions?|evidence|support|possibilit(?:y|ies)|hopes?|fears?|rumou?rs?|suggestions?|hypothes[ie]s|promises?|proposals?|assurances?|predictions?|decisions?|conclusions?|notions?|doubts?|expectations?|impressions?|grounds|reminders?|announcements?|requirements?|demands?|feelings?|convictions?|concerns?|recommendations?)$/u;

const adjectivePrepositions: Record<string, RegExp> = {
  about: /^(?:anxious|careful|concerned|curious|happy|serious|sorry|worried)$/u,
  for: /^(?:eligible|famous|late|ready|responsible|sorry|suitable)$/u,
  from: /^(?:far|distant|different|distinct|absent)$/u,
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

export const hasAdjectivalFrame = (word: string) => Object.values(adjectivePrepositions).some(pattern => pattern.test(word));

const evaluativeOfAdjectives = new Set('brave careless clever considerate foolish generous good irresponsible kind mean nice polite rude selfish silly smart stupid thoughtful unreasonable'.split(' '));
const extrapositionAdjectives = new Set('awkward customary dangerous desirable difficult easy essential fair hard helpful important impossible inadvisable interesting logical natural necessary normal odd possible prudent rational rare reasonable sensible strange surprising tough unfair unnecessary unusual useful vital worthwhile worrying'.split(' '));
export const infinitiveAdjective = /^(?:likely|unlikely|able|unable|apt|certain|sure|bound|eager|willing|ready|about|due|happy|reluctant|pleased|keen)$/u;
const forInfinitiveAdjectives = new Set(['anxious', 'eager', 'keen', 'ready', 'willing']);
export const selectsEvaluativeOf = (word: string) => evaluativeOfAdjectives.has(word);
const licensesAdjectivalExtraposition = (word: string) => selectsEvaluativeOf(word) || extrapositionAdjectives.has(word);
export const licensesInfinitiveExtraposition = (word: string) => licensesAdjectivalExtraposition(word)
  || /^(?:better|best|easier|harder|fine|great|okay|safe|wise|unwise)$/u.test(word);
export const impersonalRaising = /^(?:seem(?:s|ed|ing)?|appear(?:s|ed|ing)?)$/u;
// A passive report with a finite content clause can have dummy "it".
export const isImpersonalReport = (word: string) =>
  /^(?:said|thought|believed|reported|assumed|expected|known|noted|observed|claimed|estimated|argued|suggested|announced|agreed|confirmed|understood|acknowledged|emphasi[sz]ed|demonstrated|shown|proved|proven|decided|hoped|feared|predicted|alleged)$/iu.test(word);
export const licensesFiniteExtraposition = (word: string) => extrapositionAdjectives.has(word)
  || /^(?:apparent|certain|clear|crucial|evident|good|inevitable|likely|obvious|true|unclear|unlikely)$/u.test(word);
export const selectsAdjectivalForClause = (word: string) => licensesInfinitiveExtraposition(word) || forInfinitiveAdjectives.has(word);

// X-bar trees label terminals with lexical categories, not Penn Treebank part-of-speech tags.
const xbarTerminals: Record<string, string> = {
  DT: 'Det', PDT: 'Det', PRP$: 'Det', POS: 'D',
  JJ: 'A', JJR: 'A', JJS: 'A',
  NN: 'N', NNS: 'N', NNP: 'N', NNPS: 'N', PRP: 'N',
  VB: 'V', VBD: 'V', VBG: 'V', VBN: 'V', VBP: 'V', VBZ: 'V',
  MD: 'T', IN: 'P', TO: 'T', RP: 'Prt', CC: 'Conj', CD: 'Num',
  RB: 'Adv', RBR: 'Adv', RBS: 'Adv', WRB: 'Adv', EX: 'D',
  WDT: 'Det', WP: 'N', WP$: 'Det', UH: 'Int',
};

// PTB phrase labels that X-bar renames.
const xbarPhrases: Record<string, string> = { ADJP: 'AP', ADVP: 'AdvP', NOM: "N'" };

const xbarTerminal = (label: string) => Object.hasOwn(xbarTerminals, label) ? xbarTerminals[label] : label;

// WH marks extraction in a treebank label. The head still determines the
// projection. Share these decisions with the configurable theory converter.
export function whNominalParts<T extends {label:string;children:T[]}>(parts:T[]): T[] {
  const [marker,body,...rest] = parts;
  if (!marker) return parts;
  const tag = withoutIndex(marker.label);
  if (tag === 'WHNP' && body?.label === 'PP') return whNominalParts([...marker.children,body,...rest]);
  const noun = body && ['NOM','NP'].includes(withoutIndex(body.label)) && body.children.length > 0;
  if (tag === 'WRB' && noun && /^JJ/u.test(body.children[0].label)) {
    const [degree,...nominal] = body.children;
    return [{...body,label:'WHADJP',children:[marker,degree]},...nominal,...rest];
  }
  if (!['WDT','WP','WP$'].includes(tag)) return parts;
  const determiner = body && (noun || /^(?:NN|JJ|CD|ADJP|QP)/u.test(body.label))
    && !/^else$/iu.test(body.children[0]?.label ?? '');
  const label = determiner ? tag === 'WP$' ? 'PRP$' : 'DT' : 'PRP';
  const complement = noun ? [...body.children,...rest] : parts.slice(1);
  if (complement[0]?.label === 'NP' && complement[1]?.label === 'PP' && complement[0].children.every(part => /^NN/u.test(part.label)))
    complement.splice(0,1,...complement[0].children);
  if (complement.length === 1 && complement[0].label === 'CD' && /^one$/iu.test(complement[0].children[0]?.label ?? ''))
    return [{...marker,label},{...complement[0],label:'NN'}];
  return [{...marker,label},...complement];
}

export function whModifier(label:string, parts:RawNode[]) {
  if (label !== 'WHADJP' && label !== 'WHADVP') return;
  return label === 'WHADJP' || /^(?:ADJP|AP|JJ[RS]?)$/u.test(parts[1]?.label ?? '') ? 'AP' : 'AdvP';
}

// Normalize the chart's intermediate categories after gap assignment. Keep
// the parser input untouched for dependency and CCG derivations.
export function treebankLabels(root:RawNode):RawNode {
  const adjectiveGaps = new Set<number>();
  const adverbGaps = new Set<number>();
  const passiveSubjects = new Map<RawNode, string>();
  function patient(predicate: RawNode, gap: string) {
    if (hasTraceAt(predicate,labelIndex(gap)!)) return;
    const stranded = predicate.children.find(part => part.label === 'PP' && part.children.length === 1
      && /^(?:IN|TO)$/u.test(part.children[0].label));
    passiveSubjects.set(stranded ?? predicate,gap);
  }
  function collect(node:RawNode) {
    if (node.label === 'ADVP' && node.children.length === 1 && isTraceLabel(node.children[0].label))
      adverbGaps.add(labelIndex(node.children[0].label)!);
    // A subject extracted by WH movement is itself the landing site of
    // passive movement. Add the lower occurrence only to phrase analyses.
    if (node.label === 'S' || node.label === 'SQ') {
      const predicate = node.label === 'SQ' ? node : node.children.find(part => part.label === 'VP');
      const passive = passiveParticiple(predicate);
      if (passive) {
        const subject = node.children[0].label;
        const gap = isTraceLabel(subject) ? subject : passive.children.find(part=>isTraceLabel(part.label))?.label;
        if (gap) {
          patient(passive,gap);
          // Parallel participles under the same auxiliary share the
          // promoted argument. Never propagate into an independent S.
          let host=predicate;
          while (host && !host.children.includes(passive)) host=auxiliaryComplement(host).inner;
          if (host && coordinationIndex(host)>0) for (const other of host.children) {
            if (other===passive || other.label!=='VP') continue;
            const target = passiveParticiple(other) ?? (auxiliaryComplement(other).verb?.label==='VBN' ? other : undefined);
            if (target) patient(target,gap);
          }
        }
      }
    }
    node.children.forEach(collect);
  }
  collect(root);
  function visit(node:RawNode,parent?:string):RawNode {
    if (!node.children.length) return node;
    let label = node.label;
    if (label === 'NP' && parent === 'VP' && node.children.length === 1) {
      const only = node.children[0];
      if (only.label === 'WHNP') return visit(only,parent);
      if (/^(?:WP|WDT)$/u.test(only.label) && /^(?:who|what|which)$/u.test(firstWord(only))) label = 'WHNP';
    }
    if (label === 'SBARQ' && node.children[0]?.label === '``' && node.children.at(-1)?.label === 'SQ') {
      const sq = node.children.at(-1)!;
      if (sq.children.at(-1)?.label === "''") {
        const end = sq.children.findLastIndex(part => !isPunctuation(part.label)) + 1;
        node = { ...node, children: [...node.children.slice(0,-1),{...sq,children:sq.children.slice(0,end)},...sq.children.slice(end)] };
      }
    }
    if ((label === 'FRAG' || label === 'INTJ') && node.children[0]?.label === 'WRB' && node.children.slice(1).every(part => isPunctuation(part.label))) {
      return { label:'FRAG', children:[{label:'WHADVP',children:[node.children[0]]},...node.children.slice(1)] };
    }
    // Preserve a single relative-clause subject under binary projection.
    // CCG retains the separate functor for a floating quantifier.
    if (label === 'SBAR' && parent === 'NP' || label === 'S' && parent === 'SBAR') {
      const [subject, second, third] = node.children;
      if (subject?.label === 'NP' && /^(?:they|we|you)$/u.test(firstWord(subject))) {
        const split = third?.label === 'VP' && second.label === 'NP' && node.children.length === 3;
        const [pronoun, quantifier] = split ? [subject,second] : subject.children;
        const word = quantifier?.label === 'NP' ? quantifier.children[0] : quantifier;
        if (pronoun?.label === 'NP' && word && (quantifier.label !== 'NP' || quantifier.children.length === 1)
          && isPreterminal(word) && /^(?:both|all)$/u.test(firstWord(word))
          && (split ? second.children.length === 1 : subject.children.length === 2 && second?.label === 'VP')) {
          const combined = { label:'NP', children: [...pronoun.children,{...word,label:'PDT'}] };
          node = { ...node, children: [combined,...node.children.slice(split ? 2 : 1)] };
        }
      }
    }
    if (whModifier(label,node.children) === 'AP') {
      label = 'WHADJP';
      const mark = labelIndex(wordOf(node.children[0]).label);
      // Flat adverbs share a spelling with adjectives. Respect an overt
      // adverbial gap in “how fast did he run” vs “how fast is he”.
      const [degree,body] = node.children;
      if (mark && adverbGaps.has(mark) && body?.label === 'ADJP' && body.children.length === 1 &&
          /^(?:fast|hard|high|low|early|late|far|long|often|well|deep|close)$/u.test(firstWord(body))) {
        return {...node,label:'WHADVP',children:[degree,{...body,label:'ADVP',children:[{...body.children[0],label:'RB'}]}]};
      }
      if (mark) adjectiveGaps.add(mark);
    }
    if (label === 'PP' && (parent === 'SBARQ' || parent === 'SBAR') &&
        node.children.some(part=>part.label === 'WHNP')) label = 'WHPP';
    const gap = node.children[0].label;
    if (label === 'ADVP' && node.children.length === 1 && isTraceLabel(gap) &&
        adjectiveGaps.has(labelIndex(gap)!)) label = 'ADJP';
    const children = node.children.map(part=>visit(part,label));
    const subject = passiveSubjects.get(node);
    if (subject) {
      children.splice(passiveArgumentPosition(node),0,{label:subject,children:[]});
      return {...node,label,children};
    }
    return label === node.label && children.every((part,i)=>part === node.children[i]) ? node : {...node,label,children};
  }
  return visit(root);
}

export function coordinatedClauses(node:RawNode) {
  const [first,join,last]=node.children;
  return node.label==='S' && node.children.length===3 && join.label==='CC' && [first,last].every(part=>
    part.label==='S' && part.children.length===2 && part.children[0].label==='NP'
    && part.children[1].label==='VP' && part.children[1].children[0]?.label==='VB');
}

// A coordination projects a conjunction phrase rather than piling the conjuncts under one X.
function coordinationIndex(node: RawNode) {
  if (node.children.length < 3) return -1;
  const index = node.children.findIndex(child => child.label === 'CC');
  return index > 0 && index < node.children.length - 1 && leftConjunctIndex(node, index) >= 0 ? index : -1;
}

function leftConjunctIndex(node: RawNode, coordinator: number) {
  return node.children.slice(0, coordinator).findLastIndex(child => child.label !== 'PRN' && !isPunctuation(child.label));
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

export function hasTraceAt(node: RawNode, index: number): boolean {
  return isTraceLabel(node.label) && labelIndex(node.label) === index || node.children.some(child => hasTraceAt(child, index));
}

function coordinatedPossessives(node: RawNode) {
  return node.label === 'NP' && node.children[0]?.label === 'PRP$' && node.children[1]?.label === 'CC'
    && node.children[2]?.label === 'PRP$';
}

function baseNP(node: RawNode): RawNode {
  // Unwrap determiner scope for integrated modifiers. Keep comma and coordination boundaries.
  let parts = node.children;
  if (parts.length === 1 && parts[0].label === 'DT' && /^(?:this|that|these|those)$/u.test(firstWord(node)))
    parts = [{ ...parts[0], label: 'PRP' }];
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
  const hasSpecifier = head > 0 && (specifiers.has(parts[0].label) || children[0].label === 'DP' || coordinatedPossessives(parts[0]));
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
  // Keep a recipient and an interrogative complement in distinct
  // positions, just as in the configurable binary projection.
  if (category === 'V' && head === 0 && children.length === 3 && children[1].label === 'NP'
    && node.children[2].label === 'SBAR' && /^WH/u.test(node.children[2].children[0]?.label ?? '')
    && takesRecipientClause(firstWord(headChild))) {
    const lower = { label: 'V', children: [{ label: '\0head', children: [] }] };
    const vp = { label: 'VP', children: [children[1], { label: barLabel, children: [lower, children[2]] }] };
    return { label: phrase, children: [{ label: barLabel, children: [children[0], vp] }] };
  }
  const inner: RawNode = { label: barLabel, children: [children[head]] };
  let bar = recursive && children[head].children.length === 1 && children[head].children[0].label === barLabel
    ? children[head].children[0] : inner;
  for (let index = head + 1; index < children.length; index++) {
    // A passive or raised copula can leave an argument gap followed
    // by a retained complement. The lower V′ already has two daughters.
    const occupied = index > head + 1 && isTraceLabel(node.children[head + 1].label)
      && (headChild.label === 'VBN' || headChild.children[0]?.label === '\0head');
    if (bar === inner && !occupied && !isProjectionAdjunct(node, index, head, category)) inner.children.push(children[index]);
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

const auxiliaryWord = /^(be|am|is|are|was|were|been|being|have|has|had|do|does|did|will|would|can|could|may|might|shall|should|must)$/i;

const beforeVerb = (part: RawNode) => ['ADVP', 'PP', 'PRN', 'RB', 'ADJX', 'NP-TMP'].includes(part.label) || isPunctuation(part.label);

function elidedInfinitive(node: RawNode) {
  return node.label === 'VP' && node.children.at(-1)?.label === 'TO' && node.children.slice(0, -1).every(beforeVerb);
}

export function infinitiveMarker(vp: RawNode) {
  const at = vp.children.findIndex(child => !beforeVerb(child));
  return vp.children[at]?.label === 'TO' && vp.children[at + 1]?.label === 'VP' ? at : -1;
}

// A coordinated complement can be selected as a whole without
// raising the marker of either conjunct out of its own projection.
export function markedInfinitive(vp: RawNode): boolean {
  if (infinitiveMarker(vp) >= 0) return true;
  return coordinationIndex(vp) > 0 && vp.children[0].label === 'VP' && vp.children.at(-1)?.label === 'VP'
    && vp.children.every(child => child.label === 'VP' ? markedInfinitive(child) : child.label === 'CC' || isPunctuation(child.label));
}

// Follow only the initial VP spine. A finite auxiliary cannot raise
// from inside an infinitive, a complement or one arm of a coordination.
function leadingVerb(vp: RawNode): RawNode | undefined {
  const head = vp.children.find(child => !beforeVerb(child));
  if (!head) return;
  if (verbal.has(head.label)) return head;
  if (head.label === 'VP' && !vp.children.some(part => part.label === 'CC' || part.label === 'CONJP')) return leadingVerb(head);
}

// Keep all material preceding the head in surface order, including
// parentheticals on a higher VP. Leave a gap only for a V-origin head.
function raiseAuxiliary(vp: RawNode, verb: RawNode, prefix: RawNode[]): RawNode | undefined {
  const at = vp.children.findIndex(part => !beforeVerb(part));
  prefix.push(...vp.children.slice(0, at).map(asXbar));
  const children = vp.children.slice(at + 1);
  if (vp.children[at] === verb) {
    if (verb.label !== 'MD' && !['do', 'does', 'did'].includes(wordKey(firstWord(verb)))) {
      children.unshift({ label: 'VB', children: [{ label: '\0head', children: [] }] });
    }
  } else {
    const rest = raiseAuxiliary(vp.children[at], verb, prefix);
    if (rest) children.unshift(rest);
  }
  if (children.length === 1 && children[0].label === 'VP') return children[0];
  if (children.length) return { label: 'VP', children };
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
  || (isPreterminal(verb) && (beForms.has(firstWord(verb)) || firstWord(verb) === "'s")
    && (phrase.children.some(child => predicateTargets.has(child.label) || isTraceLabel(child.label)) || copularClauseIndex(phrase) >= 0));

// A declarative clause becomes TP; an auxiliary raises to T, as in X-bar analyses.
function clauseToTp(node: RawNode, keepAuxiliary = false, markedThat = false): RawNode {
  const subjectClause = clausalSubject(node);
  const vpIndex = node.children.findIndex(child => child.label === 'VP' && child !== subjectClause);
  if (vpIndex < 0) {
    const mapped = node.children.map(child => isTraceLabel(child.label) ? { label: 'NP', children: [child] } : asXbar(child));
    // Avoid wrapping a lone TP in a second TP.
    if (mapped.length === 1 && ['TP', 'CP'].includes(mapped[0].label)) return mapped[0];
    return { label: 'TP', children: keepAuxiliary ? [...mapped, { label: "T'", children: [{ label: 'T', children: [] }] }] : mapped };
  }
  // An infinitival VP already projects a tense layer.
  if (node.children.length === 1 && !keepAuxiliary) return asXbar(node.children[0]);
  const vp = node.children[vpIndex];
  // Project the VP once, after determining whether its head raises.
  const mapped = node.children.map(child => child === vp ? child
    : isTraceLabel(child.label) ? { label: 'NP', children: [child] } : asXbar(child));
  // Keep the auxiliary inside its infinitival clause, as in "him to be honest".
  if (!keepAuxiliary && infinitiveMarker(vp) >= 0 && coordinationIndex(vp) < 0) {
    return { label: 'TP', children: [...mapped.slice(0, vpIndex), ...asXbar(vp).children, ...mapped.slice(vpIndex + 1)] };
  }
  const verb = leadingVerb(vp);
  let rest: RawNode | undefined = vp;
  let tChildren: RawNode[];
  const hoisted: RawNode[] = [];
  if (!keepAuxiliary && verb && raisesToT(verb, vp)) {
    rest = raiseAuxiliary(vp, verb, hoisted);
    tChildren = [wordOf(verb)];
  } else tChildren = [{ label: markedThat && verb?.label === 'VB' ? 'subj' : tenseOf(verb), children: [] }];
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
  const subjunctive = body.label === 'S' && cHead.label.toLowerCase() === 'that'
    && body.children.some(part => part.label === 'VP' && part.children[0]?.label === 'VB');
  const embedded = body.children.length ? [subjunctive ? clauseToTp(body, false, true) : asXbar(body)] : [];
  const cBar: RawNode = { label: "C'", children: [
    { label: 'C', children: [cHead] }, ...prefix.slice(headAt + 1).map(asXbar), ...embedded,
    ...(clauseAt >= 0 ? node.children.slice(clauseAt + 1).map(asXbar) : []),
  ] };
  return { label: 'CP', children: [...prefix.slice(0, headAt).map(asXbar), cBar] };
}

// A question becomes CP: the fronted auxiliary sits in C, and the rest is the same TP analysis.
function questionToCp(node: RawNode): RawNode {
  // In situ WH phrases, including the complement of a final PP, stay
  // in the clause. Only a WH phrase before the subject or verb fronts.
  const clauseAt = node.children.findIndex(child => verbal.has(child.label) || ['NP', 'VP', 'S', 'SQ'].includes(child.label));
  const whAt = node.children.findIndex((child, index) => (clauseAt < 0 || index < clauseAt)
    && (['WHNP', 'WHADVP', 'WHADJP', 'WHPP', 'WDT'].includes(child.label)
      || child.label === 'PP' && child.children.some(item => item.label === 'WHNP')));
  // The rest of the question is one clause; a fronted auxiliary raises out of its left edge.
  const front = node.children.slice(0, whAt + 1);
  const remainder = node.children.slice(whAt + 1);
  if (!remainder.length) return { label: 'CP', children: front.map(asXbar) };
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
  // A contracted negative travels with the inverted head, never as a
  // second subject or as part of the post-subject predicate.
  const clitic = aux && body.children[auxAt + 1];
  const negative = clitic && invertedNegation(clitic) ? clitic : undefined;
  if (negative) body = { ...body, children: body.children.filter(part => part !== negative) };
  if (auxAt > 0) {
    front.push(...body.children.slice(0, auxAt));
    body = { ...body, children: body.children.slice(auxAt) };
  }
  const shared = aux && /^(?:do|does|did)$/u.test(firstWord(aux)) && body.children.length===2 && coordinatedClauses(body.children[1]);
  let clause = shared ? asXbar(body.children[1])
    : clauseToTp({ label: 'S', children: body.children.filter(child => child !== aux) }, aux !== undefined);
  const subjectAt = body.children.findIndex(child => child.label === 'NP');
  const tail = body.children.slice(subjectAt + 1).filter(child => child !== aux);
  const possessive = invertedPossession({ label: 'SQ', children: body.children });
  const word = aux && firstWord(aux);
  const verbalAuxiliary = aux && word && (
    (beForms.has(word) || word === "'s") && (tail.some(child => predicateTargets.has(child.label))
      || copularClauseIndex({ label: 'VP', children: [aux, ...tail] }, 0) >= 0)
    || ['have', 'has', 'had'].includes(word) && tail.some(child => child.label === 'VP')
  );
  if (aux && subjectAt >= 0 && (possessive || verbalAuxiliary)) {
    // The overt auxiliary is already in C. Do not realize it again in
    // a lower VP if an intervening argument obscures its head.
    const head = { label: aux.label, children: [{ label: '\0head', children: [] }] };
    const boundary = tail.findLastIndex(child => !isPunctuation(child.label)) + 1;
    clause = clauseToTp({ label: 'S', children: [
      ...body.children.slice(0, subjectAt).filter(child => child !== aux), body.children[subjectAt],
      { label: 'VP', children: [head, ...tail.slice(0, boundary)] }, ...tail.slice(boundary),
    ] }, true);
  }
  // A fronted auxiliary leaves a T position; V-origin auxiliaries also keep their lower head.
  if (aux) {
    for (const tp of questionClauses(clause)) {
      const t = tp.children.find(child => child.label === "T'")?.children[0];
      if (t?.label === 'T') t.children = [{ label: '\0head', children: [] }];
    }
  }
  const head: RawNode = { label: 'C', children: aux ? [wordOf(aux)] : [{ label: '∅', children: [] }] };
  const cBar: RawNode = { label: "C'", children: [negative ? { label: 'C', children: [head, asXbar(negative)] } : head, clause] };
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
      if (question && (prefix.length === 0 && ['SQ', 'SBARQ', 'FRAG'].includes(question.label)
        || question.label === 'SQ' && prefix.every(child => ['ADVP', 'ADJX', 'DT', 'PP'].includes(child.label)))) {
        const cp = asXbar(question);
        return { ...cp, children: node.children.flatMap(child => child === question ? cp.children : [asXbar(child)]) };
      }
      return clauseToTp(node);
    }
    case 'SQ': case 'SBARQ': return questionToCp(node);
    case 'SINV': {
      if (quotedQuestionReport(node)) {
        const [speech, predicate, speaker, ...stop] = node.children;
        return { label:'CP', children:[asXbar(speech),{label:'PRN',children:[asXbar(predicate),asXbar(speaker)]},...stop.map(asXbar)] };
      }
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
      const marker = elidedInfinitive(node) ? node.children.length - 1 : infinitiveMarker(node);
      if (marker >= 0) {
        const rest = node.children.slice(marker + 1);
        const body = rest.length === 1 ? rest[0] : { label: 'VP', children: rest };
        return { label: 'TP', children: [...node.children.slice(0, marker).map(asXbar),
          { label: "T'", children: [{ label: 'T', children: [wordOf(node.children[marker])] }, ...(rest.length ? [asXbar(body)] : [])] }] };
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
    case 'WHADJP': case 'WHADVP': {
      const tag = whModifier(node.label,node.children)!;
      const [degree,body] = node.children;
      if (node.children.length === 2 && degree.label === 'WRB') {
        const phrase = tag === 'AP' ? 'ADJP' : 'ADVP';
        const core = asXbar(body.label === phrase ? body : {label:phrase,children:[body]});
        return {...core,children:[asXbar(degree),...core.children]};
      }
      return phraseToBar(node,tag === 'AP' ? 'A' : 'Adv',tag);
    }
    case 'ADJP': {
      // A participle under an adjective phrase is an adjectival passive, so it is an A, not a V.
      const adjective = node.children.length === 1 && (node.children[0].label === 'VBN' || node.children[0].label === 'VBG');
      return phraseToBar(adjective ? { label: 'ADJP', children: node.children.map(child => ({ label: 'JJ', children: child.children })) } : node, 'A', 'AP');
    }
    case 'ADVP': return phraseToBar(node, 'Adv', 'AdvP');
    case 'WHNP': return baseNP({label:'NP',children:whNominalParts(node.children)});
    // A pied-piped wh-phrase keeps its preposition as head: PP -> P' -> P + wh-phrase.
    case 'WHPP': {
      const preposition = node.children.find(child => child.label === 'IN' || child.label === 'TO');
      const rest = node.children.filter(child => child !== preposition);
      return { label: 'PP', children: [{ label: "P'", children: [...(preposition ? [{ label: 'P', children: [wordOf(preposition)] }] : []), ...rest.map(asXbar)] }] };
    }
    default: return { label: Object.hasOwn(xbarPhrases, node.label) ? xbarPhrases[node.label] : node.label, children: node.children.map(asXbar) };
  }
}

function questionClauses(clause: RawNode) {
  if (clause.label!=='ConjP') return [clause];
  return clause.children.flatMap(part=>part.label==="Conj'" ? part.children : [part]).filter(part=>part.label==='TP');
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
    if (node.label === "V'" && node.children[0]?.label === 'V' && node.children[1]?.label === 'VP'
      && node.children[1].children[0]?.label === 'NP') {
      const lower = node.children[1].children[1];
      if (lower?.label === "V'" && lower.children[0]?.label === 'V')
        pair(node.children[0].children[0], lower.children[0].children[0]);
    }
    if (node.label === 'TP') {
      for (const bar of node.children.filter(child => child.label === "T'")) {
        const head = bar.children.find(child => child.label === 'T')?.children[0];
        const vp = bar.children.find(child => child.label === 'VP' || child.label === 'ConjP');
        if (head && head.label !== '\0head' && vp) pair(head, findGap(vp));
      }
    }
    if (node.label === 'CP') {
      const bar = node.children.find(child => child.label === "C'");
      const first = bar?.children.find(child => child.label === 'C')?.children[0];
      const head = first?.label === 'C' && first.children.length ? first.children[0] : first;
      const clause = bar?.children.find(child => child.label === 'TP' || child.label === 'ConjP');
      if (clause) for (const tp of questionClauses(clause)) {
        const tense = tp.children.find(child => child.label === "T'");
        pair(head, tense?.children.find(child => child.label === 'T')?.children[0]);
        const vp = tense?.children.find(child => child.label === 'VP' || child.label === 'ConjP');
        if (head && vp) pair(head, findGap(vp));
      }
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
  AdvP: ["Adv'", 'Adv'], "Adv'": ['Adv', "Adv'"],
  ConjP: ["Conj'", 'Conj'], "Conj'": ['Conj'], DP: ["D'", 'D'], "D'": ['D'],
};
function asBare(node: RawNode, movedHeads: ReadonlyMap<string, string>, indicesByTrace: ReadonlySet<number>): RawNode {
  if (isLeaf(node)) return node;
  if (node.label === 'T' && node.children.length === 1 && isTenseFeature(node.children[0].label)) return { label: `T[${node.children[0].label}]`, children: [] };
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
function asAst(node: RawNode): RawNode {
  if (isPreterminal(node)) return node.children[0];
  if (isLeaf(node)) return node;
  const mapped = node.children.map(asAst);
  const kept = node.children.flatMap((child, index) => isPunctuation(child.label) ? [] : [mapped[index]]);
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

function compose(outer:Category, inner:Category):Category | undefined {
  if (outer.kind!=='apply' || inner.kind!=='apply') return;
  const bindings = new Map<string, Category>();
  if (!unify(outer.argument, inner.result, bindings)) return;
  return { kind: 'apply', result: substituteAll(outer.result, bindings), argument: substituteAll(inner.argument, bindings), direction:inner.direction };
}

// The local English grammar selects forward and backward crossed composition.
function composeCategory(left: Category, right: Category, backward = false): Category | undefined {
  if (left.kind !== 'apply' || left.direction !== '/' || right.kind !== 'apply' || right.direction !== (backward ? '\\' : '/')) return;
  return backward ? compose(right,left) : compose(left,right);
}

// Check a supplied derivation without assigning English lexical categories.
// Feature unification and unary type changes are left to the analysis.
export function ccgStep(parent:string, children:string[]) {
  const read = (text:string) => parseCategory(text.replace(/\[[\w=,.:+-]+\]/gu,''));
  const target = read(parent);
  if (!target || children.length>2) return false;
  if (children.length<2) return true;
  const [left,right]=children.map(read);
  if (!left || !right) return false;
  const matches = (part?:Category)=>!!part && printCategory(part)===printCategory(target);
  return matches(applyCategory(left,right)) ||
    left.kind==='apply' && left.direction==='/' && matches(compose(left,right)) ||
    right.kind==='apply' && right.direction==='\\' && matches(compose(right,left));
}

const category = (text: string) => parseCategory(text) ?? atom(text);

const determiners = new Set(['DT', 'PDT', 'PRP$', 'CD']);
const prenominal = new Set(['JJ', 'JJR', 'JJS', 'ADJP', 'NN', 'NNS', 'NNP', 'NNPS', 'VBG', 'VBN', 'QP']);
const quotedImperative = '\0quotedImperative';

const filledBoundary = (node: RawNode) => node.label === 'PRN' && node.children[1]?.label === 'INTJ';

// UD reparandum depends on the resumed word, even when that word
// is itself a determiner. Require an exact local restart.
function resumedWord(node: RawNode, index: number) {
  const edit = node.children[index];
  const mark = edit.children[1];
  if (node.label !== 'NP' || edit.label !== 'EDITED' || !(edit.children.length === 1
    || edit.children.length === 2 && (filledBoundary(mark)
      || isPunctuation(mark.label) && mark.children.length === 1 && isLeaf(mark.children[0])))) return;
  const item = edit.children[0];
  if (!/^(?:DT|PRP\$?)$/u.test(item.label) || !isPreterminal(item)) return;
  let next = index + 1;
  while (node.children[next]?.label === 'EDITED') next++;
  const word = node.children[next];
  if (word?.label === item.label && firstWord(item) === firstWord(word)) return next;
}

// Assign lexical categories from both the tag and its syntactic slot.
function tagCategory(tag: string, parent: RawNode, before: boolean, use: string | undefined, index?: number): Category {
  if (isPunctuation(tag)) return category(['``', '-LRB-', '(', '“'].includes(tag) || before ? 'X/X' : 'X\\X');
  // In inversion the clitic modifies the operator before it
  // combines with the subject, including a fronted WH dependency.
  if (index === 1 && parent.label === 'SQ' && invertedNegation(parent.children[index]) && parent.children[0].label.includes('/')) {
    const type = parent.children[0].label;
    return category('(' + type + ')\\(' + type + ')');
  }
  if (parent.label === 'LS' && tag === 'CD') return category('S/S');
  if (tag === 'VBG' && parent.label === 'PP') tag = 'IN';
  // A noun is nominal (N) once prenominal material precedes it; otherwise it is a whole NP.
  const hasPremodifier = parent.children.some((child, position) => position < (index ?? 0) && (determiners.has(child.label)
    || prenominal.has(child.label) || child.label === 'NP' || child.label === 'PRN' && child.children[1]?.label === 'ADJP'));
  // In a nominal compound only the final noun supplies
  // N. Resolve "research team" before applying "the" to the result.
  if (index !== undefined && (parent.label === 'NP' || parent.label === 'NOM')) {
    const next = parent.children[index + 1];
    const opening = next?.label === 'NP' && next.children[0]?.label;
    if (!next && (tag === 'PDT' || tag === 'DT') && parent.children[index - 1]?.label === 'NP'
      && /^(?:all|both|each)$/u.test(firstWord(parent.children[index]))) return category('NP\\NP');
    if (next?.label === 'NP' && (tag === 'DT' || tag === 'PDT')
      && /^(?:all|both|such|half|quite|either|neither|not only)$/u.test(firstWord(parent.children[index]))) return category('NP/NP');
    if (next && ['DT', 'PDT', 'PRP$'].includes(tag) && (['DT', 'PRP$'].includes(next.label)
      || opening && (isPunctuation(opening) || opening === 'PRN'))) return category('NP/NP');
    if (next && prenominal.has(next.label) && !identifyingNumber(parent, next)
      && (/^(?:NN|VB[GN])/u.test(tag) || tag === 'CD' && hasPremodifier)) return category('N/N');
  }
  switch (tag) {
    case 'DT': {
      const item = parent.children[index ?? 0];
      if (parent.label === 'NP' && parent.children.every(child => child === item || isPunctuation(child.label))
        && (/^(?:this|that|these|those)$/u.test(firstWord(item)) || fusedDeterminerHeads.has(firstWord(item)))) return category('NP');
      return category('NP/N');
    }
    case 'CD': return category(parent.label === 'NP' && !parent.children.slice((index ?? 0) + 1).some(part => prenominal.has(part.label)) ? 'NP' : 'NP/N');
    case 'PDT': return category(parent.label === 'NP' && parent.children.length === 1 && fusedDeterminerHeads.has(firstWord(parent.children[0])) ? 'NP' : 'NP/N');
    case 'PRP$': return category('NP/N');
    case 'POS': return category('(NP/N)\\NP');
    case 'JJ': case 'JJR': case 'JJS': {
      const predicative = parent.label === 'ADJP' && use !== 'NP';
      if (predicative && index !== undefined && parent.children[index + 1]?.label === 'VP'
        && firstWord(parent.children[index + 1]) === 'to') return category('(S\\NP)/(S\\NP)');
      if (predicative && index !== undefined && parent.children[index + 1]
        && (parent.children[index + 1].label === 'WHADVP' || forInfinitive(parent.children[index + 1])
          || selectsContentClause(parent, parent.children[index + 1]))) {
        return category('(S\\NP)/S');
      }
      if (predicative && index !== undefined && firstWord(parent.children[index]) === 'worth'
        && parent.children[index + 1]?.label === 'NP') return category('(S\\NP)/NP');
      return category(predicative ? 'S\\NP' : 'N/N');
    }
    case 'NN': case 'NNS': case 'NNP': case 'NNPS': return category(hasPremodifier || parent.label === 'NOM' ? 'N' : 'NP');
    case 'PRP': case 'EX': return category('NP');
    case 'UH':
      if (parent.label === 'ADJX' && parent.children.at(-1)?.label === ',') return category('S/S');
      if (parent.label === 'S' || parent.label === 'ADJX') return category(before ? 'S/S' : 'S\\S');
      return category('S');
    case 'NFP': {
      if (parent.label !== 'S') return category('NP');
      if (index && parent.children[index - 1]?.label === 'S' && parent.children[index + 1]?.label === 'S') return category('(S\\S)/S');
      const clause = parent.children.findIndex(child => child.label === 'S');
      return category(clause === -1 ? 'S' : (index ?? 0) < clause ? 'S/S' : 'S\\S');
    }
    case 'CC': return category('(X\\X)/X');
    case 'WP': case 'WDT':
      // Both a pied-piped object and an in-situ echo are ordinary arguments.
      if (parent.label === 'WHNP' && (use === 'WHPP' || use === 'VP')) return category(parent.children.length > 1 && tag === 'WDT' ? 'NP/N' : 'NP');
      // A preposition takes a WH object as NP, including in nominal modifiers.
      if (parent.label === 'PP') return category('NP');
      // Standing alone it is the relative pronoun, a nominal modifier: (NP\NP)/(S\NP).
      return category('(NP\\NP)/(S\\NP)');
    case 'WRB': return category('(S\\NP)\\(S\\NP)');
    case 'MD': return category('(S\\NP)/(S\\NP)');
    case 'TO': return elidedInfinitive(parent) ? category('S\\NP')
      : parent.label === 'PP' ? tagCategory('IN', parent, before, use, index)
      : category(parent.label === 'WHPP' ? '((S\\NP)\\(S\\NP))/NP' : '(S\\NP)/(S\\NP)');
    case 'RB': case 'RBR': case 'RBS':
      if (parent.label === 'PP' && index === 1 && /^(?:here|there|home|now|then|abroad)$/u.test(firstWord(parent.children[index]))) return category('NP');
      // Postpositive degree "enough" looks left for its adjective
      // and can still select an infinitive to the right.
      if (parent.label === 'ADJP' && index && firstWord(parent.children[index]) === 'enough') {
        if (parent.children[index + 1]?.label === 'VP') return category('((S\\NP)/(S\\NP))\\(S\\NP)');
        if (parent.children[index + 1] && forInfinitive(parent.children[index + 1])) return category('((S\\NP)/S)\\(S\\NP)');
        return category(use === 'NP' ? '(N/N)\\(N/N)' : '(S\\NP)\\(S\\NP)');
      }
      if (parent.label === 'ADJP') return category(use === 'NP' ? '(N/N)/(N/N)' : '(S\\NP)/(S\\NP)');
      return category(before ? '(S\\NP)/(S\\NP)' : '(S\\NP)\\(S\\NP)');
    case 'RP': return category('(S\\NP)\\(S\\NP)');
    case 'IN':
      // A multiword semi-modal selects the following bare VP.
      if (parent.label === 'VP' && index !== undefined && parent.children[index + 1]?.label === 'VP'
        && / to(?: be)?$/u.test(firstWord(parent.children[index]))) return category('(S\\NP)/(S\\NP)');
      // A pied-piped PP modifies the noun in a relative, and the predicate elsewhere.
      if (parent.label === 'WHPP') return category(use === 'NP' ? '(NP\\NP)/NP' : '((S\\NP)\\(S\\NP))/NP');
      if (parent.label === 'SBAR') return category(firstWord(parent) === 'whether' && parent.children[1]?.label === 'VP'
        && markedInfinitive(parent.children[1]) ? 'S/(S\\NP)' : 'S/S');
      if (parent.label === 'PP' && index !== undefined) {
        const complement = parent.children[index + 1]?.label === ':' ? parent.children[index + 2]?.label : parent.children[index + 1]?.label;
        const argument = absolutePredicate(parent) ? 'S' : complement === 'VP' || complement === quotedImperative ? 'S\\NP' : complement === 'S' || complement === 'SBAR' || complement === 'WHADVP' ? 'S'
          : complement === 'PP' ? 'PP' : complement === 'ADVP' && !isClockAdverbial(parent.children[index + 1]) ? '(S\\NP)\\(S\\NP)' : 'NP';
        const result = use === 'NP' || use === 'WHNP' ? 'NP\\NP'
          : use === 'VP' ? before ? '(S\\NP)/(S\\NP)' : '(S\\NP)\\(S\\NP)' : 'PP';
        return { kind: 'apply', direction: '/', argument: category(argument), result: category(result) };
      }
      if (use === 'NP') return category('(NP\\NP)/NP');
      if (use === 'VP') return category(before && parent.label === 'PP' ? '((S\\NP)/(S\\NP))/NP' : '((S\\NP)\\(S\\NP))/NP');
      return category('PP/NP');
    case 'VB': case 'VBD': case 'VBG': case 'VBN': case 'VBP': case 'VBZ':
      if (use === 'NP' && parent.label === 'ADJP' && (tag === 'VBG' || tag === 'VBN')) return category('N/N');
      return index === undefined ? category('S\\NP') : verbCategory(parent, index);
    default: return parseCategory(tag) ?? atom(tag);
  }
}

const clauseModifier = '((S\\NP)\\(S\\NP))/S';
const reducedModifier = '((S\\NP)\\(S\\NP))/(S\\NP)';
const isClauseModifier = (node: RawNode) => node.label === 'VP' && node.children[0]?.label === reducedModifier
  || node.label === 'SBAR' && node.children.some(part => part.label === clauseModifier || part.label === reducedModifier);

// A verb takes the first complement it is followed by; an auxiliary or modal takes the predicate.
// A completed predicate followed by a simultaneous activity need
// not select it. Reuse this distinction for CCG, X-bar and UD.
function supplementaryActivity(parent: RawNode, child: RawNode, head: number) {
  if (parent.label !== 'VP' || child.label !== 'VP' || firstVerbPhrase(child).children[0]?.label !== 'VBG'
    || !verbal.has(parent.children[head]?.label)) return false;
  const word = firstWord(parent.children[head]);
  if (beForms.has(word) || selectsObjectActivity(word)) return false;
  if (parent.children[head].label === 'VBN' && firstWord(child) === 'using'
    && !/^(?:begun|continued|kept|started|stopped)$/u.test(word)) return true;
  const before = parent.children.slice(head + 1, parent.children.indexOf(child));
  if (before.some(part => ['NP', 'NP-TMP', 'PP'].includes(part.label))) return true;
  return before.some(part => part.label === 'ADVP' && locativeAdverb.test(firstWord(part))) && !isGoForm(word);
}

function verbCategory(parent: RawNode, index: number, result = category('S\\NP'), subjectClause?: RawNode, passivePreposition?: RawNode): Category {
  for (const child of parent.children.slice(index + 1).reverse()) {
    if (isClauseModifier(child) || supplementaryActivity(parent, child, index)) continue;
    const argument = child === subjectClause ? category('S\\NP') : child === passivePreposition ? category('PP/NP') : child.label === 'PP' && (parent.label === 'SQ' || child.children.some(part => isTraceLabel(part.label))) ? category('PP') : child.label === 'NP' || child.label === 'WHNP' || isTraceLabel(child.label) ? category('NP')
      : ['ADJP', 'VP', quotedImperative].includes(child.label) ? category('S\\NP')
      : ['S', 'SBAR'].includes(child.label) || parent.label === 'VP' && child.label === 'WHADVP' ? category('S') : undefined;
    if (argument) result = { kind: 'apply', result, argument, direction: '/' };
  }
  return result;
}

function phraseCategory(node: RawNode, use: string | undefined, before: boolean): Category {
  switch (node.label) {
    case 'NP': case 'NOM': case 'PRP': return category('NP');
    // A question is still a clause in CCG.
    case 'S': case 'SQ': case 'SBARQ': return category('S');
    case 'FRAG': {
      const [head, ...tail] = node.children.filter(part => !isPunctuation(part.label));
      if (head?.label === 'NP' && tail.length === 1 && tail[0].label === 'ADVP' && firstWord(tail[0]) === 'please') return category('NP');
      const answer = head?.label === 'UH' && (!tail.length || tail.length === 1 && tail[0].label === 'ADVP')
        || head?.label === 'ADJX' && tail.length === 1 && tail[0].label === 'UH';
      return answer || !tail.length && /^(?:WHADVP|WHNP)$/u.test(head?.label) ? category('S') : atom(node.label);
    }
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

// Type changes apply to complete constituents only. A missing complement
// inside an adjunct or a subject must remain visible in the derivation.
function changeCategory(item: Derived, from: string, to: string): Derived {
  if (!item.category || printCategory(item.category) !== from) return item;
  return { node: { label: to, children: [item.node] }, category: category(to) };
}

const isCcgTerminal = (node: RawNode) => isPreterminal(node) || node.children.length === 1 && isLeaf(node.children[0]) && (/[/\\]/u.test(node.label) || ['Deg', 'PR'].includes(node.label) || isPunctuation(node.label));
const zeroObjectRelative = '\0zeroObjectRelative';
const zeroAdjunctRelative = '\0zeroAdjunctRelative';

// Quantity modifiers preserve the category of the number. It can
// stand alone, determine a noun, or modify an already determined noun.
function ccgQuantity(node: RawNode, type: string): RawNode | undefined {
  if (node.label !== 'QP') return;
  const [first, tail] = node.children;
  if (node.children.length === 1 && isPreterminal(first)) return lexicalLabel(first.children[0].label, type);
  if (node.children.length !== 2 || !isPreterminal(first)) return;
  const number = /^(?:CD|DT)$/u.test(first.label) && tail.label === 'CD' && isPreterminal(tail) && numeralScales.includes(firstWord(tail))
    ? lexicalLabel(tail.children[0].label, type)
    : /^(?:IN|RB)$/u.test(first.label) && tail.label === 'QP' ? ccgQuantity(tail, type) : undefined;
  if (!number) return;
  const argument = category(type);
  const modifier = printCategory({ kind: 'apply', direction: '/', argument, result: argument });
  return { label: type, children: [lexicalLabel(first.children[0].label, modifier), number] };
}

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
function deriveCcg(node: RawNode, use?: string, before = false, insideAside = false, adverbType?: Category): Derived {
  if (node.label === 'ADVP' && adverbialAmount(node)) {
    return changeCategory(deriveCcg({ ...node, label: 'NP' }), 'NP', printCategory(adverbType ?? phraseCategory(node, use, before)));
  }
  if (node.label === zeroObjectRelative || node.label === zeroAdjunctRelative) {
    if (node.label === zeroObjectRelative && node.children.length === 1 && node.children[0].label === 'VP') {
      return changeCategory(deriveCcg(node.children[0]), '(S\\NP)/NP', 'NP\\NP');
    }
    const clause = deriveCcg({ label: 'S', children: node.children });
    // The object gap changes valency. A silent relative adjunct only
    // modifies an otherwise complete clause.
    const expected = node.label === zeroObjectRelative ? 'S/NP' : 'S';
    if (clause.category && printCategory(clause.category) === expected) {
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
  // Extraction can replace the verb's POS with its open category before
  // this pass. A preverbal adverb still precedes that predicate.
  const typedVerb = node.label === 'VP' ? node.children.findIndex(part =>
    isCcgTerminal(part) && /^\(*S\\NP(?:\)\/|$)/u.test(part.label) && part.label !== '(S\\NP)/(S\\NP)') : -1;
  const head = typedVerb >= 0 ? typedVerb : contentHeadIndex(node);
  // A projection keeps the use its parent chose; other phrases start their own.
  // A relative clause keeps its nominal use so a pied-piped phrase inside it stays nominal.
  const inherited = (node.label === 'SBAR' || node.label === 'PRN') && use === 'NP'
    ? 'NP'
    : ['PP', 'ADJP', 'WHPP', 'WHNP'].includes(node.label) ? use : node.label;
  // The direction of an aside follows the predicate outside its commas.
  const aside = use === 'VP' ? commaDelimitedAdjunct(node) : undefined;
  const [first, second] = node.children;
  const standard = node.label === 'ADVP' && node.children.length === 3 && first.label === 'RB' && firstWord(first) === 'as'
    && second.label === 'ADVP' && node.children[2].label === 'SBAR' && node.children[2].children[0]?.label === 'IN'
    && firstWord(node.children[2]) === 'as' && node.children[2].children[1]?.label === 'S';
  const degree = standard || node.children.length === 2 && /^RB[RS]?$/u.test(first.label) && isPreterminal(first) && second.label === 'ADVP';
  // A degree word takes the following adverb's type, whose direction comes from the host predicate.
  const adverb = adverbType ?? (node.label === 'ADVP' && (insideAside || degree || postposedDegree(node)) ? phraseCategory(node, use, before) : undefined);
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
  const nominalList = isNominalList(node) || isNominalApposition(node);
  const subject = clausalSubject(node);
  const date = dateHead(node);
  const items: Derived[] = node.children.map((child, index) => {
    // A response can itself host a postposed discourse particle.
    if (node.label === 'FRAG' && second?.label === ',' && index === 2 && child.label === 'ADVP') {
      if (first.label === 'UH') return deriveCcg(child, 'S', false, false, category('S\\S'));
      if (first.label === 'NP' && firstWord(child) === 'please') return deriveCcg(child, 'NP', false, false, category('NP\\NP'));
    }
    if (child.label === 'WHNP' && child.children.length === 1 && /^(?:WP|WDT)$/u.test(child.children[0].label)
      && (node.label === 'FRAG' || node.label === 'NP' && node.children.length === 1)) {
      const type = node.label === 'FRAG' ? 'S' : 'NP';
      return { node: lexicalLabel(child.children[0].children[0].label, type), category: category(type) };
    }
    // A selected WH remnant stands for a complete question. The
    // operator in an ordinary SBAR(Q) still takes its gapped clause.
    if (node.label === 'WHADVP' && use === 'WHADVP') {
      if (child.label === ',' && node.children[index + 1]?.label === 'WRB') {
        return { node: lexicalLabel(',', '(S\\S)/S'), category: category('(S\\S)/S') };
      }
      if (/^(?:WRB|WP|WDT)$/u.test(child.label)) {
        const argument = !index && /^(?:ADJP|ADVP)$/u.test(second?.label) && deriveCcg(second, 'WHADVP', false).category;
        const type: Category = argument ? { kind: 'apply', direction: '/', argument, result: category('S') } : category('S');
        return { node: lexicalLabel(child.children[0].label, printCategory(type)), category: type };
      }
      if (child.label === 'RB') return { node: lexicalLabel(child.children[0].label, 'S\\S'), category: category('S\\S') };
    }
    if (node.label === 'S' && child.label === 'NP' && second?.label === 'VP' && second.children[0]?.label === 'VBG'
      && (child.children.at(-1)?.label === 'POS' || child.children.length === 1 && child.children[0].label === 'PRP$')) {
      return changeCategory(deriveCcg(child), 'NP/N', 'NP');
    }
    // Explicitly marked incomplete speech fragments have no finished
    // category. Use a transparent repair only at a verified restart.
    // https://aclanthology.org/P19-1013/ (speech disfluencies)
    if (child.label === 'EDITED' && child.children[0]?.label === 'FRAG' && child.children.length === 2
      && isPunctuation(child.children[1].label) && node.children[index + 1] && firstWord(child) === firstWord(node.children[index + 1])) {
      // Keep the boundary in its original position. Only the
      // abandoned words are category-neutral speech material.
      const interrupted = (part: RawNode): RawNode => isLeaf(part) ? lexicalLabel(part.label, 'X/X')
        : part.children.length === 1 ? interrupted(part.children[0]) : { label: 'X/X', children: part.children.map(interrupted) };
      const mark = lexicalLabel(firstSurfaceWord(child.children[1]), 'X\\X');
      return { node: { label: 'X/X', children: [interrupted(child.children[0]), mark] }, category: category('X/X') };
    }
    if (child.label === 'EDITED' && resumedWord(node, index) !== undefined) {
      const word = lexicalLabel(child.children[0].children[0].label, 'NP/NP');
      const mark = child.children[1];
      if (mark && filledBoundary(mark)) {
        const aside = changeCategory(deriveCcg(mark), 'S', '(NP/NP)\\(NP/NP)');
        if (aside.category && printCategory(aside.category) === '(NP/NP)\\(NP/NP)') {
          return { node: { label: 'NP/NP', children: [word, aside.node] }, category: category('NP/NP') };
        }
        return deriveCcg(child);
      }
      const edit = mark ? { label: 'NP/NP', children: [word, lexicalLabel(mark.children[0].label, 'X\\X')] } : word;
      return { node: edit, category: category('NP/NP') };
    }
    if (node.label === 'S' && child.label === 'EDITED' && child.children[0]?.label === 'S'
      && child.children.length === 2 && (isPunctuation(child.children[1].label) || filledBoundary(child.children[1]))) {
      // A restarted subject and modal can compose up to the open VP
      // slot before the interruption. Keep that derivation visible
      // and mark just the abandoned material as a left modifier.
      const fragment = deriveCcg(child);
      const [subject, predicate] = child.children[0].children;
      if (subject?.label === 'NP' && predicate?.label === 'VP' && predicate.children[0]?.label === 'MD'
        && node.children[index + 1]?.label === 'NP' && node.children[index + 2]?.label === 'VP'
        && firstWord(subject) === firstWord(node.children[index + 1]) && firstWord(predicate) === firstWord(node.children[index + 2])) {
        return changeCategory(fragment, 'S/(S\\NP)', 'S/S');
      }
      return changeCategory(fragment, 'S', 'S/S');
    }
    // A wh-phrase inside a pied-piped preposition is an object, not a clause modifier.
    // An interrupted modal still has an unsatisfied VP slot.
    const childUse = use === 'EDITED' && node.label === 'S' && child.label === 'VP' ? 'EDITED'
      : child.label === 'WHADVP' && /^(?:VP|NP|ADJP|PP|FRAG)$/u.test(node.label) ? 'WHADVP'
      : (node.label === 'WHPP' || node.label === 'PP') && child.label === 'WHNP' ? 'WHPP'
      : (node.label === 'ADJP' && use !== 'NP' || node.label === 'PRN' && use === 'VP') && child.label === 'PP' ? 'VP'
      : node.label === 'PP' && child === absolutePredicate(node) ? 'VP'
      : node.label === 'PP' && (isClockAdverbial(child) || child.label === 'PP' && first.label === 'IN') ? 'PP' : inherited;
    if (date !== undefined && !isPunctuation(child.label)) {
      const type = index === date ? 'NP' : index < date ? 'NP/NP' : 'NP\\NP';
      return { node: lexicalLabel(child.children[0].label, type), category: category(type) };
    }
    if (identifyingNumber(node, child)) {
      const complete = index === 1 || determiners.has(first.label) || first.label === 'NP';
      const type = complete ? 'NP\\NP' : 'N\\N';
      return { node: lexicalLabel(child.children[0].label, type), category: category(type) };
    }
    if (node.label === 'NP' && use === 'NP' && first.label === 'NP' && child.label === 'CD' && index === 1
      && isPreterminal(child) && /^[12]\d{3}$/u.test(firstWord(child))) {
      return { node: lexicalLabel(firstSurfaceWord(child), 'NP\\NP'), category: category('NP\\NP') };
    }
    if (child.label === 'NP-TMP' && ['S', 'VP', 'NP', 'ADJX'].includes(node.label)) {
      const nominal = deriveCcg({ ...child, label: 'NP' });
      if (node.label === 'NP' && index < head && /^NN/u.test(node.children[head].label)) {
        return changeCategory(nominal, 'NP', index && determiners.has(first.label) ? 'N/N' : 'NP/NP');
      }
      const target = node.label === 'VP' ? '(S\\NP)' : node.label === 'ADJX' ? 'S' : node.label;
      const forward = node.label === 'ADJX' ? before : index < head;
      return changeCategory(nominal, 'NP', target + (forward ? '/' : '\\') + target);
    }
    if (child === first && node.label === 'ADVP' && first.label === 'DT' && second?.label === 'RBS') {
      const result = phraseCategory(node, use, before);
      const lexical: Category = { kind: 'apply', result, argument: result, direction: '/' };
      return { node: lexicalLabel(child.children[0].label, printCategory(lexical)), category: lexical };
    }
    if (child === first && frequencyAdverb(node)) {
      const result = use === 'S' ? category(before ? 'S/S' : 'S\\S') : phraseCategory(node, use, before);
      const lexical: Category = { kind: 'apply', result, argument: category('NP'), direction: '/' };
      return { node: lexicalLabel(child.children[0].label, printCategory(lexical)), category: lexical };
    }
    if (node.label === 'ADVP' && node.children.length === 2 && first.label === 'NP' && child === second
      && (elapsedAdverb(child) || adverbialAmount(first) && child.label === 'RBR')) {
      const result = phraseCategory(node, use, before);
      const lexical: Category = { kind: 'apply', result, argument: category('NP'), direction: '\\' };
      return { node: lexicalLabel(child.children[0].label, printCategory(lexical)), category: lexical };
    }
    if (node.label === 'ADJP' && child === second && first.label === 'NP' && /^JJ/u.test(child.label)
      && (adverbialAmount(first) || degreeMeasure(wordKey(lexicalHead(first)), firstWord(child)))) {
      const lexical: Category = { kind: 'apply', result: phraseCategory(node, use, before), argument: category('NP'), direction: '\\' };
      return { node: lexicalLabel(child.children[0].label, printCategory(lexical)), category: lexical };
    }
    if (node.label === 'ADJP' && child === first && first.label === 'QP' && first.children.length === 1
      && isPreterminal(first.children[0]) && second?.label === 'ADJP' && /^(?:much|far|a little|a bit|more|most|less|least)$/u.test(firstWord(first))) {
      const adjective = phraseCategory(node, use, before);
      const degree: Category = { kind: 'apply', result: adjective, argument: adjective, direction: '/' };
      return { node: lexicalLabel(first.children[0].children[0].label, printCategory(degree)), category: degree };
    }
    if (node.label === 'NP' && child.label === 'RB' && index > head && adverbialPP.test(firstWord(child))) {
      return { node: lexicalLabel(child.children[0].label, 'NP\\NP'), category: category('NP\\NP') };
    }
    if (node.label === 'NP' && child.label === 'QP') {
      const modifier = node.children.slice(index + 1).some(part => /^NN/u.test(part.label));
      const type = !modifier ? 'NP' : index && determiners.has(node.children[0].label) ? 'N/N' : 'NP/N';
      const quantity = ccgQuantity(child, type);
      if (quantity) return { node: quantity, category: category(type) };
    }
    if (child === edge && edgeModifier) {
      return { node: lexicalLabel(edgeAdverb!.children[0].label, printCategory(edgeModifier)), category: edgeModifier };
    }
    if (nominalList && (child.label === ',' || child.label === ':') && node.children[index + 1]?.label === 'NP') {
      return { node: lexicalLabel(child.children[0].label, '(NP\\NP)/NP'), category: category('(NP\\NP)/NP') };
    }
    if (node.label === 'ADJP' && child.label === ',' && commaConjuncts(node)) {
      const modifier = use === 'NP' ? '((N/N)\\(N/N))/(N/N)' : reducedModifier;
      return { node: lexicalLabel(',', modifier), category: category(modifier) };
    }
    if (node.label === 'VP' && child.label === ',' && node.children[index - 1]?.label === 'VP'
      && node.children[index + 1]?.label === 'VP') {
      return { node: lexicalLabel(',', reducedModifier), category: category(reducedModifier) };
    }
    if (node.label === 'S' && (child.label === ':' || child.label === ',') && isCcgTerminal(child) && node.children[index - 1]?.label === 'S'
      && node.children[index + 1]?.label === 'S') {
      return { node: lexicalLabel(child.children[0].label, '(S\\S)/S'), category: category('(S\\S)/S') };
    }
    if (child.label === 'ADVP' && node.children[index + 1]?.label === 'NP' && /^RB/u.test(child.children[0]?.label ?? '')) {
      if (node.label === 'NP') return deriveCcg(child, 'NP', true, false, category('NP/NP'));
      if (node.label === 'VP' && index > 0 && verbal.has(node.children[index - 1].label)) {
        // A medial adverb modifies the copula or verb before the NP fills its slot.
        const verb = verbCategory(node, index - 1);
        return deriveCcg(child, 'VP', false, false, { kind: 'apply', result: verb, argument: verb, direction: '\\' });
      }
    }
    if (child === exceptive) return deriveCcg(child, 'S', true, true);
    if (child === aside && child.label === 'ADJP') {
      return changeCategory(deriveCcg(child, 'VP'), 'S\\NP', before ? '(S\\NP)/(S\\NP)' : '(S\\NP)\\(S\\NP)');
    }
    if (child === aside) return deriveCcg(child, 'VP', before, true);
    // Both coordinated adverbs modify the same host on the same side.
    if (node.label === 'ADVP' && child.label === 'ADVP' && node.children.some(part => part.label === 'CC')) {
      return deriveCcg(child, 'VP', before, insideAside, adverbType);
    }
    if (standard && index === 2 && adverb) {
      // The standard of comparison consumes S, then the preceding
      // adverbial. Its direction is independent of the adverb's own.
      const modifier: Category = { kind: 'apply', result: adverb, argument: adverb, direction: '\\' };
      const marker = printCategory({ kind: 'apply', result: modifier, argument: category('S'), direction: '/' });
      return deriveCcg({ ...child, children: [{ ...child.children[0], label: marker }, ...child.children.slice(1)] });
    }
    if (adverb && (index === head || standard) && child.label === 'ADVP') return deriveCcg(child, 'VP', before, insideAside, adverb);
    if (node.label === 'VP' && index === head + 1 && verbal.has(node.children[head]?.label)
      && child.label === 'PRT' && child.children.length === 1 && child.children[0].label === 'RP'
      && /^(?:NP|WHADVP)$/u.test(node.children[index + 1]?.label)) {
      // A particle in this order modifies the still unsaturated verb before its object combines.
      const verb = verbCategory(node, head);
      const lexical: Category = { kind: 'apply', result: verb, argument: verb, direction: '\\' };
      return { node: lexicalLabel(firstSurfaceWord(child), printCategory(lexical)), category: lexical };
    }
    if (!isCcgTerminal(child)) {
      if (node.label === 'NP' && index > head && child.label === 'ADJP') {
        return changeCategory(deriveCcg(child, 'VP'), 'S\\NP', 'NP\\NP');
      }
      const afterCopula = node.label === 'VP' && index > 0 && index < head && verbal.has(node.children[index - 1].label)
        && (child.label === 'PRN' || child.label === 'ADVP' && node.children[head].label === 'PP');
      const item = deriveCcg(child, childUse, index < head && !afterCopula);
      if (node.label === 'NP' && index > head && child.label === 'WHADVP') return changeCategory(item, 'S', 'NP\\NP');
      if (node.label === 'NP' && index > head && child.label === 'PRN' && child.children[0]?.label === '-LRB-'
        && child.children[1]?.label === 'S' && child.children[2]?.label === '-RRB-') return changeCategory(item, 'S', 'NP\\NP');
      if (node.label === 'NP' && index > head && child.label === 'PRN' && child.children[1]?.label === 'NP') {
        return changeCategory(item, 'NP', 'NP\\NP');
      }
      const participle = child.label === 'VP' && /^(?:VBG|VBN)$/u.test(firstVerbPhrase(child).children[0]?.label);
      if (node.label === 'NP' && index > head && (participle || child.label === 'VP' && infinitiveMarker(child) >= 0)) {
        return changeCategory(item, 'S\\NP', 'NP\\NP');
      }
      if (supplementaryActivity(node, child, head)) return changeCategory(item, 'S\\NP', '(S\\NP)\\(S\\NP)');
      // A complete participial supplement can modify the preceding clause.
      if (node.label === 'S' && node.children[index - 1]?.label === ',' && participialSupplement(child)
        && node.children.slice(0, index - 1).some(part => isFiniteVerbPhrase(part) || part.label === 'S')) {
        return changeCategory(item, 'S\\NP', 'S\\S');
      }
      if (child === subject && (child.label === 'SBAR' || child.label === 'S')) return changeCategory(item, 'S', 'NP');
      if (node.label === 'ADJX' && use === 'S' && before && index === 0 && second?.label === ','
        && (participle || child.label === 'ADJP' || child.label === 'VP' && infinitiveMarker(child) >= 0)) {
        return changeCategory(item, 'S\\NP', 'S/S');
      }
      if (node.label === 'S' && index === 0 && child.label === 'VP' && /^(?:VBG|TO)$/u.test(firstVerbPhrase(child).children[0]?.label)
        && second && isFiniteVerbPhrase(second)) {
        return changeCategory(item, 'S\\NP', 'NP');
      }
      return item;
    }
    // A modal with an elided VP supplies the predicate. A negator
    // or conditional adjunct does not fill the open VP slot.
    if (child.label === 'MD' && node.label === 'VP' && use === 'S'
      && node.children.every(part => part === child || isPunctuation(part.label)
        || isClauseModifier(part) || part.label === 'ADVP' || part.label === 'RB')) {
      return { node: lexicalLabel(firstSurfaceWord(child), 'S\\NP'), category: category('S\\NP') };
    }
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
  // A full reporting parenthetical can modify a predicate or an
  // inverted clause. Type-change only after its own S has combined.
  for (const [i, child] of node.children.entries()) {
    if (node.label === 'S' && child.label === '.' && isCcgTerminal(child) && items[i - 1]?.node.label === 'S'
      && items[i + 1]?.node.label === 'S') {
      const type = '(S\\S)/S';
      items[i] = { node: lexicalLabel(child.children[0].label, type), category: category(type) };
    }
    // A complete imperative can combine with a clause-level adjunct
    // or declarative conjunct. Preserve two predicates that share a subject.
    if (node.label === 'S' && (child.label === 'S' && hasCommandPredicate(child)
      || child.label === 'VP' && isImperativeVerbPhrase(child) && i > 0 && !node.children.some(part => part.label === 'NP'))
      && items.some((sibling, j) => i !== j && sibling.category && ['S', 'S/S', 'S\\S'].includes(printCategory(sibling.category)))) {
      items[i] = changeCategory(items[i], 'S\\NP', 'S');
    }
    if (child.label !== 'PRN') continue;
    const body = child.children.find(part => !isPunctuation(part.label));
    if (body?.label === 'INTJ') {
      // A hesitation takes no argument from its host. Attach to the
      // expression immediately before it (or after it at the left edge).
      const left = node.children.findLastIndex((part, j) => j < i && !isPunctuation(part.label));
      const right = node.children.findIndex((part, j) => j > i && !isPunctuation(part.label));
      const host = items[left]?.category ?? items[right]?.category;
      if (host) items[i] = changeCategory(items[i], 'S', printCategory({ kind: 'apply', direction: left >= 0 ? '\\' : '/', result: host, argument: host }));
      continue;
    }
    if (child.children.length !== 3 || child.children[1].label !== 'S') continue;
    if (node.label === 'NP' && i < head && items[i - 1]?.category) {
      const host = items[i - 1].category!;
      items[i] = changeCategory(items[i], 'S', printCategory({ kind: 'apply', direction: '\\', result: host, argument: host }));
      continue;
    }
    const shared = child.children[1].children[0]?.label === '(S\\NP)/(S\\NP)';
    const following = items[i + 1]?.category;
    const beforePredicate = i === 0 && (node.label === 'VP' || node.label === 'S' && second?.label === 'VP');
    const inverted = i === 0 && node.label === 'SQ' && following?.kind === 'apply' && following.direction === '/';
    if (beforePredicate || inverted) {
      const host = inverted ? following.result : category('S\\NP');
      const modifier = printCategory({ kind: 'apply', direction: '/', result: host, argument: host });
      items[i] = changeCategory(items[i], 'S', modifier);
    } else if (node.label === 'VP' && i > 0 && (i === head + 1 || verbal.has(node.children[i - 1].label))) {
      // Between a copula and its predicate, the content head is still
      // ahead. Modify the unsaturated verb to the left of the aside.
      const host = items[i - 1].category;
      if (host) items[i] = changeCategory(items[i], shared ? 'S\\NP' : 'S', printCategory({ kind: 'apply', direction: '\\', result: host, argument: host }));
    }
  }
  if (items.length === 1) {
    // An adverb phrase is syncretic with its adverb, so the adverb inherits the phrase's position.
    if (node.label === 'ADVP' && isPreterminal(node.children[0])) {
      const lexical = adverbType ?? phraseCategory(node, use, before);
      return { node: lexicalLabel(node.children[0].children[0].label, printCategory(lexical)), category: lexical };
    }
  }
  const working = [...items];
  while (working.length > 1) {
    let merged = false;
    for (const composition of [false, true]) {
      for (let index = 0; index + 1 < working.length; index++) {
        const left = working[index].category, right = working[index + 1].category;
        const crossed = composition && left?.kind === 'apply' && left.direction === '/'
          && right?.kind === 'apply' && right.direction === '\\'
          && (node.label === 'VP' && printCategory(right) === '(S\\NP)\\(S\\NP)' || node.label === 'SQ' && printCategory(right) === 'S\\S');
        let result = left && right ? composition ? composeCategory(left, right, crossed || working[index + 1].postposedAside) : applyCategory(left, right) : undefined;
        let leftNode = working[index].node;
        if (!composition && !result && node.label === 'NP' && index === 0 && right
          && (printCategory(right) === 'NP\\NP' || printCategory(right) === '(NP/N)\\NP')) {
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
  return !before && (aside || isClauseModifier(node))
    ? { ...working[0], postposedAside: true } : working[0];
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
    && node.children[0]?.label === '``' && node.children.at(node.children.at(-1)?.label === ',' ? -2 : -1)?.label === "''";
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

export function quotedQuestionReport(node: RawNode) {
  const [speech, predicate, speaker, ...stop] = node.children;
  return node.label === 'SINV' && isQuotedClause(speech) && isQuotedWhQuestion(speech)
    && predicate?.label === 'VP' && reportingPredicate(predicate) && speaker?.label === 'NP' && stop.every(part => isPunctuation(part.label));
}

function isDirectReportingObject(argument: RawNode, verb: RawNode) {
  const word = firstWord(verb);
  return argument.label === 'NP' && (takesRecipientClause(word) || /^(?:quote[ds]?|quoting)$/u.test(word)
    || argument.children.length === 1 && /^(?:it|this|that)$/u.test(firstWord(argument)));
}

export function quotedReportingArguments(root: RawNode) {
  const [speech, first, second] = root.children.filter(part => part.label !== 'ADJX');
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
  const [, first, second] = root.children.filter(part => part.label !== 'ADJX');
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
  const predicate = parts.at(-1);
  if (predicate?.label !== 'VP' || !parts.slice(0, -1).every(part => part.label === 'ADVP')) return false;
  const conjuncts = predicate.children.filter(part => part.label === 'VP');
  return isImperativeVerbPhrase(predicate) || coordinationIndex(predicate) > 0
    && conjuncts.length > 1 && conjuncts.every(isImperativeVerbPhrase);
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
  const lexical = wh.children.find(child => (pied ? ['IN', 'TO'] : ['WP', 'WP$', 'WDT', 'WRB']).includes(child.label));
  if (!lexical) return;
  for (const nominal of wh.children.filter(child => child !== lexical).reverse()) {
    const overt = withoutMovement(nominal);
    const argument = overt && deriveCcg(overt, pied ? 'WHPP' : undefined).category;
    if (argument) operator = { kind: 'apply', result: operator, argument, direction: '/' };
  }
  lexical.label = printCategory(operator);
}

// A comma alone does not establish a tag question. Require an
// auxiliary, a pronominal subject and at most one negator. Keep the
// original TG/TGC bracketing in the constituency representation.
export function questionTag(node: RawNode) {
  if (node.label !== 'TG' || node.children.length !== 2) return;
  const [comma, clause] = node.children;
  if (comma.label !== ',' || clause.label !== 'TGC') return;
  const inversion = shortInversion(clause);
  if (inversion) return { comma, ...inversion };
}

export function shortInversion(clause: RawNode) {
  if (clause.label !== 'SQ' && clause.label !== 'TGC') return;
  const parts = clause.label === 'TGC' ? clause.children.flatMap(part => part.label === 'TGC' ? part.children : [part]) : clause.children;
  const [operator, second, third] = parts;
  if (!operator || !second || parts.length > 3 || !verbal.has(operator.label)) return;
  const clitic = invertedNegation(second);
  const subject = clitic ? third : second;
  if (!subject || subject.label !== 'NP' || subject.children.length !== 1
    || !/^(?:PRP|EX)$/u.test(subject.children[0].label)
    || !/^(?:i|we|he|she|it|they|you|there)$/u.test(firstWord(subject))
    || !auxiliaryWord.test(wordKey(firstWord(operator), clitic))) return;
  if (!clitic && third && (third.label !== 'RB' || firstWord(third) !== 'not')) return;
  return { parts, operator, subject };
}

function invertedNegation(part: RawNode) {
  return part.label === 'RB' && isPreterminal(part) && /^n'?t$/u.test(wordKey(firstWord(part)));
}

export function whCopulaFrame(clause: RawNode | undefined) {
  if (clause?.label !== 'SQ') return;
  // A typed predicate gap is visible to phrase projections only. It is
  // neither a second overt argument in UD nor an extra CCG token.
  const parts = clause.children.filter(child => child.label !== 'PRN' && !isPunctuation(child.label) && !invertedNegation(child)
    && !(child.label === 'NP' && child.children.length === 1 && isTraceLabel(child.children[0].label))
    && !(child.label === 'ADVP' && !locativeAdverb.test(firstWord(child))));
  if (parts.length !== 2) return;
  const [copula, nominal] = parts;
  const word = wordKey(firstWord(copula));
  // The copula may already have a lexical CCG category when this is
  // called from the bottom-up derivation.
  if (copula.children.length !== 1 || !isLeaf(copula.children[0])
    || !(beForms.has(word) || word === "'s") || nominal.label !== 'NP') return;
  const [bare] = nominal.children;
  if (nominal.children.length === 1 && bare.label === 'NN') {
    const readings = new Map(fallbackPos(wordKey(firstWord(bare))));
    if ((readings.get('adjective') ?? 0) > (readings.get('noun') ?? 0) + (readings.get('verb') ?? 0)) {
      return { copula, nominal, adjective: bare };
    }
  }
  return { copula, nominal };
}

function typeCopularWh(wh: RawNode, clause: RawNode | undefined) {
  const frame = whCopulaFrame(clause);
  if (!frame) return;
  const { copula, nominal, adjective } = frame;
  if (adjective) {
    // A bare predicative adjective leaves the subject slot open ("What was wrong?").
    typeWhOperator(wh, false, category('S/(S\\NP)'));
    copula.label = '(S\\NP)/(S\\NP)';
    nominal.label = 'ADJP';
    adjective.label = 'S\\NP';
    return;
  }
  // The overt nominal saturates one position; the fronted WH phrase fills the other.
  if (wh.children.length === 2 && wh.children[1].label === 'RB') {
    wh.children[0].label = 'S/(S/NP)';
    wh.children[1].label = '(S/(S/NP))\\(S/(S/NP))';
  } else typeWhOperator(wh, false, category('S/(S/NP)'));
  if (nominal.children.length === 2 && nominal.children[0].label === 'PRP' && nominal.children[1].label === 'NNS') {
    nominal.children[0].label = 'NP/NP';
  }
  const vocative = clause?.children.find(part => part.label === 'PRN' && part.children[0]?.label === ',')?.children[1];
  if (vocative?.label === 'NP' && vocative.children.length === 1 && isPreterminal(vocative.children[0]))
    vocative.children[0].label = '(S/NP)\\(S/NP)';
  copula.label = '(S/NP)/NP';
}

export function adverbialAmount(node: RawNode) {
  if (node.label !== 'ADVP' && node.label !== 'NP' || node.children[0]?.label !== 'DT') return false;
  const [first, tail, last] = node.children;
  if (!tail || node.children.length > 3) return false;
  const [second, third] = tail.label === 'NOM' && !last && tail.children.length <= 2 ? tail.children : [tail, last];
  if (!third && second?.label === 'NN') {
    return firstWord(first) === 'a' && /^(?:lot|bit|little)$/u.test(firstWord(second))
      || firstWord(first) === 'a little' && firstWord(second) === 'bit';
  }
  return !!third && firstWord(first) === 'a' && second.label === 'JJ'
    && firstWord(second) === 'little' && third.label === 'NN' && firstWord(third) === 'bit';
}

// Clause-level adjuncts consume a complete S, unlike a modifier inside
// VP. Type the introducer, leaving the ordinary combinators to check
// both the body of the adjunct and its host.
function elapsedAdverb(node: RawNode) {
  return /^(?:RB|RBR)$/u.test(node.label) && isPreterminal(node) && /^(?:ago|earlier|later|sooner)$/u.test(firstWord(node));
}

function frequencyAdverb(node: RawNode) {
  if (node.label !== 'ADVP' || node.children.length !== 2) return false;
  const [adverb, interval] = node.children;
  return adverb.label === 'RB' && /^(?:once|twice)$/u.test(firstWord(adverb)) && interval.label === 'NP'
    && /^(?:a|an|each|every)$/u.test(firstWord(interval)) && isDurationNoun(wordKey(lexicalHead(interval)));
}

// In a parenthesis like "and still is", the coordinator introduces
// another predicate with the same subject, not a full new sentence.
function sharedSubjectAside(clause: RawNode) {
  const [cue, body] = clause.children;
  return clause.label === 'S' && cue?.label === 'CC' && body?.label === 'S'
    && body.children.every(part => part.label === 'ADVP' || part.label === 'VP')
    && body.children.some(part => part.label === 'VP' && (beForms.has(firstWord(part))
      || haveDoForms.has(firstWord(part)) || part.children[0]?.label === 'MD'));
}

// A focus adverb scopes over the subordinated clause, both before
// and after its host. Type the introducer and its modifier together.
function typeModifiedClause(node: RawNode, modifier: string) {
  const [focus, marker] = node.children;
  if (marker.label === 'WHADVP') node.children[1] = marker.children[0];
  node.children[1].label = '(' + modifier + ')/S';
  focus.label = '(' + modifier + ')/(' + modifier + ')';
}

function typeSentenceAdjuncts(clause: RawNode) {
  const parts = clause.children;
  const host = parts.findIndex(part => part.label === 'S' || part.label === 'SQ' || part.label === 'VP');
  if (host < 0) return;
  const subject = parts.findIndex(part => part.label === 'NP');
  const subjectGap = subject < 0 && parts[host].label === 'VP' && parts.slice(0, host).some(part => isTraceLabel(part.label));
  if (!subjectGap && parts[host].label === 'VP' && subject < 0 && !(isImperativeVerbPhrase(parts[host])
    && parts.slice(0, host).some(part => part.label === 'SBAR' || part.label === 'ADJX'))) return;
  for (const [index, part] of parts.entries()) {
    if (index === host || (index < host && subject >= 0 && index > subject)) continue;
    const outer = part.label === 'ADJX' ? part.children[0] : part;
    const edge = outer?.label === 'PRN' && ['PP', 'SBAR', 'ADVP'].includes(outer.children[1]?.label) ? outer.children[1] : outer;
    if (!edge) continue;
    const modifier = subjectGap ? index < host ? '(S\\NP)/(S\\NP)' : '(S\\NP)\\(S\\NP)' : index < host ? 'S/S' : 'S\\S';
    const [marker, complement] = edge.children[0]?.label === 'EDITED' ? edge.children.filter(part => part.label !== 'EDITED') : edge.children;
    if (edge.label === 'ADVP' && edge.children.length === 1 && marker?.label === 'RB') marker.label = modifier;
    if (edge.label === 'RB' && part.label === 'ADJX' || edge.label === 'CC' && parts.slice(0, index).every(child => isPunctuation(child.label)) && parts[host].label === 'S') edge.label = modifier;
    if (!marker || !complement) continue;
    if (edge.label === 'ADVP' && marker.label === 'NP' && elapsedAdverb(complement)) complement.label = '(' + modifier + ')\\NP';
    if (frequencyAdverb(edge)) marker.label = '(' + modifier + ')/NP';
    if (edge.label === 'PP' && ['IN', 'TO'].includes(marker.label)) {
      if (absolutePredicate(edge)) marker.label = '(' + modifier + ')/S';
      else if (complement.label === 'NP') marker.label = '(' + modifier + ')/NP';
      if (complement.label === 'VP') marker.label = '(' + modifier + ')/(S\\NP)';
    }
    if (modifiedTemporalClauseBody(edge)) {
      typeModifiedClause(edge, modifier);
      continue;
    }
    if (edge.label !== 'SBAR' || !/^(?:before|after|until|since|when|whenever|once|while|although|though|because|if|unless|whereas|as|even if|even though|as soon as)$/u.test(firstWord(edge))) continue;
    const introducer = marker.label === 'WHADVP' && marker.children.length === 1 ? marker.children[0] : marker;
    if (introducer.label !== 'IN' && introducer.label !== 'WRB') continue;
    if (complement.label === 'S') introducer.label = '(' + modifier + ')/S';
    else if (['ADJP', 'VP'].includes(complement.label)) introducer.label = '(' + modifier + ')/(S\\NP)';
  }
}

// Read licensed wh gaps before removing empty categories from the lexical frontier.
function ccgExtraction(input: RawNode): RawNode {
  const root = structuredClone(input);
  const gapParents = (node: RawNode, index: number, found: RawNode[] = []): RawNode[] => {
    if (node.children.some(child => isTraceLabel(child.label) && labelIndex(child.label) === index)) found.push(node);
    for (const child of node.children) gapParents(child, index, found);
    return found;
  };
  const selector = (part: RawNode, target: RawNode): RawNode | undefined => {
    if ((part.label === 'VP' || part.label === 'ADJP' && target.label === 'PP') && part.children.includes(target)) return part;
    for (const child of part.children) { const found = selector(child, target); if (found) return found; }
  };
  const walk = (node: RawNode, parent?: RawNode, member = node) => {
    if (node.label === 'FRAG' && node.children[0]?.label === 'WHNP' && firstWord(node) === 'what'
      && node.children[0].children.length === 1 && node.children[1]?.label === 'PP' && firstWord(node.children[1]) === 'about') {
      node.children[0].children[0].label = 'S/PP';
    }
    // A concessive wh-ever clause can modify a following imperative.
    // Its overt subject combines with be before the modifier is applied.
    if (node.label === 'SBAR' && parent?.label === 'S' && parent.children[0] === node
      && parent.children[1]?.label === 'VP' && parent.children[1].children[0]?.label === 'VB'
      && node.children[0]?.label === 'WHNP' && node.children[0].children.length === 1 && firstWord(node) === 'whoever') {
      const [subject, predicate] = node.children[1]?.children ?? [];
      if (subject?.label === 'NP' && predicate?.label === 'VP' && predicate.children.length === 1 && beForms.has(firstWord(predicate))) {
        node.children[0].children[0].label = '(S/(S\\NP))/(S/NP)';
        predicate.children[0].label = '(S\\NP)/NP';
      }
    }
    // Coordinated relatives share their nominal host. Coordinated questions
    // under a verb stay interrogatives even when both start with a wh word.
    if (node.label === 'SBAR' && coordinationIndex(node) > 0 && node.children.filter(child => child.label === 'SBAR').length > 1) {
      for (const child of node.children) {
        if (child.label === 'SBAR') walk(child, parent, member);
        else walk(child, node);
      }
      return;
    }
    // An independent polar question can elide its entire VP.
    // Predicative WH questions have their own unsaturated category.
    const whCue = parent?.label === 'SBARQ' && parent.children[0]?.label === 'WHADVP' ? parent.children[0] : undefined;
    const short = node.label === 'SQ' && (parent?.label === 'S' && parent.children[0] === node
      || whCue && whCue.children.length === 1 && firstWord(whCue) === 'why') && shortInversion(node);
    if (short) {
      if (whCue) whCue.children[0].label = 'S/S';
      short.operator.label = 'S/NP';
      const negation = short.parts[2];
      if (negation?.label === 'RB') negation.label = 'S\\S';
      return;
    }
    const tag = questionTag(node);
    if (tag) {
      const host = parent?.children[0];
      const modifier = host?.label === 'VP' && isImperativeVerbPhrase(host) ? 'S\\(S\\NP)' : 'S\\S';
      const operator = '(' + modifier + ')/NP';
      tag.operator.label = operator;
      for (const part of tag.parts) if (part.label === 'RB') {
        const type = part === tag.parts[1] ? operator : modifier;
        part.label = '(' + type + ')\\(' + type + ')';
      }
      node.children = [tag.comma, ...tag.parts];
      return;
    }
    // Check finiteness while the original POS tags are still available.
    const copular = node.label === 'SQ' ? node.children[copularClauseIndex(node)] : undefined;
    node.children.forEach(child => walk(child, node));
    if (node.label === 'S' && isQuotedClause(node) && hasCommandPredicate(node)) {
      node.label = quotedImperative;
      typeCommandParticle(node);
    }
    const [speech, first, second] = node.children[0]?.label === 'S' && node.children[1]?.label === 'ADJX'
      ? node.children.filter(part => part.label !== 'ADJX') : node.children;
    if (['S', 'SINV'].includes(node.label) && isQuotedClause(speech)) {
      const inverted = node.label === 'SINV';
      const subject = inverted ? second : first, predicate = inverted ? first : second;
      const frame = '(' + quoteAttachment(speech) + ')' + (inverted ? '/' : '\\') + 'NP';
      if (subject?.label === 'NP' && predicate?.label === 'VP'
        && typeReportingPredicate(predicate, frame, subject)) node.label = 'S';
    }
    if (node.label === 'VP') {
      const head = node.children.find(part => verbal.has(part.label));
      const consequence = node.children.find(part => part.label === 'VP' && degreeResult(node, part));
      if (consequence?.children[0]?.label === 'TO') consequence.children[0].label = reducedModifier;
      if (head && purposeInfinitive(firstWord(head), node)) {
        const purpose = node.children.find(part => part.label === 'VP' && part.children[0]?.label === 'TO');
        if (purpose) purpose.children[0].label = reducedModifier;
      }
      // A trailing finite adjunct modifies the VP even when the object is
      // extracted. Crossed composition carries that argument over the adjunct.
      for (const part of node.children) {
        if (!adverbialClause(node, part)) continue;
        if (modifiedTemporalClauseBody(part)) {
          typeModifiedClause(part, '(S\\NP)\\(S\\NP)');
          continue;
        }
        const marker = part.children[0];
        if (marker.label === 'WHADVP' && marker.children.length === 1) part.children[0] = marker.children[0];
        if (isPreterminal(part.children[0])) part.children[0].label = ['VP', 'ADJP'].includes(part.children[1]?.label)
          ? reducedModifier : clauseModifier;
      }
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
      if (parent?.label === 'PRN' && sharedSubjectAside(node)) node.children[0].label = '(S\\NP)/(S\\NP)';
      else typeSentenceAdjuncts(node);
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
      const relative = node.label === 'SBAR' && parent !== undefined && (['NP', 'NOM'].includes(parent.label)
        || parent.label === 'PRN' && wh !== undefined);
      const marked = node.children[0]?.label === 'IN';
      if (relative && marked && (/^(?:that|whether)$/u.test(firstWord(node)) || forInfinitive(node))
        && node.children[1]?.label === 'S') node.children[0].label = '(NP\\NP)/S';
      // WH infinitives retain the missing subject in the predicate's
      // category. A finite interrogative instead combines with a clause.
      const body = node.children.find(child => child.label === 'VP' || child.label === 'S');
      const predicate = body?.label === 'S' && body.children.length === 1 ? body.children[0] : body;
      const infinitive = predicate?.label === 'VP' && infinitiveMarker(predicate) >= 0;
      const prior = !wh && relative ? parent.children.slice(0, parent.children.indexOf(member)) : [];
      const antecedent = prior.length ? lexicalHead({ label: 'NP', children: prior }) : undefined;
      const index = labelIndex(nominal ? firstWord(nominal) : antecedent ?? '');
      const bindings = index === undefined ? [] : gapParents(node, index);
      const gap = bindings[0];
      if ((!gap || gap.label === 'NP') && node.label === 'SBARQ' && wh?.label === 'WHNP') {
        typeCopularWh(wh, node.children.find(child => child.label === 'SQ'));
      }
      const zeroObject = !wh && (gap?.label === 'VP' || gap?.label === 'PP');
      if (zeroObject) node.label = zeroObjectRelative;
      if (!wh && relative && gap?.label === 'ADVP' && !marked) node.label = zeroAdjunctRelative;
      // Locative/temporal wh adverbs bind a PP argument in the CCG representation.
      if (wh?.label === 'WHADVP' && ['where', 'when'].includes(withoutIndex(firstWord(wh)).toLocaleLowerCase('en'))
        && gap?.label === 'ADVP' && !node.children.some(part => part.label === 'SQ' && part.children.includes(gap))) {
        gap.label = 'PP';
        // A VP-initial modifier still opens a rightward PP slot in CCG.
        const host = selector(node, gap);
        if (host?.label === 'VP' && host.children[0] === gap) host.children = [...host.children.slice(1), gap];
      }
      // An extracted adjunct can scope over a complete clause without adding verb valency.
      if (wh?.label === 'WHNP' && gap?.label === 'NP-TMP') typeWhOperator(wh, false, category('S/S'));
      if (wh?.label === 'WHADVP' && gap?.label === 'ADVP') {
        const adverb = wh.children.find(child => child.label === 'WRB');
        if (adverb) {
          let operator = category((relative ? '(NP\\NP)' : 'S') + (infinitive ? '/(S\\NP)' : '/S'));
          for (const modifier of wh.children.filter(child => child !== adverb && child.label !== 'CC'
            && child.label !== 'WRB' && !isPunctuation(child.label)).reverse()) {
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
        if (predicate && head >= 0) {
          // A trailing complement is applied before the pending degree gap.
          const frame = predicate.children.at(-1) === gap ? predicate : {
            ...predicate, children: [...predicate.children.filter(part => part !== gap), gap],
          };
          predicate.children[head].label = printCategory(verbCategory(frame, head));
        }
      }
      if (wh?.label === 'WHADVP' && gap?.label === 'PP') {
        const adverb = wh.children.find(child => child.label === 'WRB');
        const stranded = gap.children.some(child => child.label === 'IN');
        if (adverb) adverb.label = (relative ? '(NP\\NP)' : 'S')
          + (infinitive ? '/((S\\NP)/PP)' : stranded ? '/(S/NP)' : '/(S/PP)');
      }
      if (wh?.label === 'WHADVP' && wh.children.some(part => part.label === 'CC')) {
        for (const item of wh.children.slice(1)) if (item.label === 'WRB') item.label = wh.children[0].label;
      }
      // A matrix/embedded interrogative yields S; a nominal relative modifies NP.
      if ((wh || zeroObject) && gap && ['S', 'SQ', 'VP', 'PP'].includes(gap.label)) {
        const directClause = node.children.find(child => ['S', 'SQ', 'VP'].includes(child.label));
        const longSubject = gap.label === 'S' && gap !== directClause;
        const object = gap.label === 'VP' || gap.label === 'PP' || longSubject
          || gap.label === 'SQ' && gap.children.at(-1)?.label === 'SBAR' && gap.children[1]?.label === 'NP';
        const source = infinitive ? '(S\\NP)' : 'S';
        const target = pied ? source + '/PP' : object ? source + '/NP' : 'S\\NP';
        const operator = category((relative ? '(NP\\NP)' : 'S') + '/(' + target + ')');
        if (wh) typeWhOperator(wh, pied, operator);
        if (longSubject) {
          const bridge = selector(node, gap);
          const predicate = bridge?.children.findIndex(child => verbal.has(child.label) && child.label !== 'MD') ?? -1;
          // CCGbank's subject-extraction lexical category changes argument order, not English composition rules.
          if (bridge && predicate >= 0) bridge.children[predicate].label = printCategory(verbCategory(bridge, predicate, category('(S\\NP)/NP'), gap));
        } else if (gap.label === 'PP') {
          const bridge = selector(node, gap);
          // A locative adjunct can scope over the whole modal VP.
          // Pass its open slot through the modal just as for have/be.
          const predicate = bridge?.children.findIndex(child => verbal.has(child.label)
            && (child.label !== 'MD' || wh?.label === 'WHADVP')) ?? -1;
          if (bridge?.label === 'ADJP') {
            const adjective = bridge.children.find(part => /^JJ/u.test(part.label));
            if (adjective) adjective.label = '(S\\NP)/PP';
          }
          if (bridge && predicate >= 0) {
            // The passive patient is already realized as the subject.
            const frame = { ...bridge, children: bridge.children.filter(part => !isTraceLabel(part.label)) };
            bridge.children[predicate].label = printCategory(verbCategory(frame, predicate));
          }
          const preposition = gap.children.find(child => ['IN', 'TO'].includes(child.label));
          if (preposition) preposition.label = 'PP/NP';
        } else if (object) {
          // Each conjunct independently requires the shared argument.
          for (const site of bindings) {
            if (site.label !== 'VP') continue;
            const predicate = site.children.findIndex(child => verbal.has(child.label) && child.label !== 'MD');
            if (predicate < 0) continue;
            const missing = site.children.findIndex(child => isTraceLabel(child.label) && labelIndex(child.label) === index);
            // The object position must stay open after a following
            // nonfinite predicate combines, whether marked or bare.
            const complement = site.children[missing + 1];
            const controller = missing > predicate && complement?.label === 'VP' && (infinitiveMarker(complement) >= 0
              || /^(?:VB|VBG)$/u.test(firstVerbPhrase(complement).children[0]?.label));
            const cleft = complement?.label === 'SBAR' && complement.children[0]?.label === 'WHNP'
              && beForms.has(firstWord(site.children[predicate]));
            const frame = controller || cleft
              ? verbCategory({ ...site, children: site.children.filter((_, i) => i !== missing) }, predicate, category('(S\\NP)/NP'))
              : verbCategory({ ...site, children: site.children.filter((part, i) => i === missing || !isTraceLabel(part.label)) }, predicate);
            site.children[predicate].label = printCategory(frame);
          }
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
      const auxiliary = node.children.find(child => verbal.has(child.label)
        && (child.label === 'MD' || auxiliaryWord.test(firstWord(child)) || firstWord(child) === "'s"));
      if (auxiliary) {
        const wh = parent?.label === 'SBARQ' ? parent.children.find(child => ['WHNP', 'WHPP', 'PP', 'WHADVP'].includes(child.label)) : undefined;
        const main = node.children.filter(part => !invertedNegation(part));
        const [, subject, predicate] = main;
        // Affirmative/negative agreement with an elided VP. Inversion
        // leaves an auxiliary requiring only its overt subject.
        const cue = parent?.label === 'S' && parent.children[1] === node ? parent.children[0] : undefined;
        if (cue?.label === 'RB' && /^(?:so|neither|nor)$/u.test(firstWord(cue))
          && auxiliary === node.children[0] && subject?.label === 'NP' && !predicate) {
          cue.label = 'S/S';
          auxiliary.label = 'S/NP';
          return;
        }
        if ((!wh || wh.label === 'WHADVP' && predicate?.label === 'NP')
          && auxiliary === node.children[0] && beForms.has(firstWord(auxiliary)) && subject?.label === 'NP'
          && (predicate?.label === 'NP' || predicate?.label === 'PP' || predicate?.label === 'SBAR' && predicate === copular)) {
          auxiliary.label = '(S/' + (predicate.label === 'SBAR' ? 'S' : predicate.label) + ')/NP';
          return;
        }
        const pied = wh !== undefined && ['PP', 'WHPP'].includes(wh.label);
        const nominal = pied ? wh.children.find(child => child.label === 'WHNP') : wh;
        const index = nominal && labelIndex(firstWord(nominal));
        const gap = index === undefined ? undefined : gapParents(node, index)[0];
        if (gap === node && wh?.label === 'WHNP' && subject?.label === 'NP' && firstWord(subject) === 'it'
          && beForms.has(firstWord(auxiliary)) && node.children.at(-1)?.label === 'SBAR') {
          auxiliary.label = '((S/NP)/S)/NP';
          return;
        }
        if (gap?.label === 'PP' && node.children.includes(gap) && wh?.label === 'WHNP' && subject?.label === 'NP'
          && beForms.has(firstWord(auxiliary))) {
          auxiliary.label = '(S/PP)/NP';
          return;
        }
        if (subject?.label === 'NP' && auxiliary === node.children[0] && beForms.has(firstWord(auxiliary))
          && (!wh || gap && node.children.includes(gap))) {
          // Consume in-situ complements before the pending degree gap.
          // A trailing adjunct modifies the whole predication.
          const tail = main.slice(3).filter(part => {
            if (part.label === 'ADVP' && part.children.length === 1 && part.children[0].label === 'RB') {
              part.children[0].label = 'S\\S';
              return false;
            }
            if (!adverbialClause(node, part)) return true;
            const marker = part.children[0];
            if (marker.label === 'WHADVP' && marker.children.length === 1) part.children[0] = marker.children[0];
            if (!isPreterminal(part.children[0])) return true;
            part.children[0].label = '(S\\S)/S';
            return false;
          });
          const [modifier, location] = predicate?.children ?? [];
          const modified = predicate?.label === 'ADVP' && predicate.children.length === 2 && modifier.label === 'RB'
            && medialAdverb(firstWord(modifier)) && location.label === 'ADVP' ? location : undefined;
          const adverb = modified ?? predicate;
          if (adverb?.label === 'ADVP' && adverb.children.length === 1 && adverb.children[0].label === 'RB'
            && locativeAdverb.test(firstWord(adverb))) {
            if (modified) modifier.label = '(S\\NP)/(S\\NP)';
            adverb.children[0].label = 'S\\NP';
            auxiliary.label = '(S/(S\\NP))/NP';
            return;
          }
          if (predicate?.label === 'PP' && wh?.label === 'WHADVP') {
            auxiliary.label = '(S/PP)/NP';
            return;
          }
          if (gap?.label === 'ADJP' && gap === predicate) {
            const frame = { ...node, children: [auxiliary, subject, ...tail, gap] };
            auxiliary.label = printCategory(verbCategory(frame, 0, category('S')));
            return;
          }
        }
        const locative = wh?.label === 'WHADVP' && ['where', 'when'].includes(withoutIndex(firstWord(wh)).toLocaleLowerCase('en')) && gap?.label === 'ADVP' && !node.children.includes(gap);
        const object = gap !== undefined && gap !== node && ['VP', 'S', 'PP'].includes(gap.label);
        auxiliary.label = locative ? '(S/PP)/(S/PP)' : gap?.label === 'ADJP' ? '(S/(S\\NP))/NP' : wh?.label === 'WHADVP' && gap?.label === 'PP' && node.children.includes(gap) ? '(S/PP)/NP' : object ? pied ? '(S/PP)/(S/PP)' : '(S/NP)/(S/NP)' : 'S/S';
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
  // A standalone command, like a quoted command, has no overt subject.
  const expected = overt.label === 'S' && hasCommandPredicate(overt) ? category('S\\NP') : phraseCategory(overt, undefined, false);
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
    : node.label === 'WHNP' && node.children.length === 1 && child.label === 'WDT' ? 'N'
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

// The editor anchors multiword fillers on their phrase. A fresh projection
// replaces those categories, so carry a proven chain on its lexical head
// until the new view can anchor it again.
function projectionInput(node: RawNode, traces: ReadonlySet<number>): RawNode {
  const indexed = (part: RawNode) => part.children.length > 0 && traces.has(labelIndex(part.label) ?? 0)
    && /^(?:WH(?:NP|PP|ADJP|ADVP)|NP|DP|PP|ADVP|ADJP)$/u.test(withoutIndex(part.label));
  const hasAnchor = (part: RawNode): boolean => indexed(part) || part.children.some(hasAnchor);
  if (!traces.size || !hasAnchor(node)) return node;
  const copy = structuredClone(node);
  function visit(part: RawNode) {
    if (indexed(part)) {
      let head = part;
      while (head.children.length) head = head.children[headIndex({ ...head, label: withoutIndex(head.label) })];
      if (!labelIndex(head.label)) {
        const index = labelIndex(part.label)!;
        part.label = withoutIndex(part.label);
        head.label = withIndex(head.label, index);
      }
    }
    part.children.forEach(visit);
  }
  visit(copy);
  return copy;
}

export function presentTree(node: RawNode, form: TreeForm): RawNode {
  if (form === 'xbar' || form === 'bare') {
    const traces = traceIndicesIn(node);
    const { root, movedHeads, indicesByTrace } = xbarMovement(asXbar(projectionInput(node, traces)), traces);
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

// Lexical labels preserve the source spelling, including case and
// clitics. Only the grammatical tests use a normalized lookup key.
function firstSurfaceWord(node: RawNode): string {
  let current = node;
  while (current.children.length) current = current.children[0];
  return current.label;
}

function firstWord(node: RawNode): string {
  return wordKey(firstSurfaceWord(node));
}

const clausalComplements = new Set(['that', 'if', 'whether']);
const interrogativeVerbs = new Set('ask check choose decide determine discover establish examine explain find forget investigate know learn remember reveal see show tell test understand verify wonder'.split(' '));
export const selectsInterrogative = (word: string) => [word, ...lemmaCandidates(word, undefined, 'verb')].some(lemma => interrogativeVerbs.has(lemma));
// Inflected and irregular forms also occur without an overt embedded clause.
export const selectsShortQuestion = (word: string) => [word, ...fallbackLemmas(word, 'verb')].some(lemma =>
  interrogativeVerbs.has(lemma) || /^(?:guess|say|teach)$/u.test(lemma));
const contentAdjectives = /^(?:afraid|aware|certain|clear|confident|convinced|glad|happy|obvious|positive|sorry|sure|uncertain|unclear|unaware|unsure)$/u;
export const selectsAdjectivalThat = (word: string) => contentAdjectives.test(word) || licensesFiniteExtraposition(word);
const isExpletive = (node: RawNode) => node.children.length === 1 && node.children[0].label === 'EX';

export const bareComplementVerbs = ['let', 'lets', "let's", 'lets us', 'make', 'makes', 'made', 'help', 'helps', 'helped', 'have', 'has', 'had', 'get', 'gets', 'got', 'watch', 'watches', 'watched', 'hear', 'heard', 'see', 'saw', 'seen', 'feel', 'feels', 'felt', 'notice', 'notices', 'noticed', 'observe', 'observes', 'observed'];

function controlledClause(clause: RawNode, governor: string) {
  if (clause.label === 'SBAR' && clause.children[0]?.label === 'SBAR' && clause.children.length === 2
    && clause.children[1].label === ',') return controlledClause(clause.children[0], governor);
  if (!['S', 'SBAR'].includes(clause.label) || clause.children[0]?.label !== 'NP'
    || clause.children[1]?.label !== 'VP' || clause.children.length !== 2) return false;
  const first = firstVerbPhrase(clause.children[1]).children[0];
  if (!first) return false;
  if (markedInfinitive(clause.children[1])) return selectsObjectInfinitive(governor) || /^help(?:s|ed|ing)?$/u.test(governor);
  return ['VB', 'VBG'].includes(first.label) && bareComplementVerbs.includes(governor);
}

function isContentClause(clause: RawNode, selected: boolean): boolean {
  if (clause.label === 'S') return clause.children.some(isFiniteVerbPhrase);
  if (clause.label !== 'SBAR') return false;
  if (clause.children[0]?.label === 'SBAR' && coordinationIndex(clause) > 0 && clause.children.at(-1)?.label === 'SBAR') {
    const first = clause.children[0];
    return isContentClause(first, selected) && isContentClause(clause.children.at(-1)!, selected || firstWord(first) === 'whether');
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
  if (clause.label !== 'SBAR') return false;
  if (phrase.label === 'ADJP') return selectsAdjectivalThat(wordKey(withoutIndex(lexicalHead(phrase))))
    && firstWord(clause) === 'that' && isContentClause(clause, true);
  if (phrase.label !== 'VP') return false;
  let head = phrase.children[contentHeadIndex(phrase)];
  while (head?.label === 'VP') {
    phrase = head;
    head = phrase.children[contentHeadIndex(phrase)];
  }
  if (!head) return false;
  const verb = withoutIndex(firstWord(head));
  const interrogative = selectsInterrogative(verb);
  const recipient = takesRecipientClause(verb);
  const marker = withoutIndex(firstWord(clause));
  if (head.label === 'MD') return false;
  if (marker === 'when') {
    const object = phrase.children.find(part => part.label === 'NP' && part !== head);
    return (interrogative || recipient) && (!object || recipient && !/^questions?$/iu.test(withoutIndex(lexicalHead(object))));
  }
  if (marker === 'if' && head.label === 'ADJP') return false;
  const adjective = head.label === 'ADJP' && selectsAdjectivalThat(wordKey(withoutIndex(lexicalHead(head))));
  return isContentClause(clause, selectsFiniteClause(verb) || recipient || interrogative || adjective);
}

// Adjuncts neither fill an object slot nor license extraction from their own
// clause. A selected embedded question ("know when ...") is a complement.
export function adverbialClause(vp: RawNode, child: RawNode) {
  if (child.label !== 'SBAR') return false;
  if (child.children[0]?.label === 'IN' && /^(?:when|whenever|while|once|if|unless|until|although|though)$/u.test(firstWord(child))
    && ['VP', 'ADJP'].includes(child.children[1]?.label)) return true;
  if (!child.children.some(part => part.label === 'S' && part.children.some(item => item.label === 'VP'))) return false;
  if (modifiedTemporalClauseBody(child)) return true;
  const marker = child.children[0];
  return (marker.label === 'IN' || marker.label === 'WHADVP' && firstWord(marker) === 'when')
    && !/^(?:as|than|for)$/u.test(firstWord(marker)) && !selectsContentClause(vp, child);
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

// The promoted argument precedes retained objects and VP adjuncts.
// In a prepositional passive it is the complement of the stranded P.
export function passiveArgumentPosition(host: RawNode) {
  if (host.label === 'PP') return host.children.length;
  const position = host.children.findIndex(part => part.label === 'VBN') + 1;
  return host.children[position]?.label === 'PRT' ? position + 1 : position;
}

const passivePredicate = (node: RawNode) => passiveParticiple(node) !== undefined;
export const namingPredicate = /^(?:call(?:s|ed|ing)?|name[ds]?|naming|consider(?:s|ed|ing)?|elect(?:s|ed|ing)?|appoint(?:s|ed|ing)?|baptized|christened|dubbed|labelled|labeled|nicknamed|termed|titled)$/u;

export function clausalSubject(node: RawNode) {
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
  if (start === 'WHADVP' && firstWord(subject) === 'when') {
    const clause = subject.children.find(part => part.label === 'S');
    if (!clause?.children.some(part => part.label === 'VP') || !clause.children.some(part => part.label === 'NP')
      || clause.children.at(-1)?.label === ',' || subject.children.at(-1)?.label === ',') return;
  }
  if ((subject.label === 'SBAR' || subject.label === 'S')
    && (['that', 'whether', 'for'].includes(firstWord(subject)) || ['WHNP', 'WHADVP', 'WHADJP', 'WHPP', 'TO'].includes(start))) return subject;
  return undefined;
}

function participialSupplement(node: RawNode | undefined) {
  const vp = node?.children[0];
  return node?.label === 'S' && vp?.label === 'VP' && firstVerbPhrase(vp).children[0]?.label === 'VBG';
}

function absolutePredicate(node: RawNode | undefined) {
  if (node?.label !== 'PP' || node.children.length !== 3) return;
  const [marker, subject, predicate] = node.children;
  if (marker.label !== 'IN' || !/^(?:with|without)$/u.test(firstWord(marker)) || subject.label !== 'NP') return;
  if (predicate.label === 'ADJP' || predicate.label === 'VP' && /^(?:VBG|VBN)$/u.test(predicate.children[headIndex(predicate)]?.label ?? '')) return predicate;
}

function forInfinitive(node: RawNode) {
  return node.label === 'SBAR' && node.children[0]?.label === 'IN' && firstWord(node.children[0]) === 'for'
    && node.children[1]?.label === 'S' && node.children[1].children.some(part => part.label === 'VP' && markedInfinitive(part));
}

function postposedDegree(node: RawNode) {
  const [head, degree] = node.children;
  return node.children.length === 2 && head.label === 'RB' && degree.label === 'RB' && firstWord(degree) === 'enough';
}

function degreeResult(parent: RawNode, clause: RawNode) {
  const modifier = parent.children[parent.children.indexOf(clause) - 1];
  return modifier && (parent.label === 'ADJP' && modifier.label === 'RB' && firstWord(modifier) === 'enough'
    || parent.label === 'VP' && modifier.label === 'ADVP' && postposedDegree(modifier));
}

function isNumericQuantity(node: RawNode): boolean {
  return node.label === 'CD' || node.label === 'QP' && node.children.some(isNumericQuantity);
}

export const evaluativeNoun = /^(?:fact|honou?r|idea|mistake|pity|pleasure|relief|shame|surprise|wonder)$/u;

export function experiencerPredicate(word: string) {
  return [word, ...fallbackLemmas(word, 'verb')].some(lemma =>
    /^(?:alarm|amaze|annoy|astonish|bother|concern|delight|disturb|frighten|interest|irritate|please|puzzle|shock|surprise|trouble|upset|worry)$/u.test(lemma));
}

function finiteContent(part: RawNode) {
  if (part.label === 'S') return part.children.some(child => child.label === 'NP') && part.children.some(isFiniteVerbPhrase);
  if (part.label !== 'SBAR') return false;
  const [marker, body] = part.children;
  if (marker?.label === 'NP') return body && isFiniteVerbPhrase(body);
  return marker?.label === 'IN' && /^(?:that|whether)$/u.test(firstWord(marker)) && body?.label === 'S';
}

function extrapositionIn(clause: RawNode, fillers: Map<number, number>, rows: DependencyRow[]) {
  if (clause.label !== 'S' && clause.label !== 'SQ') return;
  const subject = clause.children.find(part => part.label === 'NP');
  if (subject?.children.length !== 1 || subject.children[0].label !== 'PRP' || firstWord(subject) !== 'it') return;
  // In an inverted copular question there may be no intervening VP.
  // Modal and do-support questions retain the lexical verb in their VP.
  const predicate = clause.label === 'SQ' ? clause : clause.children.find(part => part.label === 'VP');
  if (!predicate) return;
  const infinitival = (part: RawNode) => part.label === 'VP' && markedInfinitive(part) || forInfinitive(part);
  let lexicalPredicate = predicate;
  let lexicalHeadNode = lexicalPredicate.children[contentHeadIndex(lexicalPredicate)];
  while (lexicalHeadNode?.label === 'VP' && !infinitival(lexicalHeadNode)) {
    lexicalPredicate = lexicalHeadNode;
    lexicalHeadNode = lexicalPredicate.children[contentHeadIndex(lexicalPredicate)];
  }
  if (lexicalHeadNode && isDurationTake(firstWord(lexicalHeadNode))) {
    const parts = lexicalPredicate.children;
    const interval = parts.some(part => {
      if (part.label === 'NP') return isDurationNoun(wordKey(lexicalHead(part)));
      const gap = part.label === 'ADVP' ? part.children[0] : part;
      if (!gap || !isTraceLabel(gap.label)) return false;
      const index = fillers.get(labelIndex(gap.label)!);
      if (index === undefined) return false;
      const word = wordKey(rows[index].word);
      return word === 'long' || isDurationNoun(word);
    });
    const infinitive = interval && parts.find(infinitival);
    if (infinitive) return { subject, clause: infinitive };
  }
  const head = lexicalPredicate.children[headIndex(lexicalPredicate)];
  const word = head && firstWord(head);
  if (!word) return;
  const content = lexicalPredicate.children.find(finiteContent);
  if (content && isImpersonalReport(word) && passiveParticiple(predicate) === lexicalPredicate) {
    return { subject, clause: content, passive: true };
  }
  if (experiencerPredicate(word) && lexicalPredicate.children.some(item => item.label === 'NP')) {
    const complement = content ?? lexicalPredicate.children.find(infinitival);
    if (complement) return { subject, clause: complement };
  }
  if (lexicalHeadNode?.label === 'NP' && (beForms.has(word) || word === "'s")) {
    const noun = wordKey(withoutIndex(lexicalHead(lexicalHeadNode)));
    if (evaluativeNoun.test(noun) || noun === 'thing' && lexicalHeadNode.children.some(part => part.label === 'JJ')) {
      const complement = lexicalHeadNode.children.find(part => infinitival(part) || finiteContent(part))
        ?? content ?? lexicalPredicate.children.find(infinitival);
      if (complement) return { subject, clause: complement };
    }
  }
  // With raising "seem/appear that", it has no referent but the
  // selected finite clause remains a complement.
  const raising = impersonalRaising.test(word);
  const adjective = lexicalPredicate.children.find(part => part.label === 'ADJP');
  if (raising && content && !adjective && !lexicalPredicate.children.some(part => part.label === 'NP')) return { subject };
  if (!beForms.has(word) && word !== "'s" && !raising && !/^(?:(?:sound|look|remain)(?:s|ed|ing)?|feel|feels|felt)$/u.test(word)) return;
  if (!adjective || /^(?:so|too)$/u.test(firstWord(adjective))) return;
  const trace = adjective.children.find(child => isTraceLabel(child.label));
  const filler = trace && fillers.get(labelIndex(trace.label)!);
  const key = wordKey(filler === undefined ? lexicalHead(adjective) : rows[filler].word);
  // "It is clear that ..." alternates with a preverbal clausal subject.
  // https://universaldependencies.org/u/dep/expl.html
  const licensed = (part: RawNode) => infinitival(part) ? licensesInfinitiveExtraposition(key)
    : finiteContent(part) && licensesFiniteExtraposition(key);
  // Prefer a selected clause within the adjective to a later clause outside it.
  for (let owner: RawNode | undefined = adjective; owner; owner = owner.children.find(part => part.label === 'ADJP')) {
    const complement = owner.children.find(licensed);
    if (complement) return { subject, clause: complement };
  }
  const complement = lexicalPredicate.children.find(licensed);
  if (complement) return { subject, clause: complement };
}

const prepositionClause = (item: RawNode) => item.label === 'VP' || item.label === 'SBAR'
  || item.label === 'S' && (isQuotedClause(item) || item.children.some(child => isFiniteVerbPhrase(child) || child.label === 'VP' && child.children[0]?.label === 'VBG'));

function clausalPreposition(pp: RawNode) {
  return absolutePredicate(pp) || pp.children.some(prepositionClause);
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
  if (label === 'NFP' || label === 'INTJ' || label === 'UH') return 'discourse';
  if ((label === 'ADVP' || label === 'ADJX' || label === 'RB') && firstWord(child) === 'please') return 'discourse';
  if (label === 'LS') return 'discourse';
  if (label === 'EDITED') return 'reparandum';
  if (questionTag(child) || parentLabel === 'S' && parent.children.length === 2
    && parent.children.every(isQuotedClause)) return 'parataxis';
  if (parentLabel === 'TG' && label === 'NP' && verbal.has(headLabel)) return isExpletive(child) ? 'expl' : 'nsubj';
  if (label === 'CC') return 'cc';
  // A coordinated conjunct inherits the role its own kind would take, but is marked as such.
  if (coordinator >= 0 && (parent.children[parent.children.indexOf(child) - 1]?.label === 'CC'
    || parentLabel === 'WHADVP' && label === 'WRB')) return 'conj';
  if (child.label === parent.label && child !== parent.children[0] && commaConjuncts(parent)) return 'conj';
  if (isNominalApposition(parent) && child === parent.children[2]) return 'appos';
  if (parentLabel === 'S' && participialSupplement(child) && parent.children[parent.children.indexOf(child) - 1]?.label === ',') return 'advcl';
  if (label === 'ADJX') {
    const part = child.children[headIndex(child)];
    const head = part?.label === 'PRN' ? part.children[headIndex(part)] : part;
    const adjunct = head?.label;
    return adjunct === 'NP-TMP' ? 'obl:unmarked' : adjunct === 'PP' ? clausalPreposition(head) ? 'advcl' : 'obl'
      : adjunct === 'CC' ? 'cc' : adjunct === 'UH' ? 'discourse'
      : ['SBAR', 'S', 'VP', 'ADJP'].includes(adjunct) ? 'advcl' : 'advmod';
  }
  if (label === 'NP-TMP') return parentLabel === 'NP' || parentLabel === 'NP-TMP' ? 'nmod:unmarked' : 'obl:unmarked';
  if (label === 'NP' && parentLabel === 'ADVP' && (elapsedAdverb(parent.children[head]) || frequencyAdverb(parent)
    || adverbialAmount(child) && headLabel === 'RBR')) return 'obl:unmarked';
  if (label === 'WHPP') return parentLabel === 'NP' ? 'nmod' : 'obl';
  if (isPunctuation(label)) return 'punct';
  if (dateHead(parent) !== undefined) return 'nmod:unmarked';
  if (identifyingNumber(parent, child)) return 'flat';
  if (['S', 'SINV'].includes(parentLabel) && ['S', 'FRAG', 'SBARQ'].includes(label) && child.children[0]?.label === '``') {
    const report = parent.children.find(part => part.label === 'VP');
    return label !== 'FRAG' || report && !child.children.some(part => part.label === 'INTJ') && selectsFiniteClause(lexicalHead(report)) ? 'ccomp' : 'parataxis';
  }
  if (label === 'PRN') {
    const content = child.children.find(item => !isPunctuation(item.label));
    if (!content) return 'punct';
    if (content.label === 'INTJ' || content.label === 'UH') return 'discourse';
    if (asAsideBody(content) || content.label === 'SBAR' && parentLabel === 'S' && adverbialClause(parent, content)) return 'advcl';
    if (content.label === 'ADJP' && (parentLabel === 'S' || parentLabel === 'VP')) return 'advcl';
    if (content.label === 'PP' && (parentLabel === 'S' || parentLabel === 'VP')) return clausalPreposition(content) ? 'advcl' : 'obl';
    if (parentLabel === 'NP' && content.label === 'ADJP' && parent.children.indexOf(child) < head) return 'amod';
    if (parentLabel === 'NP' && content.label === 'SBAR' && /^WH/u.test(content.children[0]?.label)) return 'acl:relcl';
    if (parentLabel === 'NP' && content.label === 'PP' && /^(?:including|excluding|such as)$/u.test(firstWord(content))) {
      return clausalPreposition(content) ? 'acl' : 'nmod';
    }
    return content.label === 'ADVP' ? 'advmod' : parentLabel === 'NP' && content.label === 'NP' ? 'appos' : 'parataxis';
  }
  if (label === 'POS') return 'case';
  if (label === 'RP') return 'compound:prt';
  if (label === 'EX') return 'expl';
  if (label === 'CD' && parentLabel === 'QP' && headLabel === 'CD' && numeralScales.includes(firstWord(parent.children[head]))) return 'compound';
  if (label === 'CD') return 'nummod';
  if (label === 'PRP$' || label === 'WP$') return 'nmod:poss';
  if (label === 'DT' || label === 'PDT') {
    const following = parent.children[parent.children.indexOf(child) + 1];
    if (parentLabel === 'NP' && /^(?:all|both)$/u.test(firstWord(child)) && ['DT', 'PRP$'].includes(following?.label)) return 'det:predet';
    return 'det';
  }
  if (label === 'NP' && parentLabel === 'ADJP' && parent.children.indexOf(child) < head
    && (adverbialAmount(child) || degreeMeasure(wordKey(lexicalHead(child)), firstWord(parent.children[head])))) return 'obl:unmarked';
  if (label === 'QP' && parentLabel === 'ADJP') return 'advmod';
  if (label === 'QP' && (parentLabel === 'NP' || parentLabel === 'NP-TMP' || isClockAdverbial(parent))) return isNumericQuantity(child) ? 'nummod' : 'amod';
  // A relative pronoun fills the object slot when the clause has an overt subject.
  if (label === 'WDT' || label === 'WP') {
    if (parentLabel !== 'SBAR') return 'det';
    const clause = parent.children.find(item => item.label === 'S' || item.label === 'VP');
    const hasSubject = clause ? clause.children.some(item => item.label === 'NP' || item.label === 'PRP') : false;
    return hasSubject ? 'obj' : 'nsubj';
  }
  if (/^JJ/u.test(label)) return 'amod';
  if ((parentLabel === 'QP' || parentLabel === 'NP' || parentLabel === 'NP-TMP' || parentLabel === 'PP') && (label === 'RB' || label === 'ADVP')
    && adverbialPP.test(firstWord(child)) && (parentLabel !== 'QP' || isNumericQuantity(parent))) return 'nmod';
  if (/^RB/u.test(label) || label === 'WRB') return 'advmod';
  if (label === 'MD') return 'aux';
  if (label === 'TO') return parentLabel === 'PP' || parentLabel === 'WHPP' ? 'case' : 'mark';
  if (/^VB/u.test(label)) {
    if (parentLabel === 'NP' && (label === 'VBG' || label === 'VBN')) return 'amod';
    const word = isPreterminal(child) ? wordKey(child.children[0].label) : '';
    if (parentLabel === 'PP' && label === 'VBG'
      && /^(?:according|concerning|considering|excluding|including|regarding)$/u.test(word)) return 'case';
    if ((beForms.has(word) || word === "'s" || word === 's' && label === 'VBZ')
      && (['ADJP', 'NP', 'WHNP', 'PP', 'ADVP', 'WHADVP'].includes(headLabel) || copularClauseIndex(parent, parent.children.indexOf(child)) === head)) return 'cop';
    return beForms.has(word) && auxiliaryComplement(firstVerbPhrase(parent.children[head])).verb?.label === 'VBN' ? 'aux:pass' : 'aux';
  }
  if (label === 'IN' && parentLabel === 'PP' && (headLabel === 'VP' || headLabel === 'S' || headLabel === 'SBAR' || absolutePredicate(parent))) return 'mark';
  if (label === 'IN') return parentLabel === 'QP' ? 'advmod' : parentLabel === 'PP' || parentLabel === 'WHPP' ? 'case' : 'mark';
  if (label === 'NP' || label === 'PRP') {
    // An NP that is nothing but the expletive "there" is not a subject.
    if (isExpletive(child)) return 'expl';
    if (existentialBe) return 'nsubj';
    if (absolutePredicate(parent)) return 'nsubj';
    if (parentLabel === 'NP' && parent.children.at(-1) === child && /^(?:DT|PRP\$)$/u.test(parent.children[0]?.label)
      && child.children.every(part => part.label === 'NNP') && /^NN/u.test(headLabel)) return 'appos';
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
      if (objects.length === 1 && takesRecipientClause(verb) && parent.children.some(part =>
        selectsContentClause(parent, part) || part.label === 'WHADVP')) return 'iobj';
      if (objects.length === 1 && parent.children.slice(parent.children.indexOf(child) + 1).some(part => isTraceLabel(part.label) || part.label === 'WHNP')
        && (takesDoubleObject(verb) || isDurationTake(verb) && parent.children.some(part => part.label === 'VP' && infinitiveMarker(part) >= 0))) return 'iobj';
      return objects.length > 1 && child === objects[0] ? 'iobj' : 'obj';
    }
    if (coordinatedPossessives(child) || child.children.some(item => item.label === 'POS') || coordinationIndex(child) > 0
      && child.children[0]?.children.at(-1)?.label === 'POS' && child.children.at(-1)?.children.at(-1)?.label === 'POS') return 'nmod:poss';
    return 'nmod';
  }
  if (parentLabel === 'NP' && headLabel === 'NNP' && (label === 'NNP' || label === 'NN')) {
    const at = parent.children.indexOf(child);
    if (at === head - 1 && personalNameHead(parent.children) === head
      || at > head && child === parent.children.at(-1) && nameSuffix.test(firstWord(child))) return 'nmod:desc';
    if (at > head && label === 'NNP') return 'flat';
  }
  if ((label === 'NN' || label === 'NNS' || label === 'NNP' || label === 'NNPS') && parentLabel === 'NP') return 'compound';
  if (label === 'PP') {
    if (clausalPreposition(child)) return parentLabel === 'NP' || parentLabel === 'NP-TMP' ? 'acl' : 'advcl';
    if (parentLabel === 'NP' || parentLabel === 'NP-TMP' || parentLabel === 'WHNP') return 'nmod';
    const preposition = firstWord(child).toLocaleLowerCase('en');
    // A passive by-agent may modify a local or matrix passive predicate.
    const predicate = parent.children.find(item => item.label === 'VP');
    const participialHead = parent.children.some(item => ['VBN', 'VBD'].includes(item.label) && item.label === 'VBN');
    if (preposition === 'by' && ((predicate && passivePredicate(predicate)) || participialHead)) {
      const nominal = child.children.find(part => part.label === 'NP' || part.label === 'NP-TMP');
      if (!nominal || !byAdjunct(wordKey(lexicalHead(nominal)))) return 'obl:agent';
    }
    return 'obl';
  }
  if (child === clausalSubject(parent)) {
    return parent.children.some(passivePredicate) ? 'csubj:pass' : 'csubj';
  }
  if (label === 'SBAR') {
    if ((parentLabel === 'SQ' || parentLabel === 'VP') && (firstWord(child) === 'that' || forInfinitive(child))
      && parent.children.some(part => part.label === 'ADJP' && part.children.some(trace => isTraceLabel(trace.label)))) return 'ccomp';
    if (parentLabel === 'NP') {
      // Coordinated relatives share the nominal host. Inspect the
      // operator on the first conjunct, not nested content clauses.
      const first = child.children[0]?.label === 'SBAR' && child.children[1]?.label === 'CC' ? child.children[0] : child;
      const hasOperator = first.children.some(item => ['WHNP', 'WHADVP', 'WHADJP', 'WHPP'].includes(item.label));
      const antecedent = labelIndex(lexicalHead(parent));
      const predicate = child.children.find(item => item.label === 'VP' || item.label === 'S');
      const hasGap = (item: RawNode): boolean => item.children.some(part =>
        (isTraceLabel(part.label) && labelIndex(part.label) === antecedent) || (['S', 'VP', 'PP', 'ADVP'].includes(part.label) && hasGap(part)));
      return hasOperator || (antecedent !== undefined && predicate && hasGap(predicate)) ? 'acl:relcl' : 'acl';
    }
    if (forInfinitive(child) && (parentLabel === 'ADJP' || parentLabel === 'VP')) return degreeResult(parent, child) ? 'advcl' : 'ccomp';
    if (parentLabel === 'VP' && controlledClause(child, withoutIndex(lexicalHead(parent)).toLocaleLowerCase('en'))) return 'xcomp';
    return selectsContentClause(parent, child) ? 'ccomp' : 'advcl';
  }
  if (label === 'S') return parentLabel === 'VP' && controlledClause(child, firstWord(parent.children[head])) ? 'xcomp'
    : parentLabel === 'VP' || parentLabel === 'SBAR' ? 'ccomp'
    : parentLabel === 'S' && (parent.children.some(item => item.label === ':' || item.label === '.' || item.label === 'NFP')
      || parent.children[0]?.label === 'S' && parent.children[1]?.label === ',') ? 'parataxis' : 'advcl';
  if (label === 'VP') {
    if (supplementaryActivity(parent, child, head)) return 'advcl';
    const infinitive = infinitiveMarker(child) >= 0;
    if (infinitive && degreeResult(parent, child)) return 'advcl';
    const afterModifier = infinitive && infinitiveAfterModifier(parent, parent.children.indexOf(child));
    if (afterModifier) return afterModifier;
    if (parentLabel === 'VP' && infinitive && purposeInfinitive(firstWord(parent.children[head]), parent)) return 'advcl';
    if (parentLabel === 'VP' && infinitive
      && /^(?:call|calls|called|calling|train|trains|trained|training)$/u.test(firstWord(parent.children[head]))
      && !parent.children.some(part => part.label === 'NP')) return 'advcl';
    return parentLabel === 'NP' ? 'acl' : 'xcomp';
  }
  if (label === 'ADJP') return parentLabel === 'NP' || parentLabel === 'NP-TMP' ? 'amod' : 'xcomp';
  if (label === 'ADVP') return adverbialAmount(child) ? 'obl:unmarked' : 'advmod';
  if (label === 'WHNP' || label === 'WHADVP') {
    if (label === 'WHNP' && parentLabel === 'VP') return 'obj';
    // Use an overt subject to distinguish subject and object extraction.
    const clause = parent.children.find(item => ['SQ', 'S', 'SBARQ', 'VP'].includes(item.label));
    const hasSubject = clause ? clause.children.some(item => item.label === 'NP' || item.label === 'PRP') : false;
    if (label === 'WHADVP') {
      if (parentLabel === 'ADJP' || parentLabel === 'VP' && selectsShortQuestion(lexicalHead(parent))) return 'ccomp';
      if (parentLabel === 'NP') return 'acl';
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

// A bare office or honorific modifies the personal name. The first
// name component, not the title, bears the clause-level relation.
// https://universaldependencies.org/en/dep/nmod-desc.html
export const personalTitle = /^(?:mr|mrs|ms|mx|dr|prof|rev|sen|rep|gov|gen|capt|lt|col|sgt|sir|dame|lord|lady|miss|doctor|professor|president|minister|mayor|governor|senator|representative|ambassador|chancellor|secretary|administrator|director|judge|justice|attorney|captain|lieutenant|colonel|sergeant|admiral|chief|bishop|pope|pastor|rabbi|candidate|journalist|presenter|reporter|spokesperson|coach|leader)\.?$/u;
const nameSuffix = /^(?:jr|sr|inc|ltd|llc|plc|corp)\.?$/u;

export function personalNameHead(parts: RawNode[]) {
  if (parts.length < 2 || parts.at(-1)?.label !== 'NNP') return;
  const title = parts.findLastIndex((part, index) =>
    index + 1 < parts.length && /^NNP?$/u.test(part.label) && personalTitle.test(firstWord(part)));
  if (title < 0 || /^(?:general|department|office|bureau|ministry|school|university)$/u.test(firstWord(parts[title + 1]))) return;
  // A determiner, numeral or possessive introduces a full appositive.
  if (parts.every((part, index) => index <= title ? /^(?:NNP?|JJ|ADJP)$/u.test(part.label) : part.label === 'NNP')) return title + 1;
}

function dependencyHeadIndex(node: RawNode): number {
  // Until the degree operator is linked, keep the copula as the
  // temporary head and the postposed complement in its own clause.
  if ((node.label === 'SQ' || node.label === 'VP') && beForms.has(firstWord(node))
    && node.children.some(child => (child.label === 'ADJP' || child.label === 'PP')
      && child.children.length === 1 && isTraceLabel(child.children[0].label))) return headIndex(node);
  if (invertedPossession(node)) return headIndex(node);
  if (node.label === 'SQ' && shortInversion(node)) return 0;
  const coordination = coordinationIndex(node);
  if (coordination >= 0) return node.label === 'WHADVP' ? 0 : Math.max(0, leftConjunctIndex(node, coordination));
  if (node.label === 'NP' && node.children.length > 1) {
    const name = personalNameHead(node.children);
    if (name !== undefined) return name;
    if (node.children.every(part => part.label === 'NNP')) return 0;
  }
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
    if (node.label === 'SBAR' && node.children[0]?.label === 'IN' && (node.children[1]?.label === 'ADJP'
      || firstWord(node.children[0]) === 'than' && node.children[1]?.label === 'ADVP')) return 1;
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
    if (node.children[0]?.label === 'RB' && node.children[1]?.label === 'PP') return 1;
    const predicate = absolutePredicate(node);
    if (predicate) return node.children.indexOf(predicate);
    const object = node.children.findIndex(child => child.label === 'NP' || child.label === 'PRP' || child.label === 'WHNP' || child.label === 'WHADVP' || isClockAdverbial(child));
    if (object >= 0) return object;
    const clause = node.children.findIndex(prepositionClause);
    if (clause >= 0) return clause;
    if (node.children[0]?.label === 'IN' && (node.children[1]?.label === 'RB'
      || node.children[1]?.label === 'ADVP' && !node.children[1].children.some(part => isTraceLabel(part.label)))) return 1;
  }
  if (node.label === 'WHADVP') {
    if (node.children[0]?.label === 'WRB' && node.children[1]?.label === 'RB') return 0;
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
  const clauseRoles = new WeakMap<RawNode, string>();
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
    const extraposition = extrapositionIn(current, fillers, rows);
    if (extraposition?.clause) clauseRoles.set(extraposition.clause, 'passive' in extraposition ? 'csubj:pass' : 'csubj');
    // In "too noisy to work", the infinitive describes the consequence of excess degree.
    if (current.label === 'ADJP' && firstWord(current) === 'too') {
      const owner = current.children.find(part => part.label === 'ADJP') ?? current;
      const result = owner.children.find(part => part.label === 'VP' && markedInfinitive(part) || forInfinitive(part));
      if (result) clauseRoles.set(result, 'advcl');
    }
    if (!current.children.length) {
      const empty = /^(.*)@([^@\s]+)$/u.exec(current.label);
      return recordWord(empty?.[1] ?? current.label, empty?.[2]);
    }
    // An interrogative it-cleft has a fronted predicate and a separate
    // relative (https://universaldependencies.org/en/dep/acl-relcl.html).
    if (current.label === 'S' || current.label === 'SQ') {
      const inverted = current.label === 'SQ';
      const subject = current.children[inverted ? 1 : 0];
      const vp = inverted ? current : current.children[1];
      if (subject?.label === 'NP' && firstWord(subject) === 'it' && vp && vp.children.length === (inverted ? 4 : 3)
        && (inverted || vp.label === 'VP' && current.children.slice(2).every(part => isPunctuation(part.label)))
        && beForms.has(firstWord(vp))) {
        const relative = vp.children.at(-1)!;
        const trace = vp.children.at(-2)!;
        const focus = isTraceLabel(trace.label) ? fillers.get(labelIndex(trace.label)!) : undefined;
        if (focus !== undefined && relative.label === 'SBAR' && relative.children[0]?.label === 'WHNP') {
          const parts = inverted ? current.children : [subject, ...vp.children, ...current.children.slice(2)];
          for (const part of parts) {
            const row = walk(part);
            if (row < 0 || row === focus) continue;
            rows[row].head = focus;
            rows[row].role = part === subject ? 'expl' : part === relative ? 'advcl:relcl' : part === vp.children[0] ? 'cop' : 'punct';
          }
          return focus;
        }
      }
    }
    // A tag question is an independent, elliptical clause. Its
    // auxiliary heads both its local subject and preceding comma.
    const tag = questionTag(current);
    if (tag) current = { ...current, children: [tag.comma, ...tag.parts] };
    // UD heads a predicative wh-question on the fronted predicate.
    // Flatten the inverted layer for dependency projection only, so a
    // postcopular subject keeps its own modifiers and relative clauses.
    let whPredicate = -1;
    if (current.label === 'SBARQ') {
      const inverted = current.children.find(child => child.label === 'SQ');
      const frame = whCopulaFrame(inverted);
      const wh = current.children.findIndex(child => child.label === 'WHNP');
      if (wh >= 0 && inverted && frame && !frame.adjective && !isExpletive(frame.nominal)
        && !/^(?:a|an|some|any)$/u.test(firstWord(frame.nominal))) {
        whPredicate = wh;
        current = { ...current, children: current.children.flatMap(child => child === inverted ? child.children : [child]) };
      }
    }
    const there = existential || (['S', 'SQ', 'SBAR'].includes(current.label) && current.children.some(isExpletive));
    const be = there && ['VP', 'SQ'].includes(current.label)
      ? current.children.findIndex(child => verbal.has(child.label) && (beForms.has(firstWord(child)) || firstWord(child) === "'s")) : -1;
    // A later VP can modify the overt associate or add a supplement without replacing existential be.
    const existentialBe = be >= 0 && current.children.slice(be + 1).find(part =>
      part.label === 'VP' || part.label === 'NP' && !isExpletive(part))?.label !== 'VP';
    const head = tag ? 1 : whPredicate >= 0 ? whPredicate : existentialBe ? be : dependencyHeadIndex(current);
    const cc = coordinationIndex(current);
    const listed = commaConjuncts(current);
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
      const typedGap = ['PP', 'ADVP', 'ADJP', 'NP-TMP'].includes(child.label) && child.children.find(part => isTraceLabel(part.label));
      if (typedGap && (['VP', 'SQ'].includes(current.label) || current.label === 'ADJP' && child.label === 'PP')) {
        const index = labelIndex(typedGap.label)!;
        const copula = current.children.some(part => /^VB/u.test(part.label) && (beForms.has(wordKey(firstWord(part))) || firstWord(part) === "'s"));
        const predicate = copula && (child.label === 'ADJP' || child.label === 'PP' && child.children.every(part => isTraceLabel(part.label)));
        const role = predicate ? 'predicate' : child.label === 'ADJP' ? 'xcomp'
          : child.label === 'PP' ? 'obl' : child.label === 'NP-TMP' ? 'obl:unmarked' : 'advmod';
        gaps.push({ index, head: headRow, role, caseRow: child.label === 'PP' && heads[position] >= 0 ? heads[position] : undefined });
      }
      const index = labelIndex(child.label);
      if (index === undefined || !isTraceLabel(child.label)) return;
      if (current.label === 'VP') {
        const recipient = current.children.slice(position + 1).some(part => part.label === 'NP')
          && takesDoubleObject(withoutIndex(firstWord(current.children[head])));
        // In "know what it is", the displaced nominal is a predicate.
        // Leave passive and progressive auxiliaries with their overt VP.
        const verb = current.children[head];
        const copula = verb && /^VB/u.test(verb.label) && beForms.has(wordKey(firstWord(verb)))
          && !current.children.some(part => /^(?:VP|NP|ADJP|PP|SBAR)$/u.test(part.label));
        const name = verb?.label === 'VBN' && namingPredicate.test(firstWord(verb))
          && current.children.slice(0,position).some(part => isTraceLabel(part.label));
        gaps.push({ index, head: headRow, role: copula ? 'predicate' : name ? 'xcomp' : recipient ? 'iobj' : 'obj' });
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
        if (label === 'EDITED') {
          const resume = resumedWord(current, index);
          if (resume !== undefined && heads[resume] >= 0) governor = heads[resume];
        }
        if (current.label === 'NP' && index < head - 1 && personalNameHead(current.children) === head) {
          governor = heads[head - 1];
        }
        if (label === 'CC' && (index > 0 || current.label !== 'S') && heads[index + 1] >= 0) {
          governor = heads[index + 1];
          // A comma separating coordinated clauses introduces the following conjunct.
          if (['S', 'VP'].includes(current.label) && current.children[index - 1]?.label === current.label && current.children[index + 1].label === current.label
            && rows[row - 1]?.role === 'punct' && rows[row - 1].word === ',') {
            rows[row - 1].head = governor;
          }
        }
        // In a prenominal measure the number quantifies the unit,
        // while the unit modifies the head noun ("a 30 cm ruler").
        if (current.label === 'NP' && (label === 'CD' || label === 'QP' && isNumericQuantity(current.children[index]))
          && index + 1 < head && /^NNS?$/u.test(current.children[index + 1].label) && heads[index + 1] >= 0) {
          const unit = firstWord(current.children[index + 1]);
          if (lengthUnit.test(unit) || unitSymbol.test(unit) || isDurationNoun(unit) && !unit.endsWith('s')) governor = heads[index + 1];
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
        if (label === ',' && current.label === 'WHADVP' && cc >= 0) {
          governor = heads[index + 1 === cc ? index + 2 : index + 1];
        }
        if (label === ',' && current.label === 'NP') {
          if (listed && heads[index + 1] >= 0) governor = heads[index + 1];
          if (current.children[index + 1]?.label === 'CC' && heads[index + 2] >= 0) governor = heads[index + 2];
          const relative = current.children.findIndex((part, at) => Math.abs(at - index) === 1 && (part.label === 'SBAR' || part.label === 'VP' && current.children[0]?.label === 'NP'));
          if (relative >= 0 && heads[relative] >= 0) governor = heads[relative];
        }
        if (current.label === 'WHNP' && index === 0 && label === 'WRB'
          && row + 1 < headRow && /^(?:many|much|few|little)$/iu.test(rows[row + 1].word)) {
          governor = row + 1;
          if (rows[governor].head === headRow) rows[governor].role = 'amod';
        }
        rows[row].head = governor;
        const part = current.children[index];
        rows[row].role = (commaSeries || verbSeries) && index === 2 ? 'conj' : part === extraposition?.subject ? 'expl'
          : clauseRoles.get(part) ?? dependencyRole(current, part, head, existentialBe, reducedNominal);
        // In a temporal or manner relative the chart keeps the PTB
        // complementizer and coindices the noun with the adjunct gap.
        const marker = rows[starts[index]];
        if (rows[row].role === 'acl:relcl' && part.children[0]?.label === 'IN' && firstWord(part) === 'that'
          && marker?.head === row && marker.role === 'mark') marker.role = 'obl:unmarked';
        // In "chapters 2, 3 and 4", the identifiers coordinate with
        // the first number. A repeated category name remains a full NP.
        if (rows[row].role === 'conj' && rows[headRow + 1]?.head === headRow && rows[headRow + 1].role === 'flat'
          && numberedEntity(rows[headRow].word, rows[headRow + 1].word) && numberedEntity(rows[headRow].word, rows[row].word)) {
          rows[row].head = headRow + 1;
        }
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
    if (cc >= 0 || verbSeries || listed) {
      const at = listed ? current.children.length - 1 : verbSeries ? 2 : cc + 1;
      const right = current.children[at], nested = coordinationIndex(right);
      if (right.label === current.label && (listed && commaConjuncts(right)
        || nested >= 0 && (verbSeries || listed || firstWord(right.children[nested]) === firstWord(current.children[cc])))) {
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
  // A movement edge must not make its own governor a descendant. This
  // can happen with a nominal containing an apparent relative gap.
  const wouldCycle = (dependent: number, governor: number) => {
    for (let at = governor, hops = 0; at >= 0; at = rows[at].head) {
      if (at === dependent || ++hops > rows.length) return true;
    }
    return false;
  };
  // A fronted wh-nominal depends on the predicate at its gap, including embedded clauses.
  // Basic UD attaches a shared object to the first conjunct only.
  const boundObjects = new Set<number>();
  for (const gap of gaps) {
    const passiveSubject = indexedWords.get(gap.index);
    if (gap.caseRow !== undefined && passiveSubject !== undefined && rows[passiveSubject].role === 'nsubj:pass'
      && !wouldCycle(gap.caseRow, passiveSubject)) {
      rows[gap.caseRow].head = passiveSubject; rows[gap.caseRow].role = 'case';
    }
    const row = fillers.get(gap.index);
    if (row !== undefined && !wouldCycle(row, gap.head)) {
      if (gap.role === 'predicate' || gap.caseRow === gap.head) {
        const originalHead = rows[gap.head].head, originalRole = rows[gap.head].role;
        for (const dependent of rows) if (dependent !== rows[row] && dependent.head === gap.head) dependent.head = row;
        rows[row].head = originalHead; rows[row].role = originalRole;
        rows[gap.head].head = row; rows[gap.head].role = gap.caseRow === gap.head ? 'case' : 'cop';
        continue;
      }
      if (gap.role === 'obj') {
        if (boundObjects.has(gap.index)) continue;
        boundObjects.add(gap.index);
      }
      const agent = gap.role === 'obl' && gap.caseRow !== undefined && wordKey(rows[gap.caseRow].word) === 'by'
        && !byAdjunct(wordKey(rows[row].word)) && rows.some(part => part.head === gap.head && part.role === 'nsubj:pass');
      rows[row].head = gap.head; rows[row].role = agent ? 'obl:agent' : gap.role;
      if (gap.caseRow !== undefined && !wouldCycle(gap.caseRow, row)) { rows[gap.caseRow].head = row; rows[gap.caseRow].role = 'case'; }
    }
  }
  return rows;
}

export function rowsToDependency(rows: DependencyRow[]) {
  const root = rows.findIndex(row => row.head < 0);
  // A stray orphan joins the root as an ordinary dependent, so only one row stays the root.
  return rows.map((row, index) => ({ ...row, head: index === root ? -1 : row.head < 0 ? root : row.head, role: index === root ? row.role : row.role === 'root' ? 'dep' : row.role }));
}
