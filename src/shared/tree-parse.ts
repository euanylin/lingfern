// Bounded chart parser using Penn Treebank II bracket conventions.
// https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf
import {
  asAsideBody, bareComplementVerbs, commaDelimitedAdjunct, contentHeadIndex, degreeAdverbs, discourseAdverb,
  fusedDeterminerHeads, headIndex, infinitiveAfterModifier, invertedReportingQuestion, isClockAdverbial,
  isGoForm, isDurationNoun, isDurationTake, isExceptivePhrase, isFiniteVerbPhrase, isImperativeVerbPhrase,
  isNominalList, isReportingVerb, modifiedTemporalClauseBody, passiveParticiple, propositionalNoun, reportingPredicate,
  selectsAdjectivalForClause, selectsAdjectivePreposition, selectsContentClause, selectsEvaluativeOf, selectsFiniteClause,
  selectsInfinitive, selectsNominalPreposition, selectsObjectInfinitive, selectsObjectPP, selectsObjectPredicate,
  selectsPrepositionalVerb, takesDoubleObject, takesObjectControl, takesRecipientClause, unitSymbol, type RawNode,
} from './tree-forms';
import { artifactNouns, fallbackLemmas, fallbackAdjectives, fallbackAdverbs, fallbackNouns, fallbackPos, fallbackVerbs, fallbackVerbReadings, feelingNouns, particleVerbs, temporalEventNouns } from './tree-lexicon';
import { isTraceLabel, labelIndex, normalizeTreeInput, subscript, withIndex, withoutIndex } from './tree-movement';
import { lemmaCandidates, loadWordNetPos, type PosLookup, type WordNetPos } from './wordnet-pos';
import { describesMotion, selectChartTree, type CandidatePreference, type ChartCandidate } from './tree-ranking';
import { auxiliaryKey } from './tree-auxiliary';
import { calendarDateHead, calendarMonth } from './tree-dates';

export type Tag = 'CC' | 'CD' | 'DT' | 'EX' | 'IN' | 'JJ' | 'JJR' | 'JJS' | 'MD' | 'NN' | 'NNS' | 'NNP' | 'NNPS'
  | 'PDT' | 'POS' | 'PRP' | 'PRP$' | 'RB' | 'RBR' | 'RBS' | 'RP' | 'TO' | 'UH' | 'VB' | 'VBD' | 'VBG' | 'VBN'
  | 'VBP' | 'VBZ' | 'WDT' | 'WP' | 'WP$' | 'WRB' | '.' | ',' | ':' | 'PUNCT';

const maxWords = 200;
const titleAbbreviation = /^(?:mr|mrs|ms|dr|prof|sr|jr|st)\.$/iu;
const nominalDeterminer = /^(?:a|an|the|my|your|his|our|their)$/iu;
const writtenAbbreviation = (word: string) => titleAbbreviation.test(word) || /^(?:(?:inc|ltd|co|corp)\.|(?:[a-z]\.){2,})$/iu.test(word);

// Tag a fixed multiword unit as one token.
const compoundPrepositions = [
  'as a result of', 'with regard to', 'in addition to', 'in exchange for', 'in favor of', 'in favour of',
  'in response to', 'in terms of', 'in place of', 'in case of', 'on behalf of', 'regardless of', 'according to',
  'by the time', 'for lack of', 'in the course of', 'as of', 'up to', 'more than', 'less than', 'fewer than',
  'because of', 'instead of', 'in spite of', 'in front of', 'on top of', 'apart from', 'aside from', 'due to',
  'owing to', 'thanks to', 'except for', 'compared with', 'compared to', 'contrary to', 'prior to', 'close to', 'next to',
  'ahead of', 'out of', 'in between', 'as for', 'rather than', 'such as', 'as well as',
  'as soon as', 'as long as', 'as far as', 'as if', 'as though', 'even though', 'even if', 'so that', 'in case',
  'in order not to', 'provided that', 'providing that', 'in order that', 'now that', 'in order to', 'if only', 'so as to',
  'about to', 'supposed to', 'due to be', 'set to',
];
const compoundDeterminers = ['a lot of', 'lots of', 'plenty of', 'a great deal of', 'a large number of', 'a couple of', 'a few', 'a little', 'not only', 'a bit of'];
const compoundPronouns = ['each other', 'one another'];
// A measure noun follows a number: "twenty per cent", "five percent".
const compoundMeasures = ['per cent', 'percent'];
const compoundModals = ['had better'];
const compoundAdverbs = ['no longer', 'no sooner', 'at least', 'at most', 'kind of', 'sort of', 'once again', 'one after another', 'one by one',
  'by far', 'than usual', 'than expected', 'for example', 'for instance', 'in fact', 'in general', 'in particular', 'for one thing',
  'above all', 'by the way', 'by contrast', 'in contrast', 'even so', 'in that case', 'after all', 'as a result', 'in addition', 'what is more',
  'that is to say', 'in other words', 'or rather', 'or so', 'if you like', 'or something', 'and things like that', 'on the one hand', 'on the other hand',
  'as far as I know', 'as previously mentioned', 'if you ask me', 'mind you', 'as it were'];
const compoundVerbs = ["let's"];
const discourseStrings = new Set(['mind you', 'if you ask me']);
const compoundConjunctions = ['but also'];
const soThatMarker = /^so that$/iu;
const compoundPhrases = [...compoundPrepositions, ...compoundDeterminers, ...compoundPronouns, ...compoundMeasures, ...compoundModals, ...compoundAdverbs, ...compoundVerbs, ...compoundConjunctions]
  .sort((left, right) => right.length - left.length);
const fixedPhrases = new Set(compoundPhrases);
// These grammatical markers are analyzed together but have separate UD word nodes.
export const fixedDependencyMarkers = new Set([
  'according to', 'because of', 'due to', 'owing to', 'instead of', 'such as', 'as well as',
  'as if', 'as though', 'rather than', 'more than', 'less than', 'fewer than',
  'in order to', 'except for', 'so that',
  'even though', 'even if', 'in spite of', 'prior to', 'apart from', 'as of', 'each other', 'one another', 'kind of', 'sort of',
]);

const closed: [Tag, string[]][] = [
  ['DT', [...'the a an this that these those some any no every each another either neither such all'.split(' '), ...compoundDeterminers]],
  ['PDT', 'both half'.split(' ')],
  ['PRP$', 'my your his her its our their'.split(' ')],
  ['PRP', [...'i you he she it we they me him her us them mine yours hers ours theirs myself yourself himself herself itself ourselves yourselves themselves'.split(' '), ...compoundPronouns]],
  ['NN', 'something anything nothing everything someone anyone everyone somebody anybody nobody none'.split(' ')],
  ['CC', [...'and or but nor yet so'.split(' '), ...compoundConjunctions]],
  ['MD', [...'will would can could may might shall should must'.split(' '), ...compoundModals]],
  ['TO', 'to'.split(' ')],

  ['WDT', 'which what whatever whichever'.split(' ')],
  ['WP', 'who whom whoever whomever'.split(' ')],
  ['WP$', 'whose'.split(' ')],
  ['WRB', 'where when why how whenever wherever'.split(' ')],
  ['RP', 'up down out off away back apart along'.split(' ')],
  ['UH', 'oh ah hey yes no'.split(' ')],
  ['POS', ["'"]],
  // Reserve "more" and "less" for quantity readings as well as degree.
  ['RB', [..."n't not so too also just always never often here now then well yesterday today tomorrow tonight once twice perhaps maybe upstairs downstairs home abroad ago yet neither nor very quite rather extremely fairly absolutely completely really almost".split(' '), "o'clock", ...compoundAdverbs]],
  ['VB', compoundVerbs],
  ['NN', compoundMeasures],
  ['IN', [...'of in on at for with from by about over under into onto after before between without within through during against among around across as than because although though while if unless since until whether like near behind below above toward towards upon per via despite unlike whereas whilst once whenever wherever throughout past beneath underneath alongside beyond beside besides outside inside opposite amid amidst atop unto plus minus except'.split(' '), ...compoundPrepositions]],
];
const nouns = fallbackNouns;
const alternativePastForms = 'burnt dreamt learnt smelt spelt spilt spoilt'.split(' ');
const irregularPast = 'sat said saw went came became ate ran gave took made knew thought found told felt left kept began brought wrote spoke heard bought stood lost paid met led understood slept drank sold sent built fell broke wore won hit cut put set read got did had was were flew threw caught sang rang drove rode rose grew drew forgot held spent taught chose froze shook swore tore stole woke sank swam blew bit hid lit slid stuck struck spun hung lay sprang shrank stung swung flung clung wrung laid'.split(' ').concat(alternativePastForms);
const verbs = fallbackVerbs;
const adverbs = fallbackAdverbs;
const numberWords = new Set('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion'.split(' '));
// Irregular plurals determine NNS tags and subject agreement.
const irregularPlurals = new Set(('men women children people feet teeth mice geese oxen criteria phenomena data media analyses theses crises indices matrices vertices fungi cacti alumni radii sheep deer fish series species aircraft means crossroads offspring salmon trout leaves wolves knives wives lives halves shelves thieves loaves calves scarves selves elves'.split(' ')));
const postpositiveAdjectives = new Set(['present', 'available', 'possible', 'necessary', 'concerned', 'involved', 'responsible', 'alive', 'alone', 'afraid', 'asleep', 'awake', 'nearby']);
const adjectives = fallbackAdjectives;

const auxiliaries: Record<string, Tag> = { is: 'VBZ', am: 'VBP', are: 'VBP', was: 'VBD', were: 'VBD', has: 'VBZ', have: 'VBP', had: 'VBD', does: 'VBZ', do: 'VBP', did: 'VBD', be: 'VB', been: 'VBN', being: 'VBG' };

const beWords = new Set(['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being', "'s"]);
const haveWords = new Set(['have', 'has', 'had', "'s", "'d"]);
const modalWords = new Set(['will', 'would', 'can', 'could', 'may', 'might', 'shall', 'should', 'must']);
const lexicalLinkingVerbs = new Set('appear become fall feel get go grow look remain seem smell sound stay taste turn'.split(' '));
const plainObjectVerbs = new Set('acquire buy choose collect deliver discover enjoy hate love need obtain order own prefer purchase receive remove repair request require seek sell send use want'.split(' '));
const custodyVerbs = new Set('arrest charge detain interrogate interview question release search summon'.split(' '));
const directionalAdverbs = new Set(['ahead', 'ahead of', 'backward', 'forward', 'in', 'inside', 'outside', 'overhead', 'home', 'abroad', 'upstairs', 'downstairs']);
const determinerWords = new Set('the a an this that these those some any no every each another either neither such all both half my your his her its our their'.split(' '));
const deicticAdverbs = new Set('tomorrow today yesterday tonight now then here later soon again already still always never often sometimes usually recently lately abroad nearby'.split(' '));
const deicticDays = new Set(['today', 'tomorrow', 'yesterday', 'tonight']);
const namedDays = /^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/u;
const relativeDay = /^(?:last|next|this)$/u;
const timeNouns = new Set('day days week weeks month months year years morning afternoon evening night nights hour minute moment time weekend spring summer autumn winter'.split(' '));
const temporalMarkers = new Set(['before', 'after', 'since', 'until']);
const clockPrepositions = ['at', 'about', 'around', 'by', 'from', 'before', 'after', 'since', 'until', 'till', 'to'];
const temporalClauseModifiers = ['just', 'right', 'shortly', 'immediately', 'long', 'well', 'soon'];
const timeModifiers = new Set(['last', 'next', 'every', 'each', 'all', 'this']);
const modifierAdverbs = new Set(['very', 'so', 'too', 'quite', 'rather', 'extremely', 'fairly', 'absolutely', 'completely', 'really', 'almost', 'more', 'less', 'most', 'least', 'as', 'how', 'enough', 'still', 'just', 'even', 'only', 'hardly', 'nearly', 'pretty', 'somewhat', 'slightly', 'highly', 'deeply', 'totally', 'entirely', 'unusually', 'surprisingly', 'remarkably']);
const perceptionVerbs = new Set(['see', 'saw', 'seen', 'hear', 'heard', 'watch', 'watched', 'notice', 'noticed', 'feel', 'felt', 'find', 'found', 'catch', 'caught', 'keep', 'kept', 'leave', 'left', 'observe', 'observed']);
const adjectiveObjectVerbs = new Set('believe call consider deem declare find get judge keep leave make paint pronounce prove render'.split(' '));
const indefinitePronoun = /^(?:some|any|every|no)(?:thing|one|body)$/iu;
const namingVerbs = new Set(['baptize', 'call', 'christen', 'dub', 'label', 'name', 'nickname', 'term', 'title']);
const doWords = new Set(['do', 'does', 'did']);
// A past participle has -ed/-en or an irregular form; other be-complements are adjectives.
const participle = /(?:ed|en)$/u;
// These base verbs end in the letters ing and take a separate -ing suffix.
const ingBases = new Set('bring cling ding fling ping ring sing sling spring sting string swing ting wing wring zing'.split(' '));
const progressiveForm = (word: string) => word.endsWith('ing') && !ingBases.has(word);
const sameFormVerbs = new Set('come become run set put cut hit read let cost shut split spread burst cast fit quit rid shed hurt bet bid broadcast'.split(' '));
const irregularParticiples = new Set('born borne given taken written spoken broken chosen driven eaten fallen forgotten gotten hidden known seen shown thrown worn begun drunk sung swum done gone been had made said found told held kept left lost paid met led sent built spent brought bought caught taught thought felt heard understood stood sat slept sold got put cut hit set read won run come become frozen shaken sworn torn stolen woken sunk blown flown grown drawn withdrawn bitten slid stuck struck spun hung lain sprung shrunk stung swung flung clung wrung laid'.split(' ').concat(alternativePastForms));
export function isAttestedParticiple(word: string) {
  const key = auxiliaryKey(word);
  return irregularParticiples.has(key) || /ed$/u.test(key)
    && (fallbackVerbReadings.has(key) || fallbackLemmas(key, 'verb').some(lemma => fallbackVerbReadings.has(lemma)));
}
const noPluralVerb = /(?:ss|us|is|ous|as)$/u;

// Check the first element of compounds such as "mothers-in-law" for plural marking.
const isPlural = (key: string) => key !== 'news' && (irregularPlurals.has(key)
  || (/[^su]s$/u.test(key) && !noPluralVerb.test(key))
  || /^[a-z]{3,}s-/u.test(key));
const invariantNouns = new Set('sheep deer fish series species aircraft means crossroads offspring salmon trout'.split(' '));
const singularDeterminer = /^(?:one|1|a|an|this|that|each|every)$/u;
const nounNumber = (key: string, determiner?: string) =>
  invariantNouns.has(key) && determiner && singularDeterminer.test(determiner) ? 'NN' : isPlural(key) ? 'NNS' : 'NN';

function hasDegreeLemma(key: string, suffix: 'er' | 'est') {
  return fallbackLemmas(key, 'adjective').some(base => {
    if (!fallbackPos(base)?.some(([part]) => part === 'adjective')) return false;
    // A short stressed vowel before a final consonant doubles that consonant.
    if (/^[^aeiou]*[aeiou][bdgklmnprstz]$/u.test(base)) return key === base + base.at(-1) + suffix;
    return key === base + suffix || base.endsWith('e') && key === base + suffix.slice(1)
      || base.endsWith('y') && key === base.slice(0, -1) + 'i' + suffix;
  });
}

type Candidate = { tag: Tag; cost: number };
const adjacentFiniteVerbCost = 0.9;

const cheapest = (list: Candidate[]) => list.reduce<Candidate | undefined>((best, item) => !best || item.cost < best.cost ? item : best, undefined);

// The lemma exists as a verb, so an inflected surface form is a verb form too.
function verbishKey(key: string, parts: readonly (readonly [string, number])[]) {
  // The dictionary answers when it has a verb sense; the built-in list covers a missing dictionary.
  if (parts.some(([part]) => part === 'verb') || irregularPast.includes(key) || verbs.has(key)) return true;
  if (parts.length) return false;
  return [key, ...lemmaCandidates(key, undefined, 'verb')].some(lemma => fallbackVerbReadings.has(lemma));
}

// Prefer inflection and context over WordNet sense counts, which saturate at 15.
function contentTags(word: string, index: number, previous: string | undefined, previousTag: Tag | undefined, next: string | undefined, nextTag: Tag | undefined, nextNominal: boolean, before: string | undefined, parts: readonly (readonly [string, number])[], number: boolean, beforeIsVerb = false): Candidate[] {
  previous = previous === undefined ? undefined : auxiliaryKey(previous);
  before = before === undefined ? undefined : auxiliaryKey(before, previous === "n't");
  const key = word.toLocaleLowerCase('en');
  const capital = index > 0 && /^\p{Lu}/u.test(word);
  const total = parts.reduce((sum, [, count]) => sum + count, 0) || 1;
  const has = (part: string) => parts.some(([name]) => name === part);
  const out: Candidate[] = [];
  const add = (tag: Tag, cost: number) => out.push({ tag, cost });
  const clamped = (count: number) => Math.min(2.2, Math.max(0.15, -Math.log(Math.min(0.92, Math.max(0.02, count / total)))));
  const verbWord = verbishKey(key, parts);
  const knownBase = fallbackVerbReadings.has(key);
  const regularPast = /ed$/u.test(key) && !knownBase;
  // Include built-in readings for coverage gaps and offline fallback.
  const nounish = has('noun') || nouns.has(key);
  const adjish = has('adjective') || adjectives.has(key);
  const advish = has('adverb') || adverbs.has(key);
  const share = (part: string) => (parts.find(([name]) => name === part)?.[1] ?? 0) / total;
  // A form is still its verb, but a noun-dominant word should not lose to an equally spelled verb.
  const verbPenalty = share('noun') > share('verb') ? 0.2 : 0;
  const afterDeterminer = previousTag !== undefined && ['DT', 'PDT', 'PRP$', 'CD', 'POS'].includes(previousTag)
    || previous !== undefined && determinerWords.has(previous.toLowerCase());
  const afterAdjective = previousTag === 'JJ' || previousTag === 'JJR' || previousTag === 'JJS';
  // A modal, an infinitival "to" or an intervening "not" fixes the following verb's form.
  const afterModal = previous !== undefined && modalWords.has(previous.toLowerCase());
  const negated = previous !== undefined && /^(?:not|n't)$/u.test(previous.toLowerCase());
  const afterAuxiliary = afterModal || (previous !== undefined && previous.toLowerCase() === 'to' && previousTag === 'TO')
    || (negated && before !== undefined && modalWords.has(before.toLowerCase()))
    || (negated && before !== undefined && before.toLowerCase() === 'to');
  const acrossAdverb = negated || previousTag === 'RB';
  const afterBe = previous !== undefined && beWords.has(previous) || acrossAdverb && before !== undefined && beWords.has(before);
  const afterHave = previous !== undefined && (haveWords.has(previous) || previous === 'having') || acrossAdverb && before !== undefined && haveWords.has(before);
  const afterVerb = previousTag !== undefined && ['VB', 'VBZ', 'VBD', 'VBP', 'VBG', 'VBN'].includes(previousTag);
  const afterHelper = previous !== undefined && (beWords.has(previous.toLowerCase()) || haveWords.has(previous.toLowerCase()) || doWords.has(previous.toLowerCase()) || modalWords.has(previous.toLowerCase()));
  const afterLexicalVerb = afterVerb && !afterHelper;

  if (number || /^[+-]?(?:\d+(?:[.,]\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?)$/u.test(word)) add('CD', 0.05);
  if (deicticAdverbs.has(key)) add('RB', 0.12);
  if (!parts.length) {
    if (nounish) add(nounNumber(key, previous), 0.7);
    if (adjish) add('JJ', 0.7);
    if (advish) add('RB', 0.6);
    if (verbWord) add(irregularPast.includes(key) || regularPast ? 'VBD' : /[^su]s$/.test(key) ? 'VBZ' : 'VB', 0.7);
  }

  // A newly retained minority verb reading must not erase the unknown-word noun alternatives.
  if (!parts.length && verbWord && !nounish && !adjish && !advish && !verbs.has(key) && !irregularPast.includes(key)) out.push(...guessTag(word, index, previous, next));

  // Inflection first, so a verb form is not mistaken for a noun or adjective.
  if (verbWord && (prefixedIrregularPast(key) || key.length > 4 && regularPast)) { add('VBD', 0.2 + verbPenalty); add('VBN', 0.24 + verbPenalty); }
  else if (verbWord && progressiveForm(key)) add('VBG', 0.2 + verbPenalty);
  else if (verbWord && /[^su]s$/.test(key) && !noPluralVerb.test(key)) { add('VBZ', (has('noun') ? 0.55 : 0.25) + verbPenalty); }
  // Keep irregular participles out of the base-form reading.
  const participleOnly = irregularParticiples.has(key) && !irregularPast.includes(key) && !sameFormVerbs.has(key);
  if (participleOnly) add('VBN', 0.15);
  // Keep an equally plausible adjective above the base verb, as in "made it clear".
  const adjectiveAtLeastVerb = share('adjective') >= share('verb') && share('adjective') > 0;
  if (verbWord && !adjectiveAtLeastVerb && !regularPast && !/s$/u.test(key) && !progressiveForm(key) && !prefixedIrregularPast(key) && !participleOnly) { add(irregularPast.includes(key) ? 'VBD' : 'VB', 0.3 + verbPenalty); add('VBP', 0.45 + verbPenalty); }

  for (const [part, count] of parts) {
    const cost = clamped(count);
    if (part === 'noun') {
      // A surface -ed form with a verb reading is not a nominal modifier.
      const verbal = has('verb') && (/(?:ed|en)$/u.test(key) || irregularPast.includes(key)) ? 1.2 : 0;
      const nounCost = cost + verbal;
      if (nounNumber(key, previous) === 'NNS') add('NNS', nounCost);
      else add(capital ? 'NNP' : 'NN', nounCost);
      if (invariantNouns.has(key) && !afterDeterminer) add('NN', nounCost + 0.3);
      if (capital) add('NN', cost + 0.6);
    } else if (part === 'verb') {
      // The inflection forms above already cover the surface verb; keep a base form as well.
      if (!regularPast && !/s$/u.test(key) && !progressiveForm(key) && !participleOnly) add('VB', cost + 0.2);
    } else if (part === 'adjective') {
      if (key.endsWith('est') && hasDegreeLemma(key, 'est') || ['best', 'worst', 'most', 'least'].includes(key)) add('JJS', cost);
      else if (key.endsWith('er') && hasDegreeLemma(key, 'er') || ['better', 'worse', 'further', 'farther', 'more', 'less', 'elder'].includes(key)) add('JJR', cost);
      else add('JJ', cost);
      // Give progressive readings priority after "be".
      if (/ing$|ed$/.test(key) && !afterBe) add('JJ', 0.35);
    } else if (part === 'adverb') add('RB', cost);
  }

  // Auxiliaries fix the following verb form. Determiners rule out verbs.
  const verbalComplement = next?.toLocaleLowerCase('en') === 'by' || next?.toLowerCase() === 'in' && isSubmissionParticle(key);
  const comparativeShape = /(?:er|est)$/u.test(key) && !/(?:ss|us|is)er$/u.test(key);
  const participleShape = participle.test(key) && !knownBase || irregularParticiples.has(key);
  // Only a participial shape can follow "be" as a passive; any other verb-sense noun cannot.
  const passiveForm = participleShape || (progressiveForm(key) && verbWord);
  // After “be”, weigh the complement and dictionary senses against a passive reading.
  if (afterBe && passiveForm) {
    const infinitiveFollows = next !== undefined && next.toLocaleLowerCase('en') === 'to';
    // Progressive forms keep their verbal reading.
    const adjectiveLeaning = !progressiveForm(key) && share('adjective') > 0.3;
    const participleTag = progressiveForm(key) ? 'VBG' : 'VBN';
    // Prefer a passive participle after subjunctive or infinitival "be".
    const bareBe = previous !== undefined && previous.toLocaleLowerCase('en') === 'be';
    const participleCost = verbalComplement ? 0.08 : infinitiveFollows ? 0.05 : bareBe ? 0.1 : adjectiveLeaning ? 1.2 : 0.1;
    add(participleTag, participleCost);
    if (bareBe) for (const item of out) if (item.tag === 'JJ') item.cost += 0.7;
    // Demote an existing -ed participle when an adjective fits better.
    if (adjectiveLeaning && !verbalComplement && !infinitiveFollows && !bareBe) {
      for (const item of out) if (item.tag === 'VBN' || item.tag === 'VBD') item.cost += 1.0;
    }
  }
  if (afterBe && /er$/u.test(key) && next?.toLowerCase() === 'to'
    && lemmaCandidates(key, undefined, 'adjective').some(lemma => fallbackAdjectives.has(lemma))) add('JJR', 0.08);
  if (afterBe) {
    // Demote nominal and adjective readings in progressive clauses.
    const progressiveVerb = progressiveForm(key) && verbWord;
    if (progressiveVerb) {
      add('VBG', 0.08);
      for (const item of out) if (/^NN/.test(item.tag) || item.tag === 'JJ') item.cost += 0.8;
    }
    if (adjish && !verbalComplement && !comparativeShape && !progressiveVerb) add('JJ', 0.14);
    if (nounish) add('NN', 0.4);
    // Require participial morphology in progressive and passive clauses.
    const participialShape = participleShape || progressiveForm(key);
    for (const item of out) if (/^VB/.test(item.tag) && !participialShape) item.cost += 4;
  }
  // Perfect have requires a participle, including verbs with the same base and participle.
  if (afterHave && (participleShape || sameFormVerbs.has(key))) add('VBN', 0.1);
  // An immediately following adverb can precede the auxiliary's verbal complement.
  if (afterAuxiliary && !(advish && !nounish && !adjish && !verbWord)) {
    add('VB', 0.12);
    for (const item of out) if (/^NN|^JJ/.test(item.tag)) item.cost += 0.8;
  }
  // "made it clear": after a verb and its object a bare verb is a causative complement, so an
  // ordinary verb cannot start one. The adjective or nominal reading is what follows instead.
  const accusativeObject = previous !== undefined && previousTag === 'PRP'
    && ['me', 'him', 'her', 'us', 'them', 'it'].includes(previous.toLowerCase());
  if (beforeIsVerb && accusativeObject && before !== undefined && !bareComplementVerbs.includes(before.toLowerCase())) {
    for (const item of out) if (item.tag === 'VB' || item.tag === 'VBP') item.cost += 0.8;
  }
  // A causative or perception verb plus its object takes a bare verb: "helped him finish".
  // The object is a noun or an accusative pronoun, so "have I seen" is not causative "have".
  const objectPronoun = previousTag === 'PRP'
    ? previous !== undefined && ['me', 'him', 'her', 'us', 'them', 'it'].includes(previous.toLowerCase())
    : previousTag !== undefined && ['NN', 'NNS', 'NNP', 'NNPS'].includes(previousTag);
  // The bare complement needs a verb reading that leads its other readings: "made it work" is
  // causative, while "made it clear" takes an adjective because "clear" is equally a verb.
  const verbalLeads = share('verb') > share('adjective') && share('verb') >= share('noun');
  if (before !== undefined && bareComplementVerbs.includes(before.toLowerCase()) && objectPronoun && verbalLeads) {
    if (verbWord) { add('VB', 0.12); for (const item of out) if (/^NN|^JJ/.test(item.tag)) item.cost += 1.0; }
  }
  // After a perception verb's object the next verb is a participle: "saw him crossing".
  const perceptionBefore = before !== undefined && perceptionVerbs.has(before.toLowerCase());
  if (perceptionBefore && previousTag !== undefined && ['NP', 'PRP'].includes(previousTag) && progressiveForm(key)) {
    add('VBG', 0.1);
    for (const item of out) if (item.tag === 'VBP' || item.tag === 'VBD' || item.tag === 'VBZ' || item.tag === 'VB') item.cost += 1.2;
  }
  // Keep the verb bare under do-support, including across an inverted subject.
  const doSupport = (previous !== undefined && doWords.has(previous.toLowerCase())) || (before !== undefined && doWords.has(before.toLowerCase()));
  if (doSupport && verbWord && !progressiveForm(key)
    && (sameFormVerbs.has(key) || !irregularPast.includes(key) && !regularPast)) {
    for (const item of out) if (/^VB/.test(item.tag)) item.cost += 0.7;
    add('VB', 0.08);
  }
  // A wh-pronoun opens its clause, so the next word is that clause's verb: "who lives in Paris".
  if (previousTag !== undefined && ['WP', 'WDT'].includes(previousTag) && verbWord) {
    if (regularPast || irregularPast.includes(key)) add('VBD', 0.12);
    else if (/[^su]s$/.test(key) && !noPluralVerb.test(key)) add('VBZ', 0.12);
    for (const item of out) if (/^NN/.test(item.tag)) item.cost += 1.2;
  }
  // Prefer a finite predicate after a nominative pronoun.
  const nominative = new Set(['i', 'you', 'he', 'she', 'it', 'we', 'they', 'there']);
  // "made it clear": after a verb, an accusative pronoun is that verb's object, not a subject.
  const accusative = new Set(['me', 'him', 'her', 'us', 'them', 'it']);
  const verbBefore = beforeIsVerb;
  const pronounSubject = previous !== undefined
    && (previousTag === 'EX'
      || (previousTag === 'PRP' && nominative.has(previous.toLowerCase()) && !(verbBefore && accusative.has(previous.toLowerCase()))));
  // Keep do-support's bare form despite the finite-present preference.
  if (pronounSubject && verbWord && !doSupport) {
    for (const item of out) if (/^NN/.test(item.tag)) item.cost += 0.8;
    // "have I seen": a form that is only a participle stays the participle of a raised auxiliary.
    if (!participleOnly) for (const item of out) if (item.tag === 'VBN' || item.tag === 'VBG') item.cost += 0.7;
    if (regularPast || irregularPast.includes(key)) add('VBD', 0.14);
    else if (participleOnly) { /* no finite base form exists for this word */ }
    else if (progressiveForm(key)) add('VBG', 0.18);
    else if (/[^su]s$/.test(key) && !noPluralVerb.test(key)) add('VBZ', 0.14);
    else {
      // Prefer finite present after a nominal subject.
      for (const item of out) if (item.tag === 'VB') item.cost += 0.2;
      add('VBP', 0.22); add('VB', 0.5);
    }
  }
  // A noun after a noun forms a compound ("the bus stop"), unless the word is already a finite
  // verb form ("the boys ran") or an adjective keeps its own reading ("the national team").
  const finiteShape = irregularPast.includes(key) || prefixedIrregularPast(key) || regularPast;
  const fusedSubject = previous !== undefined && fusedDeterminerHeads.has(previous.toLowerCase()) && verbWord && finiteShape && !nounish && !adjish;
  const nounLeads = share('noun') > share('verb');
  if (previousTag !== undefined && ['NN', 'NNS', 'NNP', 'NNPS'].includes(previousTag) && nounish && nounLeads && !adjish && !finiteShape) add(nounNumber(key), 0.12);
  const adjectiveDominant = share('adjective') >= 0.5;
  if (previousTag !== undefined && ['NN', 'NNS', 'NNP', 'NNPS'].includes(previousTag) && adjish && (adjectiveDominant || postpositiveAdjectives.has(key))) add('JJ', 0.15);
  // A participle is licensed by be/have, so without one the plain past reading leads: "called".
  const verbalBefore = previousTag !== undefined && ['VB', 'VBD', 'VBZ', 'VBP', 'MD', 'TO'].includes(previousTag);
  if (verbalBefore && !afterHave && !afterBe && out.some(item => item.tag === 'VBD')) {
    for (const item of out) if (item.tag === 'VBN') item.cost += 0.6;
  }
  if (previousTag === 'IN' && nounish) add(nounNumber(key), 0.12);
  if (previousTag === 'IN' && verbWord && progressiveForm(key)) { add('VBG', 0.1); for (const item of out) if (/^NN/.test(item.tag)) item.cost += 0.8; }
  if (afterDeterminer && !fusedSubject) {
    // A word between a determiner and a noun is that noun's modifier: "the red coat".
    const beforeNoun = nextNominal || (nextTag !== undefined && ['NN', 'NNS', 'NNP', 'NNPS', 'JJ', 'CD'].includes(nextTag));
    if (adjish) add('JJ', nounish ? (beforeNoun ? 0.1 : 0.24) : 0.2);
    if (nounish) add(nounNumber(key, previous), beforeNoun && adjish ? 0.4 : 0.18);
    else if (!key.includes('-') && (progressiveForm(key) && !beforeNoun || beforeNoun && verbWord && !progressiveForm(key) && !adjish && !advish)) add('NN', 1.1);
  }
  if (afterAdjective && nounish) {
    // A finite verb form after an adjective ends the clause, not a nominal: "were tired left".
    // An ordinary noun keeps the nominal reading: "the tired students".
    const finiteShapeAfterAdjective = irregularPast.includes(key) || prefixedIrregularPast(key) || regularPast;
    const nextNominalAgain = nextNominal;
    if (adjish && nextNominalAgain) { add('JJ', 0.1); add(nounNumber(key), 0.5); }
    else if (!finiteShapeAfterAdjective) add(nounNumber(key), 0.18);
  }
  if (previousTag === 'RB' && adjish) add('JJ', 0.45);
  const degreeBefore = previous !== undefined && degreeAdverbs.includes(previous.toLocaleLowerCase('en'));
  if (degreeBefore && participleShape) { add('JJ', 0.4); for (const item of out) if (/^VB/.test(item.tag)) item.cost += 0.8; }
  if (previous !== undefined && /^(?:just|already|never|often|always|still)$/u.test(previous.toLocaleLowerCase('en')) && participleShape) {
    add('VBN', 0.12);
    if (before !== undefined && /^(?:have|has|had)$/u.test(before.toLocaleLowerCase('en'))) for (const item of out) if (/^VB/.test(item.tag)) item.cost += 1.2;
  }
  // After a lexical verb an adverb is the natural modifier and a bare adjective is not. A word that
  // opens a nominal is a preposition there instead: "founded in 1999" is not "founded, in".
  const opensNominal = nextNominal || (next !== undefined && /^\d/u.test(next));
  if (afterLexicalVerb && advish && !opensNominal) add('RB', 0.1);
  if (afterLexicalVerb && adjish && !advish) for (const item of out) if (item.tag === 'JJ') item.cost += 0.6;
  // A determiner cannot introduce a verb, and a finite verb cannot follow another one.
  if (afterDeterminer && !fusedSubject) for (const item of out) if (/^VB/u.test(item.tag)) item.cost += 1.2;
  // After a predicate adjective the clause can still continue with its own finite verb
  // ("were tired left"), so only a non-finite shape is demoted there.
  const finiteAfterAdjective = irregularPast.includes(key) || prefixedIrregularPast(key) || regularPast;
  if (afterAdjective && !finiteAfterAdjective) for (const item of out) if (/^VB/u.test(item.tag)) item.cost += 1.2;
  const finiteBefore = previousTag !== undefined && ['VB', 'VBD', 'VBZ', 'VBP'].includes(previousTag);
  if (finiteBefore && !afterHave) for (const item of out) if (item.tag === 'VBD' || item.tag === 'VBZ') item.cost += adjacentFiniteVerbCost;
  // A finite lexical verb takes an object or a marked clause, never a bare verb phrase
  // ("*runs fast"), but an auxiliary or do-support does introduce one.
  if (afterLexicalVerb) for (const item of out) if (item.tag === 'VB' || item.tag === 'VBP') item.cost += 1.0;
  // With both readings, a modifier after a verb is an adverb.
  if (afterLexicalVerb && advish && adjish) for (const item of out) if (item.tag === 'JJ') item.cost += 0.5;
  if (afterLexicalVerb && previous && !opensNominal && (adjish || advish)) {
    const lemmas = [previous, ...fallbackLemmas(previous, 'verb')];
    if (nounish && lemmas.some(lemma => plainObjectVerbs.has(lemma))) {
      add(nounNumber(key), 0.12);
      for (const item of out) if (/^(?:JJ|RB)/u.test(item.tag)) item.cost += 1.5;
    } else if (adjish && !directionalAdverbs.has(key) && lemmas.some(lemma => lexicalLinkingVerbs.has(lemma))) {
      add('JJ', 0.08);
      for (const item of out) if (item.tag === 'RB') item.cost += 0.8;
    }
  }
  // Only a degree or focusing adverb modifies the adjective ("very tall", "quite old"). A word
  // whose rare adverb reading is not one of these does not become an adverb just by position.
  if (afterAdjective && modifierAdverbs.has(key)) for (const item of out) if (item.tag === 'RB') item.cost = 0.3;
  if (previousTag === 'DT' && adjish && !nounish) for (const item of out) if (item.tag === 'JJ') item.cost = 0.2;
  // A time word after a noun belongs to its own phrase ("the station tomorrow"), not to that nominal.
  const afterNoun = previousTag !== undefined && ['NN', 'NNS', 'NNP', 'NNPS'].includes(previousTag);
  if (afterNoun && deicticAdverbs.has(key)) for (const item of out) if (item.tag === 'NN' || item.tag === 'NNS') item.cost += 1.2;
  if (afterNoun && timeModifiers.has(key)) for (const item of out) if (item.tag === 'JJ') item.cost += 1.5;
  if (capital) add('NNP', has('noun') ? 0.45 : 0.7);
  // Minority readings need verbal context; otherwise a noun list must remain a noun list.
  const minorityVerb = !parts.length && verbWord && !irregularPast.includes(key) && ![key, ...lemmaCandidates(key, undefined, 'verb')].some(lemma => verbs.has(lemma));
  if (minorityVerb && !pronounSubject && !afterAuxiliary && !afterBe && !afterHave && !doSupport) {
    for (const item of out) if (/^VB/u.test(item.tag)) item.cost += 2.2;
  }
  // Bare go is intransitive: "is gone" has an adjectival predicate. Keep the participle
  // available after have and when a prepositional verb can passivize ("was gone through").
  if (key === 'gone' && afterBe && adjish && !/^(?:after|against|around|into|on|over|through)$/iu.test(next ?? '')) {
    for (const item of out) if (item.tag === 'VBN') item.cost += 2;
  }
  if (key === 'long' && next?.toLowerCase() === 'gone') add('RB', 0.05);
  return out;
}

const ambiguousFunctionWords = new Set(['her', 'please', 'near', 'close', 'so', 'that', 'as', 'since', 'while', 'before', 'after', 'until', 'when', 'where', 'why', 'how', 'what', 'which', 'who', 'whose', 'if', 'whether', 'for', 'to', 'like', 'than', 'but', 'yet', 'still', 'even', 'only', 'just', 'not', 'no', 'all', 'both', 'either', 'neither', 'some', 'any', 'many', 'much', 'more', 'most', 'few', 'little', 'half', 'one', 'this', 'these', 'those', 'such', 'another', 'other']);

// These lexical frames distinguish stranded prepositions from separable particles.
const strandedFrames: Record<string, readonly string[]> = { after: ['look'], at: ['look', 'stare', 'glance'], in: ['sleep', 'slept'] };
const prepositionalParticles = new Map([
  ['in', new Set(['bring', 'call', 'check', 'draw', 'drop', 'fill', 'hand', 'let', 'lock', 'pull', 'put', 'send', 'take', 'throw', 'tuck', 'turn', 'usher'])],
  ['on', new Set(['carry', 'hang', 'keep', 'put', 'slip', 'switch', 'take', 'try', 'turn'])],
]);
const directionalParticles = new Set(['along', 'down', 'off', 'out', 'up']);
const subtypeNominals = new Set(['kind', 'sort']);
const personalPronouns = /^(?:i|me|you|he|him|she|her|it|we|us|they|them)$/u;
const comparativeAdverbs = new Set(['more', 'less', 'better', 'worse', 'harder', 'longer', 'faster', 'later', 'earlier', 'further', 'farther', 'sooner']);
const pathNoun = /^(?:alleys?|avenues?|bridges?|chimneys?|corridors?|doors?|doorways?|floors?|halls?|hallways?|hills?|ladders?|lanes?|mountains?|paths?|platforms?|ramps?|rivers?|roads?|roofs?|routes?|shores?|slopes?|stages?|stairs?|stairways?|steps?|streets?|tracks?|trails?)$/u;
const pathVerbs = new Set(['gaze', 'glance', 'look', 'peer', 'stare']);

function takesParticle(verb: string, particle: string) {
  // WordNet also includes inseparable strings such as "rely on" in its multiword verbs.
  const readings = prepositionalParticles.get(particle) ?? particleVerbs.get(particle);
  return readings && (readings.has(verb) || fallbackLemmas(verb, 'verb').some(lemma => readings.has(lemma)));
}

function isSubmissionParticle(verb: string) {
  return /^(?:hand|turn)$/u.test(verb) || fallbackLemmas(verb, 'verb').some(lemma => /^(?:hand|turn)$/u.test(lemma));
}

function selectsStranded(word: string, preposition: string) {
  return Object.hasOwn(strandedFrames, preposition) && [word, ...lemmaCandidates(word, undefined, 'verb')].some(lemma => strandedFrames[preposition].includes(lemma));
}

// Closed-class words, numbers and auxiliaries win outright; the rest are ranked by contentTags.
function tagCandidates(word: string, index: number, next: string | undefined, nextTag: Tag | undefined, previous: string | undefined, previousTag: Tag | undefined, before: string | undefined, after?: string, pos?: PosLookup): Candidate[] {
  const key = auxiliaryKey(word, next !== undefined && auxiliaryKey(next) === "n't");
  if (/^(?:in|out|up|down|home)$/u.test(key) && beWords.has(auxiliaryKey(previous ?? ''))
    && (!next || /^[.,;:!?]+$/u.test(next))) return [{ tag: 'RB', cost: 0.05 }];
  if (/^\p{Lu}/u.test(word) && (namedDays.test(key) || calendarMonth(word) >= 0
    && (/^(?:in|on|during|since|until|before|after|by)$/iu.test(previous ?? '') || !/^(?:may|march|august|mar|dec)$/u.test(key)))) {
    return [{ tag: 'NNP', cost: 0.05 }];
  }
  if (key === 'such' && /^as$/iu.test(previous ?? '') && (!next || /^[.,;:!?]+$/u.test(next))) return [{ tag: 'JJ', cost: 0.05 }];
  if (/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/u.test(word)) return [{ tag: 'CD', cost: 0.05 }];
  if (subtypeNominals.has(key) && /^of$/iu.test(next ?? '')
    && (key === 'sort' || /^(?:what|which|whose)$/iu.test(previous ?? '')
      || !personalPronouns.test(auxiliaryKey(after ?? '')) && !/^\p{Lu}/u.test(after ?? '') && !beWords.has(auxiliaryKey(previous ?? '')))) {
    return [{ tag: 'NN', cost: 0.05 }];
  }
  if (previous && invariantNouns.has(key)) {
    const context = auxiliaryKey(previous);
    if (singularDeterminer.test(context) && context !== 'that' && context !== 'this') return [{ tag: 'NN', cost: 0.1 }];
    if (numberWords.has(context) || /^\d+$/u.test(context) || /^(?:these|those|both|many|several|few)$/u.test(context)) {
      return [{ tag: 'NNS', cost: 0.1 }];
    }
  }
  // Invariant unit symbols occupy the measured nominal after a quantity.
  if (unitSymbol.test(word) && (previousTag === 'CD' || /^(?:few|fewer|many|more|several)$/iu.test(previous ?? ''))) {
    return [{ tag: /^(?:1|one)$/iu.test(previous ?? '') ? 'NN' : 'NNS', cost: 0.05 }];
  }
  if (index > 0 && /^\p{Lu}\p{Ll}/u.test(word) && auxiliaryKey(next ?? '') === 'to'
    && takesObjectControl(auxiliaryKey(previous ?? ''))) return [{ tag: 'NNP', cost: 0.05 }];
  if (key === 's' && /^it$/iu.test(previous ?? '') && nominalDeterminer.test(next ?? '')) return [{ tag: 'VBZ', cost: 0.04 }];
  if (titleAbbreviation.test(word) || /^[A-Z]\.$/u.test(word)) return [{ tag: 'NNP', cost: 0.05 }];
  const out: Candidate[] = [];
  for (const [tag, words] of closed) {
    // Clause-initial adverbial "neither" triggers inversion with an overt subject.
    if (tag === 'RB' && index === 0 && key === 'neither'
      && (!operatorWords.includes(auxiliaryKey(next ?? '')) || !after || !/^(?:i|you|he|she|it|we|they|the|this|that|these|those|\p{Lu}.*)$/u.test(after))) continue;
    if (words.includes(key)) out.push({ tag, cost: 0.05 });
  }
  if (/^(?:fast|hard|far|long|early|late|high|low|soon|well)$/u.test(key) && /^as$/iu.test(previous ?? '') && /^as$/iu.test(next ?? '')) {
    const host = auxiliaryKey(before ?? '');
    if (attestedLexicalVerb(host) && ![host, ...fallbackLemmas(host, 'verb')].some(lemma => lexicalLinkingVerbs.has(lemma))) out.push({ tag: 'RB', cost: 0.06 });
  }
  if (comparativeAdverbs.has(key) && auxiliaryKey(next ?? '') === 'than' && auxiliaryKey(after ?? '') === 'ever') {
    out.push({ tag: 'RBR', cost: 0.08 });
  }
  if (/^(?:early|late)$/u.test(key) && auxiliaryKey(previous ?? '') === 'as' && auxiliaryKey(next ?? '') === 'as'
    && (/^\d/u.test(after ?? '') || numberWords.has(auxiliaryKey(after ?? '')) || /^(?:about|an?|several)$/iu.test(after ?? ''))) {
    out.push({ tag: 'RB', cost: 0.08 });
  }
  // A deictic day can be the possessor even when the dictionary lists only an adverb.
  if (deicticDays.has(key) && auxiliaryKey(next ?? '') === "'s") out.push({ tag: 'NN', cost: 0.4 });
  if (directionalParticles.has(key) && next && /^\p{L}/u.test(next) && nextTag !== 'IN' && nextTag !== 'TO') out.push({ tag: 'IN', cost: 0.25 });
  if ((key === 'in' || key === 'on') && previous && next && /^\p{L}/u.test(next) && takesParticle(auxiliaryKey(previous), key)) out.push({ tag: 'RP', cost: 0.08 });
  // Continuative "go on to explain" has a particle before its infinitival complement.
  if (key === 'on' && isGoForm(auxiliaryKey(previous ?? '')) && auxiliaryKey(next ?? '') === 'to') out.push({ tag: 'RP', cost: 0.08 });
  if (prepositionalParticles.has(key) && previousTag && /^(?:NNP?S?|PRP)$/u.test(previousTag)
    && (!next || /^[.,!?;:]+$/u.test(next) || deicticAdverbs.has(auxiliaryKey(next)))) out.push({ tag: 'RP', cost: 0.12 });
  if ((!previous && next === ',' || previous === ',') && discourseAdverb.test(key)
    || previous === ',' && next === ',' && key === 'perhaps') {
    return [{ tag: 'RB', cost: 0.05 }];
  }
  if (/^(?:hell|heck)$/u.test(key) && /^(?:yes|no)$/iu.test(next ?? '')) out.push({ tag: 'UH', cost: 0.04 });
  if (previous && selectsStranded(previous.toLowerCase(), key)) {
    const terminal = !next || /^[.,;:!?]$/u.test(next);
    if (key === 'in' && terminal && !beWords.has(auxiliaryKey(before ?? ''))) {
      return [{ tag: 'RP', cost: 0.05 }, { tag: 'IN', cost: 0.02 }];
    }
    return [{ tag: 'IN', cost: 0.02 }];
  }
  if (key === 'down' && before && /^(?:me|you|him|her|it|us|them)$/iu.test(previous ?? '')
    && (!next || /^[.,!?;:]$/u.test(next) || nextTag === 'IN')
    && takesParticle(auxiliaryKey(before), key)) {
    return [{ tag: 'RP', cost: 0.02 }];
  }
  if (/^(?:early|late)$/u.test(key) && previous && before && takesParticle(auxiliaryKey(before), auxiliaryKey(previous))
    && (!next || /^(?:[.,!?;:]|and|or|but)$/iu.test(next))) return [{ tag: 'RB', cost: 0.06 }];
  if (key === 'no' && next && /^\p{L}/u.test(next) && (nouns.has(next.toLowerCase()) || nextTag?.startsWith('NN'))) return [{ tag: 'DT', cost: 0.04 }];
  if (key === 'while') {
    if (previousTag === 'PRP$' || /^(?:a|the|short|long|little|good|brief)$/iu.test(previous ?? '')) return [{ tag: 'NN', cost: 0.04 }];
    if (!/^away$/iu.test(next ?? '')) return [{ tag: 'IN', cost: 0.05 }];
  }
  if (key === 'must' && /^(?:a|the)$/iu.test(previous ?? '')) return [{ tag: 'NN', cost: 0.04 }];
  if (key === 'in' && previous && isSubmissionParticle(auxiliaryKey(previous))
    && (!next || /^(?:[.,!?;:]|by)$/iu.test(next))) return [{ tag: 'RP', cost: 0.02 }];
  if (key === 'in' && next && previousTag !== 'PRP$' && (determinerWords.has(next.toLowerCase()) || /^\p{Lu}\p{Ll}/u.test(next))
    && !out.some(({ tag }) => tag === 'RP')) return [{ tag: 'IN', cost: 0.04 }];
  if (previousTag === 'DT' && /^[A-Z]{2,}$/u.test(word) && out.some(choice => choice.tag === 'PRP')) out.push({ tag: 'NNP', cost: 0.4 });
  // In a polar existential, the expletive follows the initial form of be.
  if (key === 'there') {
    // Both readings stay available in subject and locative contexts.
    const raises = ['appear', 'appears', 'appeared', 'seem', 'seems', 'seemed', 'happen', 'happens', 'happened', 'remain', 'remains', 'remained', 'tend', 'tends', 'tended'];
    const be = next !== undefined && (beWords.has(next.toLowerCase()) || raises.includes(next.toLowerCase()));
    const helper = next?.toLowerCase() ?? '';
    const following = auxiliaryKey(after ?? '');
    const beAfterHelper = beWords.has(following) && (helper === 'to' || haveWords.has(helper) || modalWords.has(helper))
      || following === 'have' && modalWords.has(helper);
    const inverted = index === 1 && /^(?:am|is|are|was|were)$/u.test(auxiliaryKey(previous ?? '')) && Boolean(next && /^\p{L}/u.test(next));
    return be || beAfterHelper || inverted ? [{ tag: 'EX', cost: 0.02 }, { tag: 'RB', cost: 4 }] : [{ tag: 'RB', cost: 0.08 }, { tag: 'EX', cost: 4 }];
  }
  // A temporal subordinator at the end of the sentence is its own adverb: "she has finished before".
  const comparativeEnd = key === 'before' && auxiliaryKey(previous ?? '') === 'ever' && /^[,;:]$/u.test(next ?? '');
  if (['before', 'after', 'since', 'until', 'throughout', 'though'].includes(key) && (!next || /^[.!?]+$/u.test(next) || comparativeEnd)) {
    return [{ tag: 'RB', cost: 0.08 }, { tag: 'IN', cost: 1.2 }];
  }
  // "as tall as": the first "as" is a degree word in front of the adjective it measures.
  if (key === 'as' && next !== undefined && adjectives.has(next.toLowerCase())) return [{ tag: 'RB', cost: 0.06 }];
  if (key === 'as' && next && /^as$/iu.test(after ?? '')
    && (/ly$/iu.test(next) || adverbs.has(auxiliaryKey(next)) || pos?.(next)?.some(([part]) => part === 'adverb'))) {
    return [{ tag: 'RB', cost: 0.06 }, { tag: 'IN', cost: 0.35 }];
  }
  // An interrogative or relative pronoun is never a plain noun.
  if (['who', 'whom', 'whose', 'which'].includes(key)) return out;
  // "that" introduces a clause before a subject, and is a determiner before a nominal.
  if (key === 'that') {
    // "that" introduces a clause unless a nominal follows it. A following pronoun is a subject,
    // so relative and complement readings are distinguished after building its clause.
    const nextKey = next?.toLocaleLowerCase('en') ?? '';
    const pronounNext = /^(?:i|you|he|she|it|we|they|me|him|her|us|them)$/u.test(nextKey);
    const nominal = next !== undefined && !pronounNext && !nominalDeterminer.test(nextKey)
      && (nouns.has(nextKey) || adjectives.has(nextKey));
    if (!nominal) out.push({ tag: 'IN', cost: 0.04 });
    else if (previous && (propositionalNoun.test(auxiliaryKey(previous)) || /^VB/u.test(previousTag ?? '') && selectsFiniteClause(auxiliaryKey(previous)))) {
      out.push({ tag: 'IN', cost: 0.12 });
    }
    return out;
  }
  // "to" is a preposition before an object and an infinitival marker before a verb.
  if (key === 'to') {
    const nextKey = next?.toLocaleLowerCase('en') ?? '';
    // A gerund never follows an infinitive marker, so "to" before "-ing" is a preposition.
    if (next !== undefined && progressiveForm(nextKey)) return [{ tag: 'IN', cost: 0.05 }];
    // A "to" with nothing to introduce is the preposition, stranded: "who I spoke to".
    if (next === undefined || /^[.,;:!?]$/u.test(next)) return [{ tag: 'IN', cost: 0.06 }, { tag: 'TO', cost: 2 }];
    // Inherited verb senses do not make "farms" or "arrived" an infinitival base.
    if (!fallbackVerbReadings.has(nextKey) && (irregularPast.includes(nextKey) || irregularParticiples.has(nextKey)
      || nextKey.endsWith('s') && isPlural(nextKey)
      || nextKey.length > 4 && /ed$/u.test(nextKey))) return [{ tag: 'IN', cost: 0.06 }];
    const pronoun = /^(?:me|you|him|her|us|them|it|this|that|these|those|myself|yourself|himself|herself|itself|ourselves|themselves)$/u;
    const readings = next === undefined ? [] : pos?.(next) ?? [];
    const verbSenses = readings.find(([part]) => part === 'verb')?.[1] ?? 0;
    const nounSenses = readings.find(([part]) => part === 'noun')?.[1] ?? 0;
    if (determinerWords.has(nextKey) || pronoun.test(nextKey)) return [{ tag: 'IN', cost: 0.06 }];
    const selector = auxiliaryKey(previous ?? '');
    const possibleController = /^(?:me|you|him|her|it|us|them)$/u.test(selector) || /^\p{Lu}/u.test(previous ?? '');
    const besideController = possibleController && before !== undefined && takesObjectControl(auxiliaryKey(before));
    if ((verbSenses || fallbackVerbReadings.has(nextKey)) && !/^\p{Lu}/u.test(next ?? '')) {
      if (besideController || takesRecipientClause(selector) || selectsInfinitive(selector)
        || functionalNoun.test(selector) && after !== undefined && !/^[.!?,;:]$/u.test(after)) {
        return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 1.3 }];
      }
    }
    if ((verbs.has(nextKey) || verbSenses > nounSenses) && (nounSenses || nouns.has(nextKey))) {
      return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 0.35 }];
    }
    if (verbs.has(nextKey) || verbSenses > nounSenses) return [{ tag: 'TO', cost: 0.06 }];
    // Keep a verbal reading available when the following phrase requires it: "to use the key".
    const objectFollows = after !== undefined && (determinerWords.has(after.toLowerCase()) || pronoun.test(after.toLowerCase()));
    return objectFollows && (verbSenses > 0 || fallbackVerbReadings.has(nextKey))
      ? [{ tag: 'IN', cost: 0.06 }, { tag: 'TO', cost: 0.9 }]
      : [{ tag: 'IN', cost: 0.06 }];
  }
  // Bare "need" and "dare" are modals only before a negator or a subject: "need not come".
  if (key === 'need' || key === 'dare') {
    const nextKey = next?.toLocaleLowerCase('en') ?? '';
    if (nextKey === 'not' || nextKey === "n't") return [{ tag: 'MD', cost: 0.06 }];
  }
  // A contracted "'s" after a subject is the verb, and "'re"/"'ve"/"'ll"/"'d" likewise.
  // After a nominal the clitic is possessive unless a predicate follows it: "a week's worth" is
  // a possessor, while "she's ready" and "John's here" are the verb.
  if (key === "'s") {
    if (previousTag === 'PRP' || /^(?:that|this|there|here|who|what)$/iu.test(previous ?? '')) return [{ tag: 'VBZ', cost: 0.04 }];
    const predicateFollows = next !== undefined
      && /^(?:here|there|now|back|ready|done|gone|not|n't|so|too|very|all|still|already|just|going|being|been|had|got|a|an|the)$/u.test(next.toLocaleLowerCase('en'));
    const nominalBefore = previousTag !== undefined && ['NN', 'NNS', 'NNP', 'NNPS', 'PRP'].includes(previousTag);
    const head = auxiliaryKey(next ?? '');
    const dayPossession = deicticDays.has(auxiliaryKey(previous ?? '')) && (nouns.has(head)
      || pos?.(head)?.some(([part]) => part === 'noun')) && !progressiveForm(head) && !isAttestedParticiple(head);
    const possessive = (nominalBefore || dayPossession) && !predicateFollows;
    return possessive ? [{ tag: 'POS', cost: 0.04 }, { tag: 'VBZ', cost: 2.6 }]
      : [{ tag: 'POS', cost: 0.08 }, { tag: 'VBZ', cost: 0.12 }];
  }
  if (key === "'re") return [{ tag: 'VBP', cost: 0.06 }];
  if (key === "'ve") return [{ tag: 'VBP', cost: 0.06 }];
  if (key === "'ll") return [{ tag: 'MD', cost: 0.06 }];
  if (key === "'d") return [{ tag: 'MD', cost: 0.06 }, { tag: 'VBD', cost: 0.2 }];
  // A form of be, have or do is a closed-class auxiliary with one fixed tag: "is", "has".
  if (Object.hasOwn(auxiliaries, key)) {
    const previousKey = auxiliaryKey(previous ?? '');
    const beforeKey = auxiliaryKey(before ?? '', previousKey === "n't");
    const bare = (key === 'do' || key === 'have') && (previousTag === 'TO' || modalWords.has(previousKey) || doWords.has(previousKey) || doWords.has(beforeKey) || ['not', "n't"].includes(previousKey) && modalWords.has(beforeKey));
    return [{ tag: bare ? 'VB' : auxiliaries[key], cost: 0.04 }];
  }
  // Lowercase "at" is a preposition. The dictionary's noun reading is the symbol "At".
  if (word === 'at') return out;
  // "like", "round" and "back" are both prepositions and content words, so their closed-class
  // reading must not hide the verb or noun one.
  const lexicalReadings = pos?.(word);
  if (previous?.toLowerCase() === 'the' && nextTag === 'PRP' && /er$/u.test(key) && (lexicalReadings?.some(([part]) => part === 'adjective' || part === 'adverb') || lemmaCandidates(key).some(lemma => fallbackAdjectives.has(lemma) || fallbackAdverbs.has(lemma)))) {
    out.push({ tag: 'JJR', cost: 0.05 }, { tag: 'RBR', cost: 0.1 });
    return out;
  }
  // An irregular degree form keeps its degree reading and its sister adverb reading: "is better"
  // is an adjective phrase, "walked further" an adverb phrase.
  const degreeForm = ['better', 'worse', 'further', 'farther', 'best', 'worst', 'least'].includes(key);
  if (degreeForm) {
    const superlative = ['best', 'worst', 'least'].includes(key);
    const lexical = previous !== undefined && !beWords.has(previous.toLowerCase());
    const adverb = lexical && previousTag !== undefined && ['VB', 'VBD', 'VBZ', 'VBP', 'VBG', 'VBN'].includes(previousTag);
    const adjectiveTag = superlative ? 'JJS' : 'JJR';
    const adverbTag = superlative ? 'RBS' : 'RBR';
    out.push({ tag: adverb ? adverbTag : adjectiveTag, cost: 0.05 });
    out.push({ tag: adverb ? adjectiveTag : adverbTag, cost: 0.3 });
    return out;
  }
  const strict = (!ambiguousFunctionWords.has(key) && out.some(item => item.cost <= 0.06 && ['DT', 'PDT', 'PRP$', 'PRP', 'CC', 'MD', 'EX', 'WDT', 'WP', 'WP$', 'WRB', 'POS', 'UH'].includes(item.tag)));
  const ambiguous = nouns.has(key) || (lexicalReadings?.some(([part]) => part === 'noun' || part === 'verb') ?? false);
  if (strict || (!ambiguous && out.some(item => item.cost <= 0.06))) return out;
  const numeric = numberWords.has(key);
  const lexical = pos?.(word) ?? [];
  const nextNominal = next !== undefined && (nouns.has(next.toLowerCase()) || (pos?.(next)?.some(([part]) => part === 'noun') ?? false));
  out.push(...contentTags(word, index, previous, previousTag, next, nextTag, nextNominal, before, lexical, numeric, before !== undefined && (pos?.(before) ?? []).some(([part]) => part === 'verb')));
  if (nextNominal && /^(?:at|by|for|from|in|of|on|to|with)$/u.test(key) && out.some(({ tag }) => tag === 'IN')) {
    for (const candidate of out) if (/^NN/u.test(candidate.tag)) candidate.cost += 2;
  }
  if (!out.length) out.push(...guessTag(word, index, previous, next));
  // Capitalised tokens are proper nouns unless a closed-class word already matched.
  if (index === 0 && /^\p{Lu}\p{Ll}/u.test(word) && !lexical.length && !out.some(choice => choice.cost <= 0.1)) out.push({ tag: 'NNP', cost: 0.42 });
  if (index > 0 && /^\p{Lu}/u.test(word) && !out.some(item => item.cost <= 0.1)) out.unshift({ tag: 'NNP', cost: 0.7 });
  return out;
}

// Two cheap passes: the first guesses each word alone, the second reads those guesses as context.
function tagHints(words: string[], pos?: PosLookup) {
  const first = words.map((word, index) => cheapest(tagCandidates(word, index, words[index + 1], undefined, words[index - 1], undefined, words[index - 2], words[index + 2], pos))?.tag);
  return words.map((word, index) => cheapest(tagCandidates(word, index, words[index + 1], first[index + 1], words[index - 1], first[index - 1], words[index - 2], words[index + 2], pos))?.tag);
}

const verbPrefixes = ['re', 'un', 'dis', 'mis', 'out', 'over', 'under', 'fore', 'counter', 'cross'];

// "rewrote" and "misunderstood" are irregular pasts of a prefixed base verb.
function prefixedIrregularPast(key: string) {
  for (const prefix of verbPrefixes) {
    if (!key.startsWith(prefix) || key.length <= prefix.length + 2) continue;
    if (irregularPast.includes(key.slice(prefix.length))) return true;
  }
  return false;
}

function guessTag(word: string, index: number, previous?: string, next?: string): { tag: Tag; cost: number }[] {
  const key = word.toLocaleLowerCase('en');
  const out: { tag: Tag; cost: number }[] = [];
  if (key === "n't") return [{ tag: 'RB', cost: 0.05 }];
  if (/(tion|sion|ment|ness|ity|ence|ance|ism|ship|hood|dom)$/.test(key)) out.push({ tag: 'NN', cost: 0.6 });
  if (/(ous|ful|less|able|ible|ive|ical|ic|ish|ary|ant|ent|al)$/.test(key)) out.push({ tag: 'JJ', cost: 0.6 });
  // The same endings also form nouns ("extent", "student"), which the offline lists must allow.
  if (/(?:ant|ent|age|ory|acy|ee|eer|ist|logy)$/.test(key)) out.push({ tag: 'NN', cost: 0.9 });
  if (/ly$/.test(key) && !/^(only|family|reply|supply|apply|assembly|italy)$/.test(key)) out.push({ tag: 'RB', cost: 0.6 });
  if (/ing$/.test(key) && !/^(thing|morning|evening|building|meeting|feeling|ceiling)$/.test(key)) out.push({ tag: 'VBG', cost: 0.6 });
  if (/ed$/.test(key)) out.push({ tag: 'VBD', cost: 1.0 }, { tag: 'VBN', cost: 1.2 });
  if (/(ize|ise|ify|ate)$/.test(key)) out.push({ tag: 'VB', cost: 1.0 });
  // A suffix alone does not make a word comparative: "letter", "water" and "member" are nouns. The
  // comparative reading needs a degree word in front ("more", "much") or a comparison after it.
  const compared = previous !== undefined && /^(?:more|much|less|even|still|far|a bit|a lot|slightly|very)$/u.test(previous.toLocaleLowerCase('en'))
    || next !== undefined && /^(?:than|of)$/u.test(next.toLocaleLowerCase('en'));
  if (/est$/.test(key) && compared) out.push({ tag: 'JJS', cost: 1.0 });
  if (/er$/.test(key)) {
    if (compared) out.push({ tag: 'JJR', cost: 0.7 });
    out.push({ tag: 'NN', cost: compared ? 1.6 : 1.0 }, { tag: 'JJR', cost: compared ? 1.6 : 2.2 });
  }
  // A plural is a noun unless the previous word makes a subject-verb reading likely.
  if (isPlural(key)) out.push({ tag: 'NNS', cost: 1.0 });
  if (index > 0 && /^\p{Lu}/u.test(word)) out.push({ tag: 'NNP', cost: 1.2 });
  if (!out.length && previous && fallbackLemmas(previous.toLowerCase(),'verb').some(lemma => plainObjectVerbs.has(lemma))) {
    out.push({ tag: 'NN', cost: 0.7 });
  }
  if (!out.length) out.push({ tag: 'NN', cost: 1.6 }, { tag: 'JJ', cost: 1.9 }, { tag: 'VB', cost: 2.1 });
  return out;
}

function rightmostPreterminal(node: RawNode): RawNode {
  let current = node;
  while (current.children.length) {
    const last = current.children[current.children.length - 1];
    if (!last.children.length) return current;
    current = last;
  }
  return current;
}

function subtypeDegree(previous: string, following: string) {
  if (personalPronouns.test(previous) || beWords.has(previous) || haveWords.has(previous) || modalWords.has(previous)) return true;
  const evidence = fallbackPos(following) ?? [];
  const noun = evidence.find(([part]) => part === 'noun')?.[1] ?? 0;
  const verb = evidence.find(([part]) => part === 'verb')?.[1] ?? 0;
  const finite = irregularPast.includes(following) || verb > noun && /(?:ed|s)$/u.test(following);
  if (/^(?:this|that|these|those)$/u.test(previous)) return finite;
  if (determinerWords.has(previous) || /^(?:what|which|whose)$/u.test(previous)) return false;
  return finite || verb > noun || evidence.some(([part, senses]) => (part === 'adjective' || part === 'adverb') && senses > noun);
}

function startsWithFinitePredicate(word: string) {
  if (/^[A-Z]{2,}$/u.test(word)) return false;
  const key = auxiliaryKey(word.replace(/[.,;:!?]+$/u, ''));
  if (Object.hasOwn(auxiliaries, key) || modalWords.has(key) || irregularPast.includes(key)) return true;
  const readings = /ed$/u.test(key) ? fallbackPos(key) : undefined;
  return Boolean(readings?.some(([part]) => part === 'verb') && !readings.some(([part]) => part === 'noun'));
}

// A fixed phrase such as "as soon as" or "a lot of" is one unit, so the drawing shows one node.
function mergePhrases(tokens: string[], dependencyWords: boolean) {
  const merged: string[] = [];
  for (let index = 0; index < tokens.length;) {
    const rest = tokens.slice(index, index + 5).map(token => token.toLowerCase());
    let length = 0;
    for (const phrase of compoundPhrases) {
      if (dependencyWords && !fixedDependencyMarkers.has(phrase)) continue;
      const parts = phrase.split(' ');
      if (discourseStrings.has(phrase) && !/[,;:!?]$/u.test(rest[parts.length - 1] ?? '')
        && !/^[,;:!?]$/u.test(rest[parts.length] ?? '')) continue;
      if (parts.every((part, offset) => part === (offset === parts.length - 1 ? rest[offset]?.replace(/[.,;:!?]+$/u, '') : rest[offset]))) {
        // With an immediate finite predicate, demonstrative "that" is already its subject.
        if (phrase === 'so that' && startsWithFinitePredicate(tokens[index + 2] ?? '')) continue;
        // Quantitative “more than” is one marker; a temporal comparison has its own degree head.
        if ((phrase === 'more than' || phrase === 'less than') && rest[2]?.replace(/[.,;:!?]+$/u, '') === 'ever') continue;
        if (phrase === 'kind of' || phrase === 'sort of') {
          const following = rest[2]?.replace(/[.,;:!?]+$/u, '') ?? '';
          const evaluative = phrase === 'kind of' && (personalPronouns.test(following) || /^\p{Lu}/u.test(tokens[index + 2] ?? '')
            || rest.slice(2).includes('to') && tokens.slice(Math.max(0, index - 4), index).some(word => /^(?:it|it['’]s)$/iu.test(word)));
          if (evaluative
            || !subtypeDegree(auxiliaryKey(tokens[index - 1] ?? ''), following)) continue;
        }
        length = parts.length;
        break;
      }
    }
    if (!length) { merged.push(tokens[index]); index += 1; continue; }
    const joined = tokens.slice(index, index + length).join(' ');
    const trailing = /[.,;:!?]+$/u.exec(joined);
    merged.push(trailing ? joined.slice(0, -trailing[0].length) : joined);
    if (trailing) merged.push(trailing[0]);
    index += length;
  }
  return merged;
}

function tokenize(input: string, dependencyWords = false) {
  const separated = input.split(/\s+/u).flatMap(token => /^[:;=8][-^']?[()]$/u.test(token) ? [token]
    : token.replace(/(—|--+|(?<=[\p{L}"”])\.{3,}(?=\p{L})|\.{3,}(?=,)|(?<=[\p{L}\p{N}])[,;](?=\p{L})|[()"“”‘])/gu, ' $& ').replace(/’(?=[\s.,;:!?)]|$)/gu, ' ’ ').split(/\s+/u));
  const raw = mergePhrases(separated.filter(Boolean), dependencyWords);
  const splitClitic = (token: string): string[] => {
    if (fixedPhrases.has(token.toLocaleLowerCase('en'))) return [token];
    // A plural possessive keeps its apostrophe as the genitive marker: "the students' books".
    if (/[^'’]['’]$/u.test(token)) return [token.slice(0, -1), token.slice(-1)];
    if (/^cannot$/iu.test(token)) return [token.slice(0, 3), token.slice(3)];
    const negative = /^(.+?)(n['’]t)$/i.exec(token);
    if (negative) return [negative[1], negative[2]];
    const contracted = /^(.+?)(['’](?:s|re|ve|ll|d|m))$/i.exec(token);
    return contracted ? [contracted[1], contracted[2]] : [token];
  };
  return raw.flatMap((token, index) => {
    if (/^its$/iu.test(token) && nominalDeterminer.test(raw[index + 1] ?? '')) return [token.slice(0, 2), token.slice(2)];
    if (/^[.!?]+$/u.test(token)) return [token];
    const abbreviationStop = /^(.+\.)([.,;:!?]+)$/u.exec(token);
    if (abbreviationStop && writtenAbbreviation(abbreviationStop[1])) return [abbreviationStop[1], abbreviationStop[2]];
    const boundary = raw[index + 1] === undefined || /^[)"”’]$/u.test(raw[index + 1]);
    if (!boundary && (writtenAbbreviation(token) || /^[A-Z]\.$/u.test(token) && /^\p{Lu}/u.test(raw[index + 1]))) return [token];
    if (token.endsWith('.') && calendarMonth(token) >= 0 && /^\d/u.test(raw[index + 1] ?? '')) return [token];
    // Strip a token's final punctuation before splitting its contraction, not instead of it.
    const punctuation = /^(.*[\p{L}\p{N}'’])([.,;:!?]+)$/u.exec(token);
    return punctuation ? [...splitClitic(punctuation[1]), punctuation[2]] : splitClitic(token);
  });
}

// Load the buckets for the chart's words, including contractions and words beside punctuation.
export function loadSentencePos(source: string) {
  const tokens = tokenize(normalizeTreeInput(source).trim(), true);
  return loadWordNetPos(tokens.flatMap(token => token.split(' ')));
}

// The only verbs that take a bare verb complement: causative and perception verbs. This is a
// closed grammatical class, not a list of examples — every other verb takes "to" or "-ing".

// Prepositions that can stand without an object. Subordinators such as "that" and "because" cannot.
const strandablePrepositions = ['of', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'about', 'over', 'under', 'into', 'onto', 'through', 'during', 'against', 'among', 'around', 'across', 'behind', 'below', 'above', 'toward', 'towards', 'upon', 'via', 'per', 'despite', 'throughout', 'past', 'beneath', 'underneath', 'alongside', 'beyond', 'beside', 'besides', 'outside', 'inside', 'opposite', 'amid', 'amidst', 'atop', 'plus', 'minus', 'to', 'off', 'near', 'like', 'without', 'within', 'between', 'after', 'before', 'since', 'until'];
const approximators = ['about', 'around', 'approximately', 'roughly', 'nearly', 'almost', 'over', 'under', 'up to', 'some', 'at least', 'at most', 'more than', 'less than', 'fewer than'];
const quantifierWords = [...['a few', 'a little', 'a lot of', 'lots of', 'plenty of', 'a couple of', 'a great deal of', 'a large number of', 'a bit of'],'all', 'both', 'each', 'either', 'neither', 'some', 'any', 'no', 'none', 'many', 'much', 'more', 'most', 'less', 'few', 'fewer', 'little', 'several', 'enough', 'half', 'rest', 'one', 'part', 'lot', 'lots', 'plenty', 'number', 'amount', 'majority', 'minority', 'couple'];
const auxiliaryVerbs = ['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'can', 'could', 'may', 'might', 'shall', 'should', 'must', "'s", "'d"];
const semiModals = ['about to', 'going to', 'supposed to', 'due to be', 'set to', 'able to', 'unable to', 'bound to', 'meant to', 'free to', 'likely to'];
const operatorWords = ['do', 'does', 'did', 'have', 'has', 'had', 'am', 'is', 'are', 'was', 'were', 'will', 'would', 'can', 'could', 'may', 'might', 'shall', 'should', 'must', "'s", "'d"];

type Rule = { parent: string; left: string; right: string; weight: number; chain?: 'left' | 'right'; leftWords?: string[]; rightWords?: string[]; headWords?: string[]; rightHeadWords?: string[]; leftStarts?: string[]; rightStarts?: string[]; leftHas?: string[]; leftLacks?: string[]; leftNoStart?: string[]; rightNoFronted?: boolean; needsObject?: boolean; rightNotNominative?: boolean };
type Unary = { parent: string; child: string; weight: number; childWords?: string[]; strandable?: boolean };
type Cell = ChartCandidate;
const subjectVerbRule: Rule = { parent: 'S', left: 'NP', right: 'VP', weight: 1.3 };
const comparativeStandard: Rule = { parent: 'ADVP', left: 'ADVP', right: 'SBAR', weight: 0.15, chain: 'left', leftWords: ['as'], rightHeadWords: ['as'] };
const nominalComparativeStandard: Rule = { ...comparativeStandard, right: 'PP', weight: 0.25 };
const temporalComparativeStandard: Rule = { parent: 'ADVP', left: 'ADVP', right: 'PP', weight: 0.25, leftWords: ['as'], rightHeadWords: ['as'] };
const prepositionClock: Rule = { parent: 'PP', left: 'IN', right: 'ADVP', weight: 0.3, leftWords: clockPrepositions, rightWords: ["o'clock"] };
const clockSubject: Rule = { parent: 'S', left: 'ADVP', right: 'VP', weight: 0.6 };
const modifiedTemporalClause: Rule = { parent: 'SBAR', left: 'RB', right: 'SBAR', weight: 0.25, chain: 'right', leftWords: temporalClauseModifiers, rightHeadWords: ['before', 'after'] };
const trailingModifiedTemporalClause: Rule = { parent: 'S', left: 'S', right: 'SBAR', weight: 1.1, chain: 'left', rightHeadWords: temporalClauseModifiers };
const markedFiniteClause: Rule = { parent: 'SBAR', left: 'IN', right: 'S', weight: 1.0, rightStarts: ['DT', 'PRP', 'EX', 'WDT', 'WP', 'WRB', 'CD', 'NN', 'NNS', 'NNP', 'PRP$', 'JJ', 'PDT', 'RB'], leftWords: ['that', 'if', 'whether', 'because', 'although', 'though', 'while', 'since', 'unless', 'until', 'so', 'than', 'as', 'before', 'after', 'once', 'whereas', 'whenever', 'wherever', 'when', 'till', 'if only', 'so that', 'in order that', 'provided that', 'providing that', 'now that', 'as long as', 'as soon as', 'as if', 'as though', 'even if', 'even though', 'only if', 'in case', 'in the event that', 'on condition that'] };
const clockAndTemporalRules = new Set([prepositionClock, clockSubject, modifiedTemporalClause, trailingModifiedTemporalClause]);
const preverbalAdverb: Rule = { parent: 'VP', left: 'ADVP', right: 'VP', weight: 0.7, chain: 'right' };
const pastVerbPhrase: Unary = { parent: 'VP', child: 'VBD', weight: 0.35 };
const infinitiveAfterModifierRule: Rule = { parent: 'VP', left: 'VP', right: 'VP', weight: 0.45, chain: 'left', rightStarts: ['TO'] };
const objectAfterCalendarAdjunct: Rule = { parent: 'VP', left: 'VP', right: 'NP', weight: 0.7, chain: 'left', leftStarts: ['VBD', 'VBP', 'VBZ', 'VB'], rightStarts: ['DT', 'PRP$'] };
const causativeParticiple: Rule = { parent: 'VP', left: 'VP', right: 'VP', weight: 0.35, chain: 'left', rightStarts: ['VBN'] };
const bareObjectComplement: Rule = { parent: 'VP', left: 'VP', right: 'VP', weight: 0.3, chain: 'left', rightStarts: ['VB'] };
const adjectiveObjectComplement: Rule = { parent: 'VP', left: 'VP', right: 'ADJP', weight: 0.6, chain: 'left' };
const participleCausatives = /^(?:have|has|had|having|get|gets|got|getting)$/u;
const permissiveForms = new Set(['let', 'lets', 'letting']);

const rules: Rule[] = [
  subjectVerbRule,
  clockSubject,
  { parent: 'SEQ', left: 'S', right: ':', weight: 0.2 },
  { parent: 'SEQ', left: 'S', right: '.', weight: 0.2 },
  { parent: 'S', left: 'SEQ', right: 'S', weight: 0.5 },
  ...['S', 'NP', 'VP'].flatMap(label => [
    { parent: label, left: label, right: 'PRN', weight: 0.4, chain: 'left' as const },
    { parent: label, left: 'PRN', right: label, weight: 0.4, chain: 'right' as const },
  ]),
  { parent: 'VP', left: 'VP', right: 'QUOTE', weight: 0.7, chain: 'left' },
  // A fronted adverb or subordinate clause precedes the subject.
  { parent: 'S', left: 'ADVP', right: 'S', weight: 0.5, chain: 'right' },

  // Final punctuation stays inside S, as in PTB II.
  { parent: 'S', left: 'S', right: '.', weight: 1.0, chain: 'left' },
  { parent: 'S', left: 'S', right: ',', weight: 0.3, chain: 'left' },
  { parent: 'S', left: 'ADVP', right: ',', weight: 0.3 },
  { parent: 'S', left: 'SBAR', right: ',', weight: 0.4 },
  // Only a marked subordinate clause opens a sentence; a bare subject and predicate is not one.
  { parent: 'S', left: 'SBAR', right: 'S', weight: 0.5, leftNoStart: ['NP', 'PRP', 'NN', 'NNS', 'NNP', 'NNPS'] },
  // A fronted adjunct with its comma: "In the morning, we left", "Fortunately, it stopped".
  { parent: 'ADJX', left: 'PP', right: ',', weight: 0.3 },
  { parent: 'ADJX', left: 'SBAR', right: ',', weight: 0.3 },
  { parent: 'ADJX', left: 'ADVP', right: ',', weight: 0.3 },
  { parent: 'ADJX', left: 'ADJP', right: ',', weight: 0.4 },
  { parent: 'ADJX', left: 'VP', right: ',', weight: 0.5 },
  { parent: 'ADJX', left: 'RB', right: ',', weight: 0.5 },
  { parent: 'INTJ', left: 'UH', right: 'UH', weight: 0.2 },
  { parent: 'ADJX', left: 'CC', right: ',', weight: 0.4 },
  { parent: 'ADJX', left: 'UH', right: ',', weight: 0.2 },
  { parent: 'ADJX', left: 'RB', right: 'PP', weight: 0.6, leftWords: ['only', 'just', 'even'] },
  { parent: 'S', left: 'ADJX', right: 'S', weight: 0.4 },
  // A fronted prepositional phrase introduces a clause with or without a written comma:
  // "because of the rain we stayed", "in terms of money it is cheap".
  { parent: 'S', left: 'PP', right: 'S', weight: 1.0, leftStarts: ['IN'] },
  { parent: 'S', left: 'PP', right: 'SQ', weight: 1.1, leftStarts: ['IN'] },
  { parent: 'PP', left: 'RB', right: 'PP', weight: 0.3, leftWords: ['not'], rightHeadWords: ['until', 'till'] },
  { parent: 'S', left: 'PP', right: 'SQ', weight: 0.3, leftStarts: ['RB'] },
  { parent: 'S', left: 'SBAR', right: 'VP', weight: 0.9, leftStarts: ['WDT', 'WP', 'WRB'] },
  { parent: 'S', left: 'SBAR', right: 'VP', weight: 0.9, leftStarts: ['IN'], leftWords: ['that', 'whether', 'if'] },
  { parent: 'S', left: 'VP', right: 'VP', weight: 1.3, leftStarts: ['TO', 'VBG'] },
  // An infinitival subject with its own "for": "for him to leave was rude".
  { parent: 'S', left: 'INF', right: 'VP', weight: 0.6, leftWords: ['for'] },
  { parent: 'S', left: 'ADJX', right: 'SQ', weight: 0.6 },
  { parent: 'S', left: 'ADJX', right: 'CMP', weight: 0.5 },
  { parent: 'S', left: 'S', right: 'SBAR', weight: 1.8, rightHeadWords: ['whereas', 'while', 'though', 'although', 'yet', 'but', 'and', 'or', 'so', 'so that', 'for', 'nor', 'because', 'since', 'as', 'if', 'unless', 'when', 'once', 'after', 'before', 'which', 'who'] },
  trailingModifiedTemporalClause,
  // The correlative comparative joins two fronted clauses: "the more you read, the more you learn".
  // Only a clause that already carries a fronted comparative can pair with another clause.
  { parent: 'S', left: 'S', right: 'S', weight: 1.1, leftHas: ['CMP'] },
  // "the more you read, the more you learn": each half is a fronted comparative plus its clause.
  { parent: 'S', left: 'CMP', right: 'S', weight: 0.4 },
  { parent: 'CMP', left: 'DT', right: 'QP', weight: 0.5, leftWords: ['the'], rightHeadWords: ['more', 'less', 'fewer'] },
  // A question tag closes the clause: "she is happy, isn't she".
  { parent: 'S', left: 'S', right: 'TG', weight: 0.6 },
  // An imperative with a question tag: "open the door, will you".
  { parent: 'S', left: 'VP', right: 'TG', weight: 0.5 },
  // An interjection opens the clause: "excuse me, could you help".
  { parent: 'S', left: 'VP', right: 'SQ', weight: 0.5, leftWords: ['excuse', 'pardon'] },
  { parent: 'S', left: 'VP', right: 'S', weight: 0.5, leftWords: ['excuse', 'pardon'] },
  { parent: 'TG', left: ',', right: 'TGC', weight: 0.1 },
  { parent: 'TGC', left: 'RB', right: 'NP', weight: 0.9 },
  { parent: 'TGC', left: 'MD', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'VBZ', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'VBD', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'VBP', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'MD', right: 'TGC', weight: 0.4 },
  { parent: 'TGC', left: 'VBZ', right: 'TGC', weight: 0.4 },
  { parent: 'TGC', left: 'VBD', right: 'TGC', weight: 0.4 },
  { parent: 'TGC', left: 'VBP', right: 'TGC', weight: 0.4 },
  // Exclamatives: "what a beautiful day", "how kind she is".
  { parent: 'EXC', left: 'WDT', right: 'NP', weight: 0.5 },
  { parent: 'EXC', left: 'WRB', right: 'ADJP', weight: 0.9, rightStarts: ['JJ', 'JJR', 'JJS'] },
  { parent: 'EXC', left: 'WRB', right: 'ADVP', weight: 0.5 },
  { parent: 'S', left: 'EXC', right: 'S', weight: 1.8 },
  // Correlative coordination: "either she or I", "not only she but also I".
  { parent: 'NP', left: 'DT', right: 'NP', weight: 2.0, leftWords: ['both', 'either', 'neither', 'all', 'not only'] },

  { parent: 'NP', left: 'NP', right: 'SBAR', weight: 1.1 },
  // A pronoun cannot head a modified nominal ("I seen such a thing" is not a phrase).
  // An infinitival postmodifier belongs to the nominal it modifies: "the book for him to read".
  { parent: 'NP', left: 'NP', right: 'INF', weight: 0.5, rightStarts: ['IN'] },
  { parent: 'NP', left: 'NP', right: 'VP', weight: 0.6, rightStarts: ['TO'] },
  { parent: 'NP', left: 'NP', right: 'VP', weight: 1.2, rightStarts: ['VBN', 'VBG'], leftStarts: ['DT', 'PDT', 'PRP$', 'CD', 'NN', 'NNS', 'NNP', 'NNPS', 'JJ', 'JJR', 'JJS', 'NOM'] },
  { parent: 'NP', left: 'NP', right: 'ADJP', weight: 2.4 },
  // An approximator or degree preposition before a quantity: "about twenty", "over half".
  { parent: 'QP', left: 'CD', right: 'NN', weight: 0.5, rightWords: compoundMeasures },
  { parent: 'QP', left: 'QP', right: 'NN', weight: 0.5, rightWords: compoundMeasures },
  { parent: 'ADJP', left: 'QP', right: 'ADJP', weight: 0.6, chain: 'left' },
  // A trailing approximation follows the quantity it modifies: "twenty or so students".
  { parent: 'QP', left: 'QP', right: 'RB', weight: 0.35, rightWords: ['or so'] },
  { parent: 'QP', left: 'IN', right: 'QP', weight: 0.3, leftWords: approximators },
  { parent: 'QP', left: 'RB', right: 'QP', weight: 0.4, leftWords: approximators },
  { parent: 'QP', left: 'RB', right: 'QP', weight: 0.25, leftWords: ['so', 'too', 'very'], rightHeadWords: ['many', 'much', 'few', 'little'] },
  { parent: 'QP', left: 'NP', right: 'QP', weight: -0.6, leftStarts: ['CD'], rightHeadWords: ['more', 'less', 'fewer'] },
  // "so good a day", "too big a house": a degree adjective phrase before the indefinite nominal.
  { parent: 'NP', left: 'ADJP', right: 'NP', weight: 1.0, leftStarts: ['RB'], leftWords: ['as', 'how', 'so', 'too'] },
  { parent: 'NP', left: 'QP', right: 'PP', weight: 0.6 },
  { parent: 'NP', left: 'CD', right: 'PP', weight: 0.5 },
  { parent: 'NP', left: 'QP', right: 'NOM', weight: 0.6 },
  { parent: 'NP', left: 'ADJP', right: 'NOM', weight: 0.8 },

  { parent: 'ADJP', left: 'ADJP', right: 'PP', weight: 0.7, chain: 'left' },
  { parent: 'ADJP', left: 'JJ', right: 'NP', weight: 0.5, leftWords: ['worth'] },
  { parent: 'ADJP', left: 'ADJP', right: 'INF', weight: 0.35, chain: 'left', rightStarts: ['IN'], rightHeadWords: ['for'] },
  { parent: 'ADJP', left: 'IN', right: 'ADJP', weight: 0.7, leftWords: ['than', 'so'] },
  { parent: 'ADJP', left: 'JJR', right: 'SBAR', weight: 0.25, rightHeadWords: ['than'] },
  { parent: 'ADJP', left: 'ADJP', right: 'SBAR', weight: 0.25, rightHeadWords: ['than'], chain: 'left' },
  { parent: 'ADJP', left: 'RB', right: 'ADJP', weight: 0.35, leftWords: ['as'] },
  { parent: 'ADJP', left: 'ADJP', right: 'VP', weight: 0.7, rightStarts: ['TO'], leftWords: ['such'] },
  // An adjective takes an infinitival complement, or a gerund after "busy".
  { parent: 'ADJP', left: 'JJ', right: 'VP', weight: 0.8, rightStarts: ['TO'] },
  { parent: 'ADJP', left: 'JJR', right: 'VP', weight: 0.6, rightStarts: ['TO'] },
  { parent: 'ADJP', left: 'JJ', right: 'VP', weight: 0.4, rightStarts: ['VBG'], leftWords: ['busy'] },
  // A lexical verb plus a participle: "spent two hours working".
  { parent: 'VP', left: 'VP', right: 'VP', weight: 0.7, chain: 'left', rightStarts: ['VBG'] },
  { parent: 'ADJP', left: 'RBR', right: 'ADJP', weight: 0.7 },
  { parent: 'ADVP', left: 'RBR', right: 'SBAR', weight: 0.25, rightHeadWords: ['than'] },
  { parent: 'ADVP', left: 'NP', right: 'RB', weight: 0.2, rightWords: ['ago'] },
  temporalComparativeStandard,
  { parent: 'ADVP', left: 'ADVP', right: 'RB', weight: 0.2, leftWords: ['as'], rightWords: ['ago'] },
  { parent: 'ADVP', left: 'RB', right: 'NP', weight: 0.9, leftWords: ['only', 'even', 'just', 'right', 'straight', 'exactly', 'precisely'] },
  // A rate expression: "twice a week", "once a day", "three times a month".
  { parent: 'ADVP', left: 'RB', right: 'NP', weight: 0.5, leftWords: ['twice', 'once', 'again'] },
  { parent: 'ADVP', left: 'NNS', right: 'NP', weight: 0.5, leftWords: ['times'] },
  { parent: 'NP', left: 'CD', right: 'NNS', weight: 0.5, leftWords: ['three', 'four', 'five', 'six', 'ten', 'two'], rightWords: ['times'] },
  // A comparative correlative: "the more you read, the more you learn".
  { parent: 'CMP', left: 'DT', right: 'ADJP', weight: 0.6, leftWords: ['the'], rightStarts: ['JJR', 'RBR', 'JJS', 'RBS'] },
  { parent: 'CMP', left: 'DT', right: 'S', weight: 0.9, leftWords: ['the'], leftHas: ['QP', 'ADJP'] },

  // "for him to leave": the subject of an infinitive needs its own "for".
  { parent: 'INF', left: 'IN', right: 'INF', weight: 0.4, leftWords: ['for'] },
  { parent: 'INF', left: 'NP', right: 'VP', weight: 0.5, rightStarts: ['TO'] },
  { parent: 'VP', left: 'INF', right: 'VP', weight: 1.2, leftWords: ['for'] },
  { parent: 'S', left: 'RB', right: 'SQ', weight: 0.7, leftWords: ['so', 'neither', 'nor'] },
  { parent: 'S', left: 'DT', right: 'SQ', weight: 0.6, leftWords: ['such', 'not only'] },
  { parent: 'S', left: 'RB', right: 'VP', weight: 1.2 },
  { parent: 'S', left: 'RB', right: 'MD', weight: 2.0 },
  { parent: 'S', left: 'UH', right: 'S', weight: 1.2 },
  { parent: 'VP', left: 'MD', right: 'RB', weight: 0.8 },
  // A semi-modal phrase introduces a bare verb: "about to leave", "supposed to come".
  { parent: 'VP', left: 'IN', right: 'VP', weight: 0.5, leftWords: semiModals },
  { parent: 'VP', left: 'RB', right: 'S', weight: 0.6, leftWords: ['rather'] },
  { parent: 'VP', left: 'PP', right: 'VP', weight: 1.3, leftWords: ['for'] },
  { parent: 'PP', left: 'IN', right: 'WHNP', weight: 0.8 },
  { parent: 'PP', left: 'IN', right: 'SBAR', weight: 0.4, leftWords: ['about', 'at', 'by', 'for', 'of', 'on', 'with', 'without'],
    rightHeadWords: ['what', 'whatever', 'whoever', 'where', 'how', 'whether'] },
  { parent: 'PP', left: 'IN', right: 'S', weight: 1.2, leftWords: ['as', 'than', 'before', 'after', 'until', 'since', 'when', 'while', 'if', 'whether', 'because', 'although', 'though'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.8, leftWords: ['after', 'before', 'without', 'upon', 'on', 'in', 'by', 'for', 'as', 'than', 'despite', 'since', 'of', 'against', 'about'], rightStarts: ['VBG'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.8, leftWords: ['in order to', 'in order not to', 'so as to'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.8, leftWords: ['to', 'instead of', 'because of', 'in spite of', 'prior to', 'apart from', 'in addition to'], rightStarts: ['VBG'] },
  { parent: 'PP', left: 'PP', right: 'VP', weight: 0.9, chain: 'left', leftWords: ['with', 'without'] },
  { parent: 'PP', left: 'PP', right: 'ADJP', weight: 0.9, chain: 'left', leftWords: ['with', 'without'] },
  { parent: 'PP', left: 'IN', right: 'NP', weight: 1.2 },
  { parent: 'PP', left: 'VBG', right: 'NP', weight: 0.4, leftWords: ['regarding', 'concerning', 'including', 'considering', 'according'] },
  // A clause with its own subject and no complementizer: "the book I read".
  { parent: 'SBAR', left: 'NP', right: 'VP', weight: 3.4 },
  { parent: 'SBAR', left: 'WHNP', right: 'VP', weight: 0.8, rightStarts: ['TO'] },
  { parent: 'SBAR', left: 'WHADVP', right: 'VP', weight: 0.9, rightStarts: ['TO'] },
  { parent: 'SBAR', left: 'IN', right: 'VP', weight: 0.65, leftWords: ['whether'], rightStarts: ['TO'] },
  { parent: 'SBAR', left: 'VBD', right: 'S', weight: 1.4, leftWords: ['had', 'were'] },
  { parent: 'SBAR', left: 'MD', right: 'S', weight: 1.4, leftWords: ['should', 'were'] },

  // "no sooner had I left than it rained": a comparison word introduces the clause it compares.
  { parent: 'SBAR', left: 'IN', right: 'S', weight: 0.25, leftWords: ['than', 'as'] },
  modifiedTemporalClause,
  { parent: 'SBAR', left: 'IN', right: 'ADVP', weight: 0.25, leftWords: ['than'], rightHeadWords: ['ever'] },
  { parent: 'SBAR', left: 'IN', right: 'S', weight: 0.6, leftWords: ['whether'], rightHeadWords: ['or'] },
  { parent: 'SBAR', left: 'IN', right: 'S', weight: 0.6, leftWords: ['after', 'before', 'because', 'if', 'once', 'when', 'while'], rightStarts: ["``"] },
  markedFiniteClause,
  { parent: 'SBAR', left: 'WHNP', right: 'S', weight: 1.9, rightNoFronted: true },
  { parent: 'SBAR', left: 'WHADVP', right: 'S', weight: 1.8 },
  { parent: 'SBAR', left: 'WHPP', right: 'S', weight: 0.6 },
  // A fronted predicate before "as"/"though" is concessive: "try as she might", "much as she tried".
  { parent: 'SBAR', left: 'VP', right: 'SBAR', weight: 0.5, rightStarts: ['IN'], rightHeadWords: ['as', 'though'] },
  { parent: 'SBAR', left: 'ADVP', right: 'SBAR', weight: 0.2, rightStarts: ['IN'], rightHeadWords: ['as', 'though'] },
  { parent: 'SBAR', left: 'SBAR', right: ',', weight: 0.3 },
  // A bare participle after a subordinator: "unless warned, she stays". A preposition such as
  // "on" is not a subordinator, so "insisted on paying" stays a preposition phrase.
  { parent: 'SBAR', left: 'IN', right: 'ADJP', weight: 0.5, leftWords: ['if', 'unless', 'when', 'while', 'once', 'though', 'although', 'whether', 'because', 'since', 'as', 'whenever', 'until', 'before', 'after'] },

  // A pied-piped wh-phrase: the preposition travels with the wh-word ("with whom", "to what extent").
  { parent: 'WHPP', left: 'IN', right: 'WHNP', weight: 0.6 },
  { parent: 'WHPP', left: 'TO', right: 'WHNP', weight: 0.6 },
  { parent: 'WHNP', left: 'WDT', right: 'NOM', weight: 0.7, leftWords: ['which', 'what', 'whatever', 'whichever'] },
  { parent: 'WHNP', left: 'WDT', right: 'PP', weight: 0.35, leftWords: ['which', 'what'], rightHeadWords: ['of'] },
  // "how many students", "how much water".
  // Only a quantity word makes a wh-nominal: "how many students", "how much water".
  { parent: 'WHNP', left: 'WRB', right: 'NOM', weight: 0.5, rightHeadWords: ['many', 'much', 'few', 'little'] },
  { parent: 'WHNP', left: 'WRB', right: 'NP', weight: 0.7, rightHeadWords: ['many', 'much', 'few', 'little'] },
  // "how old", "how long": a degree word plus the property it asks about.
  { parent: 'WHADVP', left: 'WRB', right: 'ADJP', weight: 0.5 },
  { parent: 'WHADVP', left: 'WRB', right: 'ADVP', weight: 0.5, leftWords: ['how'] },

  { parent: 'WHNP', left: 'WDT', right: 'NP', weight: 0.8, leftWords: ['which', 'what', 'whatever', 'whichever'] },
  { parent: 'WHNP', left: 'WP$', right: 'NOM', weight: 0.4 },

  // Base NPs are flat and right-branching; postmodifiers attach outside the base NP.
  { parent: 'NP', left: 'DT', right: 'NOM', weight: 1.2 },
  { parent: 'NP', left: 'DT', right: 'NP', weight: 1.4, chain: 'left', leftWords: ['such', 'quite', 'half', 'both', 'all'] },
  // A fused superlative head: "the best", "the cheapest".
  { parent: 'NP', left: 'DT', right: 'ADJP', weight: 0.8, rightHeadWords: ['best', 'worst', 'cheapest', 'oldest', 'youngest', 'richest', 'tallest'] },
  { parent: 'NP', left: 'PDT', right: 'NOM', weight: 0.7 },
  { parent: 'NP', left: 'PRP$', right: 'NOM', weight: 0.8 },
  { parent: 'NP', left: 'CD', right: 'NOM', weight: 0.7 },
  // A degree-modified adjective is a whole adjective phrase inside the nominal: "a very tall student".
  { parent: 'ADJP', left: 'ADVP', right: 'ADJP', weight: 0.6, leftHas: ['CC'] },
  { parent: 'NOM', left: 'ADJP', right: 'NOM', weight: 0.9, chain: 'right' },
  { parent: 'NOM', left: 'JJ', right: 'NOM', weight: 1.0, chain: 'right' },
  { parent: 'NOM', left: 'JJR', right: 'NOM', weight: 0.6, chain: 'right' },
  { parent: 'NOM', left: 'JJS', right: 'NOM', weight: 0.6, chain: 'right' },
  // A cardinal stays inside the nominal: (NP (DT the) (CD two) (NNS cats)).
  { parent: 'NOM', left: 'CD', right: 'NOM', weight: 0.8, chain: 'right' },
  { parent: 'NOM', left: 'NN', right: 'NOM', weight: 1.2, chain: 'right' },
  { parent: 'NOM', left: 'NNP', right: 'NOM', weight: 1.2, chain: 'right' },
  { parent: 'NOM', left: 'NNPS', right: 'NOM', weight: 1.2, chain: 'right' },
  // "many students", "much water": a quantity word plus the nominal it measures.
  { parent: 'NOM', left: 'QP', right: 'NOM', weight: 0.8, chain: 'right' },
  { parent: 'NOM', left: 'NNS', right: 'NOM', weight: 0.4, chain: 'right' },
  { parent: 'NOM', left: 'VBG', right: 'NOM', weight: 1.6, chain: 'right' },
  { parent: 'NP', left: 'NP', right: 'PP', weight: 1.1 },
  // An of-complement next to its noun usually belongs within that nominal.
  { parent: 'NP', left: 'NP', right: 'PP', weight: 0.25, rightStarts: ['IN'], rightHeadWords: ['of'], leftStarts: ['DT', 'PRP$', 'JJ', 'NN', 'NNS', 'NNP', 'NNPS', 'CD'] },
  { parent: 'NP', left: 'NP', right: 'SBAR', weight: 0.9, leftStarts: ['DT', 'PDT', 'PRP$', 'CD', 'NN', 'NNS', 'NNP', 'NNPS', 'JJ', 'JJR', 'JJS', 'NOM'] },
  // PTB II keeps the genitive clitic inside the possessor NP, not in a separate POSP.
  { parent: 'NP', left: 'NP', right: 'POS', weight: 0.9, chain: 'left' },
  // A measure nominal takes a genitive modifier as its own specifier, and the measure word may
  // itself be an adjective or a noun: "a week's worth of food".
  { parent: 'NP', left: 'NP', right: 'NOM', weight: 0.5, leftHas: ['POS'] },
  { parent: 'NP', left: 'NP', right: 'ADJP', weight: 0.5, leftHas: ['POS'] },
  // A comma after a nominal is a clause boundary, so it only attaches when a tag or relative follows.
  { parent: 'NP', left: 'NP', right: ',', weight: 2.6 },
  // A two-comma appositive keeps both commas with the nominal: "my brother, who lives in Paris,".
  { parent: 'NPA', left: 'NP', right: ',', weight: 0.3 },
  { parent: 'NPB', left: 'NPA', right: 'SBAR', weight: 0.3, chain: 'left' },
  { parent: 'NP', left: 'NPB', right: ',', weight: 0.3, chain: 'left' },

  { parent: 'VP', left: 'MD', right: 'VP', weight: 0.4 },
  { parent: 'VP', left: 'TO', right: 'VP', weight: 0.4 },
  preverbalAdverb,
  { parent: 'VP', left: 'VP', right: 'PP', weight: 0.8, chain: 'left' },
  { parent: 'VP', left: 'VP', right: 'ADVP', weight: 0.9, chain: 'left' },
  { parent: 'VP', left: 'VP', right: 'VP', weight: 0.4, chain: 'left', leftHas: ['ADJP'], rightStarts: ['TO'] },
  infinitiveAfterModifierRule,
  causativeParticiple,
  bareObjectComplement,
  { parent: 'VP', left: 'VP', right: 'SBAR', weight: 0.45, chain: 'left' },
  // A short time adjunct can precede a full direct object: "announced on Monday a new plan".
  objectAfterCalendarAdjunct,
  adjectiveObjectComplement,
  { parent: 'VP', left: 'VP', right: 'PRT', weight: 0.8, chain: 'left' },
  // An auxiliary heads the verb phrase it introduces: "is reading", "has finished", "did go".
  { parent: 'VP', left: 'VB', right: 'VP', weight: 0.8, leftWords: auxiliaryVerbs },
  { parent: 'VP', left: 'VBZ', right: 'VP', weight: 0.5, leftWords: auxiliaryVerbs },
  { parent: 'VP', left: 'VBD', right: 'VP', weight: 0.5, leftWords: auxiliaryVerbs },
  { parent: 'VP', left: 'VBP', right: 'VP', weight: 0.5, leftWords: auxiliaryVerbs },
  // A verb followed by an infinitival verb phrase: "she wants to go", "she seems to know".
  // Control and raising differ in meaning, not in the shape of the drawing.
  { parent: 'VP', left: 'VB', right: 'VP', weight: 0.35, rightStarts: ['TO'] },
  { parent: 'VP', left: 'VBZ', right: 'VP', weight: 0.35, rightStarts: ['TO'] },
  { parent: 'VP', left: 'VBD', right: 'VP', weight: 0.35, rightStarts: ['TO'] },
  { parent: 'VP', left: 'VBP', right: 'VP', weight: 0.35, rightStarts: ['TO'] },
  // A verb followed by a gerund: "she went shopping", "she kept talking".
  { parent: 'VP', left: 'VB', right: 'VP', weight: 0.45, rightStarts: ['VBG'] },
  { parent: 'VP', left: 'VBZ', right: 'VP', weight: 0.45, rightStarts: ['VBG'] },
  { parent: 'VP', left: 'VBD', right: 'VP', weight: 0.45, rightStarts: ['VBG'] },
  { parent: 'VP', left: 'VBP', right: 'VP', weight: 0.45, rightStarts: ['VBG'] },
  // A bare verb complement is the causative and perception pattern. This is one of the few
  // genuinely closed grammatical classes: "let/make/help/see/hear/watch/feel + object + V".
  { parent: 'VP', left: 'VB', right: 'VP', weight: 0.8, leftWords: bareComplementVerbs },
  { parent: 'VP', left: 'VBZ', right: 'VP', weight: 0.9, leftWords: bareComplementVerbs },
  { parent: 'VP', left: 'VBD', right: 'VP', weight: 0.9, leftWords: bareComplementVerbs },
  { parent: 'VP', left: 'VBP', right: 'VP', weight: 0.9, leftWords: bareComplementVerbs },
  { parent: 'VP', left: 'VBN', right: 'VP', weight: 0.4, rightStarts: ['TO'] },
  { parent: 'VP', left: 'VBN', right: 'VP', weight: 0.6, rightStarts: ['VBG'] },
  { parent: 'VP', left: 'VBN', right: 'VP', weight: 0.4, leftWords: ['been'], rightStarts: ['VBN'] },
  { parent: 'VP', left: 'VBG', right: 'VP', weight: 0.6, rightStarts: ['TO'] },
  { parent: 'VP', left: 'VBG', right: 'VP', weight: 0.3, leftWords: ['having'] },
  { parent: 'VP', left: 'VBG', right: 'VP', weight: 0.4, leftWords: ['being'], rightStarts: ['VBN'] },
  { parent: 'VP', left: 'VBZ', right: 'ADJP', weight: 1.0 },
  { parent: 'VP', left: 'VBD', right: 'ADJP', weight: 0.7 },
  { parent: 'VP', left: 'VBZ', right: 'PRT', weight: 0.3 },

  { parent: 'ADJP', left: 'RB', right: 'ADJP', weight: 1.0 },
  { parent: 'ADVP', left: 'RB', right: 'ADVP', weight: 0.4 },
  comparativeStandard,
  nominalComparativeStandard,
  // An adverb coordinated with another adverb: "quickly and quietly".
  { parent: 'ADVP', left: 'ADVP', right: 'CC', weight: 0.4, chain: 'left' },
  { parent: 'ADVP', left: 'ADVP', right: 'ADVP', weight: 0.6 },
  { parent: 'ADVP', left: 'CC', right: 'ADVP', weight: 0.5 },
  // A coordinated comparatives nominal: "the best and the cheapest".
  { parent: 'NP', left: 'NP', right: 'CC', weight: 0.5, chain: 'left' },
  // "by far the best student": a degree adverb before a definite superlative nominal.
  { parent: 'NP', left: 'ADVP', right: 'NP', weight: 0.4, leftWords: ['by far', 'much', 'far', 'even', 'still', 'quite'] },
  // "away went the train", "here comes the bus": a directional word fronts the clause.
  { parent: 'S', left: 'ADVP', right: 'VP', weight: 0.6, leftStarts: ['RB'] },
  { parent: 'S', left: 'PRT', right: 'VP', weight: 0.5 },
  // "he too": a bare additive adverb closes a remnant.
  { parent: 'S', left: 'NP', right: 'ADVP', weight: 0.6 },

  // "try as she might": a bare verb followed by a concessive clause.
  { parent: 'S', left: 'VB', right: 'SBAR', weight: 0.5, rightStarts: ['IN'], rightHeadWords: ['as', 'though'] },

  { parent: 'PP', left: 'IN', right: 'PP', weight: 0.4 },
  { parent: 'PP', left: 'IN', right: 'ADVP', weight: 0.4, leftWords: ['since', 'until', 'till', 'by', 'from', 'before', 'after'] },
  // A clock adverb takes an hour, and the complete expression can follow a temporal preposition.
  { parent: 'ADVP', left: 'CD', right: 'RB', weight: 0.25, rightWords: ["o'clock"] },
  { parent: 'ADVP', left: 'QP', right: 'RB', weight: 0.25, rightWords: ["o'clock"], leftHas: ['CD', 'QP'] },
  prepositionClock,
  // A stranded preposition has no object: "the bed was slept in", "who did she speak with".
  // A negation before a nominal: "not a book but a pen".
  { parent: 'NP', left: 'ADVP', right: 'NP', weight: 0.6, leftWords: ['not', 'only', 'even', 'just'] },
  // An echo question keeps its wh-phrase in place: "she saw what".
  { parent: 'VP', left: 'VP', right: 'WHNP', weight: 2.0, chain: 'left' },
  // "who did what": the second wh-phrase is the object nominal.
  // "or not" closes a question.
  { parent: 'ADVP', left: 'CC', right: 'RB', weight: 0.5, leftWords: ['or', 'and'], rightWords: ['not'] },
  { parent: 'SQ', left: 'SQ', right: 'ADVP', weight: 0.6, chain: 'left' },
  // The subject and predicate that follow a fronted operator: "is (she happy)",
  // "(isn't) (she happy)". Priced above a declarative so a statement never becomes a question.
  { parent: 'SQ', left: 'NP', right: 'VP', weight: 2.6 },
  { parent: 'SQ', left: 'NP', right: 'ADJP', weight: 2.9 },
  { parent: 'SQ', left: 'NP', right: 'PP', weight: 3.0 },
  // A negation before the subject: "isn't she happy".
  { parent: 'SQ', left: 'RB', right: 'SQ', weight: 0.5, leftWords: ["n't", 'not'] },
  // A fragment built from a preposition phrase: "not until midnight", "what about the plan".
  { parent: 'S', left: 'NP', right: 'PP', weight: 1.2, leftStarts: ['WP', 'WDT', 'NN', 'NNS'] },
  { parent: 'S', left: 'WHADVP', right: 'PP', weight: 0.9 },
  { parent: 'S', left: 'CC', right: 'S', weight: 1.0 },


  { parent: 'PRTO', left: 'RP', right: 'NP', weight: 0.6, rightNotNominative: true },
  // A temporal expression is its own phrase: (TMP (JJ last) (NN week)), (TMP (DT every) (NN day)).
  { parent: 'TMP', left: 'JJ', right: 'NN', weight: 0.2, leftWords: [...timeModifiers] },
  { parent: 'TMP', left: 'JJ', right: 'NNS', weight: 0.2, leftWords: [...timeModifiers] },
  { parent: 'TMP', left: 'DT', right: 'NN', weight: 0.2, leftWords: [...timeModifiers], rightWords: [...timeNouns] },
  { parent: 'TMP', left: 'DT', right: 'NNS', weight: 0.2, leftWords: [...timeModifiers], rightWords: [...timeNouns] },
  { parent: 'VP', left: 'VP', right: 'TMP', weight: 0.5, chain: 'left' },
  // A double-object frame needs exactly one existing object, without an intervening clause.
  // A participle takes its object inside its own phrase: "having finished the work".
  { parent: 'VP', left: 'VP', right: 'NP', weight: 0.7, chain: 'left', leftStarts: ['VBN', 'VBG'], leftLacks: ['NP', 'SBAR', 'PP'] },
  { parent: 'VP', left: 'VP', right: 'NP', weight: 1.4, chain: 'left', needsObject: true, rightNotNominative: true, rightStarts: ['DT', 'PRP$', 'PRP', 'PDT', 'CD', 'NN', 'NNS', 'NNP', 'NNPS'] },

  // Questions: a fronted auxiliary heads SQ, and a wh-phrase makes it SBARQ. A declarative S
  // wraps either, so the drawn root stays S for every sentence.
  { parent: 'SQ', left: 'MD', right: 'SQ', weight: 1.0, chain: 'right' },
  { parent: 'SQ', left: 'VBD', right: 'SQ', weight: 1.2, chain: 'right', leftWords: operatorWords },
  { parent: 'SQ', left: 'VBZ', right: 'SQ', weight: 1.2, chain: 'right', leftWords: operatorWords },
  { parent: 'SQ', left: 'VBP', right: 'SQ', weight: 1.2, chain: 'right', leftWords: operatorWords },
  { parent: 'SBARQ', left: 'WHNP', right: 'SQ', weight: 0.4 },
  { parent: 'SBARQ', left: 'WHNP', right: 'S', weight: 0.3 },
  { parent: 'SBARQ', left: 'WHADVP', right: 'SQ', weight: 0.5 },
  { parent: 'SBARQ', left: 'WHPP', right: 'SQ', weight: 0.7 },
  { parent: 'SBARQ', left: 'PP', right: 'SQ', weight: 0.3, leftHas: ['WHNP'] },
  // A fronted operator and its subject; the rest of the predicate follows.
  { parent: 'SQ', left: 'VBZ', right: 'NP', weight: 0.7, leftWords: operatorWords },
  { parent: 'SQ', left: 'VBD', right: 'NP', weight: 0.7, leftWords: operatorWords },
  { parent: 'SQ', left: 'VBP', right: 'NP', weight: 0.7, leftWords: operatorWords },
  { parent: 'SQ', left: 'MD', right: 'NP', weight: 0.6 },
  { parent: 'SQ', left: 'SQ', right: 'ADJP', weight: 0.5, chain: 'left', leftLacks: ['VP', 'ADJP'] },
  { parent: 'SQ', left: 'SQ', right: 'NP', weight: 0.6, chain: 'left', leftLacks: ['VP', 'ADJP'], headWords: ['is', 'am', 'are', 'was', 'were', 'be', 'become', 'became', 'seem', 'seems', 'look', 'looks', 'feel', 'feels', 'get', 'gets', 'stay', 'remain', 'have', 'has', 'had'] },
  { parent: 'SQ', left: 'SQ', right: 'PP', weight: 0.6, chain: 'left', leftLacks: ['VP', 'ADJP'] },
  { parent: 'SQ', left: 'SQ', right: 'VP', weight: 0.6, chain: 'left', leftLacks: ['VP', 'ADJP', 'PP'] },
  // An imperative that needs a clause around it.
  // The hortative "let" opens an imperative clause; its contracted forms behave the same.
  { parent: 'S', left: 'VB', right: 'VP', weight: 0.9, leftWords: ['let', 'let us', "let's"] },
  { parent: 'S', left: 'RB', right: 'RB', weight: 2.4 },
];

const verbTags: Tag[] = ['VBD', 'VBP', 'VBZ', 'VB', 'VBN', 'VBG'];

const auxiliaryWords = /^(be|am|is|are|was|were|been|being|have|has|had|do|does|did|will|would|can|could|may|might|shall|should|must)$/i;

// These words introduce a clause, so "that I read" must not become a preposition with an object.
const complementizers = new Set(['that', 'if', 'whether', 'because', 'although', 'though', 'unless', 'whereas', 'whilst']);

// The "[adjunct] , clause" shape, which ends a matrix clause rather than a relative.
function isFrontedClause(node: RawNode): boolean {
  const [prefix, body, stop] = node.children;
  if (!prefix || !body || (stop && (stop.label !== '.' || node.children.length !== 3))) return false;
  if (['ADJX', 'S'].includes(prefix.label) && ['S', 'SQ', 'SBARQ'].includes(body.label)) return true;
  if (!['PP', 'ADVP'].includes(prefix.label) || body.label !== 'S') return false;
  const adjunct = body.children[0];
  // A fronted modifier cannot turn a second bare predicate into part of a relative.
  return adjunct?.label === 'ADJX' && adjunct.children.some(isFiniteVerbPhrase) && isFrontedClause(body);
}

// The last word a phrase contains, mirroring leftmostWord for the right edge.
function rightmostWord(node: RawNode): string {
  let current = node;
  while (current.children.length) current = current.children[current.children.length - 1];
  return auxiliaryKey(current.label);
}

function elapsedMeasure(node: RawNode): boolean {
  if (/^NNS?$/u.test(node.label) && node.children.length === 1 && !node.children[0].children.length) {
    const noun = leftmostWord(node);
    return isDurationNoun(noun) || /^(?:seconds?|moments?|decades?|centur(?:y|ies))$/u.test(noun);
  }
  if (node.label !== 'NP' && node.label !== 'NOM') return false;
  const head = headIndex(node);
  const unit = node.children[head];
  if (!unit || head !== node.children.length - 1 || !elapsedMeasure(unit)) return false;
  const modifiers = node.children.slice(0, head);
  // Exclude unrelated noun/participle readings and the adjective before a bare numeral.
  if (modifiers.findIndex(part => /^(?:QP|CD|DT)$/u.test(part.label)) > 0) return false;
  return modifiers.every(part => /^(?:QP|CD|DT|JJ[RS]?|RB)$/u.test(part.label)
    || part.label === 'ADJP' && part.children.every(child => /^(?:JJ[RS]?|RB)$/u.test(child.label))
    || /^(?:business|calendar|school)$/u.test(leftmostWord(part)));
}

// The word a phrase starts with, which is how a verb's own frame is recognised.
function leftmostWord(node: RawNode): string {
  let current = node;
  while (current.children.length) current = current.children[0];
  return auxiliaryKey(current.label);
}

// The tag of the leftmost preterminal, which is how a phrase begins.
function leftmostTag(node: RawNode): string {
  let current = node;
  while (current.children.length) {
    const child = current.children[0];
    if (!child.children.length) return current.label;
    current = child;
  }
  return current.label;
}

function terminalCount(node: RawNode): number {
  return node.children.length ? node.children.reduce((size, child) => size + terminalCount(child), 0) : 1;
}

function singleWord(node: RawNode | undefined) {
  return node && node.children.length === 1 ? node.children[0].label : undefined;
}

function prepositionPenalty(rule: Rule, left: RawNode) {
  if (rule.parent !== 'PP' || rule.left !== 'IN' || left.children.length !== 1) return 0;
  return complementizers.has(left.children[0].label.toLocaleLowerCase('en')) ? 2.5 : 0;
}

// A finite clause needs a tensed predicate, excluding infinitives and inversion.
function finiteClause(node: RawNode): boolean {
  if (node.label !== 'S') return false;
  if (node.children.some(isFiniteVerbPhrase)) return true;
  const clauses = node.children.filter(child => child.label === 'S');
  return clauses.length > 0 && node.children.every(child => ['S', 'CC', ',', ':', '.'].includes(child.label))
    && clauses.every(finiteClause);
}

function competingAdjectivePredicate(predicate: RawNode): boolean {
  const [verb, modifier] = predicate.children;
  if (predicate.children.length !== 2 || !/^(?:VB|VBP|VBZ)$/u.test(verb?.label ?? '') || modifier?.label !== 'ADJP') return false;
  const word = leftmostWord(verb);
  // Keep ordinary linking verbs and common hosts of subject-oriented depictives competitive.
  return !beWords.has(word) && !describesMotion(word) && ![word, ...fallbackLemmas(word, 'verb')].some(lemma =>
    lexicalLinkingVerbs.has(lemma) || /^(?:prove|arrive|leave|return|come|die|live|sit|stand|lie|emerge|work|park|cook|sleep|wake|reopen)$/u.test(lemma));
}

function compoundPastParts(chart: Map<string, Cell>[][], start: number, split: number, end: number, predicate: RawNode) {
  if (!competingAdjectivePredicate(predicate)) return;
  const subject = chart[start][split + 1].get('NP');
  if (!subject) return;
  const tag = nominalHeadTag(subject.node);
  if (!/^(?:NN|NNS)$/u.test(tag) || tag === 'NNS' && /^(?:a|an)$/u.test(leftmostWord(subject.node))) return;
  const noun = chart[split][split + 1].get(tag)?.node;
  if (!noun || headWord(subject.node) !== headWord(noun)) return;
  const form = chart[end - 1][end];
  const past = form.get('VBD'), participle = form.get('VBN');
  if (!past || !participle || auxiliaryKey(headWord(predicate.children[1]).label) !== leftmostWord(participle.node)) return;

  const hasAdverb = end > split + 2;
  const adverb = hasAdverb ? chart[split + 1][end - 1].get('ADVP') : undefined;
  if (hasAdverb && !adverb) return;
  return { subject, past, adverb };
}

function compoundPastClause(chart: Map<string, Cell>[][], keys: string[], hints: (Tag | undefined)[],
  start: number, split: number, end: number, predicate: RawNode): Cell | undefined {
  const parts = compoundPastParts(chart, start, split, end, predicate);
  if (!parts) return;
  const { subject, past, adverb } = parts;
  // Reprice the past token after the newly confirmed noun without the adjacency hint for two verbs.
  const taggedAfterFinite = /^(?:VB|VBD|VBZ|VBP)$/u.test(hints[end - 2] ?? '') && !haveWords.has(keys[end - 2]);
  const pastCost = past.cost - (taggedAfterFinite ? adjacentFiniteVerbCost : 0);
  const predicateCost = pastCost + pastVerbPhrase.weight + (adverb ? adverb.cost + preverbalAdverb.weight : 0);
  return { cost: subject.cost + predicateCost + subjectVerbRule.weight - 1.6, node: {
    label: 'S', children: [subject.node, { label: 'VP', children: adverb ? [adverb.node, past.node] : [past.node] }],
  } };
}

function compoundHeadBoundary(clause: RawNode | undefined, chart: Map<string, Cell>[][], start: number, end: number) {
  const head = independentPredicate(clause);
  const subject = clause?.children[0];
  if (head?.label !== 'VBD' || subject?.label !== 'NP') return;
  const boundary = start + terminalCount(subject) - 1;
  if (boundary <= start || boundary + 1 >= end) return;
  const rival = chart[boundary][end].get('VP')?.node;
  const confirmed = rival && compoundPastParts(chart, start, boundary, end, rival);
  if (confirmed && confirmed.subject.node === subject && confirmed.past.node === head) return boundary;
}

function carriesTemporalEventSense(word: string) {
  return temporalEventNouns.has(word) || fallbackLemmas(word, 'noun').some(lemma => temporalEventNouns.has(lemma));
}

function supportsTemporalCompound(modifier: string, head: string) {
  return timeNouns.has(modifier) && carriesTemporalEventSense(head);
}

function temporalPredicateCost(subject: RawNode, tag: string, keys: string[], split: number, end: number, chart: Map<string, Cell>[][]) {
  if (!/^(?:VB|VBP|VBZ|VBD|VBN)$/u.test(tag)) return 0;
  const head = auxiliaryKey(headWord(subject).label);
  const word = keys[split];
  const phase = timeNouns.has(head) ? /^(?:begin|start|end|come|arrive|finish|expire|pass)$/u
    : head === 'weather' || carriesTemporalEventSense(head) ? /^(?:stop|start|begin|end|finish|cease|subside|ease|clear|pass)$/u : undefined;
  const dayPhase = /^(?:day|morning|evening|night)$/u.test(head);
  // A time or event subject can take a phase predicate even when the verb has a noun sense.
  if (phase && (tag === 'VBZ' ? !isPluralSubject(subject) : isPluralSubject(subject))
    && [word, ...fallbackLemmas(word, 'verb')].some(lemma => phase.test(lemma)
      || dayPhase && /^(?:break|fall|fade)$/u.test(lemma))) return -1.45;
  if (end === split + 1 && head === keys[split - 1] && supportsTemporalCompound(head, word)
    && (chart[split][end].has('NN') || chart[split][end].has('NNS'))) return 2;
  return 0;
}

function relativeAsPredicateCost(subject: RawNode, predicate: RawNode, keys: string[], marker: number,
  split: number, end: number, chart: Map<string, Cell>[][]): number {
  const tag = leftmostTag(predicate);
  if (!/^(?:VB|VBP|VBZ)$/u.test(tag)) return 0;
  let tail = subject.children.at(-1), relative: RawNode | undefined, nominal: RawNode | undefined;
  while (tail?.children.length) {
    if (tail.label === 'SBAR' && tail.children[0]?.label.startsWith('WH')) relative ??= tail;
    if (relative && tail.label === 'NP') nominal = tail;
    tail = tail.children.at(-1);
  }
  if (!relative) return 0;

  const uninflected = tag === 'VB' || tag === 'VBP';
  if (uninflected && nominal && !predicate.children.some(part => part.label === 'PP')) {
    const extended = chart[split - terminalCount(nominal)][split + 1].get('NP')?.node;
    // A bare predicate can be a noun belonging to the preceding relative's object.
    if (extended && /^NN/u.test(nominalHeadTag(extended)) && rightmostWord(extended) === keys[split]) return Infinity;
  }
  if (marker <= split - terminalCount(relative) || !feelingNouns.has(auxiliaryKey(headWord(subject).label))) return 0;

  // The shorter chart span can prove a whole temporal phrase under the relative.
  const temporal = chart[marker][end].get('SBAR');
  const temporalClause = temporal?.node.children[1];
  const [verb, object] = predicate.children;
  if (object?.label === 'NP' && temporalClause?.children[1] === predicate && datedGenitiveObject(verb, object)) return 3;
  const boundary = compoundHeadBoundary(temporalClause, chart, marker + 1, end);
  const past = tag === 'VBD' || tag === 'VBN';
  if (boundary !== undefined && (past ? split > boundary : split === boundary && competingAdjectivePredicate(predicate))) return 2.3;
  if (end !== split + 1 || past) return 0;
  const extended = chart[marker + 1][end].get('NP')?.node;
  if (uninflected && extended && timeNouns.has(keys[split]) && auxiliaryKey(headWord(extended).label) === keys[split]) return Infinity;
  if (extended && /^NN/u.test(nominalHeadTag(extended)) && supportsTemporalCompound(keys[split - 1], keys[split])) return 2;
  const pp = chart[marker][end].get('PP');
  return temporal && independentPredicate(temporalClause) && (pp?.node.children[1]?.label === 'S' || temporal.cost < (pp?.cost ?? Infinity))
    ? 2 : 0;
}

const infinitiveNoun = /^(?:ways?|places?|times?|chances?|opportunit(?:y|ies)|efforts?|attempts?|plans?|proposals?|decisions?|reasons?|rights?|abilities|ability|refusals?|needs?|desires?|permission|failures?|promises?|requests?|offers?|responsibilit(?:y|ies))$/u;
const functionalNoun = /^(?:devices?|equipment|instruments?|machinery|techniques?|technolog(?:y|ies)|tools?)$/u;
const transitiveReportingVerbs = new Set(['announce', 'declare', 'proclaim', 'report', 'state']);

function opensDatedObject(chart: Map<string, Cell>[][], keys: string[], start: number, marker: number): boolean {
  const day = keys[marker - 1];
  const modified = relativeDay.test(keys[marker - 2]) && (timeNouns.has(day) || namedDays.test(day));
  if (!modified && !deicticDays.has(day) && !namedDays.test(day)) return false;
  const boundary = marker - (modified ? 2 : 1);
  if (boundary <= start + 1 || !chart[marker + 1]?.[marker + 2]?.has('NOM')) return false;
  const head = independentPredicate(chart[start][boundary].get('S')?.node);
  return !!head && leftmostWord(head) === keys[boundary - 1] && attestedLexicalVerb(keys[boundary - 1]);
}

function attestedLexicalVerb(word: string): boolean {
  return !auxiliaryWords.test(word) && (fallbackVerbReadings.has(word) || fallbackLemmas(word, 'verb').some(lemma => fallbackVerbReadings.has(lemma)));
}

function datedPossessor(possessor: RawNode | undefined): boolean {
  if (possessor?.label !== 'NP' || possessor.children.at(-1)?.label !== 'POS') return false;
  const start = leftmostWord(possessor);
  const day = auxiliaryKey(headWord(possessor).label);
  return start === day ? deicticDays.has(day) || namedDays.test(day)
    : relativeDay.test(start) && (timeNouns.has(day) || namedDays.test(day));
}

function hasDatedNominalHead(node: RawNode | undefined): boolean {
  if (node?.label !== 'NP') return false;
  const [possessor, nominal] = node.children;
  return !!nominal && datedPossessor(possessor) && /^NNP?S?$/u.test(nominalHeadTag(nominal));
}

function datedGenitiveObject(verb: RawNode, object: RawNode): boolean {
  return /^(?:VB|VBD|VBZ|VBP)$/u.test(verb.label) && hasDatedNominalHead(object) && attestedLexicalVerb(leftmostWord(verb));
}

function licensesNominalInfinitive(node: RawNode, modifier: RawNode): boolean {
  const noun = auxiliaryKey(headWord(node).label);
  return infinitiveNoun.test(noun) || functionalNoun.test(noun)
    && modifier.children.some(part => part.label === 'VP' && part.children.length > 1);
}

// A comma can separate two main clauses only if both have their own subject and finite verb.
function independentPredicate(clause: RawNode | undefined) {
  if (!clause || clause.label !== 'S') return undefined;
  const index = clause.children.findIndex(part => part.label === 'NP');
  if (index < 0 || clause.children.slice(0, index).some(part => !['ADVP', 'CC'].includes(part.label))) return undefined;
  const predicate = clause.children[index + 1];
  if (predicate?.label !== 'VP') return undefined;
  let first = predicate;
  while (first.children[0]?.label === 'VP') first = first.children[0];
  return first.children.find(part => /^(?:VBD|VBP|VBZ|MD)$/u.test(part.label));
}

function temporalRuleLeft(rule: Rule, left: Cell, right: Cell) {
  if (rule === prepositionClock) return isClockAdverbial(right.node) ? left : undefined;
  if (rule === clockSubject) {
    // A clock denotes the time that is predicated of, as in "six o'clock is early".
    if (!isClockAdverbial(left.node) || !isFiniteVerbPhrase(right.node)) return;
    return { ...left, node: { label: 'NP', children: [{ ...left.node, label: 'QP' }] } };
  }
  // The modifier belongs with its temporal marker when a full subordinate clause follows.
  if (rule === modifiedTemporalClause) {
    return right.node.children[0]?.label === 'IN' && independentPredicate(right.node.children[1]) ? left : undefined;
  }
  return independentPredicate(modifiedTemporalClauseBody(right.node)) && independentPredicate(left.node) ? left : undefined;
}

function temporalClauseInsideFalseSubject(subject: RawNode, predicate: RawNode, prefix: Map<string, Cell>[], split: number) {
  if (leftmostTag(predicate) !== 'TO') return false;
  const temporal = subject.children.at(-1);
  // A finite clause preceding a temporal adjunct cannot be the subject of a bare to-VP.
  return Boolean(temporal && modifiedTemporalClauseBody(temporal)
    && independentPredicate(prefix[split - terminalCount(temporal)]?.get('S')?.node));
}

function finiteComparativeBody(clause: RawNode | undefined): RawNode | undefined {
  if (independentPredicate(clause)) return clause;
  const [subject, predicate] = clause?.children ?? [];
  const head = predicate?.children[0];
  if (clause?.label !== 'S' || subject?.label !== 'NP' || predicate?.label !== 'VP' || head?.label !== 'VB'
    || !attestedLexicalVerb(leftmostWord(head)) || !isPluralSubject(subject) && !/^(?:i|you|we|they)$/u.test(leftmostWord(subject))) return;
  return { ...clause, children: [subject, { ...predicate, children: [{ ...head, label: 'VBP' }, ...predicate.children.slice(1)] }, ...clause.children.slice(2)] };
}

function clauseAfterFrontedAdjunct(clause: RawNode | undefined) {
  while (clause?.label === 'S' && clause.children[0]?.label === 'ADJX' && clause.children[1]?.label === 'S'
    && clause.children.slice(2).every(part => part.label === '.')) clause = clause.children[1];
  return clause;
}

function absorbsFrontedSubject(node: RawNode, clause: RawNode, finite: RawNode): boolean {
  const [prefix, body] = node.children;
  if (node.label !== 'S' || prefix?.label !== 'PP' || body?.label !== 'S') return false;
  const nominal = prefix.children.at(-1);
  const subject = clause.children.find(part => part.label === 'NP');
  // The competing prefix may have taken the overt subject after its closing comma as a list item.
  return nominal?.label === 'NP' && nominal.children.at(-2)?.label === ','
    && nominal.children.at(-1) === subject && body.children[0]?.label === 'VB'
    && leftmostWord(body.children[0]) === leftmostWord(finite);
}

function endsInStrandedNominalPreposition(nominal: RawNode) {
  let tail = nominal.children.at(-1);
  while (tail?.label === 'NP' || tail?.label === 'PP') {
    if (tail.label === 'PP' && tail.children.length === 1 && tail.children[0].label === 'IN') return true;
    tail = tail.children.at(-1);
  }
  return false;
}

function absorbsCoordinateSubject(node: RawNode, marker: RawNode, subject: RawNode, finite: RawNode, needsSubordinator: boolean): boolean {
  if (needsSubordinator && ['SBAR', 'PP'].includes(node.label)
    && node.children[0]?.label === 'IN' && /^(?:as|than)$/u.test(leftmostWord(node))) needsSubordinator = false;
  if (!needsSubordinator && independentPredicate(node) === finite) {
    let nominal = node.children.find(part => part.label === 'NP');
    // The false subject may include the coordinator inside its last PP.
    while (nominal?.label === 'NP' || nominal?.label === 'PP') {
      if (nominal.children.at(-2) === marker && nominal.children.at(-1) === subject) return true;
      nominal = nominal.children.at(-1);
    }
  }
  return node.children.some(part => absorbsCoordinateSubject(part, marker, subject, finite, needsSubordinator));
}

function quotedCommand(span: ReadonlyMap<string, Cell>): Cell | undefined {
  const clause = span.get('S');
  const parts = clause?.node.children;
  // Headlines can keep a base verb with an overt subject ("Pair prank ...").
  if (parts?.some((part, index) => part.label === 'NP' && parts[index + 1]?.label === 'VP')) return;
  if (parts?.slice(0, -1).every(part => part.label === 'ADVP') && isImperativeVerbPhrase(parts.at(-1))) return clause;
  const predicate = span.get('VP');
  if (predicate && isImperativeVerbPhrase(predicate.node)) {
    return { cost: predicate.cost, node: { label: 'S', children: [predicate.node] } };
  }
}

function objectInfinitive(verb: string, clause: RawNode): boolean {
  const [object, predicate] = clause.children;
  if (clause.children.length !== 2 || object?.label !== 'NP' || predicate?.label !== 'VP' || leftmostTag(predicate) !== 'TO') return false;
  const head = headWord(object).label.toLowerCase();
  const usableObject = object.children.length === 1 && object.children[0].label === 'PRP'
    ? /^(?:me|you|him|her|us|them)$/u.test(head)
    : /^NN(?:P?S?)$/u.test(nominalHeadTag(object)) && !infinitiveNoun.test(head) && !propositionalNoun.test(head);
  // A nominal before “to” can itself license a modifying infinitive, as in “plans to leave”.
  return usableObject && selectsObjectInfinitive(verb);
}

function objectPredicateAdjustment(verb: string, clause: RawNode, next: string | undefined, pos: PosLookup) {
  const embedded = clause.children[1]?.children[1];
  if (!embedded || leftmostWord(embedded) !== 'be' || !selectsObjectPredicate(verb)) return 0;
  // A copular predicate selected by this frame supplies stronger evidence than a matrix purpose.
  if (embedded.children.length > 1) return -0.4;
  // A bare copula just before an adjective often leaves its complement outside the clause.
  return next && pos(next)?.some(([part]) => part === 'adjective') ? 1.2 : 0;
}

function bareInfinitiveFromPreposition(node: RawNode | undefined): RawNode | undefined {
  if (node?.label !== 'PP' || node.children.length !== 2 || leftmostWord(node) !== 'to') return;
  const [marker, object] = node.children;
  const nominal = object.label === 'NP' && object.children.length === 1 ? object.children[0] : undefined;
  const surface = singleWord(nominal);
  if (!nominal || !surface || !/^\p{Ll}+$/u.test(surface) || !fallbackVerbReadings.has(surface)) return;
  return { label: 'VP', children: [
    { ...marker, label: 'TO' },
    { label: 'VP', children: [{ ...nominal, label: 'VB' }] },
  ] };
}

function comparativeNominalTail(phrase: RawNode) {
  const tail = phrase.children.at(-1);
  if (tail?.label === 'PP' && leftmostWord(tail) === 'as far as' && tail.children[1]?.label === 'NP') return tail.children[1];
  if (tail?.label !== 'ADVP' || leftmostWord(tail) !== 'as') return;
  const standard = tail.children.at(-1);
  if (standard?.label === 'PP' && leftmostWord(standard) === 'as' && standard.children[1]?.label === 'NP') return standard.children[1];
}

function relativeAttachmentPenalty(left: RawNode, right: RawNode) {
  let head = left.children[contentHeadIndex(left)];
  while (head?.label === 'VP' && head === left.children.at(-1)) {
    left = head;
    head = left.children[contentHeadIndex(left)];
  }
  const standard = comparativeNominalTail(left);
  if (standard && selectsContentClause(left, right)) return 0;
  const object = standard ?? left.children.at(-1);
  if (object?.label !== 'NP' || !/^NN(?:S|P|PS)?$/u.test(rightmostPreterminal(object).label)) return 0;
  const verb = auxiliaryKey(headWord(left).label);
  if (takesRecipientClause(verb)) return 0;
  const marker = right.children[0]?.label;
  const predicate = right.children[1];
  const relative = marker === 'WHNP' || marker === 'WHPP'
    || marker === 'NP' && !beWords.has(verb) && predicate && isFiniteVerbPhrase(predicate) && extractionSite(predicate);
  // A lexical subject plus a clause can follow an addressee as well as a relative antecedent.
  return relative ? 0.8 : 0;
}

function hasPostpositiveAdjectiveComplement(node: RawNode): boolean {
  return node.children.some(part => part.label === 'PP' && part.children.length > 1
    || part.label === 'VP' && leftmostWord(node) === 'poised' && leftmostTag(part) === 'TO'
    || part.label === 'ADJP' && hasPostpositiveAdjectiveComplement(part));
}

// Transitive and intransitive verb frames are generated from one tag list.
const verbRules: Rule[] = verbTags.flatMap(tag => {
  return [
    { parent: 'VP', left: tag, right: 'NP', weight: 1.2, rightNotNominative: true },
    { parent: 'VP', left: tag, right: 'INF', weight: 1.2 },
    { parent: 'VP', left: tag, right: 'PP', weight: 0.9 },
    { parent: 'VP', left: tag, right: 'SBAR', weight: 0.7 },
    { parent: 'VP', left: tag, right: 'S', weight: 0.7 },
    { parent: 'VP', left: tag, right: 'QUOTE', weight: 0.7 },
    // A lexical verb rarely takes an adjective phrase ("*working very happy"); be does that.
    { parent: 'VP', left: tag, right: 'ADJP', weight: 1.0 },
    { parent: 'VP', left: tag, right: 'PRT', weight: 0.7 },
    { parent: 'VP', left: tag, right: 'PRTO', weight: 0.7 },
    { parent: 'VP', left: tag, right: 'ADVP', weight: 0.8 },
    { parent: 'VP', left: tag, right: 'WHADVP', weight: 1.3, leftWords: ['know', 'knows', 'knew', 'ask', 'asked', 'wonder', 'wondered', 'explain', 'remember'] },
  ];
});

const allRules = [...rules, ...verbRules];
const coordinationCost: Record<string, number> = { S: 0.45, VP: 0.6, NP: 0.9, ADJP: 0.6, ADVP: 1.8, PP: 0.6 };

function correlativePassivePredicate(chart: Map<string, Cell>[][], keys: string[], start: number, middle: number, end: number, candidate: RawNode) {
  const question = candidate.children[0];
  if (question?.label !== 'SQ' || keys.at(-1)?.includes('?')
    || !beWords.has(keys[middle + 1]) || !chart[middle + 2]?.[middle + 3]?.has('VBN')) return false;
  // Either can coordinate a copular predicate and a passive predicate under one subject.
  // A competing inversion here has mistaken the participial phrase for a subject and
  // added a second nominal before the VP. An actual polar alternative has its own subject.
  if (!question.children.some(part => part.label === 'VP') || question.children.filter(part => part.label === 'NP').length < 2
    || !keys.slice(start, middle).includes('either')) return false;
  const edge = /^[.!?]+$/u.test(keys[end - 1]) ? end - 1 : end;
  const predicate = chart[middle + 1][edge].get('VP')?.node;
  return Boolean(predicate && isFiniteVerbPhrase(predicate) && passiveParticiple(predicate));
}

const impersonalWeatherVerbs = new Set(['drizzle', 'hail', 'pour', 'rain', 'sleet', 'snow', 'thunder']);

function weatherProgressiveQuestion(question: RawNode, adjective: RawNode, predicate: RawNode | undefined) {
  if (!predicate || question.label !== 'SQ' || !question.children.some(part =>
    part.label === 'NP' && part.children.length === 1 && part.children[0].label === 'PRP' && leftmostWord(part) === 'it')) return false;
  const phrase = contentVerbPhrase(predicate);
  const head = phrase.children[contentHeadIndex(phrase)];
  const word = head?.label === 'VBG' && leftmostWord(head);
  return Boolean(word && word === auxiliaryKey(headWord(adjective).label)
    && fallbackLemmas(word, 'verb').some(lemma => impersonalWeatherVerbs.has(lemma)));
}

const unary: Unary[] = [
  { parent: 'NP', child: 'NN', weight: 1.0 }, { parent: 'NP', child: 'NNS', weight: 1.0 },
  { parent: 'NP', child: 'NNP', weight: 1.0 }, { parent: 'NP', child: 'NNPS', weight: 1.0 },
  { parent: 'NP', child: 'JJ', weight: 0.8, childWords: ['such'] },
  { parent: 'NP', child: 'PRP', weight: 1.0 }, { parent: 'NP', child: 'EX', weight: 0.8 },
  // A demonstrative is a determiner by tag but a pronoun when it stands alone.
  { parent: 'NP', child: 'DT', weight: 1.6, childWords: ['this', 'that', 'these', 'those'] },
  { parent: 'NP', child: 'DT', weight: 1.1, childWords: [...fusedDeterminerHeads] },
  { parent: 'NP', child: 'PDT', weight: 1.1, childWords: [...fusedDeterminerHeads] },
  { parent: 'NP', child: 'CD', weight: 0.5 },
  { parent: 'NP', child: 'NOM', weight: 1.0 },
  { parent: 'NOM', child: 'NN', weight: 1.0 }, { parent: 'NOM', child: 'NNS', weight: 1.0 },
  // "the rich": an adjective can head a nominal, but only when no noun reading fits.
  { parent: 'NOM', child: 'JJ', weight: 2.0 },
  { parent: 'NOM', child: 'NNP', weight: 1.0 }, { parent: 'NOM', child: 'NNPS', weight: 1.0 },
  pastVerbPhrase, { parent: 'VP', child: 'VBZ', weight: 0.35 },
  { parent: 'VP', child: 'VBP', weight: 0.35 }, { parent: 'VP', child: 'VB', weight: 0.35 },
  { parent: 'VP', child: 'VBG', weight: 0.4 }, { parent: 'VP', child: 'VBN', weight: 0.4 },
  // A modal can carry the whole predicate when what follows is understood: "than I need".
  { parent: 'VP', child: 'MD', weight: 1.4, strandable: true },
  { parent: 'ADJP', child: 'JJ', weight: 0.4 }, { parent: 'ADJP', child: 'JJR', weight: 0.6 },
  { parent: 'ADJP', child: 'JJS', weight: 0.6 }, { parent: 'ADJP', child: 'VBN', weight: 0.4 },
  { parent: 'ADJP', child: 'VBG', weight: 1.2 },
  { parent: 'ADVP', child: 'RB', weight: 0.4 }, { parent: 'ADVP', child: 'RBR', weight: 0.6 },
  { parent: 'ADVP', child: 'RBS', weight: 0.6 },
  { parent: 'WHNP', child: 'WP', weight: 0.9 }, { parent: 'WHNP', child: 'WDT', weight: 0.7 },
  { parent: 'WHADVP', child: 'WRB', weight: 0.9 },
  { parent: 'PRT', child: 'RP', weight: 0.4 },
  // A subjectless clause is the relative-clause reading; it must stay costlier than a real S.
  { parent: 'S', child: 'VP', weight: 1.6 },
  { parent: 'S', child: 'SQ', weight: 1.4 },
  { parent: 'S', child: 'NP', weight: 3.2 },
  // A stranded preposition has no object: "the bed was slept in", "who did she speak with".
  { parent: 'PP', child: 'IN', weight: 1.6, childWords: strandablePrepositions },
  // "who did what": the second wh-phrase is the object nominal.
  { parent: 'NP', child: 'WHNP', weight: 2.2 },
  // A fragment of a preposition phrase: "not until midnight".
  { parent: 'S', child: 'PP', weight: 1.4 },
  { parent: 'S', child: 'EXC', weight: 0.7 },
  { parent: 'S', child: 'CMP', weight: 0.8 },
  // A quantifier is a kind of one-word phrase: "most of the students", "more books".
  { parent: 'QP', child: 'JJS', weight: 0.4, childWords: quantifierWords },
  { parent: 'QP', child: 'JJR', weight: 0.4, childWords: quantifierWords },
  { parent: 'QP', child: 'JJ', weight: 0.45, childWords: quantifierWords },
  { parent: 'QP', child: 'RBR', weight: 0.4, childWords: quantifierWords },
  { parent: 'QP', child: 'RB', weight: 0.45, childWords: quantifierWords },
  { parent: 'QP', child: 'NN', weight: 1.0, childWords: quantifierWords },
  { parent: 'QP', child: 'DT', weight: 0.9, childWords: quantifierWords },
  { parent: 'QP', child: 'PDT', weight: 0.9, childWords: quantifierWords },
  { parent: 'QP', child: 'CD', weight: 1.2 },

  // A demonstrative or quantifier can stand alone as a nominal.
  { parent: 'NP', child: 'QP', weight: 2.2 },
  { parent: 'S', child: 'SBARQ', weight: 0.6 },
];

function combine(parent: string, rule: Rule, left: RawNode, right: RawNode): RawNode {
  if (parent === 'S' && rule.left === 'SEQ') return { label: 'S', children: [...left.children, right] };
  if (parent === 'VP' && rule.right === 'INF' && right.children[0]?.label !== 'IN') return { label: 'VP', children: [left, ...right.children] };
  if (parent === 'VP' && rule.right === 'PRTO') return { label: 'VP', children: [left, { label: 'PRT', children: [right.children[0]] }, right.children[1]] };
  if (rule.chain === 'right' && right.label === parent) return { label: parent, children: [left, ...right.children] };
  if (rule.chain === 'left' && left.label === parent) return { label: parent, children: [...left.children, right] };
  return { label: parent, children: [left, right] };
}

function possibleEquativeWell(words: string[], index: number) {
  if (index < 1 || /^[,;:.!?]+$/u.test(words[index - 1])) return false;
  if (!words.slice(0, index).some((token, offset) => !determinerWords.has(auxiliaryKey(words[offset - 1] ?? ''))
    && (attestedLexicalVerb(auxiliaryKey(token)) || Object.hasOwn(auxiliaries, auxiliaryKey(token))))) return false;
  const overtPronoun = /^(?:i|you|he|she|it|we|they)$/iu.test(words[index + 1] ?? '');
  for (let at = index + 2; at < words.length && !/^[,;:.!?]+$/u.test(words[at]); at++) {
    const key = auxiliaryKey(words[at]);
    if (/^VB[DPZ]$/u.test(auxiliaries[key] ?? '') || modalWords.has(key)) return true;
    if (!attestedLexicalVerb(key) || progressiveForm(key) || irregularParticiples.has(key) && !irregularPast.includes(key) && !sameFormVerbs.has(key)) continue;
    const readings = fallbackPos(key) ?? [];
    const noun = readings.find(([part]) => part === 'noun')?.[1] ?? 0;
    const verb = readings.find(([part]) => part === 'verb')?.[1] ?? 0;
    if (overtPronoun && at === index + 2 || verb > noun || determinerWords.has(auxiliaryKey(words[at + 1] ?? ''))) return true;
  }
  return false;
}

function equativeWellCount(node: RawNode): number {
  const hasStandard = node.label === 'VP' && node.children.some(part => part.label === 'ADVP' && part.children.length === 3
    && part.children[0].label === 'RB' && leftmostWord(part) === 'as' && leftmostWord(part.children[1]) === 'well'
    && part.children[2].label === 'SBAR' && leftmostWord(part.children[2]) === 'as');
  return Number(hasStandard) + node.children.reduce((total, child) => total + equativeWellCount(child), 0);
}

function parseEquativeTokenization(words: string[], pos?: PosLookup): RawNode {
  if (!words.some(word => /^as well as$/iu.test(word))) return parseSentenceWords(words, pos);
  let alternatives = 0;
  const separated = words.flatMap((word, index) => {
    if (!/^as well as$/iu.test(word) || !possibleEquativeWell(words, index)) return [word];
    alternatives++;
    return word.split(' ');
  });
  if (alternatives && separated.length <= maxWords) {
    try {
      const comparison = parseSentenceWords(separated, pos);
      // Only a fully parsed equative justifies separating the fixed expression.
      if (equativeWellCount(comparison) === alternatives) return comparison;
    } catch (error) {
      if (!(error instanceof Error) || error.message !== 'TREE_PARSE') throw error;
    }
  }
  return parseSentenceWords(words, pos);
}

function overtFinitePurpose(node: RawNode | undefined): boolean {
  const clause = clauseAfterFrontedAdjunct(node);
  if (independentPredicate(clause)) return true;
  if (clause?.label !== 'S') return false;
  const conjuncts = clause.children.filter(part => part.label === 'S');
  return conjuncts.length > 0 && clause.children.every(part => ['S', 'CC', ',', ':', '.'].includes(part.label))
    && conjuncts.every(overtFinitePurpose);
}

function purposeMarkerLicenses(root: RawNode) {
  const licenses: boolean[] = [];
  const inspect = (node: RawNode) => {
    for (const [index, child] of node.children.entries()) {
      const word = singleWord(child);
      if (word && soThatMarker.test(word)) {
        licenses.push(node.label === 'SBAR' && index === 0 && child.label === 'IN' && overtFinitePurpose(node.children[1]));
      } else inspect(child);
    }
  };
  inspect(root);
  return licenses;
}

function parseTokenization(words: string[], pos?: PosLookup): RawNode {
  const compounds = words.filter(word => soThatMarker.test(word)).length;
  if (!compounds) return parseEquativeTokenization(words, pos);
  let licenses: boolean[] | undefined;
  try {
    const root = parseEquativeTokenization(words, pos);
    licenses = purposeMarkerLicenses(root);
    if (licenses.length !== compounds) licenses = undefined;
    else if (licenses.every(Boolean)) return root;
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'TREE_PARSE') throw error;
  }
  // Adjacent "so" and demonstrative "that" can also introduce a coordinated clause.
  let marker = 0;
  const separated = words.flatMap(word => {
    if (!soThatMarker.test(word)) return [word];
    const licensed = licenses?.[marker];
    marker++;
    return licensed ? [word] : word.split(' ');
  });
  if (separated.length > maxWords) throw new Error('TREE_PARSE');
  return parseEquativeTokenization(separated, pos);
}

// Lexical and production costs establish a deterministic first derivation.
export function parseTaggedSentence(input: string, pos?: PosLookup, dependencyWords = false): RawNode {
  const words = tokenize(input.trim(), dependencyWords);
  try { return parseTokenization(words, pos); }
  catch (error) {
    if (!(error instanceof Error) || error.message !== 'TREE_PARSE') throw error;
    const alternate = tokenize(input.trim(), !dependencyWords);
    if (alternate.length === words.length || alternate.length > maxWords) throw error;
    return parseTokenization(alternate, pos);
  }
}

function parseSentenceWords(words: string[], pos?: PosLookup): RawNode {
  if (!words.length || words.length > maxWords) throw new Error('TREE_PARSE');
  // A quotation can span several source sentences. Preserve its unmatched exterior mark.
  const straight = words.filter(word => word === '"').length % 2;
  const left = words[0], right = words.at(-1);
  const imbalance = words.filter(word => word === '“').length - words.filter(word => word === '”').length;
  const opening = left === '“' && imbalance === 1 || left === '"' && straight && right !== '"';
  const closingQuote = right === '”' && imbalance === -1 || right === '"' && straight && left !== '"';
  const content = words.slice(opening ? 1 : 0, closingQuote ? -1 : undefined);
  if (!content.length) throw new Error('TREE_PARSE');
  const readings = new Map<string, ReturnType<PosLookup>>();
  const lookup: PosLookup = word => {
    if (!readings.has(word)) readings.set(word, pos?.(word) ?? fallbackPos(word));
    return readings.get(word);
  };
  const search = (read: PosLookup) => selectChartTree((prefers, intersects) => parseChart(content, read, prefers, intersects));
  // Extra dictionary readings can displace the only complete chart derivation.
  const winner = search(lookup) ?? (pos && search(fallbackPos));
  if (!winner) throw new Error('TREE_PARSE');
  const root = normalizeSentence(winner.node, content);
  if (opening) root.children.unshift({ label: '``', children: [{ label: left, children: [] }] });
  if (closingQuote) root.children.push({ label: "''", children: [{ label: right!, children: [] }] });
  return indexMovement(recoverClauseGrammar(root));
}

function parseChart(words: string[], pos: PosLookup, prefers?: CandidatePreference, intersects?: (start: number, end: number) => boolean): Cell | undefined {
  const durationTaking = words.map(word => isDurationTake(auxiliaryKey(word)));
  const pairs = new Map<number, number>();
  const stack: { word: string; index: number }[] = [];
  const closing: Record<string, string> = { '(': ')', '“': '”', '‘': '’', '"': '"' };
  words.forEach((word, index) => {
    if (stack.length && closing[stack.at(-1)!.word] === word) {
      pairs.set(stack.pop()!.index, index);
    } else if (Object.hasOwn(closing, word)) stack.push({ word, index });
    else if (word === ')' && index === 1 && /^\d+$/u.test(words[0])) return;
    else if (word === ')' || word === '”') throw new Error('TREE_PARSE');
  });
  const interrupted = stack.length === 1 && ['"', '“'].includes(stack[0].word) && /^[,:]$/u.test(words[stack[0].index - 1] ?? '')
    ? stack[0].index : undefined;
  if (stack.length && interrupted === undefined) throw new Error('TREE_PARSE');
  const delimiters = new Set([...pairs].flat());
  const closingDelimiters = new Set(pairs.values());
  const quotationSpans = [...pairs].filter(([open]) => words[open] !== '(');
  if (interrupted !== undefined) delimiters.add(interrupted);
  const keys = words.map(word => auxiliaryKey(word));
  const hasGenitive = keys.includes("'s");
  let previousTemporal = -1;
  const temporalAt = keys.map((word, index) => {
    const previous = previousTemporal;
    if (temporalMarkers.has(word)) previousTemporal = index;
    return previous;
  });
  const hasTo = keys.includes('to');
  const hasAs = keys.includes('as') || keys.includes('as far as');
  const hasAgo = keys.includes('ago');
  const hasThan = keys.includes('than');
  const hasRatioPreposition = keys.includes('in');
  const hasClock = keys.includes("o'clock");
  const hasModifiedTemporal = keys.some((word, index) => (word === 'before' || word === 'after')
    && temporalClauseModifiers.includes(keys[index - 1]));
  const hasParticipleCausative = keys.some(word => participleCausatives.test(word));
  const hasBareCausative = keys.some(word => permissiveForms.has(word));
  // Skip productions with missing lexical anchors. The ranked WHNP rule also builds finite relatives.
  const activeRules = allRules.filter(rule => (hasTo || rule.rightStarts?.length !== 1 || rule.rightStarts[0] !== 'TO'
    || rule.parent === 'SBAR' && rule.left === 'WHNP')
    && (hasAs || rule !== comparativeStandard && rule !== nominalComparativeStandard && rule !== temporalComparativeStandard)
    && (hasAgo || rule.rightWords?.length !== 1 || rule.rightWords[0] !== 'ago')
    && (hasThan || rule.rightHeadWords?.length !== 1 || rule.rightHeadWords[0] !== 'than')
    && (hasClock || rule !== prepositionClock && rule !== clockSubject)
    && (hasModifiedTemporal || rule !== modifiedTemporalClause && rule !== trailingModifiedTemporalClause)
    && (hasParticipleCausative || rule !== causativeParticiple) && (hasBareCausative || rule !== bareObjectComplement));
  const rulesForLeft = new WeakMap<Map<string, Cell>, Rule[]>();
  const categoryIds = new Map<string, number>();
  const spanIds = new WeakMap<ReadonlyMap<string, Cell>, number>();
  const rulesForPair = new Map<number, Rule[]>();
  const spanCount = words.length * (words.length + 1) / 2 + 1;
  const categoryId = (span: ReadonlyMap<string, Cell>) => {
    const known = spanIds.get(span);
    if (known !== undefined) return known;
    const key = [...span.keys()].sort().join(' ');
    let id = categoryIds.get(key);
    if (id === undefined) {
      id = categoryIds.size;
      categoryIds.set(key, id);
    }
    spanIds.set(span, id);
    return id;
  };
  const chart: Map<string, Cell>[][] = Array.from({ length: words.length }, () => Array.from({ length: words.length + 1 }, () => new Map<string, Cell>()));
  const put = (start: number, end: number, label: string, cell: Cell) => {
    const span = chart[start][end], prior = span.get(label);
    if (prior && !(prefers && (!intersects || intersects(start, end)) ? prefers(cell, prior) : cell.cost < prior.cost)) return false;
    span.set(label, cell);
    return true;
  };
  const putDate = (start: number, end: number) => {
    const span = words.slice(start, end);
    if (calendarDateHead(span) === undefined) return;
    const children = span.map(word => ({
      label: word === ',' ? ',' : /^\d+(?:st|nd|rd|th)$/iu.test(word) ? 'JJ' : /^\d/u.test(word) ? 'CD' : 'NNP',
      children: [{ label: word, children: [] }],
    }));
    for (const label of ['TMP', 'NP']) put(start, end, label, { cost: 0.2, node: { label: label === 'TMP' ? 'NP-TMP' : 'NP', children } });
  };
  const close = (start: number, end: number) => {
    let changed = false;
    for (const rule of unary) {
      const source = chart[start][end].get(rule.child);
      if (!source) continue;
      if (rule.childWords && !(source.node.children.length === 1 && rule.childWords.includes(source.node.children[0].label.toLocaleLowerCase('en')))) continue;
      if (rule.parent === 'WHNP' && rule.child === 'WDT' && subtypeNominals.has(auxiliaryKey(words[end] ?? ''))
        && /^of$/iu.test(words[end + 1] ?? '')) continue;
      // An auxiliary is a helper, not a one-word predicate: "did" alone never forms a VP, but
      // "to do" and "can do" are verb phrases.
      if (rule.parent === 'VP' && source.node.children.length === 1 && auxiliaryWords.test(auxiliaryKey(source.node.children[0].label))) {
        const before = start > 0 ? words[start - 1].toLocaleLowerCase('en') : '';
        const licensed = rule.strandable || /^(?:to|will|would|can|could|may|might|shall|should|must|not|n't)$/u.test(before)
          || end === words.length || /^[.!?]+$/u.test(words[end] ?? '') || words[end] === ',' || closingDelimiters.has(end)
          || words[end] === ':' && ['"', '“', '‘'].includes(words[end + 1]);
        if (!licensed) continue;
      }
      const cell = { cost: source.cost + rule.weight, node: { label: rule.parent, children: [source.node] } };
      if (put(start, end, rule.parent, cell)) changed = true;
    }
    return changed;
  };
  const hints = tagHints(words, pos);
  const nameParts = words.map(word => /^\p{Lu}[\p{Ll}’'-]+$|^[A-Z]\.$/u.test(word)
    && !closed.some(([, terms]) => terms.includes(word.toLowerCase())) && !Object.hasOwn(auxiliaries, word.toLowerCase()));

  words.forEach((word, index) => {
    if (delimiters.has(index)) return;
    const terminal = /^[.!?]+$/u.test(word);
    const dash = /^(?:—|–|--?|-{3,})$/u.test(word);
    const punctuation = terminal || dash || /^[,;:]$/u.test(word);
    const ranked = prefers && (!intersects || intersects(index, index + 1));
    if (ranked && index > 0 && /^(?:who|which|that)$/iu.test(words[index - 1]) && fallbackVerbReadings.has(word.toLowerCase())) {
      // Even verb stems ending in -ss can head a relative clause (e.g. “which cross rivers”).
      put(index, index + 1, 'VBP', { cost: 0.45, node: { label: 'VBP', children: [{ label: word, children: [] }] } });
    }
    if (ranked && index > 0 && word.toLowerCase() === 'that' && chart[index - 1][index].has('NOM')
      && fallbackVerbReadings.has(words[index + 1]?.toLowerCase())) {
      put(index, index + 1, 'WDT', { cost: 0.2, node: { label: 'WDT', children: [{ label: word, children: [] }] } });
    }
    if (ranked && word.toLowerCase() === 'to' && index > 0 && selectsInfinitive(words[index - 1].toLowerCase())
      && fallbackVerbReadings.has(words[index + 1]?.toLowerCase())) {
      put(index, index + 1, 'TO', { cost: 0.1, node: { label: 'TO', children: [{ label: word, children: [] }] } });
    }
    if (!punctuation) for (const choice of tagCandidates(word, index, words[index + 1], hints[index + 1], words[index - 1], hints[index - 1], words[index - 2], words[index + 2], pos)) put(index, index + 1, choice.tag, { cost: choice.cost, node: { label: choice.tag, children: [{ label: word, children: [] }] } });
    else {
      const tag = terminal ? '.' : word === ';' || dash ? ':' : word;
      put(index, index + 1, tag, { cost: 0.05, node: { label: tag, children: [{ label: word, children: [] }] } });
    }
    putDate(index, index + 1);
    while (close(index, index + 1)) { /* unary closure */ }
  });

  for (let length = 2; length <= words.length; length++) for (let start = 0; start + length <= words.length; start++) {
    const end = start + length;
    const ranked = prefers && (!intersects || intersects(start, end));
    if (length <= 4) putDate(start, end);
    if (length === 3 && keys[start] === 'the' && timeNouns.has(keys[start + 1])
      && /^(?:before|after)$/u.test(keys[end - 1]) && (end === words.length || /^[.,;:!?]+$/u.test(words[end]))) {
      const day = chart[start][end - 1].get('NP'), offset = chart[end - 1][end].get('ADVP');
      if (day && offset) {
        const children = [day.node, offset.node];
        const selected = /^(?:remember|recall|describe|enjoy|prefer)$/u;
        const prior = keys[start - 1];
        const object = prior && [prior, ...fallbackLemmas(prior, 'verb')].some(lemma => selected.test(lemma));
        put(start, end, 'NP', { cost: day.cost + offset.cost, node: { label: 'NP', children } });
        if (!object) put(start, end, 'TMP', { cost: day.cost + offset.cost, node: { label: 'NP-TMP', children } });
      }
    }
    if (length >= 2 && length <= 4 && nameParts.slice(start, end).every(Boolean)
      && !pos(words[start])?.some(([part]) => part === 'verb' || part === 'adjective')) {
      const children = words.slice(start, end).map(word => ({ label: 'NNP', children: [{ label: word, children: [] }] }));
      put(start, end, 'NP', { cost: 0.35, node: { label: 'NP', children } });
    }
    const partialQuote = start === interrupted && end === words.length;
    if (length >= 5 && /^(?:that|if|whether)$/iu.test(words[start]) && approximators.includes(auxiliaryKey(words[start + 1]))) {
      const marker = chart[start][start + 1].get('IN');
      if (marker) for (let split = start + 3; split < end; split++) {
        const subject = chart[start + 1][split].get('NP'), predicate = chart[split][end].get('VP');
        if (subject?.node.children[0]?.label !== 'QP' || !predicate || !isFiniteVerbPhrase(predicate.node)) continue;
        put(start, end, 'SBAR', { cost: marker.cost + subject.cost + predicate.cost + 1.15, node: {
          label: 'SBAR', children: [marker.node, { label: 'S', children: [subject.node, predicate.node] }],
        } });
      }
    }
    if (start > 0 && /^(?:that|who|which)$/iu.test(words[start])) {
      const that = /^that$/iu.test(words[start]);
      const tag = hints[start - 1] ?? '';
      const host = auxiliaryKey(words[start - 1]);
      const relativeHost = /^NN/u.test(tag) || !that && words[start - 1] === ',';
      const contentHost = that && (propositionalNoun.test(host) || /^VB/u.test(tag) && selectsFiniteClause(host));
      const marker = that ? chart[start][start + 1].get('DT') : chart[start][start + 1].get('WHNP');
      if (marker) for (let split = start + 3; split < end; split++) {
        const modifier = chart[start + 1][split].get('PP');
        const object = modifier?.node.children[1];
        if (!modifier || object?.label !== 'NP') continue;
        if (object.children.length === 1 && ['PDT', 'PRP'].includes(object.children[0].label)
          && chart[split][split + 1].has('NOM')) continue;
        const clause = relativeHost ? chart[split][end].get('VP') : undefined;
        if (clause && isFiniteVerbPhrase(clause.node)) put(start, end, 'SBAR', { cost: marker.cost + modifier.cost + clause.cost + 0.25, node: {
          label: 'SBAR', children: [
            that ? { label: 'WHNP', children: [{ ...marker.node, label: 'WDT' }] } : marker.node,
            { label: 'S', children: [modifier.node, clause.node] },
          ],
        } });
        const content = contentHost ? chart[split][end].get('S') : undefined;
        if (content && independentPredicate(content.node)) put(start, end, 'SBAR', { cost: marker.cost + modifier.cost + content.cost + 0.25, node: {
          label: 'SBAR', children: [
            { ...marker.node, label: 'IN' }, { label: 'S', children: [modifier.node, ...content.node.children] },
          ],
        } });
      }
    }
    if (length === 2 && words[start].toLowerCase() === 'a' && words[end - 1].toLowerCase() === 'lot') {
      const quantity = chart[start][end - 1].get('DT'), noun = chart[end - 1][end].get('NN');
      if (quantity && noun) put(start, end, 'ADVP', { cost: ['PRP', 'NN', 'NNS', 'NNP'].includes(hints[start - 1] ?? '') ? 1.0 : 3.0, node: { label: 'ADVP', children: [quantity.node, noun.node] } });
    }
    if (pairs.get(start) === end - 1 || partialQuote) {
      const quotedEnd = partialQuote ? end : end - 1;
      const omitted = words[start] !== '(' && words[start + 1] === '...' && start + 2 < quotedEnd;
      const interior = chart[start + 1][quotedEnd];
      const excerpt = omitted ? chart[start + 2][quotedEnd].get('S') : undefined;
      const stop = words[start] !== '(' && chart[quotedEnd - 1][quotedEnd].get('.');
      const question = stop && words[quotedEnd - 1].includes('?') && chart[start + 1][quotedEnd - 1].get('SBARQ');
      const bodyEnd = quotedEnd - Number(Boolean(stop));
      const body = chart[start + 1][bodyEnd];
      const fragment = words[start] !== '(' && bodyEnd === start + 2
        && bareQuotedResponse(body, words[start + 1], Boolean(stop && words[quotedEnd - 1].includes('!')));
      const command = words[start] !== '(' && !words[quotedEnd - 1].includes('?') && quotedCommand(body);
      let readings = stop && question ? new Map(interior).set('S', {
        cost: question.cost + stop.cost, node: { label: 'S', children: [question.node, stop.node] },
      }) : fragment ? new Map(interior).set('S', {
        cost: fragment.cost + (stop ? stop.cost : 0), node: { label: 'S', children: [
          { label: 'FRAG', children: [fragment.node] }, ...(stop ? [stop.node] : []),
        ] },
      }) : command ? new Map(interior).set('S', {
        cost: command.cost + (stop ? stop.cost : 0),
        node: { label: 'S', children: [...command.node.children, ...(stop ? [stop.node] : [])] },
      }) : excerpt && !interior.has('S') ? new Map(interior).set('S', {
        cost: excerpt.cost, node: { label: 'S', children: [chart[start + 1][start + 2].get('.')!.node, ...excerpt.node.children] },
      }) : interior;
      if (words[start] !== '(' && !partialQuote && !omitted) {
        // In an interrupted quotation the words on either side can still form one nominal.
        const omittedAt = words.indexOf('...', start + 2);
        if (omittedAt >= 0 && omittedAt + 1 < bodyEnd && /^(?:who|whom|whose|which|that)$/iu.test(words[omittedAt + 1])) {
          const nominal = chart[start + 1][omittedAt].get('NP');
          const relative = chart[omittedAt + 1][bodyEnd].get('SBAR');
          if (nominal && relative && relative.node.children[0]?.label.startsWith('WH')) {
            const ellipsis = chart[omittedAt][omittedAt + 1].get('.')!;
            readings = new Map(readings).set('NP', { cost: nominal.cost + ellipsis.cost + relative.cost + 0.25,
              node: { label: 'NP', children: [nominal.node, ellipsis.node, relative.node, ...(stop ? [stop.node] : [])] } });
          }
        }
      }
      for (const [label, cell] of readings) {
        if (label === '.' && words[start] === '(' && words[start + 1] === '?' && length === 3) {
          put(start, end, 'PRN', { cost: 0.4, node: { label: 'PRN', children: [
            { label: '-LRB-', children: [{ label: '(', children: [] }] }, cell.node, { label: '-RRB-', children: [{ label: ')', children: [] }] },
          ] } });
        }
        if (!['S', 'NP', 'VP', 'ADJP', 'ADVP', 'PP', 'NOM'].includes(label) || (words[start] === '(' && label === 'NOM')) continue;
        const parenthesis = words[start] === '(';
        const children = [
          { label: parenthesis ? '-LRB-' : '``', children: [{ label: words[start], children: [] }] },
          cell.node,
          ...(partialQuote ? [] : [{ label: parenthesis ? '-RRB-' : "''", children: [{ label: words[end - 1], children: [] }] }]),
        ];
        const wrapped = { cost: cell.cost + 0.1, node: { label, children } };
        if (!parenthesis || label === 'S') put(start, end, label, wrapped);
        put(start, end, parenthesis ? 'PRN' : label === 'S' ? 'QUOTE' : label, { ...wrapped, node: { label: parenthesis ? 'PRN' : label === 'S' ? 'QUOTE' : label, children } });
      }
    }
    const boundary = words[start];
    const followsTemporalMarker = temporalMarkers.has(keys[start - 1]);
    const followsComparativeMarker = keys[start - 1] === 'as' || keys[start - 1] === 'than';
    if (length >= 3 && [',', '—', '--', '–'].includes(boundary) && words[end - 1] === boundary) {
      const inside = chart[start + 1][end - 1];
      const asClause = inside.get('SBAR');
      const aside = commaReducedAsClause(chart, words, pos, start + 1, end - 1)
        ?? (asAsideBody(asClause?.node) ? asClause : undefined)
        ?? inside.get('ADVP') ?? inside.get('PP') ?? (boundary !== ',' ? inside.get('S') : undefined);
      const mark = boundary === ',' ? ',' : ':';
      if (aside) put(start, end, 'PRN', { cost: aside.cost + 0.4, node: {
        label: 'PRN', children: [chart[start][start + 1].get(mark)!.node, aside.node, chart[end - 1][end].get(mark)!.node],
      } });
    }
    for (let split = start + 1; split < end; split++) {
      const leftSpan = chart[start][split], rightSpan = chart[split][end];
      if (!leftSpan.size || !rightSpan.size) continue;
      // Shorter spans have completed closure. Reuse category compatibility, preserving rule order.
      const pair = categoryId(leftSpan) * spanCount + categoryId(rightSpan);
      let applicable = rulesForPair.get(pair);
      if (!applicable) {
        let leftRules = rulesForLeft.get(leftSpan);
        if (!leftRules) {
          leftRules = activeRules.filter(rule => leftSpan.has(rule.left));
          rulesForLeft.set(leftSpan, leftRules);
        }
        applicable = leftRules;
        if (rulesForPair.size < 4096) {
          // A structurally licensed infinitive can also start from an ambiguous to-PP.
          applicable = leftRules.filter(rule => rightSpan.has(rule.right)
            || rightSpan.has('PP') && (rule === infinitiveAfterModifierRule || rule.parent === 'VP' && rule.left === 'VP'
              && rule.rightStarts?.[0] === 'TO' && rule.leftHas?.includes('ADJP')));
          rulesForPair.set(pair, applicable);
        }
      }
      for (const rule of applicable) {
        let left = leftSpan.get(rule.left);
        if (!left) continue;
        let right = rightSpan.get(rule.right);
        if (rule === infinitiveAfterModifierRule) {
          const role = infinitiveAfterModifier(left.node);
          if (!role) continue;
          if (!right && role === 'xcomp') {
            const alternate = rightSpan.get('PP');
            const node = bareInfinitiveFromPreposition(alternate?.node);
            if (node && alternate) right = { node, cost: alternate.cost - 0.5 };
          }
        }
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.rightStarts?.[0] === 'TO' && rule.leftHas?.includes('ADJP')) {
          const adjective = left.node.children.find(part => part.label === 'ADJP');
          if (!adjective || !beWords.has(auxiliaryKey(headWord(left.node).label)) || !/^it$/iu.test(words[start - 1] ?? '')
            || !selectsEvaluativeOf(auxiliaryKey(headWord(adjective).label))
            || !adjective.children.some(part => part.label === 'PP' && leftmostWord(part) === 'of' && part.children[1]?.label === 'NP')) continue;
          if (!right) {
            const alternate = rightSpan.get('PP');
            const node = bareInfinitiveFromPreposition(alternate?.node);
            if (node && alternate) right = { node, cost: alternate.cost - 0.5 };
          }
        }
        if (!right) continue;
        if (hasAs) {
          // A paired degree marker introduces an adverbial comparison, independent of concessive as.
          if (rule.parent === 'SBAR' && rule.left === 'ADVP' && rule.right === 'SBAR'
            && keys[start] === 'as' && keys[split] === 'as' && leftmostTag(left.node) === 'RB') continue;
          if ((rule.parent === 'SBAR' || rule.parent === 'PP') && rule.left === 'IN' && rule.right === 'S'
            && keys[start] === 'as' && keys[start + 2] === 'as'
            && chart[start][start + 2].get('ADVP')?.node.children[0]?.label === 'RB') continue;
          if (rule === comparativeStandard) {
            const body = finiteComparativeBody(right.node.children[1]);
            if (!body) continue;
            if (body !== right.node.children[1]) right = { ...right, node: { ...right.node, children: [right.node.children[0], body] } };
          }
          if (rule === nominalComparativeStandard && right.node.children[1]?.label !== 'NP') continue;
          if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'WHNP' && keys[split] === 'which'
            && comparativeNominalTail(left.node)) {
            const relative = rightSpan.get('SBAR')?.node;
            if (relative?.children[0]?.label === 'WHNP' && relative.children[0].children.length === 1
              && relative.children[1]?.label === 'S' && relative.children[1].children.some(isFiniteVerbPhrase)
              && !selectsContentClause(left.node, relative)) continue;
          }
        }
        if (hasGenitive && rule.parent === 'NP' && rule.left === 'NP') {
          // A dated genitive can begin a new object without extending the preceding nominal.
          if (rule.right === 'POS' && keys[split] === "'s" && opensDatedObject(chart, keys, start, split)) continue;
          // The overt noun remains the head when the genitive follows a date.
          if (rule.right === 'ADJP' && keys[split - 1] === "'s" && datedPossessor(left.node)) {
            const nominal = rightSpan.get('NOM')?.node;
            if (nominal && /^NNP?S?$/u.test(nominalHeadTag(nominal))
              && pos(auxiliaryKey(headWord(nominal).label))?.some(([part]) => part === 'noun')) continue;
          }
        }
        if (rule === subjectVerbRule) {
          if (start === 0 && hasModifiedTemporal && temporalClauseInsideFalseSubject(left.node, right.node, chart[0], split)) continue;
          if (right.node.children[1]?.label === 'ADJP') {
            const compound = compoundPastClause(chart, keys, hints, start, split, end, right.node);
            if (compound) put(start, end, 'S', compound);
          }
        }
        // The denominator can end a fused numeral subject: "three in ten prefer ...".
        if (hasRatioPreposition && rule === subjectVerbRule && split === start + 3 && keys[start + 1] === 'in'
          && left.node.children[0]?.label === 'CD' && left.node.children[1]?.label === 'PP' && chart[start + 2][split].has('CD')) {
          const head = headIndex(right.node);
          if (right.node.children[head]?.label === 'VB') {
            const at = split + right.node.children.slice(0, head).reduce((size, part) => size + terminalCount(part), 0);
            const finite = chart[at][at + 1].get('VBP');
            if (finite) {
              const children = [...right.node.children];
              children[head] = finite.node;
              right = { cost: right.cost - 2.2, node: { ...right.node, children } };
            }
          }
        }
        if ((followsComparativeMarker || followsTemporalMarker) && (rule.parent === 'S' || rule.parent === 'SQ')
          && rule.left === 'NP' && rule.right === 'VP') {
          const tag = leftmostTag(right.node);
          if (followsComparativeMarker && (tag === 'TO' || keys[split - 1] === 'to' && endsInStrandedNominalPreposition(left.node))) continue;
          let adjustment = 0;
          if (keys[start - 1] === 'as' && /^(?:a|an)$/u.test(keys[start])) {
            // Keep an indefinite adjective–noun sequence intact when a rival has a bare predicate.
            if (split === start + 2 && /^(?:VB|VBP)$/u.test(tag) && chart[start + 1][split].has('JJ')
              && pos(keys[split])?.some(([part]) => part === 'noun')) continue;
            adjustment = relativeAsPredicateCost(left.node, right.node, keys, temporalAt[split], split, end, chart);
          } else if (followsTemporalMarker) adjustment = temporalPredicateCost(left.node, tag, keys, split, end, chart);
          if (adjustment === Infinity) continue;
          if (adjustment) right = { ...right, cost: right.cost + adjustment };
        }
        if ((hasClock || hasModifiedTemporal) && clockAndTemporalRules.has(rule)) {
          const licensed = temporalRuleLeft(rule, left, right);
          if (!licensed) continue;
          left = licensed;
        }
        if (hasClock && rule.parent === 'PP' && rule.left === 'IN' && rule.right === 'PP'
          && rightSpan.get('ADVP')?.node.children[0]?.label === 'QP' && clockPrepositions.includes(leftmostWord(left.node))
          && approximators.includes(leftmostWord(right.node)) && rightmostWord(right.node) === "o'clock") continue;
        if (rule.parent === 'S' && rule.left === 'PP' && ['S', 'SQ'].includes(rule.right) && numericApproximation(left.node)) {
          const first = right.node.children[0];
          if (rule.right === 'SQ' && !right.node.children.some(part => part.label === 'NP')
            || first && (isFiniteVerbPhrase(first) || first.label === 'NP' && /^(?:NN|NNS)$/u.test(leftmostTag(first)))) continue;
        }
        if (rule.parent === 'S' && rule.left === 'ADVP' && rule.right === 'S' && approximators.includes(leftmostWord(left.node))
          && right.node.children[0]?.label === 'NP' && leftmostTag(right.node.children[0]) === 'CD') continue;
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'PP'
          && isThatDemonstrative(left.node) && numericApproximation(right.node)) continue;
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'SBAR'
          && isThatDemonstrative(left.node) && right.node.children[0]?.label === 'NP') continue;
        if (rule.parent === 'NP' && rule.left === 'DT' && rule.right === 'NOM' && leftmostWord(left.node) === 'that'
          && right.node.children[0]?.label === 'QP' && nominalHeadTag(right.node) === 'NNS') continue;
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'SBAR'
          && isThatDemonstrative(left.node.children.at(-1)) && right.node.children[0]?.label === 'NP'
          && right.node.children.some(isFiniteVerbPhrase)) continue;
        // A contracted day predicate cannot be an inverted operator in front of the following nominal.
        if (hasGenitive && rule.parent === 'SQ' && rule.left === 'VBZ' && keys[start] === "'s" && deicticDays.has(keys[start - 1])) continue;
        if (rule.parent === 'SQ' && beWords.has(leftmostWord(left.node))) {
          const predicate = right.node.label === 'VP' ? right.node : right.node.label === 'SQ' ? verbPhraseOf(right.node) : undefined;
          if (predicate && leftmostTag(predicate) === 'VB') continue;
          // Weather it selects the progressive when the complete predicate has that reading.
          if (rule.right === 'ADJP' && weatherProgressiveQuestion(left.node, right.node, rightSpan.get('VP')?.node)) continue;
          if (rule.right === 'NP' && left.node.label === 'SQ' && left.node.children.filter(part => part.label === 'NP').length > 1
            && left.node.children.some(part => part.label === 'NP' && part.children[0]?.label === 'EX')) continue;
        }
        // The completed right span can prove an aside that was too long for the nominal's span.
        if (rule.parent === 'S' && rule.left === 'NP' && rule.right === 'VP' && words[split] === ','
          && commaDelimitedAdjunct(right.node.children[0]) && isFiniteVerbPhrase(right.node)) {
          left = nominalRelativeWithBareObject(chart, words, pos, start, split, true) ?? left;
        }
        if (rule.parent === 'PP' && rule.left === 'IN' && (keys[start] === 'so that' || singleWord(left.node)?.toLowerCase() === 'that')) continue;
        if ((rule.left === 'CC' && leftmostWord(left.node) === 'so' || rule.right === 'CC' && leftmostWord(right.node) === 'so')
          && !['S', 'SBAR', 'ADJX'].includes(rule.parent)) continue;
        if (rule.parent === 'SBAR' && ['IN', 'WHADVP', 'WHADJP'].includes(rule.left) && rule.right === 'S'
          && right.node.children.every(child => ['NP', '.', ',', ':'].includes(child.label))) continue;
        if (rule.parent === 'SBAR' && rule.rightHeadWords?.[0] === 'or'
          && !(/^not$/iu.test(words[split + 1] ?? '') && finiteClause(right.node))) continue;
        if (rule.parent === 'S' && rule.left === 'SBAR' && rule.right === 'VP'
          && left.node.children[0]?.label === 'IN' && /^been$/iu.test(words[split - 1])
          && /^(?:have|has|had)$/iu.test(words[split - 2] ?? '') && chart[split][split + 1].has('VBN')) continue;
        if (rule.parent === 'SBAR' && rule.left === 'IN' && rule.right === 'S' && leftmostWord(left.node) === 'as'
          && right.node.children.length === 1 && right.node.children[0].label === 'VP' && leftmostTag(right.node) === 'VB') continue;
        // Reuse dictionary clause frames rather than allowing every verb to absorb a sentence.
        if (rule.parent === 'VP' && verbTags.some(tag => tag === rule.left) && rule.right === 'S') {
          const word = leftmostWord(left.node);
          // The unmarked content frame does not apply to the cutting sense.
          if (/^cut(?:s|ting)?$/u.test(word) || !selectsFiniteClause(word) || !finiteClause(right.node)) continue;
        }
        if (rule.parent === 'VP' && rule.right === 'VP' && /^VB/u.test(rule.left)
          && haveWords.has(leftmostWord(left.node))) {
          const target = right.node.children[headIndex(right.node)];
          const word = target && leftmostWord(target);
          // Perfect have selects a participle. A causal have needs an overt object before a bare verb.
          if (target?.label === 'VB' && word && !irregularParticiples.has(word) && !sameFormVerbs.has(word) && !participle.test(word)) continue;
        }
        if (quotationSpans.length && rule.parent === 'VP' && rule.right === 'ADJP' && haveWords.has(leftmostWord(left.node))) {
          const report = reportingPredicate(rightSpan.get('VP')?.node)?.verb;
          if (report?.label === 'VBN' && leftmostWord(report) === rightmostWord(right.node)) continue;
        }
        if (rule.parent === 'ADJP' && rule.leftHas?.includes('CC') && (left.node.children[0]?.label === 'CC' || left.node.children.at(-1)?.label === 'CC')) continue;
        if (rule.parent === 'NP' && rule.rightHeadWords?.includes('of') && !right.node.children.some(child => child.label === 'NP')) continue;
        if (rule.parent === 'VP' && rule.right === 'INF') {
          const word = leftmostWord(left.node);
          const marked = leftmostTag(right.node) === 'IN';
          const selected = marked
            ? [word, ...fallbackLemmas(word, 'verb')].some(lemma => /^(?:arrange|hope|long|provide|wait|wish)$/u.test(lemma))
            : objectInfinitive(word, right.node);
          if (!selected) continue;
          if (!marked) {
            const adjustment = objectPredicateAdjustment(word, right.node, keys[end], pos);
            if (adjustment) right = { ...right, cost: right.cost + adjustment };
          }
        }
        if (rule.parent === 'ADJP' && rule.right === 'INF' && !selectsAdjectivalForClause(auxiliaryKey(headWord(left.node).label))) continue;
        if (rule.parent === 'QP' && rule.left === 'NP' && rightmostWord(left.node) !== 'times') continue;
        if (rule.parent === 'S' && rule.left === 'PP' && rule.right === 'S'
          && /^(?:more|less|fewer)$/iu.test(words[split]) && rightmostWord(left.node) === 'times') continue;
        // A selected object infinitive is part of the VP, including in a bare coordinated VP.
        if (rule.parent === 'S' && rule.left === 'VB' && rule.right === 'SBAR'
          && objectInfinitive(leftmostWord(left.node), right.node)) continue;
        // A bare participle after a noun is a postmodifier, not a new prenominal adjective.
        if (rule.parent === 'NOM' && ['NN', 'NNS'].includes(rule.left) && leftmostTag(right.node) === 'VBN') continue;
        // Conditional inversion retains an overt subject: "had she left", not "were sitting".
        if (rule.parent === 'SBAR' && rule.left === 'VBD' && rule.right === 'S'
          && (right.node.children[0]?.label !== 'NP' || irregularParticiples.has(leftmostWord(right.node)) && leftmostTag(right.node) === 'NN')) continue;
        if (rule.parent === 'SBAR' && rule.left === 'VBD' && rule.right === 'S' && leftmostWord(left.node) === 'had') {
          const predicate = right.node.children.find(part => part.label === 'VP');
          if (predicate?.children[headIndex(predicate)]?.label === 'VBG') continue;
        }
        // A second object needs a first one, and an auxiliary never takes two.
        if (rule.needsObject && (left.node.children.filter(child => child.label === 'NP').length !== 1 || left.node.children.some(child => child.label === 'SBAR') || auxiliaryWords.test(auxiliaryKey(singleWord(left.node.children[0]) ?? '')))) continue;
        // Complementizer clauses only form around words that actually introduce a clause.
        if (rule.leftWords && !rule.leftWords.includes(leftmostWord(left.node))) continue;
        if (rule.rightWords && !rule.rightWords.includes(rightmostWord(right.node))) continue;
        if (rule.headWords && !rule.headWords.includes(leftmostWord(left.node))) continue;
        if (rule.rightHeadWords && !rule.rightHeadWords.includes(leftmostWord(right.node))) continue;
        if (hasAgo && rule.parent === 'ADVP') {
          if (rule.left === 'NP' && rule.rightWords?.includes('ago') && !elapsedMeasure(left.node)) continue;
          if (rule.left === 'RB' && rule.right === 'ADVP' && leftmostWord(left.node) === 'as'
            && right.node.children[0]?.label === 'NP' && rightmostWord(right.node) === 'ago') continue;
          if (rule.left === 'ADVP' && rule.rightWords?.includes('ago') && left.node.children.at(-1)?.label !== 'PP') continue;
        }
        if (hasAs && rule === temporalComparativeStandard
          && (!/^(?:early|late)$/u.test(rightmostWord(left.node)) || !right.node.children[1] || !elapsedMeasure(right.node.children[1]))) continue;
        if (hasThan && rule.parent === 'ADJP' && rule.left === 'ADJP' && rule.right === 'SBAR' && rule.rightHeadWords?.[0] === 'than') {
          let adjective = left.node;
          while (adjective.label === 'ADJP' && adjective.children.length) adjective = adjective.children[headIndex(adjective)];
          if (adjective.label !== 'JJR') continue;
        }
        if (rule.leftStarts && !rule.leftStarts.includes(leftmostTag(left.node))) continue;
        if (rule.leftNoStart && rule.leftNoStart.includes(leftmostTag(left.node))) continue;
        if (rule.leftHas && !left.node.children.some(child => rule.leftHas!.includes(child.label))) continue;
        // A subject-auxiliary clause that already has a predicate takes no second one.
        if (rule.leftLacks && left.node.children.some(child => rule.leftLacks!.includes(child.label))) continue;
        if (rule === adjectiveObjectComplement) {
          const object = left.node.children.find(child => child.label === 'NP');
          if (!object) continue;
          if (!(object.children.length === 1 && object.children[0].label === 'PRP')) {
            const verb = contentVerbWord(left.node);
            if (object !== left.node.children.at(-1) || indefinitePronoun.test(headWord(object).label)
              || ![verb, ...fallbackLemmas(verb, 'verb')].some(lemma => adjectiveObjectVerbs.has(lemma))) continue;
          }
        }
        // A wh-determiner takes a nominal, never a separate subject or a second determiner.
        if (rule.parent === 'WHNP' && ['WDT', 'WP$'].includes(rule.left) && rule.right === 'NP') {
          if (right.node.children.length === 1 && right.node.children[0].label === 'PRP') continue;
          if (/^(?:which|whichever|whose)$/u.test(leftmostWord(left.node))
            && ['DT', 'PDT', 'PRP$'].includes(leftmostTag(right.node))) continue;
        }
        // A nominative pronoun is a subject, so it can never be the object of a transitive verb.
        let nominativePenalty = 0;
        if (rule.rightNotNominative) {
          const word = singleWord(right.node.children.length === 1 && right.node.children[0].label === 'PRP' ? right.node.children[0] : undefined);
          if (word !== undefined && ['i', 'he', 'she', 'we', 'they'].includes(word.toLocaleLowerCase('en'))) {
            if (!rule.needsObject) continue;
            // Keep a noisy-input fallback while preferring a new clause with this subject.
            nominativePenalty = 2;
          }
        }
        // A relative clause ends at its verb phrase; a following ", main clause" is not part of it.
        if (rule.rightNoFronted && isFrontedClause(right.node)) continue;
        if (ranked && rule.parent === 'SBAR' && rule.left === 'WHNP' && rule.right === 'VP' && isFiniteVerbPhrase(right.node)
          && left.node.children.length === 1 && /^(?:who|which|that)$/u.test(leftmostWord(left.node))) {
          put(start, end, 'SBAR', { cost: left.cost + right.cost + rule.weight, node: {
            label: 'SBAR', children: [left.node, { label: 'S', children: [right.node] }],
          } });
        }
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'VP' && rule.rightStarts?.includes('VBN')
          && start > 0 && chart[start - 1][start].has('IN') && right.node.children[0]?.label === 'VBD') {
          const name = right.node.children[1];
          const participle = chart[split][split + 1].get('VBN'), finite = chart[split][split + 1].get('VBD');
          const verb = leftmostWord(right.node);
          if (participle && finite && name?.label === 'NP' && /^(?:NNPS?|NNP)$/u.test(nominalHeadTag(name))
            && [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => namingVerbs.has(lemma))) {
            // An overt name can be predicated of the antecedent inside a passive reduced relative.
            right = { cost: right.cost + participle.cost - finite.cost, node: { label: 'VP', children: [participle.node, ...right.node.children.slice(1)] } };
          }
        }
        if (rule === causativeParticiple) {
          const verb = left.node.children[headIndex(left.node)];
          if (left.node.children.at(-1)?.label !== 'NP' || !verb || !/^VB/u.test(verb.label)
            || !participleCausatives.test(leftmostWord(verb))
            || right.node.children.some(part => part.label === 'NP')) continue;
          const tag = right.node.children[0]?.label;
          if (tag === 'VBD') {
            // A participle selected by causative have/get may share its spelling with a past form.
            const participle = chart[split][split + 1].get('VBN'), finite = chart[split][split + 1].get('VBD');
            if (!participle || !finite) continue;
            right = { cost: right.cost + participle.cost - finite.cost, node: { label: 'VP', children: [participle.node, ...right.node.children.slice(1)] } };
          }
        }
        if (rule === bareObjectComplement) {
          const governor = left.node.children[headIndex(left.node)];
          if (left.node.children.at(-1)?.label !== 'NP' || !governor || !/^VB/u.test(governor.label)
            || !permissiveForms.has(leftmostWord(governor))) continue;
          const first = right.node.children[0];
          const word = first && leftmostWord(first);
          // Recover bare have/do and same-form verbs from an otherwise tensed chart analysis.
          if (word && (first.label === 'VBP' && (word === 'have' || word === 'do')
            || first.label === 'VBD' && sameFormVerbs.has(word))) {
            right = { ...right, node: { label: 'VP', children: [{ ...first, label: 'VB' }, ...right.node.children.slice(1)] } };
          } else if (first?.label !== 'VB' || right.node.children.length < 2) continue;
        }
        if (rule.rightStarts) {
          const tag = leftmostTag(right.node);
          if (!rule.rightStarts.includes(tag)) continue;
          // An adverb before the finite verb can also follow a relative subject gap.
          if (rule === markedFiniteClause && tag === 'RB' && !independentPredicate(clauseAfterFrontedAdjunct(right.node))) continue;
        }
        if (rule === objectAfterCalendarAdjunct) {
          const [verb, adjunct] = left.node.children;
          const date = adjunct?.children[1];
          if (left.node.children.length !== 2 || !/^VB/u.test(verb?.label ?? '') || adjunct?.label !== 'PP'
            || !/^(?:on|after|before)$/u.test(leftmostWord(adjunct)) || date?.label !== 'NP' || date.children.length !== 1
            || !/^(?:mon|tues|wednes|thurs|fri|satur|sun)day$/u.test(leftmostWord(date))) continue;
          const word = leftmostWord(verb);
          if (![word, ...fallbackLemmas(word, 'verb')].some(lemma => plainObjectVerbs.has(lemma) || transitiveReportingVerbs.has(lemma))) continue;
        }
        if (rule.parent === 'VP' && (rule.right === 'PP' || rule.right === 'SBAR' && right.node.children[0]?.label === 'WHPP')) {
          const prep = rightSpan.get('PP')?.node;
          if (prep?.children[1]?.label === 'SBAR') {
            const preposition = leftmostWord(prep);
            const lexical = selectsPrepositionalVerb(contentVerbWord(left.node), preposition);
            const tail = contentVerbPhrase(left.node).children.at(-1);
            const selectedBelow = tail?.label === 'VP' && leftmostTag(tail) === 'TO' && selectsPrepositionalVerb(contentVerbWord(tail), preposition);
            if (rule.right === 'SBAR' && (lexical || selectedBelow) || rule.right === 'PP' && !lexical && selectedBelow) continue;
          }
        }
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'NP' && rule.leftStarts?.includes('VBN')
          && left.node.children[contentHeadIndex(left.node)]?.label === 'VP') continue;
        if (rule.parent === 'SBAR' && rule.left === 'WHPP' && rule.right === 'S'
          && right.node.children[0]?.label === 'ADJX' && right.node.children[0].children.some(isFiniteVerbPhrase)
          && right.node.children[1]?.children[0]?.label === 'CC') continue;
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.rightStarts?.[0] === 'TO'
          && !licensesNominalInfinitive(left.node, right.node)) continue;
        if (rule.right === 'PRTO') {
          const particle = leftmostWord(right.node), verb = leftmostWord(left.node);
          const object = right.node.children[1];
          if (!takesParticle(verb, particle)) continue;
          // A path nominal supports the literal reading where a verb also has a separable idiom.
          if ((directionalParticles.has(particle) || particle === 'in') && pathNoun.test(auxiliaryKey(headWord(object).label))
            && (describesMotion(verb) || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => pathVerbs.has(lemma)))) continue;
          if (object.children.length === 1 && object.children[0].label === 'PRP') continue;
        }
        if (rule.parent === 'VP' && rule.right === 'PRT' && prepositionalParticles.has(leftmostWord(right.node)) && rule.left === 'VP') {
          const particle = leftmostWord(right.node), verb = auxiliaryKey(headWord(left.node).label);
          const extracted = words.slice(0, start).some(word => /^(?:which|what|who|whom|whose|where)$/iu.test(word));
          if (extracted && !selectsObjectPP(verb, particle) || !takesParticle(verb, particle)
            || !left.node.children.some(child => child.label === 'NP')) continue;
        }
        const timePreference = rule.parent === 'PP' && rule.left === 'IN' && rule.right === 'NP'
          && leftmostWord(left.node) === 'around' && rightmostWord(right.node) === 'time'
          && /^(?:this|that)$/u.test(leftmostWord(right.node)) ? -1.4 : 0;
        let participialPreference = 0;
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'VP' && rule.rightStarts?.[0] === 'VBG') {
          const head = auxiliaryKey(headWord(left.node).label);
          const complement = left.node.children.at(-1);
          if (complement?.label === 'NP' && /^(?:spend|spends|spent|spending)$/u.test(head)
            && isDurationNoun(auxiliaryKey(headWord(complement).label))) participialPreference = -2;
          if (complement?.label === 'PP' && selectsPrepositionalVerb(head, leftmostWord(complement))) {
            const nominal = complement.children[1], tail = nominal?.children.at(-1);
            // A participle can modify the noun inside "the percentage of apartments entering ...".
            if (nominal?.label === 'NP' && tail?.label === 'PP' && leftmostWord(tail) === 'of') participialPreference = 2.5;
          }
        }
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'VP' && leftmostTag(right.node) === 'VBG') {
          const tail = left.node.children.at(-1);
          if (tail?.label === 'PP' && leftmostWord(tail) === 'of' && right.node.children.some(part => part.label === 'NP')
            && /^with$/iu.test(words[start - 1] ?? '') && selectsPrepositionalVerb(auxiliaryKey(words[start - 2] ?? ''), 'with')
            && /^(?:fractions?|numbers?|percentages?|proportions?|ratios?|shares?)$/u.test(auxiliaryKey(headWord(left.node).label))) participialPreference = 2;
        }
        let absolutePreference = 0;
        if (rule.parent === 'PP' && rule.left === 'PP' && (rule.right === 'VP' || rule.right === 'ADJP')) {
          const subject = left.node.children[1];
          if (left.node.children.length !== 2 || subject?.label !== 'NP') continue;
          const nominalTail = subject.children.at(-1);
          if (subject.children.some(part => part.label === ',') || nominalTail?.label === 'PP' && leftmostWord(nominalTail) === 'of'
            && selectsPrepositionalVerb(auxiliaryKey(words[start - 1] ?? ''), leftmostWord(left.node))) continue;
          const verbal = rightSpan.get('VP')?.node;
          const verbTag = verbal?.children[headIndex(verbal)]?.label;
          if (rule.right === 'VP' && !/^(?:VBG|VBN)$/u.test(verbTag ?? '') || rule.right === 'ADJP' && verbTag === 'VBG') continue;
          if (rule.right === 'ADJP') {
            const adjective = headWord(right.node).label;
            if (!pos(auxiliaryKey(adjective))?.some(([part]) => part === 'adjective')) continue;
            if (/^\p{Lu}/u.test(adjective) && selectsAdjectivePreposition(auxiliaryKey(words[start - 1] ?? ''), auxiliaryKey(words[start]))) continue;
          }
          if (verbTag === 'VBG' && rightSpan.has('PP') && /^(?:according|concerning|regarding)$/u.test(leftmostWord(right.node))) continue;
          if (rightmostPreterminal(subject).label === 'POS' && right.node.children.length === 1) continue;
          const complete = /^(?:DT|PRP\$?|PDT|CD|NNPS?|NNS)$/u.test(leftmostTag(subject));
          // An overt subject followed by a nonfinite predicate can denote a circumstance.
          if (complete && (end === words.length || /^[,.!?]+$/u.test(words[end]))) absolutePreference = -1.5;
          // A bare noun followed by a noun-like participle can instead be a lexical compound.
          if (subject.children.length === 1 && subject.children[0].label === 'NN'
            && right.node.children.length === 1 && nouns.has(leftmostWord(right.node))) continue;
        }
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'VP' && left.node.children.length === 1
          && left.node.children[0].label === 'NN' && right.node.children.length === 1 && leftmostTag(right.node) === 'VBG'
          && /^(?:with|without)$/iu.test(words[start - 1] ?? '') && nouns.has(leftmostWord(right.node))) continue;
        const relativePenalty = rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'SBAR' ? relativeAttachmentPenalty(left.node, right.node) : 0;
        let controlPenalty = 0;
        let rightNode = right.node;
        if (rule.parent === 'VP' && rule.right === 'PP' && /^to$/iu.test(words[split])) {
          const infinitive = rightSpan.get('VP')?.node;
          let owner = left.node, governor = left.node;
          while (governor.label === 'VP') {
            owner = governor;
            governor = governor.children[contentHeadIndex(governor)];
          }
          const verb = leftmostWord(governor);
          if (infinitive && leftmostTag(infinitive) === 'TO') {
            if (takesRecipientClause(verb)) controlPenalty = 2.4;
          } else if (owner.children.some(part => part.label === 'NP') && takesObjectControl(verb)) {
            // An overt controller can license an infinitival reading of a noun–verb homograph.
            rightNode = bareInfinitiveFromPreposition(right.node) ?? right.node;
          }
        }
        // An adjective's post-head complement is evidence against a prenominal analysis.
        const postpositive = rule.left === 'ADJP' && rule.right === 'NOM' && hasPostpositiveAdjectiveComplement(left.node);
        // The readiness sense of "poised to" favors a postpositive participle over active finite poise.
        const readinessPenalty = rule.parent === 'VP' && rule.left === 'VBD' && rule.right === 'VP'
          && rule.rightStarts?.[0] === 'TO' && leftmostWord(left.node) === 'poised' ? 2 : 0;
        const tagPenalty = rule.parent === 'TG' && (end - split > 4
          || !/^(?:i|we|you|he|she|it|they|there)$/iu.test(words[end - 1])
          || !auxiliaryWords.test(auxiliaryKey(words[split], true))) ? 4 : 0;
        const last = end - 1;
        // A verb–noun homograph may finish an inverted question as a bare verb. Do can also be lexical.
        const doOperator = rule.parent === 'SQ' && rule.right === 'NP' && /^VB/u.test(rule.left) && doWords.has(leftmostWord(left.node));
        const missingPredicate = rule.parent === 'SQ' && (rule.left === 'MD' || doOperator) && rule.right === 'NP'
          && last > split && chart[split][last].has('NP') && chart[last][end].has('VB')
          && fallbackVerbReadings.has(auxiliaryKey(words[last])) ? doOperator ? 0.6 : 3 : 0;
        // Prefer attaching a subject-final adverbial to the following predicate.
        const asidePenalty = rule.parent === 'S' && rule.left === 'NP' && rule.right === 'VP'
          && commaDelimitedAdjunct(left.node.children.at(-1)) ? 1 : 0;
        // A fragment reading should not consume a possible matrix verb as an NP modifier.
        const modifier = rule.parent === 'S' && rule.left === 'NP' && rule.right === 'ADVP' ? left.node.children.at(-1) : undefined;
        const fragmentPenalty = modifier?.label === 'PP' && left.node.children[0]?.label === 'NP'
          && pos(leftmostWord(modifier))?.some(([part]) => part === 'verb') ? 2.5 : 0;
        // An overt dated genitive can close the object instead of absorbing the verb into a nominal compound.
        const possessiveObject = hasGenitive && rule.parent === 'VP' && rule.right === 'NP' && datedGenitiveObject(left.node, right.node) ? -2 : 0;
        put(start, end, rule.parent, { cost: possessiveObject + (postpositive ? 3 : 0) + tagPenalty + left.cost + right.cost + rule.weight + prepositionPenalty(rule, left.node) + relativePenalty + nominativePenalty + asidePenalty + fragmentPenalty + controlPenalty + missingPredicate + absolutePreference + participialPreference + timePreference + readinessPenalty, node: combine(rule.parent, rule, left.node, rightNode) });
      }
    }
    // Duration-taking keeps the measured interval separate from the experiencer and the infinitive.
    if (end - start >= 4 && durationTaking[start]) {
      for (let split = start + 2; split < end - 1; split++) {
        if (!isDurationNoun(auxiliaryKey(words[split - 1]))) continue;
        const bare = chart[split][end].get('VP');
        const marked = chart[split][end].get('INF');
        const preposition = chart[split][end].get('PP');
        const recovered = bareInfinitiveFromPreposition(preposition?.node);
        const infinitive = bare && leftmostTag(bare.node) === 'TO' ? bare
          : marked && leftmostWord(marked.node) === 'for' ? marked
            : preposition && recovered ? { cost: preposition.cost, node: recovered } : undefined;
        if (!infinitive) continue;
        for (let middle = start + 1; middle < split; middle++) {
          const duration = chart[middle][split].get('NP');
          if (!duration || !isDurationNoun(auxiliaryKey(headWord(duration.node).label))
            || duration.node.children.slice(0, -1).some(part => /^(?:NNP?S?|NP|NOM)$/u.test(part.label))) continue;
          const experiencer = middle > start + 1 ? chart[start + 1][middle].get('NP') : undefined;
          if (middle > start + 1 && (!experiencer || !/^(?:PRP|NNP?S?)$/u.test(nominalHeadTag(experiencer.node))
            || /^(?:i|he|she|we|they)$/u.test(leftmostWord(experiencer.node)))) continue;
          for (const tag of verbTags) {
            const head = chart[start][start + 1].get(tag);
            if (head) put(start, end, 'VP', { cost: head.cost + (experiencer?.cost ?? 0) + duration.cost + infinitive.cost + 0.3,
              node: { label: 'VP', children: [head.node, ...(experiencer ? [experiencer.node] : []), duration.node, infinitive.node] } });
          }
        }
      }
    }
    while (close(start, end)) { /* unary closure */ }
    const nominalRelative = nominalRelativeWithBareObject(chart, words, pos, start, end);
    if (nominalRelative) chart[start][end].set('NP', nominalRelative);
    // A possessor NP ending in the genitive clitic takes the following nominal:
    // (NP (NP John (POS 's)) (NN book)). No other NP NOM sequence is a possessive.
    if (end - start >= 3) for (let middle = start + 1; middle < end; middle++) {
      const left = chart[start][middle].get('NP'), right = chart[middle][end].get('NOM');
      if (!left || !right || rightmostPreterminal(left.node).label !== 'POS') continue;
      put(start, end, 'NP', { cost: left.cost + right.cost + 0.9, node: { label: 'NP', children: [left.node, right.node] } });
    }
    let coordinated = false;
    // Coordination keeps the conjuncts and the conjunction as siblings, as in PTB. A clausal
    // coordination is the ordinary reading, so it costs less than a nominal one.
    if (end - start >= 3) for (let middle = start + 1; middle < end - 1; middle++) {
      if (chart[middle][middle + 1].has(',')) {
        const prior = chart[start][middle].get('S'), next = chart[middle + 1][end].get('S');
        const relativeClause = chart[middle + 1][end].get('SBAR');
        if (prior && independentPredicate(prior.node) && relativeClause && leftmostWord(relativeClause.node) === 'which'
          && relativeClause.node.children[0]?.label === 'WHNP' && !['NP', 'PP'].includes(prior.node.children.at(-1)?.children.at(-1)?.label ?? '')) {
          const comma = chart[middle][middle + 1].get(',')!;
          put(start, end, 'S', { cost: prior.cost + comma.cost + relativeClause.cost + 0.5, node: {
            label: 'S', children: [prior.node, comma.node, relativeClause.node],
          } });
        }
        // A subordinator's complement ends at the boundary before a new matrix clause.
        const embedded = /^(?:if|when|whenever|while|although|though|unless|as|had)$/iu.test(words[start - 1] ?? '');
        const comment = middle === start + 2 && (/^you$/iu.test(words[start]) && /^(?:know|see)$/iu.test(words[start + 1])
          || /^i$/iu.test(words[start]) && /^mean$/iu.test(words[start + 1]));
        if (prior && next && comment && finiteClause(next.node)) {
          const comma = chart[middle][middle + 1].get(',')!;
          put(start, end, 'S', { cost: prior.cost + next.cost + comma.cost, node: {
            label: 'S', children: [{ label: 'PRN', children: [prior.node, comma.node] }, next.node],
          } });
        }
        if (prior && next && !embedded && !comment && independentPredicate(prior.node)) {
          const predicate = independentPredicate(next.node);
          if (predicate && !isReportingVerb(leftmostWord(predicate)) && leftmostTag(next.node) !== 'CC') {
            const comma = chart[middle][middle + 1].get(',')!;
            put(start, end, 'S', { cost: prior.cost + next.cost + comma.cost + 0.65, node: {
              label: 'S', children: [prior.node, comma.node, next.node],
            } });
          }
        }
        // A coordinator or an explicit sequence adverb licenses parallel predicates with a shared subject.
        const firstVP = chart[start][middle].get('VP');
        if (firstVP) {
          const conjunction = auxiliaryKey(words[middle + 1]) === 'so' ? undefined : chart[middle + 1][middle + 2].get('CC');
          const afterComma = middle + (conjunction ? 2 : 1);
          const rest = afterComma < end ? chart[afterComma][end].get('VP') : undefined;
          const tag = leftmostTag(firstVP.node);
          const sequenced = !conjunction && rest?.node.children[0]?.label === 'ADVP'
            && /^(?:then|next|finally|afterwards?|subsequently)$/u.test(keys[afterComma]) && rest.node.children[1];
          if (rest && /^(?:VB|VBD|VBP|VBZ)$/u.test(tag) && tag === leftmostTag(sequenced || rest.node)
            && (conjunction ? words[start - 1] === ',' : sequenced || rest.node.children.some(child => child.label === 'CC'))) {
            const comma = chart[middle][middle + 1].get(',')!;
            const children = conjunction
              ? [{ label: 'VP', children: [...firstVP.node.children, comma.node] }, conjunction.node, rest.node]
              : [firstVP.node, comma.node, rest.node];
            put(start, end, 'VP', { cost: firstVP.cost + rest.cost + comma.cost + (conjunction?.cost ?? 0) + coordinationCost.VP,
              node: { label: 'VP', children } });
          }
        }
        if (ranked && words[middle + 1].toLowerCase().endsWith('ing')) {
          const matrix = chart[start][middle].get('S'), supplement = chart[middle + 1][end].get('VP');
          if (matrix && finiteClause(matrix.node) && supplement?.node.children[0]?.label === 'VBG') {
            const comma = chart[middle][middle + 1].get(',')!;
            put(start, end, 'S', { cost: matrix.cost + comma.cost + supplement.cost + 0.7, node: {
              label: 'S', children: [...matrix.node.children, comma.node, { label: 'S', children: [supplement.node] }],
            } });
          }
        }
        const left = chart[start][middle].get('NP'), right = chart[middle + 1][end].get('NP');
        const serialCoordinator = /^(?:and|or)$/iu.test(words[middle + 1]) && chart[middle + 1][middle + 2].get('CC');
        const finalNominal = serialCoordinator && middle + 2 < end && chart[middle + 2][end].get('NP');
        if (left && isNominalList(left.node) && finalNominal && serialCoordinator) {
          const finalHead = headWord(finalNominal.node);
          const attested = pos(withoutIndex(finalHead.label))?.some(([part]) => part === 'noun')
            || ['DT', 'PRP$', 'NNP', 'CD'].includes(leftmostTag(finalNominal.node));
          if (attested) {
            const comma = chart[middle][middle + 1].get(',')!;
            put(start, end, 'NP', { cost: left.cost + finalNominal.cost + serialCoordinator.cost + comma.cost - 0.7, node: {
              label: 'NP', children: [left.node, comma.node, serialCoordinator.node, finalNominal.node],
            } });
            while (close(start, end)) { /* close the completed nominal list */ }
          }
        }
        // A supplementary relative modifies the preceding nominal and may end with a comma.
        const finalComma = words[end - 1] === ',';
        const relative = chart[middle + 1][end - Number(finalComma)]?.get('SBAR');
        const aged = /^\d{1,3}$/u.test(words[middle - 1]) && words[middle - 2] === ',' ? chart[start][middle + 1].get('NP') : undefined;
        if (left && relative && /^(?:who|whom|whose|which|where|when)$/iu.test(words[middle + 1])
          && relative.node.children.some(child => child.label.startsWith('WH'))) {
          const comma = chart[middle][middle + 1].get(',')!.node;
          const antecedent = aged?.node.children.length === 4 && /^NNP/u.test(nominalHeadTag(aged.node)) ? aged : undefined;
          put(start, end, 'NP', { cost: (antecedent ?? left).cost + relative.cost + 0.2, node: {
            label: 'NP', children: [...(antecedent ? [antecedent.node] : [left.node, comma]), relative.node, ...(finalComma ? [chart[end - 1][end].get(',')!.node] : [])],
          } });
          while (close(start, end)) { /* close the modified nominal */ }
        }
        const examples = /^including$/iu.test(words[middle + 1]) && chart[middle + 1][end - Number(finalComma)].get('PP');
        // Keep the examples with their nominal when a quotation ends at the supplement.
        if (left && examples && quotationSpans.some(([open, close]) => start > open && end === close - Number(/^[,.!?]+$/u.test(words[close - 1])))
          && !independentPredicate(chart[start][middle].get('S')?.node)) {
          const comma = chart[middle][middle + 1].get(',')!.node;
          put(start, end, 'NP', { cost: left.cost + examples.cost + 0.2, node: {
            label: 'NP', children: [left.node, comma, examples.node, ...(finalComma ? [chart[end - 1][end].get(',')!.node] : [])],
          } });
          while (close(start, end)) { /* close the modified nominal */ }
        }
        // A reduced relative can interrupt the subject before its finite predicate.
        const reduced = finalComma && chart[middle + 1][end - 1].get('VP');
        if (left && reduced && /^(?:VBN|VBG)$/u.test(leftmostTag(reduced.node))) {
          const comma = () => ({ label: ',', children: [{ label: ',', children: [] }] });
          put(start, end, 'NP', { cost: left.cost + reduced.cost + 0.55, node: {
            label: 'NP', children: [left.node, comma(), reduced.node, comma()],
          } });
        }
        const description = words[end - 1] === ',' ? chart[middle + 1][end - 1].get('NP') : undefined;
        const age = left && middle + 3 === end && /^\d{1,3}$/u.test(words[middle + 1]) && /^NNP/u.test(nominalHeadTag(left.node));
        if (left && description && (age || ['DT', 'PRP$'].includes(leftmostTag(description.node)))) {
          const comma = () => ({ label: ',', children: [{ label: ',', children: [] }] });
          put(start, end, 'NP', { cost: left.cost + description.cost + 0.6, node: {
            label: 'NP', children: [left.node, comma(), description.node, comma()],
          } });
          while (close(start, end)) { /* close the completed apposition */ }
        }
        if (left && right && !['PRP', 'WP', 'WDT', 'WRB'].includes(leftmostTag(left.node))
          && !['PRP', 'WP', 'WDT', 'WRB'].includes(leftmostTag(right.node))) {
          put(start, end, 'NP', { cost: left.cost + right.cost + 0.9, node: {
            label: 'NP', children: [
              ...(isNominalList(left.node) ? left.node.children : [left.node]),
              { label: ',', children: [{ label: ',', children: [] }] },
              ...(isNominalList(right.node) ? right.node.children : [right.node]),
            ],
          } });
          while (close(start, end)) { /* close the completed nominal list */ }
        }
      }
      const connective = chart[middle][middle + 1];
      const additive = keys[middle] === 'as well as' ? connective.get('IN') : undefined;
      const conjunction = additive ? { ...additive, node: { ...additive.node, label: 'CC' } } : connective.get('CC');
      if (!conjunction) continue;
      // Result-clause “so” coordinates clauses. The degree adverb does not coordinate phrases.
      const labels = additive ? ['ADVP'] : keys[middle] === 'so' ? ['S'] : ['S', 'VP', 'NP', 'ADJP', 'ADVP', 'PP'];
      if (/^(?:and|but|or|nor)$/iu.test(words[middle]) && /^that$/iu.test(words[middle + 1])) {
        const left = chart[start][middle].get('SBAR'), right = chart[middle + 1][end].get('SBAR');
        const marked = (cell: Cell | undefined) => cell?.node.children[0]?.label === 'IN'
          && leftmostWord(cell.node) === 'that' && cell.node.children.some(finiteClause);
        const existential = left?.node.children[0]?.label === 'NP' && left.node.children[0].children[0]?.label === 'EX'
          && left.node.children.some(isFiniteVerbPhrase);
        if (left && right && (marked(left) || existential) && marked(right)) {
          if (put(start, end, 'SBAR', { cost: left.cost + right.cost + conjunction.cost + 0.05,
            node: { label: 'SBAR', children: [left.node, conjunction.node, right.node] } })) coordinated = true;
        }
      }
      for (const label of labels) {
        const left = chart[start][middle].get(label), right = chart[middle + 1][end].get(label);
        if (!left || !right) continue;
        if (label === 'S' && keys[middle] === 'or' && correlativePassivePredicate(chart, keys, start, middle, end, right.node)) continue;
        // A finite independent clause cannot coordinate with a bare NP plus a to-infinitive.
        if (label === 'S' && right.node.children[0]?.label === 'NP' && right.node.children[1]?.label === 'VP'
          && leftmostTag(right.node.children[1]) === 'TO' && finiteClause(left.node)) continue;
        if (label === 'VP' && middle + 2 === end && left.node.children[0]?.label === 'VBD' && right.node.children[0]?.label === 'VBZ') {
          const tail = left.node.children.at(-1);
          if (tail?.label === 'PP' && leftmostWord(tail) === 'to') {
            const readings = pos(words[middle + 1]);
            const nouns = readings?.find(([part]) => part === 'noun')?.[1] ?? 0;
            const verbs = readings?.find(([part]) => part === 'verb')?.[1] ?? 0;
            const shared = chart[middle - terminalCount(tail)][end].get('PP');
            // A complete coordinated destination supports the bare nominal reading of a homograph.
            if (nouns > verbs && shared?.node.children[1]?.label === 'NP'
              && shared.node.children[1].children.some(part => part.label === 'CC')) continue;
          }
        }
        const cost = left.cost + right.cost + conjunction.cost + coordinationCost[label];
        if (put(start, end, label, { cost, node: { label, children: [left.node, conjunction.node, right.node] } })) coordinated = true;
        if (label === 'VP' && left.node.children.length === 1 && right.node.children.length === 2) {
          const [head, object] = right.node.children;
          const verb = chart[start][middle].get(head.label);
          const takesPatient = (part: RawNode) => {
            const word = leftmostWord(part);
            return [word, ...fallbackLemmas(word, 'verb')].some(lemma => custodyVerbs.has(lemma));
          };
          if (verb && /^(?:VB|VBD|VBP|VBZ)$/u.test(head.label) && object.label === 'NP' && takesPatient(verb.node) && takesPatient(head)) {
            // Both parallel predicates can select the overt patient as a shared object.
            if (put(start, end, label, { cost: cost - 0.4, node: { label, children: [
              { label, children: [verb.node] }, conjunction.node, { label, children: [head] }, object,
            ] } })) coordinated = true;
          }
        }
      }
    }
    if (ranked && coordinated) while (close(start, end)) { /* promote complete conjuncts */ }
  }
  return selectChartRoot(words, pos, chart, pairs, interrupted, nameParts);
}

// Keep root-only recovery out of the hot chart loop so engines can optimize it independently.
function datedSubjectQuestion(words: string[], chart: Map<string, Cell>[][], begin: number, end: number, question?: RawNode) {
  const word = auxiliaryKey(words[begin]);
  const tag = auxiliaries[word] ?? (modalWords.has(word) ? 'MD' : undefined);
  if (!tag || !/^(?:VBZ|VBP|VBD|MD)$/u.test(tag)) return;
  const operator = chart[begin][begin + 1].get(tag);
  if (!operator) return;
  const negation = auxiliaryKey(words[begin + 1] ?? '') === "n't" ? chart[begin + 1][begin + 2].get('RB') : undefined;
  const start = begin + (negation ? 2 : 1);
  const day = auxiliaryKey(words[start] ?? '');
  if (!deicticDays.has(day) && !namedDays.test(day) && !relativeDay.test(day)) return;
  if (question?.children.some((part, index, parts) => hasDatedNominalHead(part) && !deicticAdverbs.has(rightmostWord(part))
    && parts.slice(index + 1).some(other => ['VP', 'PP', 'ADJP', 'NP'].includes(other.label)))) return;

  // Confirm a full dated subject and a predicate licensed by the initial operator.
  const isBe = beWords.has(word);
  const verbalForms = isBe ? ['VBG', 'VBN'] : haveWords.has(word) ? ['VBN'] : ['VB', 'VBP'];
  let best: Cell | undefined;
  for (let split = start + 3; split < end; split++) {
    const subject = chart[start][split].get('NP');
    if (!subject || !hasDatedNominalHead(subject.node)) continue;
    if (split > start + 3 && deicticAdverbs.has(auxiliaryKey(words[split - 1]))
      && hasDatedNominalHead(chart[start][split - 1].get('NP')?.node) && chart[split - 1][split].has('ADVP')) continue;
    const span = chart[split][end];
    const predicate = span.get('VP');
    const head = predicate?.node.children.find(part => /^VB/u.test(part.label));
    const verbal = head && verbalForms.includes(head.label) ? predicate : undefined;
    const single = split + 1 === end ? verbalForms.map(form => span.get(form)).find(Boolean) : undefined;
    const adverb = split + 1 < end && deicticAdverbs.has(auxiliaryKey(words[split])) && chart[split][split + 1].get('ADVP');
    const afterAdverb = adverb && split + 2 === end && verbalForms.map(form => chart[split + 1][end].get(form)).find(Boolean);
    const verbalCandidate = verbal ?? (single && { cost: single.cost + 0.4, node: { label: 'VP', children: [single.node] } })
      ?? (adverb && afterAdverb && { cost: adverb.cost + afterAdverb.cost + preverbalAdverb.weight, node: { label: 'VP', children: [adverb.node, afterAdverb.node] } });
    const candidates = isBe && !verbalCandidate ? ['ADJP', 'PP', 'NP'].map(label => span.get(label)) : [verbalCandidate];
    for (const candidate of candidates) {
      if (!candidate) continue;
      const cost = operator.cost + (negation?.cost ?? 0) + subject.cost + candidate.cost;
      if (!best || cost < best.cost) best = { cost, node: { label: 'SQ', children: [operator.node, ...(negation ? [negation.node] : []), subject.node, candidate.node] } };
    }
  }
  return best;
}

function polarQuestion(words: string[], chart: Map<string, Cell>[][], end: number, stop: Cell, current: Cell | undefined) {
  if (!words[end].includes('?') || !operatorWords.includes(auxiliaryKey(words[0]))) return;
  for (let at = 2; at < end - 2; at++) {
    if (!/^(?:or|and)$/iu.test(words[at])) continue;
    const comma = words[at - 1] === ',' ? chart[at - 1][at].get(',') : undefined;
    const boundary = comma ? at - 1 : at;
    const left = chart[0][boundary].get('SQ'), right = chart[at + 1][end].get('SQ');
    const first = datedSubjectQuestion(words, chart, 0, boundary, left?.node);
    const second = datedSubjectQuestion(words, chart, at + 1, end, right?.node);
    const a = first ?? left, b = second ?? right, cc = chart[at][at + 1].get('CC');
    if (!a || !b || !cc || ![a, b].every(cell =>
      operatorWords.includes(leftmostWord(cell.node)) && cell.node.children.some(part => part.label === 'NP'))) continue;
    return { cost: a.cost + b.cost + cc.cost + (comma?.cost ?? 0) + stop.cost, node: { label: 'S', children: [
      { label: 'S', children: [a.node, ...(comma ? [comma.node] : [])] }, cc.node, { label: 'S', children: [b.node] }, stop.node,
    ] } };
  }
  const question = current?.node.children.find(part => part.label === 'SQ');
  const single = datedSubjectQuestion(words, chart, 0, end, question);
  if (single) return { cost: single.cost + stop.cost, node: { label: 'S', children: [single.node, stop.node] } };
}

function clauseWithDatedSubject(words: string[], chart: Map<string, Cell>[][], end: number, stop: Cell, current: Cell | undefined) {
  if (!deicticDays.has(auxiliaryKey(words[0])) || auxiliaryKey(words[1]) !== "'s") return;
  const [day, clause] = current?.node.children ?? [];
  if (day?.label !== 'ADVP' || clause?.label !== 'VP' || leftmostWord(clause) !== "'s") return;
  let best: Cell | undefined;
  for (let split = 3; split < end; split++) {
    const subject = chart[0][split].get('NP');
    if (!subject || !hasDatedNominalHead(subject.node)) continue;
    const predicate = chart[split][end].get('VP');
    const attested = attestedLexicalVerb(auxiliaryKey(words[split]));
    const present = predicate?.node.children[0]?.label === 'VB' && isPluralSubject(subject.node) && attested
      ? chart[split][split + 1].get('VBP') : undefined;
    const singlePast = split + 1 === end && attested ? chart[split][end].get('VBD') : undefined;
    // A full nominal with its own finite predicate supplies a host for the possessive clitic.
    const finite = predicate && isFiniteVerbPhrase(predicate.node) ? predicate
      : present && predicate ? { cost: predicate.cost, node: { label: 'VP', children: [present.node, ...predicate.node.children.slice(1)] } }
        : singlePast ? { node: { label: 'VP', children: [singlePast.node] }, cost: singlePast.cost + pastVerbPhrase.weight } : undefined;
    if (!finite) continue;
    const cost = subject.cost + finite.cost + stop.cost;
    if (!best || cost < best.cost) best = { cost, node: { label: 'S', children: [subject.node, finite.node, stop.node] } };
  }
  return best;
}

function selectChartRoot(
  words: string[], pos: PosLookup, chart: Map<string, Cell>[][],
  pairs: ReadonlyMap<number, number>, interrupted: number | undefined, nameParts: readonly boolean[],
): Cell | undefined {
  let best = chart[0][words.length].get('S');
  if (words[1] === ')' && /^\d+$/u.test(words[0]) && words.length > 2) {
    const body = chart[2][words.length].get('S');
    if (body) best = { cost: body.cost, node: { label: 'S', children: [
      { label: 'LS', children: [{ label: 'CD', children: [{ label: words[0], children: [] }] }, { label: '-RRB-', children: [{ label: ')', children: [] }] }] },
      ...body.node.children,
    ] } };
  }
  // A list marker belongs to the item it actually introduces.
  if (!best && words.length > 1 && /^(?:—|–|--?|-{3,}|\.\.\.)$/u.test(words[0])) {
    const body = chart[1][words.length].get('S') ?? chart[1][words.length].get('NP');
    if (body) best = { cost: body.cost, node: { label: body.node.label === 'S' ? 'S' : 'FRAG', children: [
      { label: ':', children: [{ label: words[0], children: [] }] },
      ...(body.node.label === 'S' ? body.node.children : [body.node]),
    ] } };
  }
  if (!best) {
    for (let i = 1; i < words.length - 1; i++) {
      if (!/^(?:—|–|--?)$/u.test(words[i])) continue;
      const resumed = chart[i + 1][words.length].get('S');
      if (!resumed || !finiteClause(resumed.node)) continue;
      const complete = chart[0][i].get('S') ?? chart[0][i].get('SBAR');
      // A speaker can abandon a determiner or subordinator and restart at the dash.
      const stub = chart[i - 1][i].get('DT') ?? chart[i - 1][i].get('IN');
      const prefix = !complete && i > 1 && stub ? chart[0][i - 1].get('S') ?? chart[0][i - 1].get('CC') : undefined;
      if (!complete && !prefix) continue;
      const abandoned = complete ? [complete.node] : [prefix!.node, stub!.node];
      best = { cost: resumed.cost, node: { label: 'S', children: [
        { label: 'EDITED', children: [...abandoned, chart[i][i + 1].get(':')!.node] }, ...resumed.node.children,
      ] } };
      break;
    }
  }
  // Prefer an explicit closing comma to swallowing the matrix subject into a fronted adjunct.
  const clauseStart = chart[0][1].has('CC') && /^(?:and|but|or|yet|so)$/iu.test(words[0]) && words.length > 2 ? 1 : 0;
  // An exceptive can precede a complete clause even when its comma is omitted.
  if (words.length >= 5 && /^other$/iu.test(words[0]) && /^than$/iu.test(words[1])) {
    for (let split = 3; split < words.length - 1; split++) {
      const adjunct = chart[0][split].get('ADJP');
      if (!adjunct || !isExceptivePhrase(adjunct.node)) continue;
      const comma = words[split] === ',' ? chart[split][split + 1].get(',') : undefined;
      const matrix = chart[split + Number(Boolean(comma))][words.length].get('S');
      if (!matrix || !independentPredicate(matrix.node)) continue;
      return { cost: adjunct.cost + matrix.cost + (comma?.cost ?? 0), node: { label: 'S', children: [
        { label: 'ADJX', children: [adjunct.node, ...(comma ? [comma.node] : [])] }, matrix.node,
      ] } };
    }
  }
  for (let comma = 1; comma < words.length - 1; comma++) {
    if (words[comma] !== ',' || comma <= clauseStart) continue;
    const adjunct = chart[clauseStart][comma].get('SBAR'), matrix = chart[comma + 1][words.length].get('S');
    const clause = adjunct?.node.children.find(child => child.label === 'S');
    if (!matrix) continue;
    const prep = chart[clauseStart][comma].get('PP');
    const predicate = clause?.children.find(child => child.label === 'VP');
    const finiteAdjunct = predicate && adjunct?.node.children[0]?.label === 'IN';
    const nominalReading = prep?.node.children[0]?.label === 'IN'
      && !words.slice(clauseStart, comma).includes(',')
      && !/^(?:if|when|whenever|unless|although|though|whereas|while|because|whether|that)$/u.test(leftmostWord(prep.node));
    const infinitive = chart[clauseStart][comma].get('VP');
    const hasMatrixPredicate = independentPredicate(matrix.node);
    const selected = finiteAdjunct && (!nominalReading || isFiniteVerbPhrase(predicate))
      ? adjunct : nominalReading && hasMatrixPredicate ? prep
        : infinitive && leftmostTag(infinitive.node) === 'TO' && hasMatrixPredicate ? infinitive : undefined;
    if (!selected) continue;
    const cc = clauseStart ? chart[0][1].get('CC') : undefined;
    const punctuation = chart[comma][comma + 1].get(',')!;
    const prefix = cc ? [cc.node] : [];
    const body = selected.node.label !== 'SBAR'
      ? [{ label: 'ADJX', children: [selected.node, punctuation.node] }, matrix.node]
      : [selected.node, punctuation.node, matrix.node];
    best = { cost: selected.cost + matrix.cost + punctuation.cost + (cc?.cost ?? 0), node: { label: 'S', children: [...prefix, ...body] } };
    break;
  }
  // Two overt finite clauses can coordinate when a competing nominal split absorbs one subject.
  for (let coordinator = 2; coordinator < words.length - 2; coordinator++) {
    if (!/^(?:and|but|yet|or)$/iu.test(words[coordinator])) continue;
    const comma = words[coordinator - 1] === ',';
    const boundary = coordinator - Number(comma);
    const right = chart[coordinator + 1][words.length].get('S');
    const cc = chart[coordinator][coordinator + 1].get('CC');
    const rightFinite = independentPredicate(right?.node);
    const rightSubject = right?.node.children.find(part => part.label === 'NP');
    if (!right || !cc || !rightFinite || !rightSubject) continue;
    let left = chart[0][boundary].get('S');
    const previous = comma ? words.lastIndexOf(',', boundary - 1) : -1;
    const first = previous > 0 && chart[0][previous].get('S');
    const second = previous > 0 && chart[previous + 1][boundary].get('S');
    if (first && second && independentPredicate(first.node) && independentPredicate(second.node)) {
      const separator = chart[previous][previous + 1].get(',')!;
      left = { cost: first.cost + second.cost + separator.cost + 0.65,
        node: { label: 'S', children: [first.node, separator.node, second.node] } };
    } else {
      const leftClause = clauseAfterFrontedAdjunct(left?.node);
      const leftFinite = independentPredicate(leftClause);
      if (!left || !leftClause || !leftFinite) continue;
      const selected = comma && left.node.children.some(part => part.label === 'VP'
        && part.children.some(ch => ch.label === 'SBAR' || ch.label === 'S'));
      if (!selected && !(best && (independentPredicate(clauseAfterFrontedAdjunct(best.node)) === leftFinite
        || leftClause !== left.node && absorbsFrontedSubject(best.node, leftClause, leftFinite))
        && absorbsCoordinateSubject(best.node, cc.node, rightSubject, rightFinite, !comma))) continue;
    }
    const punctuation = comma ? chart[boundary][coordinator].get(',') : undefined;
    const clause = punctuation ? { label: 'S', children: [...left.node.children, punctuation.node] } : left.node;
    if (!best?.node.children.some(part => part.label === 'CC')) best = {
      cost: left.cost + right.cost + cc.cost + (punctuation?.cost ?? 0) + coordinationCost.S,
      node: { label: 'S', children: [clause, cc.node, right.node] },
    };
    break;
  }
  {
    const stop = chart[words.length - 1][words.length].get('.')
      ?? chart[words.length - 1][words.length].get(':');
    const end = stop ? words.length - 1 : words.length;
    if (stop) best = polarQuestion(words, chart, end, stop, best) ?? best;
    if (stop) best = clauseWithDatedSubject(words, chart, end, stop, best) ?? best;
    if (stop && /\?/u.test(words[end]) && /^(?:had|has|have)$/iu.test(words[0]) && !words.includes(',')) {
      const operator = chart[0][1].get(auxiliaries[auxiliaryKey(words[0])]);
      const inverted = best?.node.children.find(child => child.label === 'SQ');
      const firstVerb = (phrase: RawNode | undefined) => phrase?.children.find(part => /^VB/u.test(part.label));
      const target = firstVerb(inverted?.children.find(part => part.label === 'VP'));
      const participleCandidate = (verb: RawNode | undefined) => {
        if (!verb) return false;
        const word = leftmostWord(verb);
        return verb.label === 'VBN' || irregularParticiples.has(word) || participle.test(word) && !fallbackVerbReadings.has(word);
      };
      if (operator && !participleCandidate(target)) {
        let perfect: Cell | undefined;
        for (let at = 2; at < end; at++) {
          const subject = chart[1][at].get('NP');
          const single = chart[at][end].get('VBN');
          const predicate = single ? { cost: single.cost, node: { label: 'VP', children: [single.node] } } : chart[at][end].get('VP');
          if (!subject || !predicate || !participleCandidate(firstVerb(predicate.node))) continue;
          const cost = operator.cost + subject.cost + predicate.cost + stop.cost;
          if (!perfect || cost < perfect.cost) perfect = { cost, node: { label: 'S', children: [
            { label: 'SQ', children: [operator.node, subject.node, predicate.node] }, stop.node,
          ] } };
        }
        best = perfect ?? best;
      }
    }
    if (end >= 4 && words[end - 2] === ',' && discourseAdverb.test(words[end - 1])) {
      const main = chart[0][end - 2].get('S');
      const adverb = chart[end - 1][end].get('ADVP');
      const comma = chart[end - 2][end - 1].get(',')!;
      if (main && adverb && (independentPredicate(main.node) || finiteClause(main.node))) {
        return { cost: main.cost + adverb.cost + comma.cost + (stop?.cost ?? 0), node: { label: 'S', children: [
          ...main.node.children, { label: 'PRN', children: [comma.node, adverb.node] }, ...(stop ? [stop.node] : []),
        ] } };
      }
    }
    const nominal = chart[0][end].get('NP');
    const relative = nominal?.node.children.at(-1);
    const relativeBody = relative?.label === 'SBAR' && relative.children[0]?.label === 'WHNP' && /^that$/u.test(leftmostWord(relative))
      ? relative.children[1] : undefined;
    const relativePredicate = relativeBody?.label === 'S' && relativeBody?.children[0]?.label === 'PP' ? relativeBody.children[1] : undefined;
    const matrixHead = independentPredicate(best?.node);
    if (nominal && relativePredicate && isFiniteVerbPhrase(relativePredicate) && (!matrixHead || relativePredicate.children.includes(matrixHead))) {
      return { cost: nominal.cost + (stop?.cost ?? 0), node: { label: 'NP', children: [...nominal.node.children, ...(stop ? [stop.node] : [])] } };
    }
    const nominalRelative = nominalRelativeWithBareObject(chart, words, pos, 0, end);
    if (nominalRelative) return { cost: nominalRelative.cost + (stop?.cost ?? 0), node: {
      label: 'NP', children: [...nominalRelative.node.children, ...(stop ? [stop.node] : [])],
    } };
    if (!independentPredicate(best?.node)) {
      best = finalSingularRelativePredicate(chart, words, pos, end, stop)
        ?? finalRelativePredicate(chart, words, end, stop)
        ?? finiteControlCoordination(chart, words, best?.node, end, stop)
        ?? finitePredicateBeforeRemnant(chart, best?.node, end, stop) ?? best;
    }
    const wh = stop?.node.children[0].label.includes('?') ? chart[0][end].get('WHADVP') : undefined;
    const reply = chart[0][end].get('INTJ');
    const interjection = reply ?? chart[0][end].get('UH'), adverbial = chart[0][end].get('ADVP');
    const heading = stop?.node.label === ':' ? chart[0][end].get('NP') : undefined;
    const clause = stop?.node.label === ':' ? chart[0][end].get('S') : undefined;
    const subjectPredicate = clause?.node.children.some(child => child.label === 'NP') && clause.node.children.some(child => child.label === 'VP');
    if (!best && stop && clause && (!heading || subjectPredicate)) best = {
      cost: clause.cost + stop.cost, node: { label: 'S', children: [...clause.node.children, stop.node] },
    };
    const word = adverbial && rightmostPreterminal(adverbial.node).children[0]?.label;
    const key = word?.toLocaleLowerCase('en');
    const knownAdverb = key && (adverbs.has(key) || pos?.(key)?.some(([part]) => part === 'adverb')
      || closed.some(([tag, items]) => tag === 'RB' && items.includes(key)) || word === key && /ly$/u.test(key));
    const list = nominal && isNominalList(nominal.node) && nominal.node.children.length >= 5
      && nominal.node.children.every((item, i) => {
        if (i % 2 === 1) return true;
        if (item.children.length !== 1 || !/^NNS?$/u.test(item.children[0].label)) return false;
        const readings = pos(leftmostWord(item)) ?? [];
        const count = (part: WordNetPos) => readings.find(([key]) => key === part)?.[1] ?? 0;
        return !count('verb') || count('noun') > count('verb');
      })
      ? nominal : undefined;
    const subordinate = chart[0][end].get('SBAR');
    const isolatedPredicate = subordinate?.node.children[1]?.children[1];
    const [head, object] = isolatedPredicate?.children ?? [];
    const datedObject = isolatedPredicate?.label === 'VP' && head && object?.label === 'NP' && datedGenitiveObject(head, object);
    const isolatedClause = subordinate?.node.children[0]?.label === 'IN' && !words.includes(',') && (
      /^(?:because|although|whereas|unless|if|since|while|when)$/iu.test(words[0]) && best?.node.children[0]?.label === 'PP'
        && subordinate.node.children.some(finiteClause)
      || /^(?:after|before|until)$/iu.test(words[0])
        && (datedObject || compoundHeadBoundary(subordinate.node.children[1], chart, 1, end) !== undefined)
    ) ? subordinate : undefined;
    const wholePhrase = nominal && /^(?:NN|JJ|CD)/u.test(leftmostTag(nominal.node)) ? nominal
      : chart[0][end].get('SBAR') ?? chart[0][end].get('PP');
    const name = nameParts.slice(0, end).every(Boolean) && !pos(words[0])?.some(([part]) => part === 'verb' || part === 'adjective') && nominal?.node.children.every(child => child.label === 'NNP') && nominal.node.children.length >= 2 ? nominal : undefined;
    // A nominal followed only by an infinitive can be a complete heading ("a place to stay").
    const [topic, infinitive] = best?.node.children ?? [];
    const infinitivalHeading = topic?.label === 'NP' && infinitive?.label === 'VP' && leftmostTag(infinitive) === 'TO'
      && best?.node.children.slice(2).every(part => part === stop?.node)
      && licensesNominalInfinitive(topic, infinitive) ? nominal : undefined;
    const fragment = infinitivalHeading ?? isolatedClause ?? name ?? list ?? wh ?? interjection ?? (knownAdverb ? adverbial : undefined) ?? heading ?? wholePhrase;
    if ((!best || infinitivalHeading || isolatedClause || name || list || wh || reply) && fragment) best = { cost: fragment.cost, node: { label: 'FRAG', children: [fragment.node, ...(stop ? [stop.node] : [])] } };
  }
  // A quoted predicate or reported utterance belongs to its matrix clause even with a separator.
  for (let at = 2; at < words.length - 1; at++) {
    if (!['"', '“'].includes(words[at])) continue;
    const end = pairs.get(at) !== undefined ? pairs.get(at)! + 1 : interrupted === at ? words.length : 0;
    const stop = end === words.length - 1 ? chart[end][words.length].get('.') : undefined;
    if (end !== words.length && !stop) continue;
    const separator = /^[,:]$/u.test(words[at - 1]) ? chart[at - 1][at].get(words[at - 1]) : undefined;
    const quote = chart[at][end].get('QUOTE'), frame = chart[0][at - Number(Boolean(separator))].get('S');
    const predicate = frame?.node.children.at(-1);
    const copula = predicate?.label === 'VP' && predicate.children.length === 1
      && beWords.has(leftmostWord(predicate)) && frame?.node.children[0]?.label === 'NP';
    if (!quote || !frame || !predicate || !(copula || separator && reportingPredicate(predicate))) continue;
    best = { cost: frame.cost + quote.cost + (separator?.cost ?? 0) + (stop?.cost ?? 0), node: { label: 'S', children: [
      ...frame.node.children.slice(0, -1), { label: 'VP', children: [...predicate.children, ...(separator ? [separator.node] : []), quote.node] },
      ...(stop ? [stop.node] : []),
    ] } };
  }
  best = leadingQuotation(words, pairs.get(0), chart, pos) ?? best;
  return best;
}

function commaReducedAsClause(chart: Map<string, Cell>[][], words: string[], pos: PosLookup, start: number, end: number): Cell | undefined {
  if (words[start - 1] !== ',' || words[end] !== ',' || auxiliaryKey(words[start]) !== 'as') return;
  for (let verbAt = start + 1; verbAt < end; verbAt++) {
    const verb = chart[verbAt][verbAt + 1].get('VBN');
    if (!verb || !(irregularParticiples.has(auxiliaryKey(words[verbAt])) || pos(words[verbAt])?.some(([part]) => part === 'verb'))) continue;
    const prefix = verbAt > start + 1 ? chart[start + 1][verbAt].get('ADVP') : undefined;
    const trailing = verbAt + 1 < end ? chart[verbAt + 1][end] : undefined;
    const suffix = trailing?.get('ADVP') ?? (auxiliaryKey(words[verbAt + 1]) === 'by' ? trailing?.get('PP') : undefined);
    if (verbAt > start + 1 && !prefix || trailing && !suffix) continue;
    return { cost: verb.cost + (prefix?.cost ?? 0) + (suffix?.cost ?? 0) + 0.3, node: { label: 'SBAR', children: [
      { label: 'IN', children: [{ label: words[start], children: [] }] },
      { label: 'VP', children: [...(prefix ? [prefix.node] : []), verb.node, ...(suffix ? [suffix.node] : [])] },
    ] } };
  }
}

function nominalRelativeWithBareObject(chart: Map<string, Cell>[][], words: string[], pos: PosLookup, start: number, end: number, completedAside = false): Cell | undefined {
  const markerAt = end - 3;
  if (markerAt <= start || !/^(?:that|who|which)$/iu.test(words[markerAt])) return;
  const antecedent = chart[start][markerAt].get('NP');
  if (!antecedent || antecedent.node.children.some(part => ['CC', ',', 'SBAR'].includes(part.label))) return;
  const number = nominalHeadTag(antecedent.node);
  if (number !== 'NN' && number !== 'NNS') return;
  const tail = chart[end - 1][end], object = tail.get('NNS');
  const objectReadings = pos(words[end - 1]);
  if (!object || tail.has('VBD') || !objectReadings?.some(([part]) => part === 'noun')) return;
  const verbWord = auxiliaryKey(words[end - 2]);
  if (![verbWord, ...fallbackLemmas(verbWord, 'verb')].some(lemma => objectActions.has(lemma)
    || pursuitActions.has(lemma) || nominalRelativeActions.has(lemma))) return;
  if (number !== 'NNS') {
    // A third-person ending fits a singular subject. Check for a plausible complete verb reading.
    const strongObject = !objectReadings.some(([part]) => part === 'verb')
      || needsVerbComplement(verbWord) || needsVerbComplement(words[end - 1]);
    const following = words[end];
    const boundary = !following || /^[.!?:]$/u.test(following);
    // A preverbal adverb, including a comma-delimited one, can precede the finite predicate.
    const closingComma = following === ',' ? words.indexOf(',', end + 1) : -1;
    const aside = closingComma > end + 1 ? chart[end + 1][closingComma] : undefined;
    const reducedAs = aside && commaReducedAsClause(chart, words, pos, end + 1, closingComma);
    const recognizedAside = aside?.has('ADVP') || aside?.has('PP') || reducedAs || asAsideBody(aside?.get('SBAR')?.node);
    let nextAt = completedAside || recognizedAside ? closingComma + 1 : end;
    while (nextAt + 1 < words.length && chart[nextAt][nextAt + 1].has('RB')
      && (adverbs.has(words[nextAt]) || !pos(words[nextAt])?.some(([part]) => part === 'noun' || part === 'verb'))) nextAt++;
    const next = words[nextAt];
    const readings = next && next === next.toLowerCase() ? pos(next) ?? [] : [];
    const pastFollows = next && chart[nextAt][nextAt + 1].has('VBD') && (irregularPast.includes(next)
      || readings.some(([part]) => part === 'verb') && !readings.some(([part]) => part === 'noun'));
    const auxiliaryFollows = next && Object.hasOwn(auxiliaries, next) && ['VBZ', 'VBD'].includes(auxiliaries[next]);
    const modalFollows = next && chart[nextAt][nextAt + 1].has('MD');
    const presentFollows = next && chart[nextAt][nextAt + 1].has('VBZ') && readings.some(([part]) => part === 'verb');
    if (!pastFollows && !auxiliaryFollows && !modalFollows && !(strongObject && (boundary || presentFollows))) return;
  }
  const verbSpan = chart[end - 2][end - 1];
  const predicate = verbSpan.get('VBD') ?? (number === 'NNS' ? verbSpan.get('VBP') ?? verbSpan.get('VB') : verbSpan.get('VBZ'));
  if (!predicate) return;

  const verb = { ...predicate, node: { ...predicate.node, label: predicate.node.label === 'VB' ? 'VBP' : predicate.node.label } };
  return subjectRelative(antecedent, words[markerAt], verb, { cost: object.cost, node: { label: 'NP', children: [object.node] } });
}

function subjectRelative(antecedent: Cell, marker: string, verb: Cell, object?: Cell): Cell {
  const operator = { label: 'WHNP', children: [{ label: /^who$/iu.test(marker) ? 'WP' : 'WDT', children: [{ label: marker, children: [] }] }] };
  const vp = { label: 'VP', children: [verb.node, ...(object ? [object.node] : [])] };
  return { cost: antecedent.cost + verb.cost + (object?.cost ?? 0) + 2, node: { label: 'NP', children: [antecedent.node, {
    label: 'SBAR', children: [operator, { label: 'S', children: [vp] }],
  }] } };
}

function finalSingularRelativePredicate(chart: Map<string, Cell>[][], words: string[], pos: PosLookup, end: number, stop?: Cell): Cell | undefined {
  for (let split = 3; split < end; split++) {
    const markerAt = split - 2, marker = words[markerAt];
    if (!/^(?:that|who|which)$/iu.test(marker)) continue;
    const readings = pos(words[split]);
    if (!readings?.some(([part]) => part === 'noun') || !readings.some(([part]) => part === 'verb')) continue;
    const antecedent = chart[0][markerAt].get('NP'), predicate = chart[split][end].get('VP');
    if (!antecedent || nominalHeadTag(antecedent.node) !== 'NN' || predicate?.node.children[0]?.label !== 'VBZ'
      || antecedent.node.children.some(part => ['CC', ',', 'SBAR'].includes(part.label))) continue;
    const needsComplement = needsVerbComplement(words[split]);
    if (split + 1 === end ? needsComplement : !needsComplement || !hasSingularMatrixObject(predicate.node)) continue;
    const relative = chart[split - 1][split];
    const relativeVerb = relative.get('VBD') ?? relative.get('VBZ');
    if (!relativeVerb || !pos(words[split - 1])?.some(([part]) => part === 'verb')) continue;
    const subject = subjectRelative(antecedent, marker, relativeVerb);
    return { cost: subject.cost + predicate.cost + (stop?.cost ?? 0), node: {
      label: 'S', children: [subject.node, predicate.node, ...(stop ? [stop.node] : [])],
    } };
  }
}

function hasSingularMatrixObject(predicate: RawNode) {
  const [verb, object] = predicate.children;
  return predicate.label === 'VP' && verb?.label === 'VBZ' && object?.label === 'NP'
    && ['DT', 'PRP$'].includes(leftmostTag(object));
}

export function hasMatrixObjectAfterBareRelativeVerb(clause: RawNode) {
  const [subject, predicate] = clause.children;
  const relative = subject?.children.at(-1);
  if (clause.label !== 'S' || subject?.label !== 'NP' || nominalHeadTag(subject) !== 'NN' || !predicate
    || !hasSingularMatrixObject(predicate) || relative?.label !== 'SBAR' || relative.children[0]?.label !== 'WHNP') return false;
  const body = relative.children[1];
  const vp = body && verbPhraseOf(body);
  return Boolean(vp?.children.length === 1 && /^VB/u.test(vp.children[0].label));
}

function finalRelativePredicate(chart: Map<string, Cell>[][], words: string[], end: number, stop?: Cell) {
  let best: Cell | undefined;
  for (let split = 4; split < end; split++) {
    const key = auxiliaryKey(words[split]);
    if (!irregularPast.includes(key) && !(/ed$/u.test(key) && fallbackVerbReadings.has(key))) continue;
    const subject = chart[0][split].get('NP'), predicate = chart[split][end].get('VP');
    const relative = subject?.node.children.at(-1);
    if (!subject || !predicate || relative?.label !== 'SBAR' || leftmostTag(predicate.node) !== 'VBD'
      || predicate.node.children.slice(1).some(part => !['ADVP', 'PRT', 'PP', 'NP-TMP'].includes(part.label))) continue;
    const [operator, body] = relative.children;
    const vp = body && verbPhraseOf(body);
    const verb = vp?.children.find(part => /^VB/u.test(part.label));
    if (!vp || !isFiniteVerbPhrase(vp) || !verb || (vp.children.length > 1 && selectsFiniteClause(leftmostWord(verb)))) continue;
    if (key === 'left' && !body.children.some(part => part.label === 'NP')) continue;
    const gap = operator?.label === 'IN' && leftmostWord(operator) === 'that' ? extractionSite(vp) : undefined;
    if (operator?.label !== 'WHNP' && !isThatDemonstrative(operator) && !(gap && supportsObjectRelative(subject.node, gap))) continue;
    const cost = subject.cost + predicate.cost + (stop?.cost ?? 0);
    if (!best || cost < best.cost) best = { cost, node: {
      label: 'S', children: [subject.node, predicate.node, ...(stop ? [stop.node] : [])],
    } };
  }
  return best;
}

function finiteControlCoordination(chart: Map<string, Cell>[][], words: string[], root: RawNode | undefined, end: number, stop?: Cell) {
  const [remnant, predicate] = root?.label === 'S' ? root.children : [];
  if (!remnant || !['NP', 'INF'].includes(remnant.label) || predicate?.label !== 'VP' || leftmostTag(predicate) !== 'TO') return;
  let best: Cell | undefined;
  for (let middle = 3; middle + 3 < end; middle++) {
    if (!/^(?:and|but|or)$/iu.test(words[middle])) continue;
    const left = chart[0][middle].get('S'), right = chart[middle + 1][end].get('VP');
    const conjunction = chart[middle][middle + 1].get('CC');
    const finite = independentPredicate(left?.node);
    const head = right?.node.children[0];
    const [subject, first] = left?.node.children ?? [];
    if (!left || !right || !conjunction || !finite || head?.label !== finite.label
      || subject?.label !== 'NP' || first?.label !== 'VP' || left.node.children.length !== 2) continue;
    const [, controller, infinitive] = right.node.children;
    if (controller?.label !== 'NP' || infinitive?.label !== 'VP' || leftmostTag(infinitive) !== 'TO'
      || !takesObjectControl(leftmostWord(head))) continue;
    const cost = left.cost + right.cost + conjunction.cost + coordinationCost.VP + (stop?.cost ?? 0);
    if (!best || cost < best.cost) best = { cost, node: { label: 'S', children: [
      subject, { label: 'VP', children: [first, conjunction.node, right.node] }, ...(stop ? [stop.node] : []),
    ] } };
  }
  return best;
}

function finitePredicateBeforeRemnant(chart: Map<string, Cell>[][], root: RawNode | undefined, end: number, stop?: Cell) {
  const body = root?.label === 'S' ? root.children.filter(part => part !== stop?.node) : [];
  if (body.length !== 2 || body[0].label !== 'NP' || body[1].label !== 'ADVP') return;
  const remnant = body[0];
  const fused = isFusedDeterminer(remnant);
  const last = remnant.children.at(-1);
  const lastWord = rightmostPreterminal(remnant);
  const participle = lastWord.label === 'JJ' && (last?.label === 'JJ' || last?.label === 'NOM') ? leftmostWord(lastWord) : '';
  const shiftedVerb = /ed$/u.test(participle)
    && [participle, ...fallbackLemmas(participle, 'verb')].some(lemma => fallbackVerbReadings.has(lemma)) ? participle : undefined;
  if (!fused && !shiftedVerb && last?.label !== 'PP') return;
  let best: Cell | undefined;
  for (let split = 1; split < end; split++) {
    const subject = chart[0][split].get('NP'), predicate = chart[split][end].get('VP');
    if (!subject || !predicate) continue;
    if (fused ? split !== 1 : headWord(subject.node) !== headWord(remnant)
      || (shiftedVerb ? leftmostWord(predicate.node) !== shiftedVerb : subject.node.children.at(-1)?.label !== 'PP')) continue;
    const finite = leftmostTag(predicate.node);
    const plural = isPluralSubject(subject.node);
    const supported = shiftedVerb ? ['VBD', 'VBN'].includes(finite) : isFiniteVerbPhrase(predicate.node) || finite === 'VB' && plural;
    if (finite === 'VBZ' && plural || !supported) continue;
    const cost = subject.cost + predicate.cost + (stop?.cost ?? 0);
    if (!best || cost < best.cost) best = { cost, node: {
      label: 'S', children: [subject.node, predicate.node, ...(stop ? [stop.node] : [])],
    } };
  }
  return best;
}

function normalizeSentence(node: RawNode, words: string[]) {
  const root = normalize(node);
  const [nominal, ...terminal] = root.children;
  const relative = nominal?.label === 'NP' ? nominal.children.at(-1) : undefined;
  if (root.label === 'S' && relative?.label === 'SBAR' && terminal.every(part => part.label === '.')) {
    const [operator, clause] = relative.children;
    const vp = clause && verbPhraseOf(clause);
    if ((operator?.label === 'WHNP' || isThatDemonstrative(operator)) && vp && isFiniteVerbPhrase(vp)
      && vp.children.some(part => part.label === 'NP')) {
      return { label: 'NP', children: [...nominal.children, ...terminal] };
    }
  }
  // Sentence-final punctuation scopes over the matrix clause, including its final complement.
  const quoted = root.children.length === 3 && root.children[0].label === '``' && root.children[2].label === "''";
  const clause = quoted ? root.children[1] : root;
  if (['S', 'SQ', 'SBARQ'].includes(clause.label) && /^[.!?]+$/u.test(words.at(quoted ? -2 : -1) ?? '')) {
    let owner = clause;
    while (owner.children.at(-1)?.children.at(-1)?.children.length) owner = owner.children.at(-1)!;
    if (owner !== clause && owner.children.length > 1 && owner.children.at(-1)?.label === '.') {
      clause.children.push(owner.children.pop()!);
    }
  }
  // The overt subject of a matrix declarative licenses a finite lexical predicate.
  const subjectAt = root.label === 'S' ? root.children.findIndex(child => child.label === 'NP') : -1;
  const predicate = subjectAt >= 0 ? root.children[subjectAt + 1] : undefined;
  const verb = predicate?.label === 'VP' ? predicate.children[0] : undefined;
  if (verb?.label === 'VB' && isPluralSubject(root.children[subjectAt])) verb.label = 'VBP';
  if (verb?.label === 'VBN' && /ed$/iu.test(firstWord(verb)?.label ?? '')) verb.label = 'VBD';
  return root;
}

function quotedReportingQuestion(words: string[], start: number, end: number, chart: Map<string, Cell>[][]) {
  const question = chart[start][end].get('SQ');
  if (question && invertedReportingQuestion(question.node)) return question;
  if (end - start < 3 || !auxiliaryWords.test(auxiliaryKey(words[start]))) return;
  const tags = chart[start][start + 1];
  const auxiliary = tags.get('MD') ?? tags.get('VBD') ?? tags.get('VBZ') ?? tags.get('VBP');
  if (!auxiliary) return;
  const negated = auxiliaryKey(words[start + 1]) === "n't";
  const negation = negated ? chart[start + 1][start + 2].get('RB') : undefined;
  if (negated && !negation) return;
  const subjectStart = start + 1 + Number(negated);
  let best: Cell | undefined;
  // If the winning SQ obscures a recipient or contraction, test the local subject/VP split.
  for (let split = subjectStart + 1; split < end; split++) {
    const subject = chart[subjectStart][split].get('NP'), predicate = chart[split][end].get('VP');
    if (!subject || !predicate || !reportingPredicate(predicate.node)) continue;
    const cost = auxiliary.cost + (negation?.cost ?? 0) + subject.cost + predicate.cost;
    if (!best || cost < best.cost) best = { cost, node: { label: 'SQ', children: [
      auxiliary.node, ...(negation ? [negation.node] : []), subject.node, predicate.node,
    ] } };
  }
  return best;
}

// Quoted speech and the following reporting clause have separate predicates.
function bareQuotedResponse(span: ReadonlyMap<string, Cell>, word: string, exclamative: boolean) {
  const interjection = span.get('UH');
  if (interjection) return { ...interjection, node: { label: 'INTJ', children: [interjection.node] } };
  if (/^(?:absolutely|certainly|definitely|exactly|indeed|maybe|perhaps|surely)$/iu.test(word)) {
    return span.get('ADVP') ?? { cost: 0.1, node: { label: 'ADVP', children: [{ label: 'RB', children: [{ label: word, children: [] }] }] } };
  }
  if (exclamative) {
    const adjective = span.get('ADJP');
    if (adjective?.node.children[0]?.label === 'JJ') return adjective;
  }
}

function leadingQuotation(words: string[], end: number | undefined, chart: Map<string, Cell>[][], pos?: PosLookup): Cell | undefined {
  if (end === undefined || end < 2 || words[0] === '(' || end + 1 >= words.length) return;
  let matrix = chart[end + 1][words.length].get('S');
  const verb = matrix?.node.children.find(child => child.label === 'VP');
  const first = end + 1, last = words.length;
  const finalStop = chart[last - 1][last].get('.');
  const subjectEnd = finalStop ? last - 1 : last;
  const question = !finalStop || words[last - 1].includes('?') ? quotedReportingQuestion(words, first, subjectEnd, chart) : undefined;
  const report = words[first].toLowerCase();
  if (question) {
    matrix = { cost: question.cost + (finalStop?.cost ?? 0), node: {
      label: 'S', children: [question.node, ...(finalStop ? [finalStop.node] : [])],
    } };
  } else if (first + 1 < subjectEnd && isReportingVerb(report)) {
    // In quoted-speech inversion the postverbal nominal is the reporting subject.
    const subject = chart[first + 1][subjectEnd].get('NP');
    const tag = chart[first][first + 1];
    const finite = tag.get('VBD') ?? tag.get('VBZ') ?? tag.get('VBP');
    if (subject && finite) matrix = { cost: finite.cost + subject.cost, node: { label: 'SINV', children: [
      { label: 'VP', children: [finite.node] }, subject.node, ...(finalStop ? [finalStop.node] : []),
    ] } };
  }
  if (!matrix || !question && matrix.node.label !== 'SINV' && (matrix.node.children[0]?.label !== 'NP'
    || !reportingPredicate(verb))) return;

  const stop = chart[end - 1][end].get('.') ?? chart[end - 1][end].get(',');
  const beforeStop = stop ? end - 1 : end;
  const ellipsis = words[beforeStop] === ',' && /^\.{3,}$/u.test(words[beforeStop - 1])
    ? chart[beforeStop - 1][beforeStop].get('.') : undefined;
  const contentEnd = beforeStop - Number(Boolean(ellipsis));
  const content = chart[1][contentEnd];
  const single = contentEnd === 2;
  const word = words[1].toLowerCase();
  const response = single && /^(?:okay|ok|thanks|hello|hi|goodbye)$/u.test(word)
    ? { node: { label: 'UH', children: [{ label: words[1], children: [] }] }, cost: 0 }
    : single ? bareQuotedResponse(content, words[1], Boolean(stop && words[end - 1].includes('!'))) : undefined;
  const name = single && content.has('NNP') && !verbishKey(word, pos?.(word) ?? []) ? content.get('NP') : undefined;
  const punctuationQuestion = words[end - 1].includes('?');
  const command = !punctuationQuestion ? quotedCommand(content) : undefined;
  const whQuestion = content.get('SBARQ');
  const statement = content.get('S');
  const [opener, matrixClause] = statement?.node.children ?? [];
  const temporalClause = opener?.label === 'ADJX' ? opener.children[0] : opener;
  // A separate finite matrix clause makes a comma-delimited “when” opener temporal.
  const temporal = word === 'when' && opener?.children.at(-1)?.label === ',' && temporalClause?.label === 'SBAR'
    && independentPredicate(temporalClause.children[1]) && independentPredicate(matrixClause) ? statement : undefined;
  const phrase = response ?? (punctuationQuestion ? whQuestion : temporal) ?? content.get('WHNP') ?? name ?? command ?? whQuestion
    ?? statement ?? content.get('NP') ?? content.get('VP');
  if (!phrase) return;
  const fullClause = ['S', 'SBARQ'].includes(phrase.node.label);
  const fragment = phrase.node.label === 'UH' ? { label: 'INTJ', children: [phrase.node] } : phrase.node;
  const speech = { label: fullClause ? phrase.node.label : 'FRAG', children: [
    { label: '``', children: [{ label: words[0], children: [] }] },
    ...(fullClause ? phrase.node.children : [fragment]), ...(ellipsis ? [ellipsis.node] : []), ...(stop ? [stop.node] : []),
    { label: "''", children: [{ label: words[end], children: [] }] },
  ] };
  return { cost: matrix.cost + phrase.cost, node: { label: matrix.node.label, children: [speech, ...matrix.node.children] } };
}

// Base nominals are folded into the NP so prenominal material is flat, as in PTB II.
// Place traces after building the clause that contains them.
const whLabels = new Set(['WHNP', 'WHADVP', 'WHADJP', 'WHPP', 'WDT', 'WP', 'WP$', 'WRB']);
const complementLabels = new Set(['NP', 'PP', 'SBAR', 'S', 'ADJP', 'PRP']);

function firstWord(node: RawNode | undefined): RawNode | undefined {
  if (!node) return undefined;
  if (!node.children.length) return node;
  for (const child of node.children) {
    const found = firstWord(child);
    if (found) return found;
  }
  return undefined;
}

function nominalHeadTag(node: RawNode): string {
  while (node.children.length && node.children[0].children.length) node = node.children[headIndex(node)];
  return node.label;
}

function isFusedDeterminer(node: RawNode) {
  return fusedDeterminerHeads.has(leftmostWord(node)) && /^(?:PDT|DT)$/u.test(leftmostTag(node));
}

function isPluralSubject(node: RawNode) {
  return ['NNS', 'NNPS'].includes(nominalHeadTag(node))
    || node.children.length === 1 && isFusedDeterminer(node) && leftmostWord(node) === 'both';
}

function headWord(node: RawNode): RawNode {
  while (node.children.length) node = node.children[headIndex(node)];
  return node;
}

function contentVerbPhrase(node: RawNode) {
  while (node.label === 'VP') {
    const head = node.children[contentHeadIndex(node)];
    if (head?.label !== 'VP') break;
    node = head;
  }
  return node;
}

function contentVerbWord(node: RawNode) {
  const predicate = contentVerbPhrase(node);
  return leftmostWord(predicate.label === 'VP' ? predicate.children[contentHeadIndex(predicate)] ?? predicate : predicate);
}

function verbPhraseOf(clause: RawNode): RawNode | undefined {
  if (clause.label === 'VP') return clause;
  return clause.children.find(child => child.label === 'VP');
}

function isThatDemonstrative(node: RawNode | undefined): node is RawNode {
  return node?.label === 'NP' && node.children.length === 1 && node.children[0].label === 'DT' && leftmostWord(node) === 'that';
}

function numericApproximation(node: RawNode) {
  return node.label === 'PP' && approximators.includes(leftmostWord(node))
    && node.children[1]?.label === 'NP' && /^CD$/u.test(leftmostTag(node.children[1]));
}

function hasComplement(vp: RawNode) {
  // An existing trace already marks the gap, so the clause is not missing a complement.
  return vp.children.some(child => complementLabels.has(child.label) || child.label === 'VP' || isTraceLabel(child.label));
}

function objectBeforePreposition(vp: RawNode) {
  const pp = vp.children.find(child => child.label === 'PP');
  if (!pp || vp.children.some(child => child !== pp && complementLabels.has(child.label))) return false;
  const verb = firstWord(vp.children.find(child => /^VB/u.test(child.label)))?.label.toLowerCase();
  const prep = firstWord(pp)?.label.toLowerCase();
  return verb && prep && selectsObjectPP(verb, prep);
}

// A nominal filler can supply the missing object of "put _ on the table".
function particleWithLocativeObject(vp: RawNode) {
  const [verb, particle, object, ...rest] = vp.children;
  return vp.label === 'VP' && /^VB/u.test(verb?.label ?? '') && particle?.label === 'PRT'
    && particle.children.length === 1 && particle.children[0].label === 'RP' && object?.label === 'NP'
    && rest.every(part => ['ADVP', 'NP-TMP', 'PP'].includes(part.label))
    && selectsObjectPP(leftmostWord(verb), leftmostWord(particle));
}

const adjunctPrepositions = new Set('after at before during in inside near on outside under with'.split(' '));

function allowsObjectBeforeAdjunct(vp: RawNode) {
  const complements = vp.children.filter(child => complementLabels.has(child.label));
  if (!complements.length || complements.some(child => child.label !== 'PP' || !adjunctPrepositions.has(leftmostWord(child)))) return false;
  const verb = vp.children.find(child => /^VB/u.test(child.label));
  if (!verb) return false;
  const word = leftmostWord(verb);
  return [word, ...fallbackLemmas(word, 'verb')].some(lemma =>
    objectActions.has(lemma) || plainObjectVerbs.has(lemma) || nominalRelativeActions.has(lemma) || pursuitActions.has(lemma) || /^(?:file|get|meet|win)$/u.test(lemma));
}

const recipientNouns = new Set('apprentice boy brother child clerk client colleague coworker customer doctor employee father friend girl guard guest librarian man mother neighbour neighbor nurse owner partner person pupil recipient sister student teacher visitor woman worker'.split(' '));
const transferredNouns = new Set('advice cash gift information money present reward'.split(' '));

function transferRole(nominal: RawNode) {
  const word = leftmostWord(headWord(nominal));
  const readings = [word, ...fallbackLemmas(word, 'noun')];
  if (/^(?:me|you|him|her|us)$/u.test(word) || readings.some(lemma => recipientNouns.has(lemma))) return 'recipient';
  if (readings.some(lemma => artifactNouns.has(lemma) || writtenObjects.has(lemma) || transferredNouns.has(lemma))) return 'theme';
}

function doubleObjectPosition(vp: RawNode, wh: RawNode | undefined) {
  if (!wh) return;
  // In a relative, the preceding noun supplies the role left unspecified by "that".
  const antecedent = wh.label === 'NP' ? wh : undefined;
  const marker = antecedent ? '' : leftmostWord(wh);
  if (!antecedent && !/^(?:what|who|whom|which|whose)$/u.test(marker)) return;
  const verb = vp.children.find(child => /^VB/u.test(child.label));
  const objects = vp.children.filter(child => complementLabels.has(child.label));
  if (!verb || !takesDoubleObject(leftmostWord(verb))) return;
  if (!objects.length && verb.label === 'VBN' && (marker === 'what' || antecedent && transferRole(antecedent) === 'theme')) {
    const recipient = vp.children.findIndex(child => child.label === 't' || isTraceLabel(child.label));
    if (recipient >= 0) return recipient + 1;
  }
  if (objects.length !== 1 || objects[0].label !== 'NP') return;
  const object = vp.children.indexOf(objects[0]);
  if (marker === 'what') return object + 1;
  if (marker === 'who' || marker === 'whom') return object;
  // A determiner alone gives no evidence about the role of its noun phrase.
  const nominal = antecedent ?? wh.children.find(part => ['NOM', 'NP'].includes(part.label) || /^NN/u.test(part.label));
  if (!nominal) return;
  const missing = transferRole(nominal);
  const overt = transferRole(objects[0]);
  if (missing === 'recipient' && overt === 'theme') return object;
  if (missing === 'theme' && overt === 'recipient') return object + 1;
}

// A locative can compete with an adverb or particle until a nominal extraction site is known.
function strandedLocative(vp: RawNode) {
  const [verb, object, tail] = vp.children;
  const modifier = tail ?? object;
  if (vp.label !== 'VP' || vp.children.length < 2 || vp.children.length > 3 || !/^VB/u.test(verb.label)
    || !['ADVP', 'ADJP', 'PRT'].includes(modifier.label) || modifier.children.length !== 1
    || !['RB', 'JJ', 'RP'].includes(modifier.children[0].label)) return;
  const prep = leftmostWord(modifier);
  if (prep !== 'in' && prep !== 'on' && prep !== 'at') return;
  const predicate = leftmostWord(verb);
  if (tail) return object.label === 'NP' && selectsObjectPP(predicate, prep) ? modifier : undefined;
  if ([predicate, ...fallbackLemmas(predicate, 'verb')].some(lemma => /^(?:live|reside|dwell|stay|sleep|sit|stand|work)$/u.test(lemma))) return modifier;
}

function prepositionGap(site: RawNode) {
  // The chart can also tag a lone locative as an adverb or adjective before extraction.
  return ['PP', 'ADVP', 'ADJP', 'PRT'].includes(site.label);
}

// Follow auxiliary projections before locating an object or a stranded preposition.
function extractionSite(vp: RawNode, overtObject = false, wh?: RawNode): RawNode | undefined {
  if (vp.children.some(child => child.label === 'CC' || child.label === 'CONJP')) return;
  const nested = vp.children.find(child => child.label === 'VP');
  if (nested) {
    const complement = vp.children.filter(child => ['NP', 'PP', 'SBAR', 'S'].includes(child.label));
    const bareSelector = vp.children.find(child => /^VB/u.test(child.label));
    if (bareSelector && leftmostTag(nested) === 'VB' && complement.length === 1 && complement[0].label === 'NP'
      && permissiveForms.has(leftmostWord(bareSelector))) return extractionSite(nested, overtObject, wh);
    if (wh && leftmostTag(nested) === 'TO' && (complement.length === 0 || complement.length === 1 && complement[0].label === 'NP')) {
      const selector = vp.children.find(child => /^VB/u.test(child.label));
      const word = selector && leftmostWord(selector);
      if (word && takesObjectControl(word)) {
        return complement.length ? extractionSite(nested, overtObject, wh) : vp;
      }
    }
    return complement.length ? undefined : extractionSite(nested, overtObject, wh);
  }
  const stranded = vp.children.find(child => child.label === 'PP' && child.children.length === 1 && ['IN', 'TO'].includes(child.children[0].label));
  if (stranded) return stranded;
  if (overtObject && wh) {
    const nominal = wh.label === 'WHNP' ? wh.children.find(child => child.label === 'NOM' || child.label === 'NP') ?? wh : wh;
    if (!timeNouns.has(leftmostWord(headWord(nominal)))) {
      const locative = strandedLocative(vp);
      if (locative) return locative;
      if (particleWithLocativeObject(vp)) return vp;
    }
  }
  const complement = vp.children.find(child => child.label === 'SBAR' && child.children[0]?.label === 'IN' && firstWord(child.children[0])?.label.toLocaleLowerCase('en') === 'that');
  const zeroComplement = vp.children.find(child => child.label === 'SBAR' && child.children.length === 1 && finiteClause(child.children[0]));
  const clause = (complement ?? zeroComplement)?.children.find(child => child.label === 'S') ?? vp.children.find(child => child.label === 'S' && finiteClause(child));
  const embedded = clause && verbPhraseOf(clause);
  if (clause && embedded && !vp.children.some(child => child !== clause && ['NP', 'PP', 'S', 'ADJP'].includes(child.label))) {
    // A zero-complementizer subject gap belongs inside the embedded clause.
    if (!complement && !clause.children.some(child => ['NP', 'PRP', 'EX'].includes(child.label))) return clause;
    return extractionSite(embedded, overtObject, wh);
  }
  return !hasComplement(vp) || overtObject && (objectBeforePreposition(vp) || allowsObjectBeforeAdjunct(vp)
    || doubleObjectPosition(vp, wh) !== undefined) ? vp : undefined;
}

function isAdverbialWh(node: RawNode): boolean {
  return node.label === 'WHADVP' && (node.children.length === 1 || firstWord(node)?.label.toLocaleLowerCase('en') === 'how' && node.children.some(child => ['ADJP', 'ADVP'].includes(child.label)));
}

// A fronted predicative adjective leaves an AP slot after the copula, not an adverbial slot.
function copularGapSite(clause: RawNode, vp: RawNode | undefined): RawNode | undefined {
  const site = vp ? extractionSite(vp) : clause;
  if (!site?.children.some(child => /^VB/u.test(child.label) && beWords.has(auxiliaryKey(firstWord(child)?.label ?? '')))) return;
  if (site.label === 'VP') return !hasComplement(site) ? site : undefined;
  if (site.label === 'SQ' && site.children.filter(child => child.label === 'NP').length === 1 && !site.children.some(child => ['VP', 'ADJP', 'PP'].includes(child.label))) return site;
}

function whPredicateSite(wh: RawNode | undefined, clause: RawNode, vp: RawNode | undefined) {
  if (!wh || wh.label !== 'WHADJP' && !(wh.label === 'WHADVP' && ['how', 'where', 'when'].includes(firstWord(wh)?.label.toLowerCase() ?? ''))) return;
  return copularGapSite(clause, vp);
}

// A trace is the empty node the moved constituent left behind; it is filled in by the index pass.
function trace(): RawNode {
  return { label: 't', children: [] };
}

// A nominal object precedes trailing adjuncts at its own extraction site.
function insertNominalGap(site: RawNode, gap: RawNode, wh?: RawNode) {
  if (site.label === 'S') { site.children.unshift(gap); return; }
  if (prepositionGap(site)) {
    if (site.label !== 'PP') { site.label = 'PP'; site.children[0].label = 'IN'; }
    site.children.push(gap);
    return;
  }
  const doubleObject = doubleObjectPosition(site, wh);
  if (doubleObject !== undefined) { site.children.splice(doubleObject, 0, gap); return; }
  if (particleWithLocativeObject(site)) {
    const [, particle, object] = site.children;
    site.children.splice(1, 2, gap, { label: 'PP', children: [{ ...particle.children[0], label: 'IN' }, object] });
    return;
  }
  const verb = site.children.findIndex(child => /^VB/u.test(child.label));
  const adjunct = verb < 0 ? -1 : site.children.findIndex((child, index) =>
    index > verb && (['ADVP', 'NP-TMP', 'PP'].includes(child.label) || child.label === 'VP' && leftmostTag(child) === 'TO'));
  site.children.splice(adjunct < 0 ? site.children.length : adjunct, 0, gap);
}

// Index the wh-nominal inside a fronted phrase, never its preposition or complementizer.
function fillerOf(node: RawNode | undefined): RawNode | undefined {
  if (!node) return undefined;
  if (['WP', 'WP$', 'WDT', 'WRB'].includes(node.label)) {
    const word = firstWord(node);
    if (word && /^(?:wh(?:at|ich|o|om|ose|ere|en|y)|how)(?:ever)?$/iu.test(word.label) && word.label.toLowerCase() !== 'whoever') return word;
  }
  for (const child of node.children) {
    const word = fillerOf(child);
    if (word) return word;
  }
}

function frontedPredicate(clause: RawNode) {
  if (clause.label !== 'S') return;
  const [topic, second] = clause.children;
  const comma = second?.label === ',';
  if (!topic || !(topic.label === 'ADJP' || topic.label === 'NP' && comma)) return;
  const [subject, predicate] = clause.children.slice(comma ? 2 : 1);
  const verb = predicate?.children[0];
  if (subject?.label !== 'NP' || predicate?.label !== 'VP' || !verb || !/^VB/u.test(verb.label)) return;
  const word = auxiliaryKey(firstWord(verb)?.label ?? '');
  if (!beWords.has(word) && !(topic.label === 'ADJP' && /^(?:look|sound|seem)(?:s|ed)?$/u.test(word))) return;
  const adjunctsOnly = predicate.children.slice(1).every(child => ['ADVP', 'NP-TMP'].includes(child.label)
    || child.label === 'NP' && /^(?:day|week|month|year|night|morning|afternoon|evening)$/iu.test(headWord(child).label)
    || child.label === 'PP' && topic.label === 'ADJP');
  if (!adjunctsOnly) return;
  const gap = trace();
  predicate.children.splice(1, 0, { label: topic.label, children: [gap] });
  return { trace: gap, filler: headWord(topic) };
}

function expletivePassive(subject: RawNode, passive: RawNode) {
  if (subject.children.some(child => child.label === 'EX')) return true;
  return firstWord(subject)?.label.toLowerCase() === 'it'
    && passive.children.some(child => child.label === 'SBAR' && firstWord(child)?.label.toLowerCase() === 'that')
    && passive.children.some(child => child.label === 'VBN' && /^(?:said|thought|believed|reported|assumed|expected|known)$/iu.test(firstWord(child)?.label ?? ''));
}

// A stranded preposition or a concrete antecedent with a transitive reading supports relative that.
const objectActions = new Set('borrow build buy carry choose clean collect design fix lend make open own paint purchase read repair replace return sell use visit wash wear write'.split(' '));
const writtenObjects = new Set('article essay letter manuscript message note paper poem text'.split(' '));
const pursuitActions = new Set(['chase', 'pursue']);
const nominalRelativeActions = new Set('catch eat fill follow grow hunt inspect observe pack plant print see study train watch'.split(' '));
const contentObjectActions = new Set('discuss express make propose reject revise write'.split(' '));
// Common verbs with a complement in every recorded Open English WordNet 2025 frame.
const complementVerbs = new Set('borrow chase collect crane fix inspect own plant repair replace silence'.split(' '));
function needsVerbComplement(word: string) {
  const key = auxiliaryKey(word);
  return complementVerbs.has(key) || fallbackLemmas(key, 'verb').some(lemma => complementVerbs.has(lemma));
}
function supportsObjectRelative(antecedent: RawNode, site: RawNode) {
  const noun = headWord(antecedent).label.toLowerCase();
  const verb = firstWord(site.children.find(child => /^VB/u.test(child.label)))?.label.toLowerCase();
  const readings = verb ? [verb, ...fallbackLemmas(verb, 'verb')] : [];
  if (site.label === 'PP') return true;
  if (propositionalNoun.test(noun)) return readings.some(word => contentObjectActions.has(word));
  if (prepositionGap(site)) return true;
  if (objectBeforePreposition(site) || particleWithLocativeObject(site)) return true;
  // The same lexical object frames license an extracted object at an open argument site.
  if (site.label === 'VP' && readings.some(word => plainObjectVerbs.has(word))) return true;
  if (site.label === 'VP' && verb && /^(?:have|has|had)$/u.test(verb)) return true;
  // Pursuit verbs also take people and animals as their objects.
  if (site.label === 'VP' && !propositionalNoun.test(noun) && readings.some(word => pursuitActions.has(word))) return true;
  if (![noun, ...fallbackLemmas(noun, 'noun')].some(word => artifactNouns.has(word) || writtenObjects.has(word))) return false;
  return site.label === 'VP' && readings.some(word => objectActions.has(word) || nominalRelativeActions.has(word) || takesDoubleObject(word));
}

export function matrixVerbAfterBareRelativeObject(clause: RawNode) {
  const [subject, predicate] = clause.children;
  const relative = subject?.children.at(-1);
  if (clause.label !== 'S' || subject?.label !== 'NP' || predicate?.label !== 'VP'
    || relative?.label !== 'SBAR' || relative.children[0]?.label !== 'WHNP') return;
  const tag = nominalHeadTag(subject), verb = predicate.children[0];
  if (!(tag === 'NNS' && verb?.label === 'VBP' || tag === 'NN' && verb?.label === 'VBZ')) return;
  const body = relative.children[1];
  const object = body && verbPhraseOf(body)?.children.at(-1);
  if (object?.label === 'NP' && object.children.length === 1 && object.children[0].label === 'NNS') return verb;
}

function relativeBoundaryWords(node: RawNode): string {
  return node.children.length ? node.children.map(relativeBoundaryWords).filter(Boolean).join(' ')
    : isTraceLabel(node.label) ? '' : withoutIndex(node.label);
}

function nounHeadedPredicate(node: RawNode): RawNode | undefined {
  if (node.label === 'VP' && /^(?:NN|NNS)$/u.test(node.children[0]?.label ?? '')) return node;
  for (const child of node.children) { const match = nounHeadedPredicate(child); if (match) return match; }
}

export function recoverModelRelativeBoundary(input: string, root: RawNode) {
  const [modelSubject, modelPredicate, ...rest] = root.children;
  const modelRelative = modelSubject?.children.at(-1);
  if (root.label === 'S' && modelSubject?.label === 'NP' && modelPredicate?.label === 'VP') {
    const modelAside = modelPredicate.children.at(-1);
    const isNounTaggedMain = /^(?:NN|NNS)$/u.test(modelPredicate.children[0]?.label ?? '')
      && modelAside?.label === 'ADVP' && discourseAdverb.test(leftmostWord(modelAside))
      && modelPredicate.children.at(-2)?.label === ',';
    const isAsideInsideRelative = modelRelative?.label === 'SBAR' && modelRelative.children[0]?.label === 'WHNP'
      && / , as [^,]+ ,/iu.test(relativeBoundaryWords(modelRelative));
    const bareParticiple = modelRelative?.label === 'SBAR' && modelRelative.children[0]?.label.startsWith('WH')
      && modelPredicate.children[0]?.label === 'VBN';
    if (isNounTaggedMain || isAsideInsideRelative || bareParticiple) {
      let chart: RawNode;
      try { chart = parseTaggedSentence(input); } catch { return; }
      const [subject, predicate] = chart.children;
      const tail = chart.children.find(part => part.label === 'PRN' && part.children[0]?.label === ',' && part.children.length === 2);
      if (chart.label === 'S' && subject?.label === 'NP' && predicate && isFiniteVerbPhrase(predicate)
        && relativeBoundaryWords(chart) === relativeBoundaryWords(root)
        && (isNounTaggedMain && tail && leftmostWord(predicate) === leftmostWord(modelPredicate)
          || isAsideInsideRelative && asAsideBody(commaDelimitedAdjunct(predicate.children[0]))
            && leftmostWord(predicate.children.find(part => /^VB/u.test(part.label)) ?? predicate) === leftmostWord(modelPredicate)
          || bareParticiple && predicate.children[0]?.label === 'VBD' && relativeBoundaryWords(predicate) === relativeBoundaryWords(modelPredicate))) return chart;
    }
  }
  const relativeBody = modelRelative?.children[1];
  const relativeVp = relativeBody && verbPhraseOf(relativeBody);
  if (root.label === 'S' && modelSubject?.label === 'NP' && nominalHeadTag(modelSubject) === 'NN'
    && modelRelative?.label === 'SBAR' && modelRelative.children[0]?.label === 'WHNP'
    && relativeVp?.children.length === 1 && modelPredicate?.label === 'VP' && modelPredicate.children.length === 1
    && modelPredicate.children[0].label === 'VBZ' && rest.every(part => part.label === '.')
    && [relativeVp, modelPredicate].some(part => needsVerbComplement(leftmostWord(part)))) {
    let chart: RawNode;
    try { chart = parseTaggedSentence(input); } catch { return; }
    if (chart.label === 'NP' && relativeBoundaryWords(chart) === relativeBoundaryWords(root)) return chart;
  }
  const nounPredicate = nounHeadedPredicate(root);
  if (nounPredicate) {
    // A model can label the main verb as a noun after the relative's bare plural object.
    let chart: RawNode;
    try { chart = parseTaggedSentence(input); } catch { return; }
    const finite = matrixVerbAfterBareRelativeObject(chart);
    if (finite && relativeBoundaryWords(chart.children[1]) === relativeBoundaryWords(nounPredicate)
      && relativeBoundaryWords(chart) === relativeBoundaryWords(root)) {
      chart.children[1] = { label: 'VP', children: [finite, ...nounPredicate.children.slice(1)] };
      return chart;
    }
  }
  if (root.label === 'FRAG' && root.children.slice(1).some(part => part.label !== '.')) return;
  const subject = root.label === 'FRAG' || root.label === 'S' && root.children.slice(1).every(part => part.label === '.') ? root.children[0] : root;
  if (subject?.label !== 'NP') return;
  const relative = subject.children.findLast(part => part.label !== '.');
  if (relative?.label !== 'SBAR' || relative.children.length !== 2) return;
  const [operator, body] = relative.children;
  const whCategory = operator.label === 'IN' && leftmostWord(operator) === 'that' ? 'WHNP' : operator.label;
  if (!['WHNP', 'WHPP', 'WHADVP'].includes(whCategory)) return;
  const vp = verbPhraseOf(body);
  if (!vp) return;
  const [relativeVerb, possibleMain, possibleObject] = vp.children;
  if (vp.children.length === 3 && /^VB/u.test(relativeVerb.label) && possibleObject.label === 'NP'
    && ['VP', 'NP'].includes(possibleMain.label) && possibleMain.children.length === 1
    && ['VBZ', 'NNS'].includes(possibleMain.children[0].label)
    && ['DT', 'PRP$'].includes(leftmostTag(possibleObject))) {
    let chart: RawNode;
    try { chart = parseTaggedSentence(input); } catch { return; }
    if (hasMatrixObjectAfterBareRelativeVerb(chart)
      && relativeBoundaryWords(chart.children[1]) === [possibleMain, possibleObject].map(relativeBoundaryWords).join(' ')
      && relativeBoundaryWords(chart) === relativeBoundaryWords(root)) return chart;
  }
  const [verb, tail] = vp.children;
  if (vp.children.length !== 2 || !/^VB/u.test(verb.label)) return;
  const embedded = tail.label === 'SBAR' && tail.children.length === 1 ? tail.children[0] : tail;
  const [first, second] = embedded.children;
  const object = embedded.label === 'S' && embedded.children.length === 2 && first.label === 'NP' ? first : undefined;
  const matrix = object ? second : embedded.label === 'S' && embedded.children.length === 1 ? first : embedded;
  if (object) {
    if (!isFiniteVerbPhrase(matrix)) return;
    // Preserve selected content clauses except where the noun is a likely direct object and the
    // separate predicate identifies the relative's antecedent.
    const barePlural = object.children.length === 1 && object.children[0].label === 'NNS' && needsVerbComplement(leftmostWord(object));
    if (selectsFiniteClause(leftmostWord(verb)) && !barePlural && !(supportsObjectRelative(object, vp)
      && beWords.has(leftmostWord(matrix)) && matrix.children[1]?.label === 'NP'
      && leftmostTag(matrix.children[1]) === 'PRP$')) return;
  } else if (!['VP', 'ADVP', 'X'].includes(matrix.label) || !irregularPast.includes(leftmostWord(matrix))
    && (whCategory === 'WHNP' || selectsFiniteClause(leftmostWord(verb)) && !isAttestedParticiple(leftmostWord(matrix)))) return;

  // Require the independent chart to put exactly the same predicate outside the relative.
  let chart: RawNode;
  try { chart = parseTaggedSentence(input); } catch { return; }
  const [chartSubject, chartPredicate] = chart.children;
  const chartRelative = chartSubject?.children.at(-1);
  if (chart.label !== 'S' || chartSubject?.label !== 'NP' || chartRelative?.label !== 'SBAR' || chartRelative.children[0]?.label !== whCategory
    || !chartPredicate || !isFiniteVerbPhrase(chartPredicate)) return;
  if (relativeBoundaryWords(chartPredicate) === relativeBoundaryWords(matrix) && relativeBoundaryWords(chart) === relativeBoundaryWords(root)) return chart;
}

/**
 * Adds movement traces and coindexes each with its antecedent. The pass runs after the tree is
 * complete because a trace's position depends on the clause shape: an object relative puts it at
 * the end of the verb phrase, a passive puts it in the object slot of the participle, and a
 * subject gap puts it at the left edge of the clause.
 */
export function indexMovement(root: RawNode, source: 'chart' | 'model' = 'chart'): RawNode {
  const pairs: { trace: RawNode; filler: RawNode }[] = [];
  const reserved = new Set<number>();
  // Nested clauses and nominals own their extraction gaps.
  const lowerHasTrace = (node: RawNode): boolean => node.children.some(child => isTraceLabel(child.label) || pairs.some(pair => pair.trace === child) || !['NP', 'SBAR', 'S', 'SQ', 'SBARQ'].includes(child.label) && lowerHasTrace(child));
  const walk = (node: RawNode, insideNominal: boolean, previous?: RawNode, parent?: RawNode): RawNode => {
    const originalIndex = labelIndex(node.label);
    if (originalIndex !== undefined) reserved.add(originalIndex);
    const children: RawNode[] = [];
    node.children.forEach((child, index) => children.push(walk(child, node.label === 'NP' || (insideNominal && node.label === 'SBAR'), node.label === 'NP' && children.length ? { label: 'NP', children: [...children] } : children[index - 1], node)));
    const copy: RawNode = { label: node.label, children };
    // Overt wh complements and nominal relatives share the extraction pass.
    if (copy.label === 'SBAR') {
      const [subject, predicate] = children;
      if (source === 'chart' && insideNominal && previous?.label === 'NP' && children.length === 2 && predicate && isFiniteVerbPhrase(predicate)
        && isThatDemonstrative(subject)) {
        // The lone postnominal “that” is the relativizer, not an overt clause subject.
        children[0] = { label: 'WHNP', children: [{ ...subject.children[0], label: 'WDT' }] };
        children[1] = { label: 'S', children: [predicate] };
      }
      const clause = children.find(child => ['S', 'VP'].includes(child.label));
      const vp = clause ? verbPhraseOf(clause) : undefined;
      // Indefinite person/thing pronouns cannot select a finite content clause.
      // A finite clause with its own subject and an open argument licenses relative "that".
      const marker = children[0];
      if (insideNominal && previous && marker?.label === 'IN' && firstWord(marker)?.label.toLowerCase() === 'that'
        && clause?.label === 'S' && clause.children.some(child => child.label === 'NP')
        && vp && isFiniteVerbPhrase(vp)) {
        const site = extractionSite(vp, true, previous);
        if (site && (indefinitePronoun.test(headWord(previous).label)
          || supportsObjectRelative(previous, site) || doubleObjectPosition(site, previous) !== undefined
          || !propositionalNoun.test(auxiliaryKey(headWord(previous).label)) && allowsObjectBeforeAdjunct(site))) {
          children[0] = { label: 'WHNP', children: [{ ...marker, label: 'WDT' }] };
        }
      }
      const wh = children.find(child => whLabels.has(child.label) || child.label === 'PP' && child.children.some(part => part.label === 'WHNP'));
      const word = wh ? firstWord(wh) : undefined;
      const thatRelative = word !== undefined && word.label.toLocaleLowerCase('en') === 'that';
      // The preceding nominal supplies its grammatical head, excluding postmodifiers.
      const headOfNominal = previous ? headWord(previous) : undefined;
      const filler = thatRelative ? word : fillerOf(wh) ?? (wh ? undefined : headOfNominal);
      const unmarked = !wh && insideNominal && previous?.label === 'NP' && (children.length === 1 && clause?.label === 'S'
        || children.length === 2 && subject?.label === 'NP' && predicate?.label === 'VP');
      const bareSite = unmarked && vp ? extractionSite(vp, true, previous) : undefined;
      const bareHead = !wh && insideNominal && headOfNominal ? auxiliaryKey(headOfNominal.label) : '';
      const zeroRelative = unmarked && bareSite && (supportsObjectRelative(previous, bareSite)
        || source === 'chart' && !propositionalNoun.test(bareHead) || allowsObjectBeforeAdjunct(bareSite) && !propositionalNoun.test(bareHead));
      const adjunctHost = timeNouns.has(bareHead) || /^(?:reason|way|place|spot|location)$/u.test(bareHead);
      const markedAdjunct = !wh && marker?.label === 'IN' && leftmostWord(marker) === 'that';
      let zeroAdjunct = false;
      if (adjunctHost && vp && (unmarked || markedAdjunct) && !(bareSite && prepositionGap(bareSite))) {
        const verb = contentVerbWord(vp);
        zeroAdjunct = (unmarked && !zeroRelative || markedAdjunct && hasComplement(contentVerbPhrase(vp)))
          || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => /^(?:arise|arrive|come|go|happen|leave|live|occur|sleep|stay)$/u.test(lemma));
      }
      if (clause && vp && filler && (source === 'chart' || wh || zeroRelative || zeroAdjunct)) {
        // A zero relative puts the subject beside the verb phrase instead of inside an S node.
        const clauseIsPhrase = clause.label === 'VP';
        const hasSubject = clauseIsPhrase
          ? children.some(child => child !== clause && ['NP', 'PRP', 'EX'].includes(child.label))
          : clause.children.some(child => ['NP', 'PRP', 'EX'].includes(child.label));
        // A fronted wh-subject leaves a subject gap, not an object gap.
        const subjectless = clause.label === 'S' && !hasSubject;
        // The unresolved complementizer reading carries no movement index.
        const thatClause = children[0]?.label === 'IN' && (firstWord(children[0])?.label ?? '').toLocaleLowerCase('en') === 'that';
        const operatorMarked = !thatClause && (wh !== undefined || !children.some(child => child.label === 'IN'));
        // A reflexive subject marks an appositive ("she herself arrived"), not a relative clause.
        const subjectNode = clauseIsPhrase ? children.find(child => child !== clause && ['NP', 'PRP'].includes(child.label)) : clause.children.find(child => ['NP', 'PRP'].includes(child.label));
        const reflexive = /^(?:my|your|him|her|it|our|them)sel(?:f|ves)$/u.test((firstWord(subjectNode)?.label ?? '').toLocaleLowerCase('en'));
        const argument = (thatRelative || unmarked || insideNominal && wh?.label === 'WHNP' && word?.label.toLowerCase() === 'which') && previous?.label === 'NP' ? previous : wh;
        const site = extractionSite(vp, wh?.label === 'WHNP' || Boolean(zeroRelative), argument);
        const objectGap = (zeroRelative && !zeroAdjunct || wh?.label === 'WHNP') && operatorMarked && hasSubject
          && !reflexive && site !== undefined && (!lowerHasTrace(site) || doubleObjectPosition(site, argument) !== undefined);
        // Relative adjuncts keep an adverbial or prepositional gap, never an object gap.
        // A bare temporal when may introduce an adjunct rather than a moved interrogative.
        const selectedWhen = word?.label.toLocaleLowerCase('en') === 'when' && parent && previous?.label !== ',' && selectsContentClause(parent, node);
        const adverbialGap = wh && (wh.label === 'WHPP' || isAdverbialWh(wh) && (insideNominal || selectedWhen || word?.label.toLocaleLowerCase('en') !== 'when')) && !lowerHasTrace(vp);
        const adjectiveSite = whPredicateSite(wh, clause, vp);
        if (objectGap || adverbialGap || adjectiveSite || zeroAdjunct && hasSubject && !reflexive && !lowerHasTrace(vp)) {
          const gap = trace();
          if (objectGap) insertNominalGap(site!, gap, argument);
          else if (adjectiveSite) adjectiveSite.children.push({ label: ['where', 'when'].includes(firstWord(wh)?.label.toLocaleLowerCase('en') ?? '') ? 'PP' : 'ADJP', children: [gap] });
          else vp.children.push({ label: zeroAdjunct || wh?.label === 'WHADVP' ? 'ADVP' : 'PP', children: [gap] });
          pairs.push({ trace: gap, filler });
        } else if (subjectless && filler && (wh?.label === 'WHNP' || !insideNominal && previous !== undefined && ['NP', 'PRP'].includes(previous.label))) {
          // Relative and cleft wh-subjects originate at the left edge of the clause.
          const gap = trace();
          clause.children.unshift(gap);
          pairs.push({ trace: gap, filler });
        }
      }
    }
    if (copy.label === 'SBARQ') {
      const wh = children.find(child => whLabels.has(child.label) || child.label === 'PP' && child.children.some(part => part.label === 'WHNP'));
      const clause = children.find(child => ['SQ', 'S'].includes(child.label));
      const vp = clause ? verbPhraseOf(clause) : undefined;
      const filler = fillerOf(wh);
      if (wh && clause && filler) {
        const subjectless = !clause.children.some(child => ['NP', 'PRP', 'EX'].includes(child.label));
        const adjectiveSite = whPredicateSite(wh, clause, vp);
        if (adjectiveSite && !lowerHasTrace(adjectiveSite)) {
          const gap = trace();
          adjectiveSite.children.push({ label: ['where', 'when'].includes(firstWord(wh)?.label.toLocaleLowerCase('en') ?? '') ? 'PP' : 'ADJP', children: [gap] });
          pairs.push({ trace: gap, filler });
        } else if (wh.label === 'WHNP' && subjectless) {
          const gap = trace();
          clause.children.unshift(gap);
          pairs.push({ trace: gap, filler });
        } else if (vp) {
          const embedded = vp.children.find(part => part.label === 'S' && part.children.length === 1 && isFiniteVerbPhrase(part.children[0]));
          const bridge = vp.children.find(part => /^VB/u.test(part.label));
          if (wh.label === 'WHNP' && embedded && bridge && selectsFiniteClause(leftmostWord(bridge)) && !lowerHasTrace(embedded)) {
            const gap = trace();
            embedded.children.unshift(gap);
            pairs.push({ trace: gap, filler });
            return copy;
          }
          const candidate = wh.label === 'WHNP' ? extractionSite(vp, true, wh) : undefined;
          const site = candidate && (!lowerHasTrace(candidate) || doubleObjectPosition(candidate, wh) !== undefined) ? candidate : undefined;
          const adjunct = isAdverbialWh(wh) && !lowerHasTrace(vp);
          const prepositional = (wh.label === 'WHPP' || wh.label === 'PP') && !lowerHasTrace(vp);
          if (site || adjunct || prepositional) {
            const gap = trace();
            if (site) insertNominalGap(site, gap, wh);
            else vp.children.push({ label: adjunct ? 'ADVP' : 'PP', children: [gap] });
            pairs.push({ trace: gap, filler });
          }
        }
      }
    }
    const topicalized = frontedPredicate(copy);
    if (topicalized) pairs.push(topicalized);
    // The parser's verbal VBN projection supplies passive evidence even without an overt agent.
    const flatClause = copy.label === 'SBAR' && ['NP', 'PRP'].includes(children[0]?.label) && children[1]?.label === 'VP';
    if (copy.label === 'S' || copy.label === 'SQ' || flatClause) {
      const subject = children.find(child => ['NP', 'PRP'].includes(child.label));
      const passive = passiveParticiple(copy.label === 'SQ' ? copy : children.find(child => child.label === 'VP'));
      const preposition = passive?.children.find(child => child.label === 'PP' && ['IN', 'TO'].includes(child.children[0]?.label)
        && child.children.slice(1).every(part => part.label === 't' || isTraceLabel(part.label)));
      const verb = passive?.children.find(child => child.label === 'VBN');
      const head = verb && leftmostWord(verb);
      const prep = preposition && leftmostWord(preposition);
      const interveningOperator = parent && ['SBAR', 'SBARQ'].includes(parent.label)
        && parent.children.some(part => part.label === 'WHNP' || part.label === 'WHPP');
      const separatePP = preposition && head && prep && selectsObjectPP(head, prep)
        && (!selectsPrepositionalVerb(head, prep) || preposition.children.length > 1 || interveningOperator);
      if (subject && passive && !expletivePassive(subject, passive)
        && (!lowerHasTrace(passive) || separatePP && preposition.children.length > 1)) {
        const gap = trace();
        // A separately selected PP leaves the passive patient in its own object slot.
        if (preposition && !separatePP && preposition.children.length === 1) preposition.children.push(gap);
        else {
          const object = passive.children.findIndex(child => complementLabels.has(child.label) || child.label === 'VP');
          if (object < 0) passive.children.push(gap);
          else passive.children.splice(object, 0, gap);
        }
        pairs.push({ trace: gap, filler: headWord(subject) });
      }
    }
    return copy;
  };
  const result = walk(root, false);
  const indices = new Map<RawNode, number>();
  let next = 0;
  for (const pair of pairs) {
    let index = indices.get(pair.filler);
    if (index === undefined) {
      do { next++; } while (reserved.has(next));
      if (next > 99) throw new Error('TREE_PARSE');
      index = next;
      indices.set(pair.filler, index);
      pair.filler.label = withIndex(pair.filler.label, index, true);
    }
    pair.trace.label = `t${subscript(index)}`;
  }
  return result;
}

function selectsNominalPP(nominal: RawNode, pp: RawNode) {
  let head = nominal;
  while (head.children.length && ['NP', 'NOM'].includes(head.label)) head = head.children.at(-1)!;
  const prep = leftmostWord(pp);
  return nominal.label === 'NP' && /^NN/u.test(head.label) && selectsNominalPreposition(leftmostWord(head), prep);
}

// Reattach only adjacent constituents along the right edge. Their words stay in source order.
function attachNominalModifiers(parts: RawNode[]) {
  for (let i = 1; i < parts.length; i++) {
    const modifier = parts[i];
    if (modifier.label !== 'PP' && modifier.label !== 'SBAR') continue;
    let owner = parts, position = i - 1, governor = parts;
    let nominal = owner[position], throughPP = false;
    while (['VP', 'PP', 'ADJP'].includes(nominal.label) && nominal.children.length) {
      if (nominal.label === 'VP') governor = nominal.children;
      throughPP ||= nominal.label === 'PP';
      owner = nominal.children;
      position = owner.length - 1;
      nominal = owner[position];
    }
    if (nominal.label !== 'NP') continue;
    const verb = governor.find(part => /^VB/u.test(part.label));
    // In "sent the parcel the day after the storm", the second nominal locates the event.
    // The same modified nominal can fill an object slot in "remember the day after the storm".
    if (modifier.label === 'PP' && /^(?:after|before|prior to)$/u.test(leftmostWord(modifier))
      && leftmostWord(nominal) === 'the' && timeNouns.has(leftmostWord(headWord(nominal)))) {
      const earlierObject = owner.slice(0, position).findLast(part => part.label === 'NP');
      const verbal = verb && leftmostWord(verb);
      const recipient = earlierObject && verbal && takesDoubleObject(verbal)
        && (transferRole(earlierObject) === 'recipient' || /^(?:PRP|NNPS?)$/u.test(nominalHeadTag(earlierObject)));
      const temporal = owner === governor && verbal && (earlierObject && !recipient
        || [verbal, ...fallbackLemmas(verbal, 'verb')].some(lemma => /^(?:arrive|depart|return|happen|occur)$/u.test(lemma)));
      owner[position] = { label: temporal ? 'NP-TMP' : 'NP', children: [nominal, modifier] };
      parts.splice(i--, 1);
      continue;
    }
    if (modifier.label === 'PP') {
      if (!selectsNominalPP(nominal, modifier)) continue;
      if (verb && selectsObjectPP(leftmostWord(verb), leftmostWord(modifier))) continue;
    } else {
      const [marker, body] = modifier.children;
      const overtThatRelative = marker?.label === 'WHNP' && leftmostWord(marker) === 'that'
        || isThatDemonstrative(marker) && body && isFiniteVerbPhrase(body);
      if (!body || nominal.children[0]?.label === 'PRP') continue;
      if (verb && takesRecipientClause(leftmostWord(verb)) && leftmostWord(parts[i - 1]) === 'to') continue;
      const vp = marker.label === 'IN' && leftmostWord(marker) === 'that' && body.label === 'S'
        && body.children.some(part => part.label === 'NP') && verbPhraseOf(body);
      const site = vp && isFiniteVerbPhrase(vp) ? extractionSite(vp) : undefined;
      const supportedRelative = site && supportsObjectRelative(nominal, site)
        || marker.label === 'NP' && body.label === 'VP' && !propositionalNoun.test(leftmostWord(headWord(nominal))) && strandedLocative(body);
      if (!throughPP && !overtThatRelative && !supportedRelative) continue;
      const relative = overtThatRelative || supportedRelative || marker.label === 'WHNP' && /^(?:who|which|that)$/u.test(leftmostWord(marker))
        || marker.label === 'NP' && isFiniteVerbPhrase(body) && extractionSite(body)
        || vp && parts[i - 1].label === 'ADJP' && isFiniteVerbPhrase(vp) && !propositionalNoun.test(auxiliaryKey(headWord(nominal).label))
          && allowsObjectBeforeAdjunct(vp);
      if (!relative) continue;
    }
    owner[position] = { label: 'NP', children: [nominal, modifier] };
    parts.splice(i--, 1);
  }
}

function normalize(node: RawNode): RawNode {
  const children = node.children.map(normalize);
  if (node.label === 'QUOTE') return { label: 'S', children };
  // Chart-only helpers must not leak into the PTB-labelled drawing.
  if (node.label === 'TMP') return { label: 'NP-TMP', children };
  if (node.label === 'INF') return { label: children[0]?.label === 'IN' ? 'SBAR' : 'S', children };
  if (node.label === 'S' && children[0]?.label === 'SBAR' && children[1]?.label === 'VP'
    && ['that', 'whether'].includes(leftmostWord(children[0]))) {
    // An adjacent verb inside the subject clause can bias the tagger toward VBN.
    const predicate = children[1].children[0];
    if (predicate?.label === 'VBN' && /ed$/u.test(leftmostWord(predicate))) predicate.label = 'VBD';
  }
  // The appositive chain uses helper labels while charting; the drawing shows plain NPs.
  if (node.label === 'NPA' || node.label === 'NPB') return { label: 'NP', children };
  if (node.label === 'ADVP' && children.length === 2 && /^(?:RB[RS]?|ADVP)$/u.test(children[0].label)) {
    const [first, tail] = children;
    const [conjunction, second] = tail.children;
    if (tail.label === 'ADVP' && tail.children.length === 2 && conjunction.label === 'CC'
      && /^(?:and|or|but)$/u.test(leftmostWord(conjunction)) && second.label === 'ADVP') {
      const left = first.label === 'ADVP' ? first : { label: 'ADVP', children: [first] };
      return { label: 'ADVP', children: [left, conjunction, second] };
    }
  }
  if (node.label === 'NP') {
    const flat = children.flatMap(child => child.label === 'NOM' ? child.children : [child]);
    // A determiner over an already determined nominal stays one flat phrase, as in PTB II:
    // "such a lovely day" and "both the boys" have no nominal inside a nominal.
    const stacked = flat.length === 2 && ['DT', 'PDT', 'PRP$', 'CD'].includes(flat[0].label) && flat[1].label === 'NP'
      && ['DT', 'PDT', 'PRP$', 'CD'].includes(flat[1].children[0]?.label ?? '');
    return { label: 'NP', children: stacked ? [flat[0], ...flat[1].children] : flat };
  }
  if (node.label === 'SBARQ') {
    const wh = children.find(child => child.label === 'WHNP');
    const inverted = children.find(child => child.label === 'SQ');
    const passive = inverted?.children.find(child => child.label === 'NP' && child.children.length === 1 && child.children[0].label === 'NN' && irregularParticiples.has(firstWord(child)?.label.toLocaleLowerCase('en') ?? ''));
    if (wh && passive && inverted!.children.filter(child => child.label === 'NP').length === 1 && inverted!.children.some(child => /^VB/u.test(child.label) && beWords.has(auxiliaryKey(firstWord(child)?.label ?? ''))) && inverted!.children.some(child => child.label === 'PP' && firstWord(child)?.label.toLocaleLowerCase('en') === 'by')) {
      passive.label = 'VP';
      passive.children[0].label = 'VBN';
      const position = inverted!.children.indexOf(passive);
      passive.children.push(...inverted!.children.slice(position + 1));
      inverted!.label = 'S';
      inverted!.children = [{ label: 'VP', children: inverted!.children.slice(0, position + 1) }];
    }
    const clause = children.find(child => child.label === 'S');
    const nominal = clause?.children.find(child => child.label === 'NP');
    if (wh?.children.length === 1 && wh.children[0].label === 'WDT' && firstWord(wh)?.label.toLocaleLowerCase('en') === 'which' && nominal && ['NN', 'NNS'].includes(nominal.children[0]?.label ?? '')) {
      wh.children.push(nominal);
      clause!.children = clause!.children.filter(child => child !== nominal);
    }
  }
  if (node.label === 'VP') attachNominalModifiers(children);
  if (node.label === 'VP' || node.label === 'SQ') {
    const perfect = children.some(child => /^VB/u.test(child.label) && haveWords.has(auxiliaryKey(firstWord(child)?.label ?? '')));
    const be = children.some(child => /^VB/u.test(child.label) && beWords.has(auxiliaryKey(firstWord(child)?.label ?? '')));
    for (const child of children) {
      if (child.label === 'ADJP' && child.children[0]?.label === 'VBN' && (perfect || be)) child.label = 'VP';
      if (be && child.label === 'VP') {
        const predicate = child.children.find(part => part.label === 'VBN');
        const word = firstWord(predicate)?.label.toLocaleLowerCase('en') ?? '';
        // An agent modifies the passive predicate, not the stranded preposition.
        for (const part of [...child.children]) {
          if (part.label !== 'PP' || !selectsStranded(word, firstWord(part)?.label.toLocaleLowerCase('en') ?? '')) continue;
          const agent = part.children.find(item => item.label === 'PP' && firstWord(item)?.label.toLocaleLowerCase('en') === 'by');
          if (agent) { part.children = part.children.filter(item => item !== agent); child.children.splice(child.children.indexOf(part) + 1, 0, agent); }
        }
      }
      if (node.label === 'SQ' && perfect && child.label === 'VP') {
        let predicate = child;
        while (predicate.children.length && !/^VB/u.test(predicate.label)) predicate = predicate.children[headIndex(predicate)];
        const word = firstWord(predicate)?.label.toLocaleLowerCase('en') ?? '';
        const participial = participle.test(word) || irregularParticiples.has(word) || Object.hasOwn(auxiliaries, word) && auxiliaries[word] === 'VBD' && haveWords.has(word);
        if (predicate.label === 'VBD' && participial) predicate.label = 'VBN';
      }
    }
  }
  if (node.label === 'NOM') return { label: 'NOM', children: children.flatMap(child => child.label === 'NOM' ? child.children : [child]) };
  return { label: node.label, children };
}

// Follow the selected predicate across structural subjects and modifiers, never across a
// separately introduced clause. Model preterminal tags use the same selection test.
export function recoverClauseGrammar(root: RawNode): RawNode {
  const verb = (node: RawNode) => node.label === 'VP' ? node.children.find(part => /^VB|^MD$/u.test(part.label)) : undefined;
  const knownVerb = (word: string) => fallbackVerbReadings.has(word) || fallbackLemmas(word, 'verb').some(lemma => fallbackVerbReadings.has(lemma));
  const walk = (node: RawNode, parent?: RawNode) => {
    node.children.forEach(child => walk(child, node));
    if (node.label === 'SQ' && parent?.label !== 'SBARQ' && node.children.length === 2) {
      const [operator, subject] = node.children;
      const [nominal, predicate] = subject.children;
      // A complete polar question can put the nominal subject before a copular clause.
      if (/^VB/u.test(operator.label) && beWords.has(leftmostWord(operator)) && subject.label === 'NP'
        && subject.children.length === 2 && nominal.label === 'NP' && (
          predicate.label === 'VP' && leftmostTag(predicate) === 'TO'
          || predicate.label === 'SBAR' && predicate.children[0]?.label === 'IN' && /^(?:that|whether)$/u.test(leftmostWord(predicate))
        )) node.children.splice(1, 1, nominal, predicate);
    }
    if (node.label === 'S' || node.label === 'SQ') {
      const there = node.children.find(part => part.label === 'NP' && part.children[0]?.label === 'EX');
      const owner = node.label === 'SQ' ? node : node.children.find(part => part.label === 'VP');
      const be = owner?.children[0];
      if (there && owner && be && /^VB/u.test(be.label) && beWords.has(leftmostWord(be))) {
        const associateAt = node === owner ? node.children.indexOf(there) + 1 : 1;
        const associate = owner.children[associateAt], modifier = owner.children[associateAt + 1];
        const postmodifier = modifier?.label === 'VP' && /^(?:VBG|VBN)$/u.test(verb(modifier)?.label ?? '')
          || modifier?.label === 'ADJP' && postpositiveAdjectives.has(auxiliaryKey(headWord(modifier).label));
        if (associate?.label === 'NP' && modifier && postmodifier) {
          owner.children.splice(associateAt, 2, { label: 'NP', children: [associate, modifier] });
        }
      }
    }
    if (node.label === 'SBAR' && node.children[0]?.label === 'VBD' && leftmostWord(node.children[0]) === 'had') {
      const clause = node.children[1];
      const predicate = clause?.label === 'S' ? clause.children.find(part => part.label === 'VP') : undefined;
      const target = predicate && verb(predicate);
      const word = target && leftmostWord(target);
      if (target && word && (irregularParticiples.has(word) || /ed$/u.test(word) && !fallbackVerbReadings.has(word))) target.label = 'VBN';
    }
    if (node.label === 'SQ' && node.children.length === 3 && /^(?:MD|VB[DZP])$/u.test(node.children[0].label)
      && ['RB', 'ADVP'].includes(node.children[1].label) && /^(?:not|n't)$/u.test(leftmostWord(node.children[1]))
      && node.children[2].label === 'SQ' && node.children[2].children[0]?.label === 'NP') {
      node.children.splice(2, 1, ...node.children[2].children);
    }
    if (['VP', 'SQ', 'SINV'].includes(node.label)) {
      const operator = node.children.findIndex(part => /^(?:VB[DGNPZ]?|MD|TO)$/u.test(part.label));
      const selector = node.children[operator];
      let predicate = operator < 0 ? undefined : node.children.slice(operator + 1).find(part => part.label === 'VP');
      let target = predicate && verb(predicate);
      const key = selector && leftmostWord(selector);
      const adverb = target && leftmostWord(target);
      const inner = predicate?.children[1];
      if (predicate && target && adverb && (deicticAdverbs.has(adverb) || /^(?:not|n't)$/u.test(adverb))
        && predicate.children.length === 2 && inner?.label === 'VP' && (beWords.has(key) || haveWords.has(key) || selector.label === 'MD')) {
        node.children.splice(node.children.indexOf(predicate), 1, { label: 'ADVP', children: [{ ...target, label: 'RB' }] }, inner);
        predicate = inner;
        target = verb(predicate);
      }
      if (!target && predicate?.children.some(part => part.label === 'CC') && beWords.has(key)) {
        const conjuncts = predicate.children.filter(part => part.label === 'VP');
        if (conjuncts[0] && verb(conjuncts[0])?.label === 'VBN') for (const conjunct of conjuncts.slice(1)) {
          const participleHead = verb(conjunct);
          if (participleHead?.label !== 'VBD') continue;
          const word = leftmostWord(participleHead);
          if (irregularParticiples.has(word) || /ed$/u.test(word) && knownVerb(word)) participleHead.label = 'VBN';
        }
      }
      if (target) {
        const word = leftmostWord(target);
        const perfect = haveWords.has(key) && (key !== "'d" || target.label !== 'VB') || key === 'having';
        const adjective = beWords.has(key) && /^(?:VBD|VBN)$/u.test(target.label)
          && fallbackPos(word)?.some(([part]) => part === 'adjective');
        if (beWords.has(key) && progressiveForm(word) && knownVerb(word)) target.label = 'VBG';
        else if (adjective && predicate?.children[0]?.label === 'ADVP'
          && predicate.children.every(part => part === target || part.label === 'ADVP' || part.label === 'VP' && leftmostTag(part) === 'TO')
          // A frequency, manner or negative modifier alone also occurs with a verbal passive.
          && (word === 'expired' || predicate.children.some(part => part.label === 'ADVP' && degreeAdverbs.includes(leftmostWord(part)))
            || /^(?:annoyed|delighted|disappointed|excited|pleased|relieved|surprised|upset)$/u.test(word)
              && predicate.children.some(part => part.label === 'VP' && leftmostTag(part) === 'TO'))) {
          predicate.label = 'ADJP';
          target.label = 'JJ';
        } else if ((perfect || beWords.has(key) && target.label === 'VBD'
          && (!adjective || predicate?.children.some(part => part.label === 'PP'
            && (leftmostWord(part) === 'by' || selectsObjectPP(word, leftmostWord(part))))))
          && (irregularParticiples.has(word) || /ed$/u.test(word) && knownVerb(word))) target.label = 'VBN';
        else if ((selector.label === 'MD' || selector.label === 'TO' || doWords.has(key))
          && (sameFormVerbs.has(word) || knownVerb(word) && !progressiveForm(word) && !irregularPast.includes(word)
            && !irregularParticiples.has(word) && (!/ed$/u.test(word) || fallbackVerbReadings.has(word))
            && (!/s$/u.test(word) || noPluralVerb.test(word)))) target.label = 'VB';
        if (key === "'d" && selector.label === 'MD' && target.label === 'VBN') selector.label = 'VBD';
      }
      if (node.label === 'VP' && predicate && node.children[contentHeadIndex(node)] === predicate) {
        const next = node.children.indexOf(predicate) + 1;
        const complement = node.children[next];
        if (complement?.label === 'SBAR' && selectsContentClause(node, complement)) {
          // Leave the complement of a lexical predicate beneath its auxiliary spine.
          let owner = predicate;
          while (owner.children.at(-1)?.label === 'VP' && owner.children[contentHeadIndex(owner)] === owner.children.at(-1)) {
            owner = owner.children.at(-1)!;
          }
          owner.children.push(complement);
          node.children.splice(next, 1);
        }
      }
    }
    if (node.label !== 'SBARQ') return;
    const wh = node.children.find(child => child.label === 'WHNP');
    const clause = node.children.find(child => child.label === 'SQ');
    if (!wh || !clause) return;
    const [operator, complement] = clause.children;
    if (clause.children.length === 2 && complement?.label === 'NP') {
      const word = leftmostWord(operator), leaf = complement.children[0];
      if (doWords.has(word)) {
        clause.label = 'S';
        clause.children = [{ label: 'VP', children: [operator, complement] }];
      } else if (beWords.has(word) && complement.children.length === 1 && leaf
        && progressiveForm(leftmostWord(leaf)) && knownVerb(leftmostWord(leaf))) {
        clause.label = 'S';
        clause.children = [{ label: 'VP', children: [operator, { label: 'VP', children: [{ ...leaf, label: 'VBG' }] }] }];
      }
    }
    const matrix = clause.children.find(child => child.label === 'VP');
    const head = matrix && verb(matrix);
    if (!head || !clause.children.some(child => child.label === 'NP') || !selectsFiniteClause(leftmostWord(head))) return;
    const tail = matrix.children.at(-1);
    if (!tail || tail === head || matrix.children.length !== 2
      || !['ADJP', 'ADVP', 'NP', 'VP'].includes(tail.label) || tail.children.length !== 1) return;
    const predicate = tail.children[0];
    const word = leftmostWord(predicate);
    if (!predicate.children.length || predicate.children[0].children.length || !irregularPast.includes(word)) return;
    // A bare finite past after a bridge verb has an open embedded subject.
    matrix.children[matrix.children.length - 1] = { label: 'S', children: [
      { label: 'VP', children: [{ ...predicate, label: 'VBD' }] },
    ] };
  };
  walk(root);
  return root;
}
