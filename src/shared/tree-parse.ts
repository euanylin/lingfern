// Bounded chart parser using Penn Treebank II bracket conventions.
// https://languagelog.ldc.upenn.edu/myl/PennTreebank1995.pdf
import {
  adjectiveObjectVerbs, asAsideBody, bareComplementVerbs, byAdjunct, clausalSubject, commaDelimitedAdjunct, contentHeadIndex, degreeAdverbs, degreeMeasure, discourseAdverb, evaluativeNoun, experiencerPredicate,
  filledPause, pairedPause, fusedDeterminerHeads, gerundCompound, hasAdjectivalFrame, headIndex, infinitiveAdjective, infinitiveAfterModifier, infinitiveMarker, invertedReportingQuestion, isClockAdverbial, markedInfinitive,
  adverbialClause, adverbialAmount, isGoForm, isDurationNoun, locativeAdverb, isDurationTake, isExceptivePhrase, isFiniteVerbPhrase, isImperativeVerbPhrase,
  isImpersonalReport, isNominalList, isReportingVerb, modifiedTemporalClauseBody, namingPredicate, numberedEntity, numeralScales, parallelGerunds, passiveArgumentPosition, passiveParticiple, pathNoun, personalNameHead, propositionalNoun, purposeInfinitive, questionTag, rateUnit, reportingPredicate, shortInversion,
  selectsAdjectivalForClause, selectsAdjectivePreposition, selectsContentClause, selectsEvaluativeOf, selectsFiniteClause,
  licensesInfinitiveExtraposition, selectsAdjectivalThat, selectsInfinitive, selectsInterrogative, selectsNominalPreposition, selectsShortQuestion, selectsObjectActivity, selectsObjectInfinitive, selectsObjectPP, selectsObjectPredicate,
  selectsGerund, selectsPrepositionalVerb, takesDoubleObject, takesObjectControl, takesRecipientClause, unitSymbol, useVerb, whCopulaFrame, type RawNode,
} from './tree-forms';
import { artifactNouns, bareActivityHomographs, directObjectFrames, fallbackLemmas, fallbackAdjectives, fallbackAdverbs, fallbackHeadword, fallbackNouns, fallbackPos, fallbackVerbs, fallbackVerbReadings, feelingNouns, finiteActivitySelectors, particleVerbs, perceptionCompounds, pluralModifiers, temporalEventNouns } from './tree-lexicon';
import { isTraceLabel, labelIndex, normalizeTreeInput, subscript, withIndex, withoutIndex } from './tree-movement';
import { lemmaCandidates, loadWordNetPos, type PosLookup, type WordNetPos } from './wordnet-pos';
import { discourseComment, isPunctuation, liftFinalStop, pairedMarks, prepareQuotations, separatePunctuation } from './tree-punctuation';
import { adverbialPP, compoundParts, currencyAmount, currencyRange, numericRange } from './tree-dependency-words';
import { describesMotion, selectChartTree, type CandidatePreference, type ChartCandidate } from './tree-ranking';
import { auxiliaryKey } from './tree-auxiliary';
import { calendarDateHead, calendarMonth, clockWithMeridiem } from './tree-dates';

export type Tag = 'CC' | 'CD' | 'DT' | 'EX' | 'IN' | 'JJ' | 'JJR' | 'JJS' | 'MD' | 'NN' | 'NNS' | 'NNP' | 'NNPS'
  | 'PDT' | 'POS' | 'PRP' | 'PRP$' | 'RB' | 'RBR' | 'RBS' | 'RP' | 'TO' | 'UH' | 'VB' | 'VBD' | 'VBG' | 'VBN'
  | 'VBP' | 'VBZ' | 'WDT' | 'WP' | 'WP$' | 'WRB' | '.' | ',' | ':' | 'PUNCT' | 'NFP';

const maxWords = 200;
const titleAbbreviation = /^(?:mr|mrs|ms|dr|prof|sr|jr|st)\.$/iu;
const nominalDeterminer = /^(?:a|an|the|my|your|his|our|their)$/iu;
// Bare institutional and routine destinations are compatible with
// directional "to" without an article. Some also have base verb senses.
const mealNouns = new Set('breakfast brunch dinner lunch supper'.split(' '));
const bareDestination = new Set([...mealNouns, ...'bed camp church class college court hospital jail market mass prison school sea town university war work'.split(' ')]);
const writtenAbbreviation = (word: string) => titleAbbreviation.test(word) || /^(?:(?:inc|ltd|co|corp|etc|vs?|approx|dept|figs?|vols?|eds?|cf|ca|mt)\.|(?:[a-z]\.){2,})$/iu.test(word)
  || /^(?:Mon|Tues?|Wed|Thu(?:rs)?|Fri|Sat|Sun)\.$/u.test(word);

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
const compoundAdverbs = ['no longer', 'no sooner', 'at least', 'at most', 'at best', 'at worst', 'kind of', 'sort of', 'once again', 'one after another', 'one by one',
  'by far', 'than usual', 'than expected', 'for example', 'for instance', 'in fact', 'in general', 'in particular', 'for one thing',
  'above all', 'by the way', 'by contrast', 'in contrast', 'even so', 'in that case', 'after all', 'as a result', 'in addition', 'what is more',
  'that is to say', 'in other words', 'or rather', 'or so', 'if you like', 'or something', 'and things like that', 'on the one hand', 'on the other hand',
  'as far as i know', 'as previously mentioned', 'if you ask me', 'mind you', 'as it were'];
const compoundVerbs = ["let's"];
const ordinal = /^(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+(?:st|nd|rd|th))$/u;
const discourseStrings = new Set(['mind you', 'if you ask me']);
const compoundConjunctions = ['but also'];
const soThatMarker = /^so that$/iu;
const compoundPhrases = [...compoundPrepositions, ...compoundDeterminers, ...compoundPronouns, ...compoundMeasures, ...compoundModals, ...compoundAdverbs, ...compoundVerbs, ...compoundConjunctions]
  .sort((left, right) => right.length - left.length);
const fixedPhrases = new Set(compoundPhrases);
// Index the static lexicon once. Keep longest-first priority within each bucket.
const phrasesByFirst = new Map<string, { phrase: string; parts: string[] }[]>();
for (const phrase of fixedPhrases) {
  const parts = phrase.split(' ');
  const bucket = phrasesByFirst.get(parts[0]) ?? [];
  bucket.push({ phrase, parts });
  phrasesByFirst.set(parts[0], bucket);
}
// These grammatical markers are analyzed together but have separate UD word nodes.
export const fixedDependencyMarkers = new Set([
  'according to', 'because of', 'due to', 'owing to', 'instead of', 'such as', 'as well as',
  'as if', 'as though', 'rather than', 'more than', 'less than', 'fewer than', 'up to',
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
const transferVerbs = new Set('acquire borrow buy collect deliver lend obtain purchase receive sell send supply wear'.split(' '));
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
const temporalClauseModifiers = ['just', 'right', 'shortly', 'immediately', 'long', 'well', 'soon', 'even', 'especially', 'only'];
const modifiedClauseMarkers = ['before', 'after', 'when', 'while', 'since', 'until', 'as', 'because'];
function modifiesClause(modifier: string, marker: string) {
  if (!temporalClauseModifiers.includes(modifier)) return false;
  if (marker === 'after' || marker === 'before') return true;
  if (marker === 'as') return modifier === 'just';
  if (marker === 'when') return /^(?:just|right|even|especially|only)$/u.test(modifier);
  return /^(?:even|especially|only)$/u.test(modifier) || marker === 'because' && modifier === 'just';
}
const timeModifiers = new Set(['last', 'next', 'every', 'each', 'all', 'this']);
const modifierAdverbs = new Set(['very', 'so', 'too', 'quite', 'rather', 'extremely', 'fairly', 'absolutely', 'completely', 'really', 'almost', 'more', 'less', 'most', 'least', 'as', 'how', 'enough', 'still', 'just', 'even', 'only', 'hardly', 'nearly', 'pretty', 'somewhat', 'slightly', 'highly', 'deeply', 'totally', 'entirely', 'unusually', 'surprisingly', 'remarkably']);
const perceptionVerbs = new Set(['see', 'saw', 'seen', 'hear', 'heard', 'watch', 'watched', 'notice', 'noticed', 'feel', 'felt', 'find', 'found', 'catch', 'caught', 'keep', 'kept', 'leave', 'left', 'observe', 'observed']);
const indefinitePronoun = /^(?:some|any|every|no)(?:thing|one|body)$/iu;
// Alternating activity verbs prefer duration or extent over a bare
// quantity as a patient. A following "of" still introduces an object.
const activityVerbs = new Set('chat converse dance exercise laugh live play practice rest sleep smile speak talk wait work'.split(' '));
const namingVerbs = new Set(['baptize', 'call', 'christen', 'dub', 'label', 'name', 'nickname', 'term', 'title']);
const doWords = new Set(['do', 'does', 'did']);
// A past participle has -ed/-en or an irregular form; other be-complements are adjectives.
const participle = /(?:ed|en)$/u;
// These base verbs end in the letters ing and take a separate -ing suffix.
const ingBases = new Set('bring cling ding fling ping ring sing sling spring sting string swing ting wing wring zing'.split(' '));
const participialPreposition = /^(?:including|excluding|considering|following|regarding|concerning|according)$/u;
const progressiveForm = (word: string) => word.endsWith('ing') && !ingBases.has(word);
const sameFormVerbs = new Set('come become run set put cut hit read let cost shut split spread burst cast fit quit rid shed hurt bet bid broadcast'.split(' '));
const irregularParticiples = new Set('born borne given taken written spoken broken chosen driven eaten fallen forgotten gotten hidden known seen shown thrown worn begun drunk sung swum done gone been had made said found told held kept left lost paid met led sent built spent brought bought caught taught thought felt heard understood stood sat slept sold got put cut hit set read won run come become frozen shaken sworn torn stolen woken sunk blown flown grown drawn withdrawn bitten slid stuck struck spun hung lain sprung shrunk stung swung flung clung wrung laid'.split(' ').concat(alternativePastForms));
export function isAttestedParticiple(word: string) {
  const key = auxiliaryKey(word);
  return irregularParticiples.has(key) || /ed$/u.test(key)
    && (fallbackVerbReadings.has(key) || fallbackLemmas(key, 'verb').some(lemma => fallbackVerbReadings.has(lemma)));
}
const noPluralVerb = /(?:ss|us|is|ous|as)$/u;

// A final s is lexical in mass nouns and many academic disciplines.
const singularMassNouns = new Set('news mathematics physics economics linguistics phonetics semantics pragmatics genetics robotics thermodynamics'.split(' '));
// Check the first element of compounds such as "mothers-in-law" for plural marking.
const isPlural = (key: string) => !singularMassNouns.has(key) && (irregularPlurals.has(key)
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
  if (previous === 'please' && previousTag === 'RB' && knownBase) add('VB', 0.05);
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
  if (verbWord && (prefixedIrregularPast(key) || regularPast && (key.length > 4 || isAttestedParticiple(key)))) {
    add('VBD', 0.2 + verbPenalty);
    add('VBN', 0.24 + verbPenalty);
  }
  else if (verbWord && progressiveForm(key)) add('VBG', 0.2 + verbPenalty);
  else if (verbWord && /[^su]s$/.test(key) && !noPluralVerb.test(key)) { add('VBZ', (has('noun') ? 0.55 : 0.25) + verbPenalty); }
  // Keep irregular participles out of the base-form reading.
  const participleOnly = irregularParticiples.has(key) && !irregularPast.includes(key) && !sameFormVerbs.has(key);
  if (participleOnly) add('VBN', 0.15);
  // Keep an equally plausible adjective above the base verb, as in "made it clear".
  const adjectiveAtLeastVerb = share('adjective') >= share('verb') && share('adjective') > 0;
  // The final s in a lexical stem (press, discuss, focus) is not an inflection.
  const uninflected = !regularPast && (!key.endsWith('s') || knownBase) && !progressiveForm(key) && !participleOnly;
  if (verbWord && !adjectiveAtLeastVerb && uninflected && !prefixedIrregularPast(key)) {
    add(irregularPast.includes(key) ? 'VBD' : 'VB', 0.3 + verbPenalty);
    add('VBP', 0.45 + verbPenalty);
  }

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
      if (uninflected) add('VB', cost + 0.2);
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
  // Unlike productive -ed, -en requires evidence of an irregular
  // verb. Plurals such as children and women are not participles.
  const participleShape = irregularParticiples.has(key)
    || !knownBase && (regularPast || key.endsWith('en') && verbWord);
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
  // With a recipient, a meal can fill the theme slot even when the same word is a verb.
  if (before !== undefined && /^(?:make|makes|made|making)$/u.test(before) && objectPronoun && mealNouns.has(key)) {
    add('NN', 0.05);
    for (const item of out) if (/^VB/u.test(item.tag)) item.cost += 2;
  } else if (before !== undefined && bareComplementVerbs.includes(before) && objectPronoun && verbalLeads
    && verbWord && (knownBase || sameFormVerbs.has(key) || !regularPast && !progressiveForm(key)
      && !irregularPast.includes(key) && !prefixedIrregularPast(key) && !participleOnly && !/s$/u.test(key))) {
    add('VB', 0.12);
    for (const item of out) if (/^NN|^JJ/.test(item.tag)) item.cost += 1.0;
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
  if (previous === 'to' && previousTag === 'IN' && before && selectsNominalPreposition(before, 'to')
    && nextNominal && adjish) add('JJ', 0.08);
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
  // A tentative possessive tag on 's must not rule out the
  // contracted auxiliary in 's + participle. Retain nominal readings
  // for genuine genitives such as "the author's writing won ...".
  if (afterDeterminer && !fusedSubject) for (const item of out) {
    if (previous === "'s" && (item.tag === 'VBG' && verbWord || item.tag === 'VBN' && participleShape)) continue;
    if (/^VB/u.test(item.tag)) item.cost += 1.2;
  }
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
  if (face.test(word)) return [{ tag: 'NFP', cost: 0.04 }];
  // A request particle precedes the bare predicate, including after
  // an introductory clause or the subject of an inverted question.
  if (key === 'please' && next && (!previous || /^[,:;—–]$/u.test(previous) || previousTag === 'CC'
    || /^(?:you|we|i|they|he|she)$/iu.test(previous) && modalWords.has(auxiliaryKey(before ?? '')))
    && (fallbackVerbReadings.has(next.toLowerCase()) || /^(?:do|be|not)$/iu.test(next))) {
    return [{ tag: 'RB', cost: 0.04 }, { tag: 'VB', cost: 3 }];
  }
  if (/^(?:in|out|up|down|home)$/u.test(key) && beWords.has(auxiliaryKey(previous ?? ''))
    && (!next || /^[.,;:!?]+$/u.test(next))) return [{ tag: 'RB', cost: 0.05 }];
  if (/^\p{Lu}/u.test(word) && (namedDays.test(key) || calendarMonth(word) >= 0
    && (/^(?:in|on|during|since|until|before|after|by)$/iu.test(previous ?? '') || !/^(?:may|march|august|mar|dec)$/u.test(key)))) {
    return [{ tag: 'NNP', cost: 0.05 }];
  }
  if (key === 'such' && /^as$/iu.test(previous ?? '') && (!next || /^[.,;:!?]+$/u.test(next))) return [{ tag: 'JJ', cost: 0.05 }];
  if (/^(?:all|both|each)$/u.test(key) && previous && next && auxiliaryWords.test(auxiliaryKey(previous))) {
    const following = auxiliaryKey(next);
    if (isAttestedParticiple(following) || progressiveForm(following) || modalWords.has(auxiliaryKey(previous))
      && verbishKey(following, pos?.(following) ?? [])) return [{ tag: 'RB', cost: 0.08 }, { tag: 'DT', cost: 0.6 }];
  }
  if (/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/u.test(word)) return [{ tag: 'CD', cost: 0.05 }];
  if (clockWithMeridiem(previous, word)) return [{ tag: 'NN', cost: 0.05 }];
  if (numericRange(word)) return [{ tag: 'CD', cost: 0.05 }, { tag: 'NN', cost: 0.6 }];
  if (currencyAmount.test(word) || currencyRange.test(word) || /^\d+(?:\.\d+)?%$/u.test(word)) return [{ tag: 'NN', cost: 0.05 }, { tag: 'CD', cost: 0.5 }];
  if (/^(?:\d+|\p{L}+)-(?:year|month|week|day|hour)-old$/iu.test(word)) return [{ tag: 'JJ', cost: 0.05 }, { tag: 'NN', cost: 0.6 }];
  if (/^(?:and\/or|or\/and)$/iu.test(word)) return [{ tag: 'CC', cost: 0.05 }];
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
  if ((unitSymbol.test(word) || word === '″') && (previousTag === 'CD' || /^(?:few|fewer|many|more|several)$/iu.test(previous ?? ''))) {
    return [{ tag: /^(?:1|one)$/iu.test(previous ?? '') ? 'NN' : 'NNS', cost: 0.05 }];
  }
  if (index > 0 && /^\p{Lu}\p{Ll}/u.test(word) && auxiliaryKey(next ?? '') === 'to'
    && takesObjectControl(auxiliaryKey(previous ?? ''))) return [{ tag: 'NNP', cost: 0.05 }];
  if (/^(?:away|back|out|off|up|down)$/u.test(key) && (beWords.has(auxiliaryKey(previous ?? ''))
    || previousTag === 'PRP' && beWords.has(auxiliaryKey(before ?? ''))) && (!next || isPunctuation(next) || !/^(?:an?|the|of|to|for|with)$/iu.test(next))) {
    return [{ tag: 'RB', cost: 0.05 }, { tag: 'RP', cost: 1.5 }];
  }
  // A spatial adverb followed by its own determiner phrase or pronoun is a
  // preposition. Keep a finite reading of "near" after a subject.
  if (/^(?:near|inside|outside|behind|beside|opposite|above|below|beneath|underneath|beyond|alongside)$/u.test(key)
    && (nominalDeterminer.test(next ?? '') || personalPronouns.test(next?.toLowerCase() ?? '') && beWords.has(auxiliaryKey(previous ?? '')))
    && (key !== 'near' || previousTag && /^(?:VB[DGNPZ]?|RB|IN)$/u.test(previousTag))) {
    return [{ tag: 'IN', cost: 0.05 }];
  }
  if (key === 'willing' && /^to$/iu.test(next ?? '') && (beWords.has(auxiliaryKey(previous ?? ''))
    || beWords.has(auxiliaryKey(before ?? '')) && previousTag === 'PRP')) return [{ tag: 'JJ', cost: 0.05 }];
  if (key === 'like' && /^(?:would|'d)$/u.test(auxiliaryKey(previous ?? '')) && /^to$/iu.test(next ?? '')) {
    return [{ tag: 'VB', cost: 0.05 }];
  }
  if ((key === 'about' || key === 'due') && /^to$/iu.test(next ?? '')
    && (after && fallbackVerbReadings.has(auxiliaryKey(after)) && !progressiveForm(auxiliaryKey(after))
      || key === 'about' && beWords.has(auxiliaryKey(previous ?? '')) && (!after || isPunctuation(after)))) {
    return [{ tag: 'JJ', cost: 0.05 }];
  }
  if ((previousTag && /^VB/u.test(previousTag) && beWords.has(auxiliaryKey(previous ?? '')) || previousTag === 'PRP' && beWords.has(auxiliaryKey(before ?? '')))
    && next && selectsAdjectivePreposition(key, auxiliaryKey(next)) && (!after || isPunctuation(after))) return [{ tag: 'JJ', cost: 0.05 }];
  if (key === 'no' && /^longer$/iu.test(next ?? '') && !/^than$/iu.test(after ?? '')) return [{ tag: 'RB', cost: 0.05 }, { tag: 'DT', cost: 1.6 }];
  if (key === 'longer' && /^no$/iu.test(previous ?? '') && !/^than$/iu.test(next ?? '')) return [{ tag: 'RBR', cost: 0.05 }, { tag: 'JJR', cost: 1.6 }];
  if ((key === 'still' || key === 'once') && beWords.has(auxiliaryKey(previous ?? '')) && /^(?:in|on|at|with|by|under|above|near|outside|inside|behind)$/iu.test(next ?? '')) return [{ tag: 'RB', cost: 0.05 }];
  if (key === 's' && /^it$/iu.test(previous ?? '') && nominalDeterminer.test(next ?? '')) return [{ tag: 'VBZ', cost: 0.04 }];
  if (titleAbbreviation.test(word) || /^[A-Z]\.$/u.test(word)) return [{ tag: 'NNP', cost: 0.05 }];
  if (/^\d{3}0['’]?s$/u.test(word)) return [{ tag: 'NNS', cost: 0.05 }];
  const out: Candidate[] = [];
  for (const [tag, words] of closed) {
    // Clause-initial adverbial "neither" triggers inversion with an overt subject.
    if (tag === 'RB' && index === 0 && key === 'neither'
      && (!operatorWords.includes(auxiliaryKey(next ?? '')) || !after || !/^(?:i|you|he|she|it|we|they|the|this|that|these|those|\p{Lu}.*)$/u.test(after))) continue;
    if (words.includes(key)) out.push({ tag, cost: 0.05 });
  }
  // The capital letter is also a name in contrasts, grades and labels.
  // Prefer the article whenever it licenses an ordinary nominal.
  if (word === 'A') out.push({ tag: 'NNP', cost: 2.5 });
  if (key === 'very' && (/^(?:the|this|that|these|those)$/iu.test(previous ?? '')
    || previousTag === 'PRP$' && after && !isPunctuation(after))) out.push({ tag: 'JJ', cost: 1.5 });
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
  // An intransitive direction can end a motion predicate before a
  // coordinator or a following path PP. Keep the preposition reading.
  if (key === 'in' && previous && (nextTag === 'CC' || nextTag === 'IN' || /^(?:and|or|but)$/iu.test(next ?? ''))
    && (describesMotion(auxiliaryKey(previous)) || /^(?:come|came|comes|coming)$/iu.test(previous))) {
    return [{ tag: 'RB', cost: 0.1 }, { tag: 'IN', cost: 0.2 }];
  }
  // Continuative go on can stand alone or take a further predicate.
  // A following nominal still licenses a literal path preposition.
  if (key === 'on' && isGoForm(auxiliaryKey(previous ?? '')) && (!next || isPunctuation(next)
    || deicticAdverbs.has(auxiliaryKey(next)) || /^(?:to|for|with|in|at|until|and|but|while|as|when|what|how)$/iu.test(next))) {
    out.push({ tag: 'RP', cost: 0.08 });
  }
  if (prepositionalParticles.has(key) && previousTag && /^(?:NNP?S?|PRP)$/u.test(previousTag)
    && (!next || /^[.,!?;:]+$/u.test(next) || deicticAdverbs.has(auxiliaryKey(next)))) out.push({ tag: 'RP', cost: 0.12 });
  if ((!previous && next === ',' || previous === ',') && discourseAdverb.test(key)
    || previous === ',' && next === ',' && key === 'perhaps') {
    return [{ tag: 'RB', cost: 0.05 }];
  }
  // Utterance-initial discourse abbreviations also occur with no
  // following comma in conversational text. Retain names elsewhere.
  if (!index && /^(?:btw|imo|imho|fwiw|afaik|tbh|omg|lol)$/u.test(key)
    && /^(?:,|!|\.|i|we|you|he|she|they|it|there|this|that|the|what|why|how)$/iu.test(next ?? '')) {
    out.push({ tag: 'UH', cost: 0.02 });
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
  // Keep the two words of "no one" separate. Before an overt noun,
  // "one" can still be a numeral ("no one person").
  if (key === 'one' && /^no$/iu.test(previous ?? '') && (!next || isPunctuation(next)
    || /^(?:MD|VB[ZDP]|IN|RB|WP|WDT|CC|POS)$/u.test(nextTag ?? ''))) return [{ tag: 'NN', cost: 0.04 }];
  if (key === 'most' && nextTag === 'NNS') return [{ tag: 'JJS', cost: 0.04 }];
  if (key === 'no' && next && /^\p{L}/u.test(next)
    && (/^one$/iu.test(next) || nouns.has(next.toLowerCase()) || nextTag?.startsWith('NN'))) return [{ tag: 'DT', cost: 0.04 }];
  if (key === 'while') {
    if (previousTag === 'PRP$' || /^(?:a|the|short|long|little|good|brief)$/iu.test(previous ?? '')) return [{ tag: 'NN', cost: 0.04 }];
    if (!/^away$/iu.test(next ?? '')) return [{ tag: 'IN', cost: 0.05 }];
  }
  if (next && /^(?:even|only|especially|just|right)$/u.test(key) && modifiedClauseMarkers.includes(next.toLowerCase())
    && modifiesClause(key, next.toLowerCase())) {
    out.push({ tag: 'RB', cost: 0.06 });
  }
  if (key === 'when' && next && (progressiveForm(next.toLowerCase()) || isAttestedParticiple(next.toLowerCase())
    || after === ',' && (adjectives.has(next.toLowerCase()) || pos?.(next)?.some(([part]) => part === 'adjective')))) {
    out.push({ tag: 'IN', cost: 0.06 });
  }
  if (key === 'must' && /^(?:a|the)$/iu.test(previous ?? '')) return [{ tag: 'NN', cost: 0.04 }];
  if (key === 'in' && previous && isSubmissionParticle(auxiliaryKey(previous))
    && (!next || /^(?:[.,!?;:]|by)$/iu.test(next))) return [{ tag: 'RP', cost: 0.02 }];
  // A bare nominal is as good a complement of "in" as a determined
  // one. The adjective reading ("the in thing") needs its own context.
  if (key === 'in' && next && /^[\p{L}\p{N}]/u.test(next) && previousTag !== 'PRP$'
    && !/^(?:an?|the)$/iu.test(previous ?? '') && !out.some(({ tag }) => tag === 'RP')) return [{ tag: 'IN', cost: 0.05 }];
  if (previousTag === 'DT' && /^[A-Z]{2,}$/u.test(word) && out.some(choice => choice.tag === 'PRP')) out.push({ tag: 'NNP', cost: 0.4 });
  // In a polar existential, the expletive follows the initial form of be.
  if (key === 'there') {
    // Both readings stay available in subject and locative contexts.
    const raises = ['appear', 'appears', 'appeared', 'seem', 'seems', 'seemed', 'happen', 'happens', 'happened', 'remain', 'remains', 'remained', 'tend', 'tends', 'tended'];
    const be = next !== undefined && (beWords.has(next.toLowerCase()) || raises.includes(next.toLowerCase()));
    const helper = next?.toLowerCase() ?? '';
    const following = auxiliaryKey(after ?? '');
    const beAfterHelper = beWords.has(following) && (helper === 'to' || haveWords.has(helper) || modalWords.has(helper))
      || following === 'have' && modalWords.has(helper) || following === 'to' && haveWords.has(helper);
    const operator = index === 2 && auxiliaryKey(previous ?? '') === "n't" ? before : index === 1 ? previous : undefined;
    const inverted = /^(?:am|is|are|was|were)$/u.test(auxiliaryKey(operator ?? '')) && Boolean(next && /^[\p{L}\d]/u.test(next));
    return be || beAfterHelper || inverted ? [{ tag: 'EX', cost: 0.02 }, { tag: 'RB', cost: 4 }] : [{ tag: 'RB', cost: 0.08 }, { tag: 'EX', cost: 4 }];
  }
  // A following step modifies an action at a phrase boundary.
  // Preserve the adjective before a noun or after a copula.
  if (key === 'next' && (!next || /^[.,;:!?]+$/u.test(next))
    && previous && !beWords.has(auxiliaryKey(previous))
    && (/^VB/u.test(previousTag ?? '') || attestedLexicalVerb(auxiliaryKey(previous))
      && !/^(?:a|an|the)$/iu.test(before ?? ''))) return [{ tag: 'RB', cost: 0.04 }, { tag: 'JJ', cost: 2 }];
  // A temporal subordinator at the end of the sentence is its own adverb: "she has finished before".
  const comparativeEnd = key === 'before' && auxiliaryKey(previous ?? '') === 'ever' && /^[,;:]$/u.test(next ?? '');
  if (['before', 'after', 'since', 'until', 'throughout', 'though'].includes(key)
    && (!next || /^[.!?]+$/u.test(next) || comparativeEnd || key === 'though' && /^[,;:—–]$/u.test(next))) {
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
    if (next && /^\.{3,}$/u.test(next) && after && fallbackVerbReadings.has(auxiliaryKey(after))) {
      return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 1 }];
    }
    // A gerund never follows an infinitive marker, so "to" before "-ing" is a preposition.
    if (next !== undefined && progressiveForm(nextKey)) return [{ tag: 'IN', cost: 0.05 }];
    // Leave final "to" open to stranding. The completed phrase can
    // distinguish an elided infinitive from the preposition.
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
    if (isGoForm(selector) && bareDestination.has(nextKey)) {
      // A directional goal may be followed by another adjunct. Keep a
      // verbal alternative for a future predicate with its own argument.
      if (selector !== 'going' && !nominalDeterminer.test(after ?? '') && !pronoun.test(auxiliaryKey(after ?? ''))) return [{ tag: 'IN', cost: 0.06 }];
      if (!selectsPrepositionalVerb(nextKey, auxiliaryKey(after ?? ''))) return [{ tag: 'IN', cost: 0.06 }, { tag: 'TO', cost: 4.2 }];
    }
    // Nouns can select prepositional "to". An adjective followed by
    // a bare noun provides independent evidence for the PP reading.
    if (selectsNominalPreposition(selector, 'to') && after && !determinerWords.has(after.toLowerCase())
      && !directionalParticles.has(after.toLowerCase()) && !takesParticle(nextKey, after.toLowerCase())
      && (adjectives.has(nextKey) || readings.some(([part]) => part === 'adjective'))
      && (nouns.has(after.toLowerCase()) || pos?.(after)?.some(([part]) => part === 'noun'))) {
      return [{ tag: 'IN', cost: 0.06 }, { tag: 'TO', cost: 3.4 }];
    }
    const possibleController = /^(?:me|you|him|her|it|us|them)$/u.test(selector) || /^\p{Lu}/u.test(previous ?? '');
    const besideController = possibleController && before !== undefined && (takesObjectControl(auxiliaryKey(before))
      || auxiliaryKey(before) === 'for' && pronoun.test(selector));
    if ((verbSenses || fallbackVerbReadings.has(nextKey)) && !/^\p{Lu}/u.test(next ?? '')) {
      if (/^(?:have|had|has|having)$/u.test(selector)) return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 4 }];
      const prior = auxiliaryKey(before ?? '');
      const selected = selector === 'not' ? pronoun.test(prior) || selectsAdjectivalForClause(prior)
        : infinitiveAdjective.test(selector) || selectsAdjectivalForClause(selector);
      if ((selected || /^(?:supposed|expected|meant)$/u.test(selector))
        && fallbackVerbReadings.has(nextKey)) return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 2.8 }];
      if (selector === 'going' && fallbackVerbReadings.has(nextKey)) return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 1.3 }];
      if (besideController || takesRecipientClause(selector) || selectsInfinitive(selector)
        || (infinitiveNoun.test(selector) || indefinitePronoun.test(selector)) && !selectsNominalPreposition(selector, 'to')
        || functionalNoun.test(selector) && after !== undefined && !/^[.!?,;:]$/u.test(after)) {
        return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 1.3 }];
      }
    }
    if ((verbs.has(nextKey) || verbSenses > nounSenses) && (nounSenses || nouns.has(nextKey))) {
      return [{ tag: 'TO', cost: 0.06 }, { tag: 'IN', cost: 0.35 }];
    }
    if (verbs.has(nextKey) || verbSenses > nounSenses) return [{ tag: 'TO', cost: 0.06 }];
    // A repeated infinitive after a coordinator can be intransitive.
    // Preserve the prepositional reading for parallel destinations.
    if (/^(?:and|or|nor|but|as well as|rather than)$/u.test(selector)
      && fallbackVerbReadings.has(nextKey) && !/^\p{Lu}/u.test(next)) {
      return [{ tag: 'IN', cost: 0.06 }, { tag: 'TO', cost: 0.5 }];
    }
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
    // A selected infinitive can complete a predicate even when the
    // adjective also has a noun reading. Keep genitives available for
    // nouns that themselves take infinitives.
    if (after?.toLowerCase() === 'to' && selectsAdjectivalForClause(head) && !infinitiveNoun.test(head)) {
      return [{ tag: 'VBZ', cost: 0.04 }, { tag: 'POS', cost: 3 }];
    }
    const dayPossession = deicticDays.has(auxiliaryKey(previous ?? '')) && (nouns.has(head)
      || pos?.(head)?.some(([part]) => part === 'noun')) && !progressiveForm(head) && !isAttestedParticiple(head);
    const possessive = (nominalBefore || dayPossession) && !predicateFollows;
    const predicate = nextTag === 'VBG' || (nextTag === 'VBN' || nextTag === 'JJ')
      && (!after || /^(?:[,.;:!?]|enough|to|for|with|in|on|an?|the|my|her|our|his|your|their)$/iu.test(after));
    return possessive ? [{ tag: 'POS', cost: 0.04 }, { tag: 'VBZ', cost: predicate ? 0.3 : 2.6 }]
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
  // Removing -er can produce a spurious adjective reading in names
  // and agent nouns. Keep a nominal when there is no comparison.
  if (/er$/u.test(key) && lexical.length === 1 && lexical[0][0] === 'adjective' && lexical[0][1] === 1
    && !fallbackHeadword(key, 'adjective') && !/^(?:than|of)$/iu.test(next ?? '')) {
    if (/^\p{Lu}/u.test(word) && !hasDegreeLemma(key, 'er')) out.push({ tag: 'NNP', cost: 0.05 });
    if (previousTag === 'DT' && (!next || /^[.,;:!?]$/u.test(next))) out.push({ tag: 'NN', cost: 0.06 });
  }
  const nextNominal = next !== undefined && (nouns.has(next.toLowerCase()) || (pos?.(next)?.some(([part]) => part === 'noun') ?? false));
  out.push(...contentTags(word, index, previous, previousTag, next, nextTag, nextNominal, before, lexical, numeric, before !== undefined && (pos?.(before) ?? []).some(([part]) => part === 'verb')));
  // The small offline lexicon stores simple headwords. Recover an
  // attributive participial compound from its parts, including irregular
  // participles whose spelling gives no suffix hint.
  if (!lexical.length && key.includes('-') && (nextNominal || nextTag?.startsWith('NN'))) {
    const parts = compoundParts(key);
    if (parts?.length === 2 && isAttestedParticiple(parts[1])) {
      out.push({ tag: 'JJ', cost: 0.12 }, { tag: 'NN', cost: 1.1 });
    }
  }
  if (nextNominal && /^(?:at|by|for|from|in|of|on|to|with)$/u.test(key) && out.some(({ tag }) => tag === 'IN')) {
    for (const candidate of out) if (/^NN/u.test(candidate.tag)) candidate.cost += 2;
  }
  if (!out.length) out.push(...guessTag(word, index, previous, next));
  // A transfer verb can take a bare mass noun before a clause boundary.
  // Keep gerunds with their own objects, and predicates that select an activity.
  if (previous && previousTag?.startsWith('VB') && /(?:ing|ment)$/u.test(key)
    && (!next || /^[.,;:!?。]+$/u.test(next) || nextTag === 'IN' || nextTag === 'WRB')
    && [previous.toLowerCase(), ...fallbackLemmas(previous.toLowerCase(), 'verb')].some(lemma => transferVerbs.has(lemma))) {
    out.push({ tag: 'NN', cost: 0.1 });
    for (const item of out) if (item.tag === 'VBG' || item.tag === 'JJ') item.cost += 2;
  }
  // Capitalised tokens are proper nouns unless a closed-class word already matched.
  if (index === 0 && /^\p{Lu}\p{Ll}/u.test(word) && !lexical.length && !out.some(choice => choice.cost <= 0.1)) out.push({ tag: 'NNP', cost: 0.42 });
  if (index > 0 && /^\p{Lu}/u.test(word) && !out.some(item => item.cost <= 0.1)) out.unshift({ tag: 'NNP', cost: 0.7 });
  return out;
}

// Two cheap passes: the first guesses each word alone, the second reads those guesses as context.
function tagHints(words: string[], pos?: PosLookup) {
  const choices = (i: number, tags?: (Tag | undefined)[]) => tagCandidates(words[i], i, words[i + 1], tags?.[i + 1],
    words[i - 1], tags?.[i - 1], words[i - 2], words[i + 2], pos);
  const first = words.map((_, i) => cheapest(choices(i))?.tag);
  const second = words.map((_, i) => choices(i, first));
  const hints = second.map(list => cheapest(list)?.tag);
  // Only a change of neighboring tags can change the lexical alternatives.
  return { hints, candidates: (i: number) => first[i - 1] === hints[i - 1] && first[i + 1] === hints[i + 1]
    ? second[i] : choices(i, hints) };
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
  if (/(ize|ise|ify|ate)$/.test(key)) {
    out.push({ tag: 'VB', cost: 1.0 });
    // A verb-forming suffix on a compound's last element cannot rule
    // out a noun or modifier reading of the entire compound.
    if (key.includes('-')) out.push({ tag: 'NN', cost: 0.9 }, { tag: 'JJ', cost: 1.1 });
  }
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
function quantitativeLimit(tokens: string[], start: number) {
  const number = auxiliaryKey(tokens[start + 2]?.replace(/[.,;:!?]+$/u, '') ?? '');
  if (!numberWords.has(number) && !/^\d/u.test(number) && !(number === 'a' && numeralScales.includes(auxiliaryKey(tokens[start + 3] ?? '')))) return false;
  const verb = auxiliaryKey(tokens[start - 1] ?? '');
  // "add up to" and literal upwards movement have independent particles.
  return !describesMotion(verb) && !takesParticle(verb, 'up');
}

function mergePhrases(tokens: string[], dependencyWords: boolean) {
  const merged: string[] = [];
  const keys = tokens.map(token => token.toLowerCase());
  for (let index = 0; index < tokens.length;) {
    // A spaced numeric range has the same internal syntax as 5–7.
    // Keep the source spacing in the chart. Equations and scores
    // need their own analysis, not a range preposition.
    if (index + 2 < tokens.length && /^\d/u.test(keys[index]) && /^[-–]$/u.test(keys[index + 1])
      // Between two months the numbers can belong to separate dates.
      && !(calendarMonth(keys[index - 1] ?? '') >= 0 && calendarMonth(keys[index + 3] ?? '') >= 0)
      && !/^(?:won|lost|beat|defeated|scored|score|=|minus)$/u.test(keys[index - 1])
      && !/^(?:=|equals|is|plus|minus|[-+×÷])$/u.test(keys[index + 3])
      && !(/^\d{1,2}$/u.test(keys[index]) && /^\d{1,2}$/u.test(keys[index + 2])
        && /^\p{Lu}/u.test(tokens[index - 1]) && /^\p{Lu}/u.test(tokens[index + 3]))) {
      const span = tokens.slice(index, index + 3).join(' ');
      if (numericRange(span.replace(/[.,;:!?]+$/u, ''))) {
        merged.push(span);
        index += 3;
        continue;
      }
    }
    const candidates = phrasesByFirst.get(keys[index].replace(/[.,;:!?]+$/u, ''));
    if (!candidates) { merged.push(tokens[index++]); continue; }
    const rest = keys.slice(index, index + 5);
    let length = 0;
    for (const { phrase, parts } of candidates) {
      if (dependencyWords && !fixedDependencyMarkers.has(phrase) && !(phrase.startsWith('at ') && adverbialPP.test(phrase))) continue;
      if (phrase === 'up to' && !quantitativeLimit(tokens, index)) continue;
      // A degree nominal is separate from the following adjective.
      if (phrase === 'a little' && (!rest[2] || rest[2] === 'bit' || /[.,;:!?]$/u.test(rest[1]) || fallbackAdjectives.has(rest[2].replace(/[.,;:!?]+$/u, '')))) continue;
      // Ordinary "at most schools" contains a determiner, unlike "at
      // most ten schools". Also keep proper names and noun modifiers.
      if (phrase === 'at most' || phrase === 'at best' || phrase === 'at worst') {
        const following = rest[2]?.replace(/[.,;:!?]+$/u, '') ?? '';
        if (following && !/[.,;:!?]$/u.test(rest[1]) && !numberWords.has(following) && !/^\d/u.test(following)
          && (nouns.has(following) || fallbackPos(following)?.some(([part]) => part === 'noun'))) continue;
      }
      if (discourseStrings.has(phrase) && !/[,;:!?]$/u.test(rest[parts.length - 1] ?? '')
        && !/^[,;:!?]$/u.test(rest[parts.length] ?? '')) continue;
      if (parts.every((part, offset) => part === (offset === parts.length - 1 ? rest[offset]?.replace(/[.,;:!?]+$/u, '') : rest[offset]))) {
        // "Due to" introducing a cause stays together. An adjectival
        // predicate may instead select an infinitive, including "to be".
        if (phrase === 'due to' || phrase === 'due to be') {
          const base = rest[2]?.replace(/[.,;:!?]+$/u, '') ?? '';
          if (fallbackVerbReadings.has(base) && !progressiveForm(base)
            && (base === 'be' || !nouns.has(base) || determinerWords.has(rest[3])
              || deicticAdverbs.has(rest[3]?.replace(/[.,;:!?]+$/u, '')) || timeModifiers.has(rest[3]))) continue;
        }
        if (phrase === 'set to' && determinerWords.has(rest[2])) continue;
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

const face = /^[:;=8][-^']?[()]$/u;

function tokenize(input: string, dependencyWords = false) {
  const separated = separatePunctuation(input).split(/\s+/u).flatMap((token, index, tokens) => {
    // An adjacent stop belongs to the sentence. A bare "8)" can
    // instead close a bracketed numeral or introduce a list item.
    const mark = token.replace(/[.,;:!?]+$/u, '');
    if (face.test(mark) && !(mark === '8)' && (!index && tokens.length > 1 || tokens.slice(0, index).some(t => t.includes('('))))) {
      return [mark, token.slice(mark.length)];
    }
    return token.replace(/(--+|(?:^|(?<=[\p{L}\p{N}"”]))\.{3,}(?=[\p{L}\p{N}])|\.{3,}(?=,)|(?<=[\p{L}\p{N}])[,;](?=\p{L})|[()\[\]{}"“”‘])/gu, ' $& ')
      .replace(/’(?=[\s.,;:!?)]|$)/gu, ' ’ ').split(/\s+/u);
  });
  const raw = mergePhrases(separated.filter(Boolean), dependencyWords);
  const splitClitic = (token: string, index: number): string[] => {
    if (fixedPhrases.has(token.toLowerCase()) || /^let’s$/iu.test(token)) return [token];
    // A plural decade under a determiner is one word. An individual
    // year's genitive still separates the clitic ("1990's winner").
    if (/^\d{3}0['’]s$/u.test(token) && /^(?:the|early|mid|late)$/iu.test(raw[index - 1] ?? '')) return [token];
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
    const citation = (word: string) => /^al\.$/iu.test(word) && /^et$/iu.test(raw[index - 1] ?? '');
    if (abbreviationStop && (writtenAbbreviation(abbreviationStop[1]) || citation(abbreviationStop[1]))) return [abbreviationStop[1], abbreviationStop[2]];
    const boundary = raw[index + 1] === undefined || /^[)"”’]$/u.test(raw[index + 1]);
    if (!boundary && (writtenAbbreviation(token) || citation(token)
      || /^nos?\.$/iu.test(token) && /^\d/u.test(raw[index + 1])
      || /^[A-Z]\.$/u.test(token) && /^(?:\p{Lu}|\])/u.test(raw[index + 1]))) return [token];
    if (token.endsWith('.') && calendarMonth(token) >= 0 && /^\d/u.test(raw[index + 1] ?? '')) return [token];
    // Strip a token's final punctuation before splitting its contraction, not instead of it.
    const punctuation = /^(.*[\p{L}\p{N}'’%])([.,;:!?]+)$/u.exec(token);
    return punctuation ? [...splitClitic(punctuation[1], index), punctuation[2]] : splitClitic(token, index);
  });
}

// Load the buckets for the chart's words, including contractions and words beside punctuation.
export function loadSentencePos(source: string) {
  const tokens = tokenize(normalizeTreeInput(source).trim(), true);
  return loadWordNetPos(tokens.flatMap(token => token.split(' ')));
}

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
const focusedNominal: Rule = { parent: 'NP', left: 'ADVP', right: 'NP', weight: -0.3, leftWords: ['only', 'even', 'just', 'exactly', 'precisely', 'twice', 'nearly', 'almost'] };
const elapsedComparison: Rule = { parent: 'ADVP', left: 'NP', right: 'RB', weight: -0.7, rightWords: ['earlier', 'later', 'sooner'] };
const postposedLimit: Rule = { parent: 'NP', left: 'NP', right: 'RB', weight: -0.35, rightWords: ['at least', 'at most'] };
const rateExpression: Rule = { parent: 'ADVP', left: 'RB', right: 'NP', weight: 0.5, leftWords: ['twice', 'once', 'again'] };
const temporalObject: Rule = { parent: 'PP', left: 'IN', right: 'TMP', weight: 1.2,
  leftWords: ['for', 'in', 'at', 'on', 'of', 'by', 'from', 'to', 'until', 'through', 'throughout', 'during', 'since', 'after', 'before', 'over', 'into'] };
const contactRelativeRule: Rule = { parent: 'SBAR', left: 'NP', right: 'VP', weight: 3.4 };
const nominalWhClause: Rule = { parent: 'SBAR', left: 'WHNP', right: 'S', weight: 1.9, rightNoFronted: true };
const adverbialWhClause: Rule = { parent: 'SBAR', left: 'WHADVP', right: 'S', weight: 1.8 };
const comparativeStandard: Rule = { parent: 'ADVP', left: 'ADVP', right: 'SBAR', weight: 0.15, chain: 'left', leftWords: ['as'], rightHeadWords: ['as'] };
const nominalComparativeStandard: Rule = { ...comparativeStandard, right: 'PP', weight: 0.25 };
const temporalComparativeStandard: Rule = { parent: 'ADVP', left: 'ADVP', right: 'PP', weight: 0.25, leftWords: ['as'], rightHeadWords: ['as'] };
const prepositionClock: Rule = { parent: 'PP', left: 'IN', right: 'ADVP', weight: 0.3, leftWords: clockPrepositions, rightWords: ["o'clock"] };
const clockSubject: Rule = { parent: 'S', left: 'ADVP', right: 'VP', weight: 0.6 };
const modifiedTemporalClause: Rule = { parent: 'SBAR', left: 'RB', right: 'SBAR', weight: 0.25, chain: 'right', leftWords: temporalClauseModifiers, rightHeadWords: modifiedClauseMarkers };
const trailingModifiedTemporalClause: Rule = { parent: 'S', left: 'S', right: 'SBAR', weight: 1.1, chain: 'left', rightHeadWords: temporalClauseModifiers };
const markedFiniteClause: Rule = { parent: 'SBAR', left: 'IN', right: 'S', weight: 1.0, rightStarts: ['DT', 'PRP', 'EX', 'WDT', 'WP', 'WRB', 'CD', 'NN', 'NNS', 'NNP', 'PRP$', 'JJ', 'PDT', 'RB'], leftWords: ['that', 'if', 'whether', 'because', 'although', 'though', 'while', 'since', 'unless', 'until', 'so', 'than', 'as', 'before', 'after', 'once', 'whereas', 'whenever', 'wherever', 'when', 'till', 'if only', 'so that', 'in order that', 'provided that', 'providing that', 'now that', 'as long as', 'as soon as', 'as if', 'as though', 'even if', 'even though', 'only if', 'in case', 'in the event that', 'on condition that'] };
const clockAndTemporalRules = new Set([prepositionClock, clockSubject, modifiedTemporalClause, trailingModifiedTemporalClause]);
const preverbalAdverb: Rule = { parent: 'VP', left: 'ADVP', right: 'VP', weight: 0.7, chain: 'right' };
const reducedAdjunct: Rule = { parent: 'SBAR', left: 'IN', right: 'VP', weight: 0.5,
  leftWords: ['when', 'whenever', 'while', 'once', 'if', 'unless', 'until', 'although', 'though'], rightStarts: ['VBG', 'VBN'] };
const pastVerbPhrase: Unary = { parent: 'VP', child: 'VBD', weight: 0.35 };
const infinitiveAfterModifierRule: Rule = { parent: 'VP', left: 'VP', right: 'VP', weight: 0.45, chain: 'left', rightStarts: ['TO'] };
const predicativeNominal: Rule = { parent: 'VP', left: 'VP', right: 'NP', weight: 0.35, chain: 'left', leftHas: ['ADVP'] };
const objectAfterCalendarAdjunct: Rule = { parent: 'VP', left: 'VP', right: 'NP', weight: 0.7, chain: 'left', leftStarts: ['VBD', 'VBP', 'VBZ', 'VB'], rightStarts: ['DT', 'PRP$'] };
const causativeParticiple: Rule = { parent: 'VP', left: 'VP', right: 'VP', weight: 0.35, chain: 'left', rightStarts: ['VBN'] };
const bareObjectComplement: Rule = { parent: 'VP', left: 'VP', right: 'VP', weight: 0.3, chain: 'left', rightStarts: ['VB'] };
const adjectiveObjectComplement: Rule = { parent: 'VP', left: 'VP', right: 'ADJP', weight: 0.6, chain: 'left' };
const participleCausatives = /^(?:have|has|had|having|get|gets|got|getting|want(?:s|ed|ing)?|need(?:s|ed|ing)?)$/u;
const permissiveForms = new Set(['let', 'lets', 'letting']);
const takesBareObject = (verb: string) => permissiveForms.has(verb) || bareComplementVerbs.includes(verb)
  && !/^(?:have|has|had|get|gets|got)$/u.test(verb);

function bareActivityAfterObject(object: RawNode, predicate: RawNode, governor: string, parallel = false) {
  const [first, complement] = predicate.children;
  if (!first || !/^(?:VB|VBP|VBD)$/u.test(first.label)) return false;
  const word = leftmostWord(first);
  if (!fallbackVerbReadings.has(word) || first.label === 'VBD' && !sameFormVerbs.has(word)) return false;
  // A clause embedded in the object may still need its own predicate.
  if (object.children.some(part => /^(?:SBAR|VP|S|PP)$/u.test(part.label))) return false;
  const tag = nominalHeadTag(object);
  if (!/^(?:NNP?S?|PRP)$/u.test(tag)) return false;
  // A full transitive VP independently licenses a bare complement.
  // A lone homograph needs evidence for an intransitive activity.
  if (complement?.label === 'NP' && objectFrame(word)
    && /^(?:DT|PRP\$?|NNS|NNP|CD)$/u.test(leftmostTag(complement))) return true;
  if (complement && !/^(?:PP|ADVP|SBAR|PRT)$/u.test(complement.label)) return false;
  if (!fallbackHeadword(word, 'noun') && !fallbackHeadword(word, 'adjective')) return !needsVerbComplement(word);
  // Keep possessive "her" available before an ambiguous noun.
  return (parallel || bareActivityHomographs.has(word)) && !(tag === 'PRP' && leftmostWord(object) === 'her'
    && (perceptionVerbs.has(governor) || selectsFiniteClause(word)));
}

const rules: Rule[] = [
  subjectVerbRule,
  clockSubject,
  { parent: 'SEQ', left: 'S', right: ':', weight: 0.2 },
  { parent: 'SEQ', left: 'S', right: '.', weight: 0.2 },
  { parent: 'SEQ', left: 'S', right: 'NFP', weight: 0.4 },
  { parent: 'S', left: 'SEQ', right: 'S', weight: 0.5 },
  ...['ADJP', 'PP', 'ADVP'].map(parent => ({ parent, left: 'PRN', right: parent, weight: 0.25, chain: 'right' as const })),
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
  { parent: 'ADJX', left: 'PRN', right: ',', weight: 0.5 },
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
  { parent: 'PP', left: 'RB', right: 'PP', weight: 0.3, leftWords: ['especially', 'particularly', 'mainly', 'mostly', 'primarily', 'notably', 'even', 'only'] },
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
  { parent: 'TGC', left: 'TGC', right: 'RB', weight: 0.3, rightWords: ['not'] },
  { parent: 'TGC', left: 'MD', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'VBZ', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'VBD', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'VBP', right: 'NP', weight: 0.5 },
  { parent: 'TGC', left: 'MD', right: 'TGC', weight: 0.4 },
  { parent: 'TGC', left: 'VBZ', right: 'TGC', weight: 0.4 },
  { parent: 'TGC', left: 'VBD', right: 'TGC', weight: 0.4 },
  { parent: 'TGC', left: 'VBP', right: 'TGC', weight: 0.4 },
  // Exclamatives: "what a beautiful day", "how kind she is".
  { parent: 'EXC', left: 'WDT', right: 'NP', weight: 0.5, leftWords: ['what'], rightNotNominative: true },
  { parent: 'EXC', left: 'WRB', right: 'ADJP', weight: 0.9, leftWords: ['how'], rightStarts: ['JJ', 'JJR', 'JJS'] },
  { parent: 'EXC', left: 'WRB', right: 'ADVP', weight: 0.5, leftWords: ['how'] },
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
  { parent: 'QP', left: 'CD', right: 'CD', weight: -0.9, rightWords: numeralScales },
  { parent: 'QP', left: 'DT', right: 'CD', weight: -0.9, leftWords: ['a'], rightWords: numeralScales },
  { parent: 'QP', left: 'CD', right: 'NN', weight: 0.5, rightWords: compoundMeasures },
  { parent: 'QP', left: 'QP', right: 'NN', weight: 0.5, rightWords: compoundMeasures },
  { parent: 'ADJP', left: 'QP', right: 'ADJP', weight: 0.6, chain: 'left' },
  { parent: 'ADJP', left: 'NP', right: 'JJ', weight: -2.5 },
  { parent: 'ADJP', left: 'NP', right: 'JJR', weight: -2.5 },
  // A trailing approximation follows the quantity it modifies: "twenty or so students".
  { parent: 'QP', left: 'QP', right: 'RB', weight: 0.35, rightWords: ['or so'] },
  { parent: 'QP', left: 'IN', right: 'QP', weight: 0.3, leftWords: approximators },
  { parent: 'QP', left: 'RB', right: 'QP', weight: 0.4, leftWords: approximators },
  { parent: 'QP', left: 'RB', right: 'QP', weight: 0.25, leftWords: ['so', 'too', 'very'], rightHeadWords: ['many', 'much', 'few', 'little'] },
  { parent: 'QP', left: 'NP', right: 'QP', weight: -0.6, leftStarts: ['CD'], rightHeadWords: ['more', 'less', 'fewer'] },
  // "so good a day", "too big a house": a degree adjective phrase before the indefinite nominal.
  { parent: 'NP', left: 'ADJP', right: 'NP', weight: 1.0, leftStarts: ['RB'], leftWords: ['as', 'how', 'so', 'too'] },
  { parent: 'NP', left: 'QP', right: 'PP', weight: 0.6 },
  { parent: 'NP', left: 'QP', right: 'PP', weight: -0.5, leftWords: quantifierWords, rightHeadWords: ['of'] },
  { parent: 'NP', left: 'CD', right: 'PP', weight: 0.5 },
  { parent: 'NP', left: 'QP', right: 'NOM', weight: 0.6 },
  { parent: 'NP', left: 'ADJP', right: 'NOM', weight: 0.8 },

  { parent: 'ADJP', left: 'ADJP', right: 'PP', weight: 0.7, chain: 'left' },
  { parent: 'ADJP', left: 'JJ', right: 'RB', weight: 0.2, rightWords: ['enough'] },
  { parent: 'ADJP', left: 'ADJP', right: 'VP', weight: 0.5, rightStarts: ['TO'], leftHas: ['RB'], chain: 'left' },
  { parent: 'ADJP', left: 'JJ', right: 'NP', weight: 0.5, leftWords: ['worth'] },
  { parent: 'ADJP', left: 'ADJP', right: 'INF', weight: 0.35, chain: 'left', rightStarts: ['IN'], rightHeadWords: ['for'] },
  { parent: 'ADJP', left: 'IN', right: 'ADJP', weight: 0.7, leftWords: ['than', 'so'] },
  { parent: 'ADJP', left: 'JJR', right: 'SBAR', weight: 0.25, rightHeadWords: ['than'] },
  { parent: 'ADJP', left: 'ADJP', right: 'SBAR', weight: 0.25, rightHeadWords: ['than'], chain: 'left' },
  { parent: 'ADJP', left: 'ADJP', right: 'SBAR', weight: 1.2, rightHeadWords: ['that'], chain: 'left' },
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
  elapsedComparison,
  temporalComparativeStandard,
  { parent: 'ADVP', left: 'ADVP', right: 'RB', weight: 0.2, leftWords: ['as'], rightWords: ['ago'] },
  { parent: 'ADVP', left: 'RB', right: 'NP', weight: 0.9, leftWords: ['only', 'even', 'just', 'right', 'straight', 'exactly', 'precisely'] },
  // A rate expression: "twice a week", "once a day", "three times a month".
  rateExpression,
  { parent: 'ADVP', left: 'NNS', right: 'NP', weight: 0.5, leftWords: ['times'] },
  { parent: 'NP', left: 'CD', right: 'NNS', weight: 0.5, rightWords: ['times'] },
  { parent: 'TMP', left: 'CD', right: 'NNS', weight: 0, rightWords: ['times'] },
  { parent: 'TMP', left: 'QP', right: 'NNS', weight: -0.5, rightWords: ['times'] },
  postposedLimit,
  // A comparative correlative: "the more you read, the more you learn".
  { parent: 'CMP', left: 'DT', right: 'ADJP', weight: 0.6, leftWords: ['the'], rightStarts: ['JJR', 'RBR'] },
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
  { parent: 'S', left: 'NFP', right: 'S', weight: 0.3 },
  { parent: 'S', left: 'S', right: 'NFP', weight: 0.3 },
  { parent: 'VP', left: 'MD', right: 'RB', weight: 0.8 },
  // A semi-modal phrase introduces a bare verb: "about to leave", "supposed to come".
  { parent: 'VP', left: 'IN', right: 'VP', weight: 0.5, leftWords: semiModals },
  { parent: 'VP', left: 'RB', right: 'S', weight: 0.6, leftWords: ['rather'] },
  { parent: 'VP', left: 'PP', right: 'VP', weight: 1.3, leftWords: ['for'] },
  { parent: 'PP', left: 'IN', right: 'WHNP', weight: 0.8 },
  { parent: 'PP', left: 'IN', right: 'RB', weight: 0.45,
    leftWords: ['from', 'in', 'out', 'over', 'around', 'near', 'through', 'by', 'until', 'since', 'before', 'after'],
    rightWords: ['here', 'there', 'abroad', 'now', 'then'] },
  { parent: 'PP', left: 'IN', right: 'SBAR', weight: 0.4, leftWords: ['about', 'at', 'by', 'for', 'of', 'on', 'with', 'without'],
    rightHeadWords: ['what', 'whatever', 'whoever', 'where', 'how', 'whether', 'why', 'when'] },
  { parent: 'PP', left: 'IN', right: 'WHADVP', weight: 0.2, leftWords: ['about', 'of', 'on', 'over'] },
  { parent: 'PP', left: 'IN', right: 'S', weight: 1.2, leftWords: ['as', 'than', 'before', 'after', 'until', 'since', 'when', 'while', 'if', 'whether', 'because', 'although', 'though'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.8, leftWords: ['after', 'before', 'without', 'upon', 'on', 'in', 'by', 'for', 'as', 'than', 'despite', 'since', 'of', 'against', 'about'], rightStarts: ['VBG'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.8, leftWords: ['in order to', 'in order not to', 'so as to'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.8, leftWords: ['to', 'instead of', 'because of', 'in spite of', 'prior to', 'apart from', 'in addition to', 'such as', 'as well as'], rightStarts: ['VBG'] },
  { parent: 'PP', left: 'IN', right: 'S', weight: 0.6, leftWords: ['such as'], rightStarts: ['``'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.5, leftWords: ['such as'], rightStarts: ['VB'] },
  { parent: 'PP', left: 'IN', right: 'VP', weight: 0.4, leftWords: ['rather than'], rightStarts: ['VB', 'VBG', 'TO'] },
  { parent: 'PP', left: 'PP', right: 'VP', weight: 0.9, chain: 'left', leftWords: ['with', 'without'] },
  { parent: 'PP', left: 'PP', right: 'ADJP', weight: 0.9, chain: 'left', leftWords: ['with', 'without'] },
  { parent: 'PP', left: 'IN', right: 'NP', weight: 1.2 },
  temporalObject,
  { parent: 'PP', left: 'VBG', right: 'NP', weight: 0.4, leftWords: ['regarding', 'concerning', 'including', 'excluding', 'considering', 'according'] },
  // A clause with its own subject and no complementizer: "the book I read".
  contactRelativeRule,
  { parent: 'SBAR', left: 'WHNP', right: 'VP', weight: 0.8, rightStarts: ['TO'] },
  { parent: 'SBAR', left: 'WHADVP', right: 'VP', weight: 0.9, rightStarts: ['TO'] },
  { parent: 'SBAR', left: 'IN', right: 'VP', weight: 0.65, leftWords: ['whether'], rightStarts: ['TO'] },
  // A reduced temporal or conditional clause has a participle but no overt subject.
  reducedAdjunct,
  { parent: 'SBAR', left: 'VBD', right: 'S', weight: 1.4, leftWords: ['had', 'were'] },
  { parent: 'SBAR', left: 'MD', right: 'S', weight: 1.4, leftWords: ['should', 'were'] },

  // "no sooner had I left than it rained": a comparison word introduces the clause it compares.
  { parent: 'SBAR', left: 'IN', right: 'S', weight: 0.25, leftWords: ['than', 'as'] },
  modifiedTemporalClause,
  { parent: 'SBAR', left: 'IN', right: 'ADVP', weight: 0.25, leftWords: ['than'], rightHeadWords: ['ever'] },
  { parent: 'SBAR', left: 'IN', right: 'S', weight: 0.6, leftWords: ['whether'], rightHeadWords: ['or'] },
  { parent: 'SBAR', left: 'IN', right: 'S', weight: 0.6, leftWords: ['after', 'before', 'because', 'if', 'once', 'when', 'while'], rightStarts: ["``"] },
  markedFiniteClause,
  nominalWhClause,
  adverbialWhClause,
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
  // Only a quantity word makes a wh-nominal: "how many students", "how much water".
  { parent: 'WHNP', left: 'WRB', right: 'NOM', weight: 0.5, rightHeadWords: ['many', 'much', 'few', 'little'] },
  { parent: 'WHNP', left: 'WRB', right: 'NP', weight: 0.7, rightHeadWords: ['many', 'much', 'few', 'little'] },
  // "how old", "how long": a degree word plus the property it asks about.
  { parent: 'WHADVP', left: 'WRB', right: 'ADJP', weight: 0.5, leftWords: ['how'] },
  { parent: 'WHADVP', left: 'WRB', right: 'ADVP', weight: 0.5, leftWords: ['how'] },

  { parent: 'WHNP', left: 'WDT', right: 'NP', weight: 0.8, leftWords: ['which', 'what', 'whatever', 'whichever'] },
  { parent: 'WHNP', left: 'WP$', right: 'NOM', weight: 0.4 },

  // Base NPs are flat and right-branching; postmodifiers attach outside the base NP.
  { parent: 'NP', left: 'DT', right: 'NOM', weight: 1.2 },
  // A quote or parenthesis can intervene between a determiner and its noun.
  { parent: 'NP', left: 'DT', right: 'NP', weight: 1.2, rightStarts: ['\x60\x60', '-LRB-', '-LSB-', '-LCB-'] },
  { parent: 'NP', left: 'PRP$', right: 'NP', weight: 1.2, rightStarts: ['\x60\x60', '-LRB-', '-LSB-', '-LCB-'] },
  { parent: 'NP', left: 'DT', right: 'NP', weight: 1.4, chain: 'left', leftWords: ['such', 'quite', 'half', 'both', 'all'] },
  { parent: 'NP', left: 'PDT', right: 'NP', weight: 0.7, rightStarts: ['DT', 'PRP$'] },
  { parent: 'NP', left: 'NP', right: 'DT', weight: 0.4, rightWords: ['all', 'both', 'each'] },
  { parent: 'NP', left: 'NP', right: 'PDT', weight: 0.4, rightWords: ['both', 'all'] },
  // A fused superlative head: "the best", "the cheapest".
  { parent: 'NP', left: 'DT', right: 'ADJP', weight: 0.8, rightHeadWords: ['best', 'worst', 'cheapest', 'oldest', 'youngest', 'richest', 'tallest'] },
  { parent: 'NP', left: 'PDT', right: 'NOM', weight: 0.7 },
  { parent: 'NP', left: 'PRP$', right: 'NOM', weight: 0.8 },
  { parent: 'NP', left: 'CD', right: 'NOM', weight: 0.7 },
  // A degree-modified adjective is a whole adjective phrase inside the nominal: "a very tall student".
  { parent: 'ADJP', left: 'ADVP', right: 'ADJP', weight: 0.6, leftHas: ['CC'] },
  { parent: 'NOM', left: 'PRN', right: 'NOM', weight: 0.6, chain: 'right' },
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
  predicativeNominal,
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
  { parent: 'NP', left: 'ADVP', right: 'NP', weight: 0.4, leftWords: ['by far', 'much', 'far', 'still', 'quite'] },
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
  focusedNominal,
  { parent: 'NP', left: 'ADVP', right: 'NP', weight: 0.6, leftWords: ['not'] },
  // An echo question keeps its wh-phrase in place: "she saw what".
  { parent: 'VP', left: 'VP', right: 'WHNP', weight: 2.0, chain: 'left' },
  { parent: 'VP', left: 'VP', right: 'WHADVP', weight: 0.5, chain: 'left' },
  { parent: 'NP', left: 'NP', right: 'WHADVP', weight: 0.7 },
  { parent: 'ADJP', left: 'ADJP', right: 'WHADVP', weight: 0.7, chain: 'left' },
  // "who did what": the second wh-phrase is the object nominal.
  // "or not" closes a question.
  { parent: 'ADVP', left: 'CC', right: 'RB', weight: 0.5, leftWords: ['or', 'and'], rightWords: ['not'] },
  { parent: 'SQ', left: 'SQ', right: 'ADVP', weight: 0.6, chain: 'left' },
  { parent: 'SQ', left: 'SQ', right: 'SBAR', weight: -0.5, chain: 'left' },
  // The subject and predicate that follow a fronted operator: "is (she happy)",
  // "(isn't) (she happy)". Priced above a declarative so a statement never becomes a question.
  { parent: 'SQ', left: 'NP', right: 'VP', weight: 2.6 },
  { parent: 'SQ', left: 'NP', right: 'ADJP', weight: 2.9 },
  { parent: 'SQ', left: 'NP', right: 'PP', weight: 3.0 },
  // A negation before the subject: "isn't she happy".
  { parent: 'SQ', left: 'RB', right: 'SQ', weight: 0.5, leftWords: ["n't", 'not'] },
  { parent: 'SQ', left: 'PRN', right: 'SQ', weight: 0.4, chain: 'right' },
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
  { parent: 'SQ', left: 'SQ', right: 'INF', weight: 0.25, chain: 'left', rightStarts: ['IN'] },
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
  // A subject relative supplies the subject for its first predicate.
  // A second finite clause with a fresh subject after ", and/but"
  // cannot share that operator.
  if (prefix?.label === 'S' && prefix.children.at(-1)?.label === ',' && prefix.children[0]?.label === 'VP'
    && body?.label === 'CC' && independentPredicate(stop)) return true;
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

function attachmentPenalty(rule: Rule, left: RawNode, right: RawNode) {
  // A genitive is a specifier. Prefer an attested nominal head over an
  // adjective homograph. A following predicate can instead license
  // contracted is/has, with the unmarked nominal as its subject.
  const genitive = rule.left === 'NP' && left.children.at(-1)?.label === 'POS';
  if (genitive) {
    if (rule.right === 'ADJP' || rule.right === 'ADVP'
      || rule.right === 'VP' && /^(?:VBG|VBN)$/u.test(leftmostTag(right))) return 2.8;
  }
  if (rule.parent === 'S' && rule.left === 'NP' && rule.right === 'VP') {
    const modifier = left.children.at(-1);
    if (modifier?.label === 'VP' && leftmostTag(modifier) === 'TO') {
      // A completed restrictive infinitive can precede an agreeing
      // finite verb. Keep a nominal reading for a verb needing an object.
      if (competingAdjectivePredicate(right)) return 1.5;
      if (leftmostTag(right) === 'VBZ' && !needsVerbComplement(contentVerbWord(right))
        && !needsVerbComplement(contentVerbWord(modifier))) return -1;
    }
  }
  // A quantified theme fills the remaining object slot. Prefer the full
  // nominal to two predicates formed from a numeral and an ambiguous noun.
  if (rule.needsObject && left.children.at(-1)?.label === 'NP' && /^NN/u.test(nominalHeadTag(right))) {
    const theme = right.children[0]?.label === 'ADVP' ? right.children[1] : right;
    if (theme && (leftmostTag(theme) === 'CD' || theme.children[0]?.label === 'QP')
      && takesDoubleObject(contentVerbWord(left))) return /^NN/u.test(nominalHeadTag(left.children.at(-1)!)) ? -2.4 : -1.6;
  }
  // The complement licenses an adjective after a noun. Do not use
  // that preference for a bare adjective or a reduced verbal relative.
  if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'ADJP' && /^NN/u.test(nominalHeadTag(left))) {
    const [adjective, complement] = right.children;
    if (/^(?:JJ|VBN)$/u.test(adjective?.label) && complement && right.children.length === 2) {
      const word = leftmostWord(adjective);
      if (complement.label === 'PP' && complement.children.length > 1 && selectsAdjectivePreposition(word, leftmostWord(complement))
        || complement.label === 'VP' && infinitiveMarker(complement) >= 0 && selectsAdjectivalForClause(word)) return -2.4;
    }
  }
  // Prefer participles and infinitives as fronted VP adjuncts. Finite
  // verbs and imperatives usually introduce the main assertion.
  if (rule.parent === 'ADJX' && rule.left === 'VP' && /^(?:VB|VBP|VBZ|VBD|MD)$/u.test(leftmostTag(left))) return 2;
  // Avoid reaching out of a relative to attach a trailing PP to the
  // matrix verb when the relative is still open at the right edge.
  if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'PP') {
    let tail = left.children.at(-1);
    while (tail && /^(?:NP|PP|ADVP)$/u.test(tail.label)) tail = tail.children.at(-1);
    if (tail?.label === 'SBAR' && /^WH/u.test(tail.children[0]?.label) && !isPunctuation(rightmostPreterminal(tail).label)) return 0.6;
  }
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

function attributiveAdjective(phrase: RawNode, pos: PosLookup) {
  const tail = rightmostPreterminal(phrase);
  return /^JJ/u.test(tail.label) || /^VB[GN]$/u.test(tail.label)
    && pos(leftmostWord(tail))?.some(([part]) => part === 'adjective');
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

const infinitiveNoun = /^(?:ways?|places?|times?|chances?|opportunit(?:y|ies)|efforts?|attempts?|plans?|proposals?|decisions?|reasons?|rights?|abilities|ability|refusals?|needs?|desires?|permission|failures?|promises?|requests?|offers?|responsibilit(?:y|ies)|agreements?|suggestions?|intentions?|aims?|willingness|reluctance|obligations?|commitments?|incentives?|instructions?|demands?|powers?)$/u;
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

// An overt agent, a naming complement, or a time modifier before
// a second finite predicate can identify a reduced passive. Keep the
// ordinary past-tense VP in the chart for independent clauses.
function reducedPassive(chart: Map<string, Cell>[][], keys: string[], hints: (Tag | undefined)[],
  start: number, split: number, end: number, nominal: RawNode, predicate: Cell, delimited = false): Cell | undefined {
  const [head, complement, extra] = predicate.node.children;
  if (head?.label !== 'VBD') return;
  const verb = keys[split];
  const finite = chart[split][split + 1].get('VBD'), participle = chart[split][split + 1].get('VBN');
  if (!finite || !participle && !irregularParticiples.has(verb)) return;
  const next = end < keys.length && chart[end][end + 1];
  // Don't truncate a PP at a noun that also has a verb reading.
  if (next && next.has('NOM') && (next.has('VB') || next.has('VBP'))
    && !next.has('VBD') && !next.has('VBZ') && !isPluralSubject(nominal)
    && split + 2 < end && chart[split + 2][end + 1].has('NP')) return;
  const finiteAfter = /^(?:MD|VB[DPZ])$/u.test(hints[end] ?? '');
  const governed = /^(?:IN|VB[DGNPZ]?)$/u.test(hints[start - 1] ?? '') && !beWords.has(keys[start - 1]);
  const named = complement?.label === 'NP' && /^NNPS?$/u.test(nominalHeadTag(complement))
    && [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => namingVerbs.has(lemma));
  if (!named && !objectFrame(verb)) return;
  const pp = complement?.label === 'PP' && complement.children[1]?.label === 'NP' && !extra && !hasAdjectivalFrame(verb);
  const agent = pp && leftmostWord(complement) === 'by' && !byAdjunct(leftmostWord(headWord(complement.children[1])));
  const timed = complement && !extra && (complement.label === 'TMP' || complement.label === 'ADVP' && deicticAdverbs.has(leftmostWord(complement)));
  const infinitive = complement?.label === 'VP' && infinitiveMarker(complement) >= 0 && !extra
    && (useVerb.test(verb) || takesObjectControl(verb) && !selectsInfinitive(verb));
  const restricted = named && (finiteAfter || governed) || (timed || infinitive) && (finiteAfter || delimited);
  if (!pp && !restricted) return;
  const passive = participle?.node ?? { ...head, label: 'VBN' };
  const preference = restricted || agent && !participleCausatives.test(keys[start - 1]) ? 1.4 : 0;
  return { cost: predicate.cost + (participle ? participle.cost - finite.cost : 0) - preference,
    node: { label: 'VP', children: [passive, ...predicate.node.children.slice(1)] } };
}

// A to-infinitive modifying a nominal may have an open argument
// ("something to read", "a chair to sit on"). Content nouns and
// object control are distinct constructions, even with the same verb.
// https://universaldependencies.org/en/dep/acl-relcl.html#infinitival-relatives
function infinitiveRelativeSite(nominal: RawNode, modifier: RawNode) {
  if (infinitiveMarker(modifier) < 0 || !/^NNS?$/u.test(nominalHeadTag(nominal))) return;
  const noun = auxiliaryKey(headWord(nominal).label);
  const content = infinitiveNoun.test(noun);
  if (isDurationNoun(noun) || calendarModifier(nominal) || content && !propositionalNoun.test(noun)
    || nominal.children.some(part => /^(?:SBAR|VP|CC|POS|PP)$/u.test(part.label))
    || !indefinitePronoun.test(noun) && nominal.children.some(part => part.label === 'NP')) return;
  // A substantivized adjective or ordinal can instead supply the
  // understood subject, as in "the first to leave".
  if (!indefinitePronoun.test(noun) && (nominal.children.length === 1 && nominalHeadTag(nominal) === 'NN'
    || ordinal.test(noun) || /^(?:first|last|only|best|most|least)$/u.test(noun))) return;
  const site = extractionSite(modifier, true, nominal);
  if (!site || site.children.some(part => isTraceLabel(part.label) || part.label === 't')) return;
  // A potential relative cannot take its argument from a finite
  // clause or adjunct embedded farther down an infinitive.
  const lower = modifier.children[infinitiveMarker(modifier) + 1];
  if (prepositionGap(site)) {
    if (!lower.children.includes(site)) return;
    const tail = lower.children.slice(lower.children.indexOf(site) + 1);
    return tail.every(part => /^(?:PP|SBAR|NP-TMP)$/u.test(part.label)) ? site : undefined;
  }
  if (site !== lower || site.label !== 'VP' || leftmostTag(site) === 'VBN' || passiveParticiple(site)) return;
  const role = transferRole(nominal);
  if (role === 'recipient' || /^(?:some|any|no|every)(?:one|body)$/u.test(noun)
    || role !== 'theme' && nominal.children.some(part => leftmostTag(part) === 'JJS')) return;
  if ((content || propositionalNoun.test(noun)) && !contentObjectActions.has(contentVerbWord(site))) return;
  if (nominalObjectGap(nominal, site, true) || doubleObjectPosition(site, nominal) !== undefined
    || objectBeforePreposition(site) || objectFrame(contentVerbWord(site)) && allowsObjectBeforeAdjunct(site)) return site;
}

function nominalInfinitivePreference(node: RawNode, modifier: RawNode, governor: string, next: Tag | undefined) {
  if (licensesNominalInfinitive(node, modifier)) return 0;
  if (takesObjectControl(governor) || selectsObjectPredicate(governor) || useVerb.test(governor)) return;
  const noun = auxiliaryKey(headWord(node).label);
  const site = infinitiveRelativeSite(node, modifier);
  // Avoid rewarding a partial span that ends just before the overt
  // object of the infinitive or of its final preposition.
  if (next && /^(?:DT|PRP\$?|CD|JJ|NN|VBG|IN|TO|RB)/u.test(next)) return;
  if (indefinitePronoun.test(noun) && (site || !selectsObjectInfinitive(governor))) {
    return node.children.at(-1)?.label === 'ADJP' ? 3.2 : 1.4;
  }
  if (!site) return;
  if (prepositionGap(site) || /^(?:things?|lots?|work|tasks?|questions?|problems?)$/u.test(noun)) return 1.4;
  if (haveWords.has(governor) && !beWords.has(governor) || /^(?:him|her|me|them|us|you)$/u.test(governor)
    || beWords.has(governor) && transferRole(node) === 'theme') return 1.4;
  if (/^need(?:s|ed|ing)?$/u.test(governor) && /^(?:the|this|that|these|those)$/u.test(leftmostWord(node)) && !transferRole(node)) return;
  if (purposeInfinitive(governor) && transferRole(node) !== 'theme') return;
  if ([governor, ...fallbackLemmas(governor, 'verb')].some(word => transferVerbs.has(word)
    || /^(?:give|find|choose|need|seek|offer|bring)$/u.test(word))) return 1.4;
}

function licensesNominalInfinitive(node: RawNode, modifier: RawNode): boolean {
  const noun = auxiliaryKey(headWord(node).label);
  // A definite ordinal or superlative can head an NP or modify an
  // overt noun. The infinitive restricts the entire nominal in both.
  if (leftmostWord(node) === 'the' && node.children.slice(1).some(part =>
    /^(?:first|second|third|last|only|\d+(?:st|nd|rd|th))$/u.test(leftmostWord(part))
    || leftmostTag(part) === 'JJS' || /^(?:most|least)$/u.test(leftmostWord(part)) && part.children[1]?.label === 'JJ')) return true;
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

// A reporting clause between two commas can interrupt a subject and
// its predicate. Require its own subject and a finite, unsaturated
// reporting or attitude predicate, excluding ordinary comma series.
function reportingAside(clause: RawNode | undefined) {
  if (!clause || clause.children.length !== 2 || !independentPredicate(clause)) return false;
  let predicate = clause.children[1];
  while (predicate.label === 'VP') {
    if (predicate.children.some(part => !/^(?:VB[DGNPZ]?|MD|ADVP|RB|VP)$/u.test(part.label))) return false;
    predicate = predicate.children[contentHeadIndex(predicate)];
  }
  const verb = leftmostWord(predicate);
  return selectsFiniteClause(verb) || isReportingVerb(verb);
}

function finitePresent(predicate: RawNode): RawNode {
  const [first, ...tail] = predicate.children;
  return first?.label === 'VB' ? { ...predicate, children: [{ ...first, label: 'VBP' }, ...tail] } : predicate;
}

function finiteRelativeTail(subject: RawNode) {
  const relative = subject.children.at(-1);
  if (relative?.label !== 'SBAR' || relative.children.length !== 2) return;
  const [marker, body] = relative.children;
  if (marker.label === 'NP' && isFiniteVerbPhrase(body)) {
    // An unmarked restrictive relative must be adjacent to its
    // antecedent. A comma can start the matrix of a conditional.
    const nominal = subject.children[0];
    if (subject.children.length === 2 && nominal.label === 'NP' && /^NN/u.test(nominalHeadTag(nominal))
      && !isPunctuation(rightmostWord(nominal))) return { contact: true, hasSubject: true, vp: body };
    return;
  }
  if (marker.label !== 'WHNP' && leftmostWord(marker) !== 'that') return;
  const vp = verbPhraseOf(body);
  if (vp && isFiniteVerbPhrase(vp)) return { contact: false, hasSubject: body !== vp && body.children[0]?.label === 'NP', vp };
}

function invertedSubjectPreference(subject: RawNode, operatorCost: number) {
  const relative = finiteRelativeTail(subject);
  if (!relative) return 0;
  const nominal = subject.children[0];
  const { vp } = relative;
  let preference = 0;
  // Its own finite predicate and an open object slot license a contact
  // relative ("the author she admires"). Waive its usual cost instead
  // of giving the inverted predicate two subjects.
  if (relative.contact && nominal.label === 'NP') {
    const site = extractionSite(vp, true, nominal);
    if (site && (nominalObjectGap(nominal, site) || supportsObjectRelative(nominal, site)
      || doubleObjectPosition(site, nominal) !== undefined
      || allowsObjectBeforeAdjunct(site) && objectFrame(contentVerbWord(site)))) {
      preference += contactRelativeRule.weight + operatorCost;
    }
  }
  // A complete temporal clause can outcompete a PP followed by a
  // spurious passive. Retain possible recipient passives ("was asked").
  const tail = contentVerbPhrase(vp).children.at(-1);
  const finite = tail?.label === 'SBAR' && temporalMarkers.has(leftmostWord(tail)) && independentPredicate(tail.children[1]);
  if (finite) {
    const verb = leftmostWord(finite);
    if (!takesDoubleObject(verb) && !takesRecipientClause(verb)) preference += 1.6;
  }
  return preference;
}

// In an inverted question the auxiliary selects a verb form across
// the entire subject, even if the subject ends in a relative clause.
// Reward the split only when the relative already has a predicate
// and can be complete without taking the next verb as its argument.
function invertedRelativePreference(question: RawNode, predicate: RawNode) {
  const [operator, subject] = question.children;
  if (question.children.length !== 2 || subject?.label !== 'NP') return 0;
  const relative = finiteRelativeTail(subject);
  if (!relative) {
    // Inversion puts the subject between the auxiliary and progressive.
    return beWords.has(leftmostWord(operator)) && leftmostTag(predicate) === 'VBG' && nominalHeadTag(subject) === 'NNS'
      && !isDurationNoun(leftmostWord(headWord(subject))) ? 1.8 : 0;
  }
  const auxiliary = leftmostWord(operator), tag = predicate.children[0]?.label;
  const progressive = beWords.has(auxiliary) && tag === 'VBG';
  const perfect = haveWords.has(auxiliary) && (tag === 'VBN' || tag === 'VBD' && isAttestedParticiple(leftmostWord(predicate)));
  if (!progressive && !perfect && !(tag === 'VB' && (operator.label === 'MD' || doWords.has(auxiliary)))) return 0;
  const { vp } = relative;
  const verb = contentVerbWord(vp);
  const complete = hasComplement(vp);
  if (auxiliaryWords.test(verb) && !complete) return 0;
  // A separate relative subject licenses an object gap. With a
  // subject relative, the next gerund may still be a complement.
  if (relative.hasSubject) return 3;
  if (!complete && needsVerbComplement(verb)) return 0;
  if (!progressive) return 1.6;
  if (!complete && vp.children.length === 1 && objectFrame(verb)) return 0;
  if (vp.children.some(part => part.label === 'NP') && [verb, ...fallbackLemmas(verb, 'verb')]
    .some(lemma => bareComplementVerbs.includes(lemma) || perceptionVerbs.has(lemma))) return -1.6;
  return 1.6;
}

function temporalRuleLeft(rule: Rule, left: Cell, right: Cell) {
  if (rule === prepositionClock) return isClockAdverbial(right.node) ? left : undefined;
  if (rule === clockSubject) {
    // A clock denotes the time that is predicated of, as in "six o'clock is early".
    if (!isClockAdverbial(left.node) || !isFiniteVerbPhrase(right.node)) return;
    return { ...left, node: { label: 'NP', children: [{ ...left.node, label: 'QP' }] } };
  }
  // The modifier belongs with the marker when a full subordinate clause follows.
  if (rule === modifiedTemporalClause) {
    const marker = right.node.children[0];
    if (!marker || marker.label !== 'IN' && !(marker.label === 'WHADVP' && marker.children.length === 1)
      || !independentPredicate(right.node.children[1]) || !modifiesClause(leftmostWord(left.node), leftmostWord(marker))) return;
    // Avoid absorbing a nominal time adjunct and the following
    // matrix subject into one modified subordinate clause.
    const subject = right.node.children[1].children.find(part => part.label === 'NP');
    if (!subject || subject.children.some(part => part.label === ',' || part.label === 'SBAR')) return;
    return /^(?:before|after)$/u.test(leftmostWord(marker)) && !/^(?:even|especially|only)$/u.test(leftmostWord(left.node))
      ? left : { ...left, cost: left.cost - 1.6 };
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
  while (clause?.label === 'S') {
    const parts = clause.children;
    const start = parts[0]?.label === 'CC' ? 1 : 0;
    const body = parts[start]?.label === 'ADJX' ? start + 1
      : parts[start]?.label === 'SBAR' && parts[start + 1]?.label === ',' ? start + 2 : -1;
    if (body < 0 || parts[body]?.label !== 'S' || !parts.slice(body + 1).every(part => part.label === '.')) break;
    clause = parts[body];
  }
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

function commandClause(span: ReadonlyMap<string, Cell>): Cell | undefined {
  const clause = span.get('S');
  const parts = clause?.node.children;
  // Headlines can keep a base verb with an overt subject ("Pair prank ...").
  if (parts?.some((part, index) => part.label === 'NP' && parts[index + 1]?.label === 'VP')) return;
  const bare = (vp: RawNode) => {
    const [verb, ...rest] = vp.children;
    return verb.label === 'VBP' || verb.label === 'VBD' ? { ...vp, children: [{ ...verb, label: 'VB' }, ...rest] } : vp;
  };
  const last = parts?.at(-1);
  // A transitive imperative may have the same spelling as the past.
  // Only reconsider it in a subjectless span with a command cue.
  const invariant = parts?.length === 1 && last?.label === 'VP' && last.children[0]?.label === 'VBD'
    && last.children[1]?.label === 'NP' && sameFormVerbs.has(leftmostWord(last));
  if (clause && parts && last && (invariant || parts.slice(0, -1).every(part => part.label === 'ADVP') && isImperativeVerbPhrase(last))) {
    return { ...clause, node: { ...clause.node, children: [...parts.slice(0, -1), bare(last)] } };
  }
  const predicate = span.get('VP');
  if (predicate && isImperativeVerbPhrase(predicate.node)) {
    return { cost: predicate.cost, node: { label: 'S', children: [bare(predicate.node)] } };
  }
}

// A full question has an independent predicate after its subject.
// A short tag and a negative imperative have different structures.
function postposedClause(words: string[], start: number, span: ReadonlyMap<string, Cell>, question: boolean): Cell | undefined {
  const negated = /^(?:not|n['’]?t)$/iu.test(words[start + 1]);
  const cue = auxiliaryKey(words[start], negated);
  const inverted = question && auxiliaryWords.test(cue) && span.get('SQ');
  if (inverted) {
    const parts = inverted.node.children.flatMap(part => part.label === 'SQ' ? part.children : [part]);
    const subject = parts.findIndex(part => part.label === 'NP');
    if (subject > 0 && /^(?:VP|ADJP|NP|PP)$/u.test(parts[subject + 1]?.label)) {
      return { cost: inverted.cost, node: { label: 'S', children: [inverted.node] } };
    }
  }
  const negative = cue === 'do' && negated && fallbackVerbReadings.has(words[start + 2]?.toLowerCase());
  const transitive = !auxiliaryWords.test(cue) && fallbackVerbReadings.has(cue)
    && /^(?:me|you|him|her|it|us|them|this|that|these|those)$/iu.test(words[start + 1]);
  if (cue === 'please' || negative || transitive) return commandClause(span);
}

// A closing request has its own predicate. A final response particle
// modifies the whole assertion. Neither licenses tag-question inversion.
function finalCommaSupplement(words: string[], chart: Map<string, Cell>[][], end: number, stop?: Cell): Cell | undefined {
  const at = words.lastIndexOf(',', end - 1);
  if (at < 1 || at + 1 >= end) return;
  const span = chart[0][at], comma = chart[at][at + 1].get(',');
  if (!comma) return;
  const opening = words.lastIndexOf(',', at - 1);
  if (opening >= 0 && chart[opening][at + 1].has('PRN')) return;
  const single = at + 2 === end;
  const cue = words[at + 1].toLowerCase();
  if (single && !/^(?:please|right|ok|okay|eh|huh|yes|no|thanks)$/u.test(cue)) return;
  const reply = single && at === 1 && /^(?:yes|yeah|no|ok|okay)$/iu.test(words[0]);
  let prior = span.get('S');
  if (reply) {
    prior = { cost: 0, node: { label: 'UH', children: [{ label: words[0], children: [] }] } };
  } else if (!prior || !independentPredicate(clauseAfterFrontedAdjunct(prior.node))) {
    if (!single || !/^(?:please|ok|okay)$/u.test(cue)) return;
    prior = commandClause(span) ?? (cue === 'please' ? span.get('NP') : undefined);
  }
  if (!prior) return;
  let supplement: RawNode;
  let cost = prior.cost + comma.cost + (stop?.cost ?? 0);
  if (single) {
    const token = { label: words[at + 1], children: [] };
    supplement = cue === 'please' ? { label: 'ADVP', children: [{ label: 'RB', children: [token] }] }
      : { label: 'UH', children: [token] };
  } else {
    const clause = postposedClause(words, at + 1, chart[at + 1][end], !!stop?.node.children[0].label.includes('?'));
    if (!clause) return;
    supplement = clause.node;
    cost += clause.cost;
  }
  // A self-contained reply can have an introductory interjection.
  // A politeness adverb instead modifies the preceding answer.
  const prefix = reply && supplement.label === 'UH'
    ? [{ label: 'ADJX', children: [prior.node, comma.node] }] : [prior.node, comma.node];
  return { cost, node: {
    label: prior.node.label === 'S' ? 'S' : 'FRAG', children: [...prefix, supplement, ...(stop ? [stop.node] : [])],
  } };
}

function objectInfinitive(verb: string, clause: RawNode): boolean {
  const [object, predicate] = clause.children;
  if (clause.children.length !== 2 || object?.label !== 'NP' || predicate?.label !== 'VP' || !markedInfinitive(predicate)) return false;
  const head = headWord(object).label.toLowerCase();
  const usableObject = object.children.length === 1 && object.children[0].label === 'PRP'
    ? /^(?:me|you|him|her|it|us|them)$/u.test(head)
    : /^NN(?:P?S?)$/u.test(nominalHeadTag(object)) && !infinitiveNoun.test(head) && !propositionalNoun.test(head);
  // A nominal before “to” can itself license a modifying infinitive, as in “plans to leave”.
  return usableObject && selectsObjectInfinitive(verb);
}

// A controller can itself have a finite relative. Rank the possible
// boundaries before closing INF: a lower selected infinitive ("who
// wanted to stay") may be followed by the higher one ("to help").
function completedController(verb: string, object: RawNode) {
  const relative = finiteRelativeTail(object);
  if (!relative || !takesObjectControl(verb) && !(selectsInfinitive(verb) && selectsObjectInfinitive(verb))) return false;
  const marker = object.children.at(-1)!.children[0];
  if (!relative.contact && leftmostWord(marker) !== 'that'
    && !(marker.label === 'WHNP' && marker.children.length === 1 && /^(?:who|whom|which)$/u.test(leftmostWord(marker)))) return false;
  if (relative.hasSubject) {
    const site = extractionSite(relative.vp, true);
    if (!site || !(supportsObjectRelative(object, site) || nominalObjectGap(object, site))) return false;
  }
  const predicate = contentVerbPhrase(relative.vp);
  const inner = contentVerbWord(predicate);
  if (predicate.children.some(part => part.label === 'VP' && infinitiveMarker(part) >= 0)) return true;
  if (selectsInfinitive(inner) || /^ask(?:s|ed|ing)?$/u.test(inner)
    || isGoForm(inner) && !predicate.children.some(part => part.label === 'PP')) return false;
  const argument = predicate.children.find(part => part.label === 'NP');
  return !argument || !takesObjectControl(inner) || transferRole(argument) !== 'recipient' && nominalHeadTag(argument) !== 'PRP';
}

function objectPredicateAdjustment(verb: string, clause: RawNode, next: string | undefined, pos: PosLookup) {
  const complement = clause.children[1];
  const embedded = complement.children[infinitiveMarker(complement) + 1];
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
  // A selected question can end in the antecedent of a relative.
  // Avoid giving the matrix predicate a second WH complement.
  if (object?.label === 'SBAR' && /^WH/u.test(object.children[0]?.label)
    && /^NN/u.test(rightmostPreterminal(object).label) && /^(?:WHNP|WHPP)$/u.test(right.children[0]?.label)
    && /^(?:who|whose|whom|which|that)$/u.test(leftmostWord(right))) return 1.5;
  // A relative adverb can modify the object of a PP, not just the
  // immediately preceding direct object. Preserve indirect questions
  // following an addressee ("asked the guide where ...").
  if (right.children[0]?.label === 'WHADVP' && object) {
    const marker = leftmostWord(right);
    const nominal = object.label === 'PP' ? object.children.at(-1) : object;
    if (nominal?.label === 'NP' && /^NN/u.test(rightmostPreterminal(nominal).label)) {
      const noun = leftmostWord(headWord(nominal));
      if (marker === 'where' && (object.label === 'PP' && /^(?:in|at|on|near|from|into|inside|outside|around|through|about|to)$/u.test(leftmostWord(object))
        || /^(?:places?|areas?|sites?|locations?|rooms?|cities|city|towns?|villages?|countries|country|regions?|buildings?)$/u.test(noun))) return 1.2;
      if (marker === 'why' && /^reasons?$/u.test(noun)
        || marker === 'when' && timeNouns.has(noun) && !relativeDay.test(leftmostWord(nominal))) return 1.2;
    }
  }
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
  // A stranded preposition inside a prenominal adjective would leave
  // the next noun outside the very PP that can take it as its object.
  return node.children.some(part => part.label === 'PP'
    || part.label === 'VP' && leftmostTag(part) === 'TO'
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
    { parent: 'VP', left: tag, right: 'WHADVP', weight: 0.5 },
  ];
});

const allRules = [...rules, ...verbRules];
// Cache only static grammar categories and productions, never text or
// chart cells. Filtering the original list preserves tie-breaking order.
const leftProductions = new Map<string, Rule[]>();
const coordinationCost: Record<string, number> = { S: 0.45, VP: 0.6, NP: 0.9, ADJP: 0.6, ADVP: 1.8, PP: 0.6 };

// Resolve equal-cost bracketings at the coordinator, before an inner NP
// can absorb the next head. A lone PP can still take a coordinated object.
function parallelNominals(left: RawNode, right: RawNode) {
  if (left.children.at(-1)?.label === 'POS' && right.children.at(-1)?.label === 'POS') return 1.5;
  // A bare singular noun plus a plural head can form the second
  // object. Avoid inventing a second sentence from two noun homographs.
  const compound = right.children[0];
  if (left.children.length === 1 && /^NNS?$/u.test(left.children[0].label)
    && right.children.length === 1 && compound?.label === 'NOM' && compound.children.length === 2
    && compound.children[0].label === 'NN' && compound.children[1].label === 'NNS') return 0.9;
  if (left.children.length !== 2 || right.children.length !== 2) return 0;
  const [a, first] = left.children, [b, second] = right.children;
  if (a.label !== 'NP' || b.label !== 'NP' || first.label !== second.label) return 0;
  if (first.label === 'SBAR') {
    const x = finiteRelativeTail(left), y = finiteRelativeTail(right);
    if (!x || !y || x.contact !== y.contact || x.hasSubject !== y.hasSubject) return 0;
    return x.contact ? 0.5 : leftmostWord(first) === leftmostWord(second) ? 1.5 : 0.5;
  }
  if (first.label !== 'PP' || first.children[1]?.label !== 'NP' || second.children[1]?.label !== 'NP'
    || leftmostWord(first) !== leftmostWord(second)) return 0;
  const determined = (noun: RawNode) => /^(?:DT|PDT|PRP\$|CD)$/u.test(leftmostTag(noun));
  const plurals = nominalHeadTag(a) === 'NNS' && nominalHeadTag(b) === 'NNS'
    && nominalHeadTag(first.children[1]) === 'NNP' && nominalHeadTag(second.children[1]) === 'NNP';
  const selected = (noun: RawNode) => selectsNominalPreposition(leftmostWord(headWord(noun)), leftmostWord(first));
  return determined(a) && determined(b) || plurals || selected(a) && selected(b) ? 0.8 : 0;
}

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
  { parent: 'S', child: 'NFP', weight: 2 },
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
  { parent: 'WHNP', child: 'WP$', weight: 1.2 },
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
  // Editorial omissions are punctuation, not a new lexical head.
  if (right.label === 'PRN' && right.children.every(part => isPunctuation(part.label)) && left.label === parent) {
    return { label: parent, children: [...left.children, ...right.children] };
  }
  if (left.label === 'PRN' && left.children.every(part => isPunctuation(part.label)) && right.label === parent) {
    return { label: parent, children: [...left.children, ...right.children] };
  }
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
  const { text: prepared, marks } = prepareQuotations(input.trim());
  const words = tokenize(prepared, dependencyWords);
  let root: RawNode;
  try { root = parseTokenization(words, pos); }
  catch (error) {
    if (!(error instanceof Error) || error.message !== 'TREE_PARSE') throw error;
    const alternate = tokenize(prepared, !dependencyWords);
    if (alternate.length === words.length || alternate.length > maxWords) throw error;
    root = parseTokenization(alternate, pos);
  }
  if (marks.length) {
    let at = 0;
    const restore = (part: RawNode) => {
      if (!part.children.length && /^[“”″]$/u.test(part.label)) part.label = marks[at++];
      part.children.forEach(restore);
    };
    restore(root);
    if (at !== marks.length) throw new Error('TREE_PARSE');
  }
  return root;
}

// Use the full forms for lexical selection and inflection. Restore
// the two surface words (gon + na, let + 's, etc.) before drawing.
// Do this after fixed-expression segmentation so that indices refer
// to the same overt tokens, even with multiple contractions.
const spokenForms = new Map([
  ['gonna', ['going', 'to']], ['wanna', ['want', 'to']], ['gotta', ['got', 'to']],
  ["let's", ['let', 'us']], ['let’s', ['let', 'us']],
]);

// Informal text can omit the apostrophe in a negative contraction.
// Preserve the two original surface forms. "Cant" and "wont" are
// also nouns, so require positive evidence of an auxiliary.
function informalNegation(words: string[], i: number) {
  const word = words[i];
  if (/^(?:do|does|did|is|are|was|were|has|have|had|would|could|should|must|might|need|ought)nt$/iu.test(word)) return true;
  if (!/^(?:ca|wo)nt$/iu.test(word)) return false;
  const subject = /^(?:i|you|he|she|it|we|they|this|that|there)$/iu;
  return subject.test(words[i - 1]) || (i === 0 || /^(?:why|what|where|when|how|who|,)$/iu.test(words[i - 1]))
    && subject.test(words[i + 1]);
}

const filledInterruption = (words: string[], at: number) => pairedPause(words[at], words[at + 1], words[at + 2]);

// Exact local restarts only. The punctuation is part of the abandoned
// span. Keep "had had", "that that", "told you you" and intensifiers.
const restartAuxiliary = (word: string) => auxiliaryWords.test(word) || /^'[sd]$/u.test(word);
function restartLength(words: string[], i: number) {
  const word = words[i];
  const subject = /^(?:i|we|he|she|they|you|it)$/iu.test(word);
  // Strong boundaries can interrupt a function word or a short,
  // still incomplete phrase. Match only an exact adjacent prefix.
  // Restoration checks the actual tags on the resumed phrase.
  const determiner = /^(?:the|an?|my|your|his|her|its|our|their)$/iu.test(word);
  const connector = /^(?:and|or|but|to|that|than|if|in|of|for|with|from|by|at|on|as|because|until|when)$/iu.test(word);
  if (subject || connector || /^(?:what|where|why|how|who|which)$/iu.test(word)) {
    for (let n = 3; n >= (connector ? 1 : 2); n--) {
      if (i + 2 * n >= words.length || !/^(?:--|—|–|\.{3})$/u.test(words[i + n])) continue;
      if (subject && !restartAuxiliary(auxiliaryKey(words[i + 1], auxiliaryKey(words[i + 2]) === "n't"))) continue;
      // A demonstrative subject or determiner can immediately follow
      // a complementizer. Only elide a repeated "that" before an
      // unambiguous new subject.
      if (n === 1 && /^that$/iu.test(word) && !/^(?:i|we|they|he|she|you|it|the|an?|my|your|his|her|our|their)$/iu.test(words[i + 3])) continue;
      if (words.slice(i, i + n).every((token, j) => auxiliaryKey(token) === auxiliaryKey(words[i + n + 1 + j]))) return n + 1;
    }
  }
  if (!subject && !determiner) return 0;
  // A hesitation may intervene between two identical prefixes.
  // Check the actual resumed tags again before restoring the edit.
  if (subject && filledInterruption(words, i + 2) && restartAuxiliary(auxiliaryKey(words[i + 1]))
    && word.toLowerCase() === words[i + 5]?.toLowerCase()
    && auxiliaryKey(words[i + 1]) === auxiliaryKey(words[i + 6] ?? '')) return 5;
  if (filledInterruption(words, i + 1) && word.toLowerCase() === words[i + 4]?.toLowerCase()
    && !/^(?:her|you|it)$/iu.test(word)) return 4;
  const pause = /^(?:,|--|—|–|\.{3})$/u;
  if (subject && pause.test(words[i + 2]) && word.toLowerCase() === words[i + 3]?.toLowerCase()) {
    const earlier = auxiliaryKey(words[i + 1]);
    if (restartAuxiliary(earlier) && earlier === auxiliaryKey(words[i + 4] ?? '')) return 3;
  }
  const distance = pause.test(words[i + 1]) ? 2 : 1;
  if (distance === 1 && !/^(?:the|an?|i|we|he|she|they)$/iu.test(word)) return 0;
  if (/^(?:her|you|it)$/iu.test(word) && words[i + 1] === ',') return 0;
  // A repeated pronoun across a reporting clause boundary or an
  // intervening parenthetical can have two distinct grammatical roles.
  if (distance === 2 && subject && (i > 1 && pause.test(words[i - 2]) && isReportingVerb(words[i - 1].toLowerCase())
    || words[i + 3] === words[i + 1] && word.toLowerCase() !== words[i + 4]?.toLowerCase())) return 0;
  return word.toLowerCase() === words[i + distance]?.toLowerCase() && words[i + distance] !== 'A' ? distance : 0;
}

function parseSentenceWords(words: string[], pos?: PosLookup): RawNode {
  // Missing apostrophes are common in speech transcripts. Prefer a
  // grammatical possessive, including "its very first ..." and try a
  // clitic only if the ordinary analysis fails or "been" follows.
  const clitic = (i: number) => {
    if (!/^its$/iu.test(words[i])) return false;
    const next = words[i + 1]?.toLowerCase() ?? '';
    return modifierAdverbs.has(next) || deicticAdverbs.has(next) || /ly$/u.test(next)
      || /^(?:not|been|from|at|for|between|with|on|in|of|about)$/u.test(next);
  };
  const perfect = (i: number) => /^its$/iu.test(words[i]) && /^been$/iu.test(words[i + 1]);
  try { return parseSpoken(words, pos, perfect); }
  catch (error) {
    if (!(error instanceof Error) || error.message !== 'TREE_PARSE' || !words.some((_, i) => clitic(i) && !perfect(i))) throw error;
    return parseSpoken(words, pos, clitic);
  }
}

function parseSpoken(words: string[], pos: PosLookup | undefined, clitic: (i: number) => boolean, deferPauses = true): RawNode {
  if (!words.some((word, i) => spokenForms.has(word.toLowerCase()) || informalNegation(words, i) || restartLength(words, i) || clitic(i) || deferPauses && filledPause.test(word))) return parseClauseSequence(words, pos);
  const forms: string[] = [], surface: string[] = [];
  type Restart = { prefix: string[]; boundary?: RawNode };
  const abandoned = new Map<number, Restart[]>();
  const pauses = new Map<number, RawNode[]>();
  const token = (label: string, word: string) => ({ label, children: [{ label: word, children: [] }] });
  const pause = (word: string) => token(word === ',' ? ',' : word === '...' ? '.' : ':', word);
  const hesitation = (at: number): RawNode => {
    const bracket = brackets.get(words[at]);
    const mark = (side: string, word: string) => bracket ? token('-' + side + bracket + 'B-', word) : pause(word);
    return { label: 'PRN', children: [mark('L', words[at]),
      { label: 'INTJ', children: [token('UH', words[at + 1])] }, mark('R', words[at + 2])] };
  };
  for (let i = 0; i < words.length; i++) {
    const word = words[i], length = restartLength(words, i);
    // A filled pause selects no syntactic argument. Defer it (and
    // only its own delimiters) until the interrupted phrase is known.
    const paired = filledInterruption(words, i);
    if (deferPauses && (paired || filledPause.test(word))) {
      const filler = { label: 'INTJ', children: [token('UH', word)] };
      const group = pauses.get(forms.length) ?? [];
      const leading = i === 0 && !paired && words[i + 1] === ',';
      group.push(paired ? hesitation(i) : { label: 'PRN', children: leading ? [filler, pause(',')] : [filler] });
      pauses.set(forms.length, group);
      i += paired ? 2 : Number(leading);
      continue;
    }
    if (length) {
      const earlier = abandoned.get(forms.length) ?? [];
      const end = i + length;
      const filled = length >= 4 && filledInterruption(words, end - 3);
      const size = filled ? 3 : isPunctuation(words[end - 1]) ? 1 : 0;
      earlier.push({ prefix: words.slice(i, end - size),
        boundary: filled ? hesitation(end - 3) : size ? pause(words[end - 1]) : undefined });
      abandoned.set(forms.length, earlier);
      i += length - 1;
      continue;
    }
    if (clitic(i)) {
      forms.push(word.slice(0, 2), "'s");
      surface.push(word.slice(0, 2), word.slice(2));
      continue;
    }
    if (informalNegation(words, i)) {
      const stem = word.slice(0, -2);
      forms.push(stem, "n't");
      surface.push(stem, word.slice(-2));
      continue;
    }
    const pair = spokenForms.get(word.toLowerCase());
    if (pair) {
      forms.push(word[0] + pair[0].slice(1), pair[1]);
      surface.push(word.slice(0, 3), word.slice(3));
    } else {
      forms.push(word);
      surface.push(word);
    }
  }
  if (forms.length <= maxWords && words.length <= maxWords && (!pauses.size || forms.some(word => !isPunctuation(word)))) try {
    const root = parseClauseSequence(forms, pos);
    // Read the tags from the complete analysis. A partial prefix
    // must not inherit movement indices from its resumed counterpart.
    const tags: string[] = [];
    function collectTags(part: RawNode) {
      if (part.children.length === 1 && !part.children[0].children.length) {
        if (!isTraceLabel(part.children[0].label)) tags.push(part.label);
      } else part.children.forEach(collectTags);
    }
    if (abandoned.size) collectTags(root);
    function fragment({ prefix: span, boundary }: Restart, at: number) {
      if (!boundary || boundary.label === 'PRN') return;
      const prefix = span.map((word, j) => token(tags[at + j], word));
      const shape = prefix.map(part => part.label).join(' ');
      const [first, second, third] = prefix;
      let body: RawNode | undefined;
      if (/^(?:IN|TO|CC)$/u.test(shape)) body = first;
      if (/^IN (?:DT|PRP\$)$/u.test(shape)) {
        body = { label: 'PP', children: [first, { label: 'NP', children: [second] }] };
      }
      if (/^IN PRP (?:VB[DPZ]|MD)$/u.test(shape) && restartAuxiliary(auxiliaryKey(span[2]))) {
        body = { label: 'SBAR', children: [first, { label: 'S', children: [
          { label: 'NP', children: [second] }, { label: 'VP', children: [third] },
        ] }] };
      }
      if (/^(?:WDT|WP|WRB) (?:VB[DPZ]|MD)(?: PRP)?$/u.test(shape) && restartAuxiliary(auxiliaryKey(span[1]))) {
        body = { label: 'SBARQ', children: [{ label: first.label === 'WRB' ? 'WHADVP' : 'WHNP', children: [first] },
          { label: 'SQ', children: [second, ...(third ? [{ label: 'NP', children: [third] }] : [])] }] };
      }
      if (/^PRP (?:VB[DPZ]|MD) (?:TO|RB)$/u.test(shape)
        && (third.label === 'TO' || auxiliaryKey(span[2]) === "n't")
        && restartAuxiliary(auxiliaryKey(span[1], third.label === 'RB'))) {
        body = { label: 'S', children: [{ label: 'NP', children: [first] }, { label: 'VP', children: [second, third] }] };
      }
      if (!body) return;
      return { label: 'EDITED', children: [{ label: 'FRAG', children: [body] }, boundary] };
    }
    let at = 0;
    function restore(node: RawNode) {
      for (let i = 0; i < node.children.length; i++) {
        const part = node.children[i];
        // Restore at the first boundary between adjacent constituents,
        // before descending. This keeps a pause inside "the, uh, book"
        // with the nominal, and one between subject and verb on the clause.
        const aside = pauses.get(at);
        if (aside && part.children.length && !isTraceLabel(part.children[0].label)) {
          node.children.splice(i, 0, ...aside);
          i += aside.length;
          pauses.delete(at);
        }
        const repair = abandoned.get(at);
        if (repair && ((node.label === 'SBARQ' && /^WH/u.test(part.label)) || node.label === 'S' && part.label === 'NP'
          || /^(?:IN|TO|CC)$/u.test(part.label)) && tags.length === forms.length) {
          const edits = repair.map(span => fragment(span, at));
          if (edits.every(edit => !!edit)) {
            node.children.splice(i, 0, ...edits);
            i += edits.length;
            abandoned.delete(at);
          }
        }
        if (repair && abandoned.has(at) && node.label === 'S' && part.label === 'NP' && repair.every(span => span.prefix.length === 2 && span.boundary)) {
          const vp = node.children[i + 1];
          if (part.children.length !== 1 || leftmostTag(part) !== 'PRP' || vp?.label !== 'VP'
            || !/^(?:VB[DPZ]|MD)$/u.test(leftmostTag(vp)) || leftmostWord(vp) !== auxiliaryKey(forms[at + 1])) throw new Error('TREE_PARSE');
          const edits = repair.map(({ prefix: [subject, aux], boundary }) => ({ label: 'EDITED', children: [
            { label: 'S', children: [{ label: 'NP', children: [token('PRP', subject)] },
              { label: 'VP', children: [token(leftmostTag(vp), aux)] }] }, boundary!,
          ] }));
          node.children.splice(i, 0, ...edits);
          i += edits.length;
          abandoned.delete(at);
        }
        const word = part.children[0];
        if (part.children.length !== 1 || word.children.length) { restore(part); continue; }
        if (word.label !== forms[at] && withoutIndex(word.label) !== forms[at]) continue;
        if (repair && abandoned.has(at)) {
          if (node.label !== 'NP' || !/^(?:PRP\$?|DT)$/u.test(part.label) || repair.some(span => span.prefix.length !== 1)) throw new Error('TREE_PARSE');
          const edits = repair.map(({ prefix: [label], boundary }) => ({ label: 'EDITED', children: [
            token(part.label, label), ...(boundary ? [boundary] : []),
          ] }));
          node.children.splice(i, 0, ...edits);
          i += edits.length;
          abandoned.delete(at);
        }
        if (surface[at] !== forms[at]) word.label = surface[at] + word.label.slice(forms[at].length);
        at++;
      }
    }
    restore(root);
    const tail = pauses.get(at);
    if (tail) { root.children.push(...tail); pauses.delete(at); }
    if (at === forms.length && !abandoned.size && !pauses.size) return root;
  } catch (error) {
    if (!(error instanceof Error) || error.message !== 'TREE_PARSE') throw error;
  }
  // A pause can itself be a quoted utterance or the only content
  // in a fragment. Retry with it overt, retaining restarts and clitics.
  if (deferPauses && words.some(word => filledPause.test(word))) return parseSpoken(words, pos, clitic, false);
  return parseClauseSequence(words, pos);
}

// Recover the lexical predicate in "is very hard to see". Keep
// degree adverbs on the adjective, outside the infinitive it selects.
function gradedPredicate(modifier: RawNode, infinitive: RawNode): RawNode | undefined {
  const [part, tail] = modifier.children;
  if (modifier.label !== 'ADVP' || !part) return;
  if (modifier.children.length === 2 && part.label === 'RB') {
    const adjective = gradedPredicate(tail, infinitive);
    if (adjective) return { label: 'ADJP', children: [part, adjective] };
  }
  if (!tail && /^RB[RS]?$/u.test(part.label) && licensesInfinitiveExtraposition(leftmostWord(part))) {
    return { label: 'ADJP', children: [{ ...part, label: 'JJ' + part.label.slice(2) }, infinitive] };
  }
}

// A transitive past form selected by be is a participle even when an
// adverb separates it from the auxiliary. For a competing adjective
// require evidence of an event or a verbal complement.
function participialPredicate(phrase: RawNode, auxiliary: RawNode, predicate: RawNode) {
  const be = leftmostWord(auxiliary);
  if (!beWords.has(be)) return;
  if (predicate.label === 'VP' && predicate.children[0]?.label === 'ADVP'
    && predicate.children[1]?.label === 'TO' && predicate.children[2]?.label === 'VP') {
    const adjective = gradedPredicate(predicate.children[0], { label: 'VP', children: predicate.children.slice(1) });
    if (adjective) Object.assign(predicate, adjective);
    return;
  }
  if (be === "'s") return;
  if (predicate.label === 'VP') {
    const target = predicate.children.find(part => /^(?:VB\w?|TO|MD)$/u.test(part.label));
    if (target?.label === 'VBG' && licensesInfinitiveExtraposition(leftmostWord(target))
      && predicate.children.some(part => part.label === 'SBAR' && firstWord(part)?.label === 'that'
        || part.label === 'VP' && markedInfinitive(part)) && !predicate.children.some(part => part.label === 'NP')) {
      predicate.label = 'ADJP';
      target.label = 'JJ';
      return;
    }
    if (!target || !/^(?:VBD|VBP)$/u.test(target.label)) return;
    const key = leftmostWord(target);
    if (!isAttestedParticiple(key) || !objectFrame(key)) return;
    const graded = predicate.children.some(part => part.label === 'ADVP' && degreeAdverbs.includes(rightmostWord(part)));
    const adjective = hasAdjectivalFrame(key) && predicate.children.some(part => part.label === 'PP' && selectsAdjectivePreposition(key, leftmostWord(part)));
    if ((graded || adjective) && fallbackPos(key)?.some(([part]) => part === 'adjective')) {
      predicate.label = 'ADJP';
      target.label = 'JJ';
    } else target.label = 'VBN';
    return;
  }
  if (predicate.label !== 'ADJP') return;
  let parts = predicate.children;
  const [adverb, inner] = parts;
  if (adverb?.label === 'RB' && inner?.label === 'ADJP' && parts.length === 2) {
    if (!/^(?:recently|originally|subsequently|finally|previously|later|then|officially|often|regularly|first|last|already)$/u.test(leftmostWord(adverb))) return;
    parts = inner.children;
  }
  const first = parts[0];
  if (first?.label !== 'JJ' || parts.some(part => part.label === 'CC')) return;
  const word = leftmostWord(first);
  if (!isAttestedParticiple(word) || !objectFrame(word) || hasAdjectivalFrame(word)
    || /^(?:gone|fallen|come|become|risen|grown|expired|married|engaged|devoted)$/u.test(word)) return;
  const rest = [...parts.slice(1), ...phrase.children.slice(phrase.children.indexOf(predicate) + 1)];
  const event = parts !== predicate.children || be === 'being' || rest.some(part =>
    part.label === 'SBAR' && leftmostWord(part) === 'that' && isImpersonalReport(word) ||
    part.label === 'NP-TMP' || part.label === 'PRT' || part.label === 'PP' && /^(?:by|in|into|onto|on|as|during|within|under|since|through|following|according to|due to)$/u.test(leftmostWord(part))
    || part.label === 'ADVP' && /^(?:yesterday|recently|last|early|late|later|previously|then|again)$/u.test(rightmostWord(part)));
  if (!event && !(be === 'been' && !rest.length)) return;
  predicate.label = 'VP';
  first.label = 'VBN';
  if (parts !== predicate.children) predicate.children = [{ label: 'ADVP', children: [adverb] }, ...parts];
}

// A comma can wrap an entire SBAR before a coordinated predicate.
// Restore the relative to the adjacent nominal, outside the comma.
function attachRelativeClause(parts: RawNode[], i: number, verb: string) {
  const previous = parts[i - 1], wrapper = parts[i];
  const closed = wrapper.children.length === 2 && wrapper.children[0].label === 'SBAR' && wrapper.children[1].label === ',';
  const clause = closed ? wrapper.children[0] : wrapper;
  const [marker, body] = clause.children;
  if (!body || previous.label === 'PRN') return false;
  const word = leftmostWord(marker);
  const that = word === 'that' && (marker.label === 'WHNP' || closed && isThatDemonstrative(marker));
  const wh = marker.label === 'WHNP' && /^(?:who|whom|whose|which)$/u.test(word);
  const pied = marker.label === 'WHPP' && /^(?:whom|which)$/u.test(rightmostWord(marker));
  const content = marker.label === 'IN' && word === 'that' && previous.label === 'NP';
  if (!that && !wh && !pied && !content) return false;
  if (takesRecipientClause(verb) || !that && selectsInterrogative(verb) && previous.label === 'NP') return false;
  if (content && (experiencerPredicate(verb) || previous.children[0]?.label === 'PRP' || beWords.has(verb)
    && evaluativeNoun.test(leftmostWord(headWord(previous))))) return false;
  let owner = parts, index = i - 1;
  while (['VP', 'PP', 'S', 'SBAR', 'ADJP'].includes(owner[index].label) && owner[index].children.length) {
    owner = owner[index].children;
    index = owner.length - 1;
  }
  const nominal = owner[index];
  if (nominal.label !== 'NP' || nominal.children[0]?.label === 'PRP' || /^(?:,|:|\.|PRN)$/u.test(nominal.children.at(-1)?.label ?? '')) return false;
  if (content && !propositionalNoun.test(leftmostWord(headWord(nominal))) && !/^NN/u.test(nominalHeadTag(nominal))) return false;
  owner[index] = { label: 'NP', children: [nominal, clause] };
  if (closed) parts[i] = wrapper.children[1];
  else parts.splice(i, 1);
  return true;
}

// A complete inverted question cannot itself be the subject of a
// participle. In "Who did they think opened the gate?", the lower
// object is already present and the missing subject belongs to opened.
function recoverQuestionSubject(root: RawNode) {
  const [front, lower, ...tail] = root.children;
  if (root.label !== 'S' || front?.label !== 'SBAR' || lower?.label !== 'VP'
    || front.children.length !== 2 || tail.some(part => part.label !== '.')) return;
  const [wh, body] = front.children;
  const question = body.children[0];
  if (wh.label !== 'WHNP' || body.label !== 'S' || body.children.length !== 1 || question?.label !== 'SQ') return;
  const [operator, subject, matrix] = question.children;
  if (question.children.length !== 3 || !doWords.has(leftmostWord(operator)) || subject.label !== 'NP'
    || matrix.label !== 'VP' || matrix.children.length !== 1 || matrix.children[0].label !== 'VB') return;
  const selector = leftmostWord(matrix);
  if (!selectsFiniteClause(selector) || takesObjectControl(selector) || selectsObjectActivity(selector)
    || participleCausatives.test(selector)) return;
  const [verb, object] = lower.children;
  if (verb?.label !== 'VBN' || object?.label !== 'NP' || !singleWord(verb)) return;
  const word = leftmostWord(verb);
  if (!irregularPast.includes(word) && !(/ed$/u.test(word) && isAttestedParticiple(word))) return;
  verb.label = 'VBD';
  matrix.children.push({ label: 'S', children: [lower] });
  root.children = [{ label: 'SBARQ', children: [wh, question] }, ...tail];
}

function recoverChartPredicates(root: RawNode) {
  recoverQuestionSubject(root);
  function visit(node: RawNode) {
    if (!node.children.length) return;
    for (const part of node.children) visit(part);
    if (node.label === 'S') {
      const subject = node.children.find(part => part.label === 'NP');
      const verbPhrase = node.children.find(part => part.label === 'VP');
      if (verbPhrase && subject?.children[0]?.label === 'PRP' && leftmostWord(subject) === 'it') {
        const vp = contentVerbPhrase(verbPhrase);
        const head = vp.children[contentHeadIndex(vp)];
        const clause = vp.children.at(-1);
        if (head && clause?.label === 'SBAR' && clause.children.length === 2 && clause.children[0].label === 'NP'
          && clause.children[1].label === 'VP' && markedInfinitive(clause.children[1])) {
          const word = leftmostWord(head);
          if (experiencerPredicate(word) || beWords.has(word) && evaluativeNoun.test(leftmostWord(headWord(clause.children[0])))) {
            vp.children.splice(vp.children.length - 1, 1, ...clause.children);
          }
        }
      }
    }
    if (node.label !== 'VP') return;
    const operator = node.children.findIndex(part => /^VB/u.test(part.label));
    if (operator < 0) return;
    const verb = node.children[operator];
    for (let i = operator + 2; i < node.children.length; i++) {
      const previous = node.children[i - 1], clause = node.children[i];
      if (clause.label === 'NP' && node.children.slice(operator + 1, i).some(part => part.label === 'NP')
        && clause.children.every(part => /^(?:NN|NNS|JJ|DT|CD|QP)$/u.test(part.label))
        && (isDurationNoun(rightmostWord(clause)) || /^(?:time|while)$/u.test(rightmostWord(clause)))
        && /^(?:each|every|last|next|this|that|the|a|\d+)$/u.test(leftmostWord(clause))
        && (!takesDoubleObject(leftmostWord(verb)) || previous.children.some(part => /^(?:QP|CD)$/u.test(part.label)))) {
        clause.label = 'NP-TMP';
        continue;
      }
      // A role description and the following name can be split over
      // a PP boundary, leaving an unlicensed extra object on the VP.
      if (clause.label === 'NP' && clause.children.every(part => part.label === 'NNP')) {
        const title = previous.label === 'PP' ? previous.children.at(-1) : previous;
        if (title?.label === 'NP') {
          const full = /^(?:DT|PRP\$)$/u.test(title.children[0]?.label);
          const bare = full ? title.children.slice(1) : title.children;
          if (personalNameHead([...bare, ...clause.children]) === bare.length
            && (previous.label === 'PP' && node.children.slice(operator + 1, i - 1).some(part => part.label === 'NP')
              || !takesDoubleObject(leftmostWord(verb)) && !selectsObjectPredicate(leftmostWord(verb)))) {
            if (full) title.children.push(clause);
            else title.children.push(...clause.children);
            node.children.splice(i--, 1);
            continue;
          }
        }
      }
      if (clause.label === 'S' && clause.children[0]?.label === '``' && isThatDemonstrative(previous)
        && (selectsFiniteClause(leftmostWord(verb)) || isReportingVerb(leftmostWord(verb)))) {
        node.children.splice(i - 1, 2, { label: 'SBAR', children: [{ ...previous.children[0], label: 'IN' }, clause] });
        i--;
      } else if (clause.label === 'SBAR' && attachRelativeClause(node.children, i, leftmostWord(verb))) {
        i--;
      }
    }
    const predicate = node.children.find((part, index) => index > operator && part.label !== 'ADVP' && part.label !== 'RB');
    if (predicate) participialPredicate(node, verb, predicate);
  }
  visit(root);
  return root;
}

function parseClauseSequence(words: string[], pos?: PosLookup): RawNode {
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
  const root = normalizeSentence(winner.node);
  if (opening) root.children.unshift({ label: '``', children: [{ label: left, children: [] }] });
  if (closingQuote) root.children.push({ label: "''", children: [{ label: right!, children: [] }] });
  return indexMovement(recoverClauseGrammar(recoverChartPredicates(root)));
}

const brackets = new Map([['(', 'R'], ['[', 'S'], ['{', 'C']]);

// Relative word order inside a parenthetical does not turn it
// into an independent question. A pied-piped preposition is part
// of the WH phrase. Keep inverted and punctuated questions out.
function parentheticalRelative(content: RawNode | undefined) {
  if (!content || !['SBAR', 'SBARQ'].includes(content.label) || content.children.length !== 2) return false;
  const [wh, clause] = content.children;
  if (clause.label !== 'S' || !finiteClause(clause) || rightmostWord(clause).includes('?')) return false;
  const relative = wh.label === 'WHPP' ? wh.children.find(part => part.label === 'WHNP') : wh;
  return !!relative && /^(?:WHNP|WHADVP)$/u.test(relative.label)
    && /^(?:who|whom|whose|which|where|when)$/u.test(leftmostWord(relative));
}

function nominalAside(content: RawNode | undefined) {
  return parentheticalRelative(content) || content?.label === 'PP'
    && /^(?:including|excluding|such as)$/u.test(leftmostWord(content));
}

// A strong separator can introduce a nominal explanation ("two
// tools: a hammer and a saw") or stand between a selector and its
// complement. Require a complete complement up to the next stop.
// Two independent clauses continue to use the ordinary SEQ rule.
function introducedPhrase(chart: Map<string, Cell>[][], keys: string[], start: number, mark: number, end: number): Cell | undefined {
  const separator = chart[mark][mark + 1].get(':');
  if (!separator || end < keys.length && !/^[.!?。;]+$/u.test(keys[end])) return;
  const left = chart[start][mark], right = chart[mark + 1][end];
  const clause = right.get('S'), noun = right.get('NP');
  const sentence = clause && (independentPredicate(clause.node)
    || ['SBARQ', 'SQ', '``'].includes(clause.node.children[0]?.label)) ? clause : undefined;
  const list = noun && (isNominalList(noun.node) || noun.node.children.some(part => part.label === 'CC'));
  const nominal = noun && !sentence && !(clause && finiteClause(clause.node) && !list) ? noun : undefined;
  const subject = left.get('NP');
  const quantified = subject && leftmostTag(subject.node.children[0]?.label === 'ADVP'
    ? subject.node.children[1] ?? subject.node : subject.node) === 'CD';
  if (nominal && subject && (quantified || !independentPredicate(left.get('S')?.node))
    && /^(?:NNP?S?|CD)$/u.test(nominalHeadTag(subject.node)) && !/^(?:PRP|EX)$/u.test(leftmostTag(nominal.node))
    && (list || /^(?:DT|CD|PRP\$|NNP)$/u.test(leftmostTag(nominal.node)) || quantified)) {
    // A shorter span cannot leave a numeral or other attributive
    // material from the same class stranded as a second argument.
    if (start && chart[start - 1][mark].has('NP')
      && (['CD', 'DT', 'PRP$'].some(tag => chart[start - 1][start].has(tag))
        || chart[start - 1][start].has('JJ') && !chart[start - 1][start].has('VP'))) return;
    return { cost: subject.cost + nominal.cost + separator.cost + 0.2,
      node: { label: 'NP', children: [subject.node, separator.node, nominal.node] } };
  }
  if (mark !== start + 1) return;
  const word = keys[start];
  const preposition = word === 'such as' && left.get('IN');
  const copula = beWords.has(word) && (keys[mark] === ':' || !/^(?:i|he|she|it|we|you|they|that)$/u.test(keys[start - 1]));
  const head = preposition || (copula || keys[mark] === ':' && list && objectFrame(word))
    && (left.get('VBZ') ?? left.get('VBD') ?? left.get('VBP') ?? left.get('VB'));
  const complement = nominal ?? sentence;
  if (!head || !complement || !copula && !preposition && !nominal) return;
  return { cost: head.cost + separator.cost + complement.cost + 0.65,
    node: { label: preposition ? 'PP' : 'VP', children: [head.node, separator.node, complement.node] } };
}

function parseChart(words: string[], pos: PosLookup, prefers?: CandidatePreference, intersects?: (start: number, end: number) => boolean): Cell | undefined {
  const keys = words.map(word => auxiliaryKey(word));
  const durationTaking = keys.map(isDurationTake);
  const pairs = new Map<number, number>();
  const stack: { word: string; index: number }[] = [];
  words.forEach((word, index) => {
    if (stack.length && pairedMarks.get(stack.at(-1)!.word) === word) {
      pairs.set(stack.pop()!.index, index);
    } else if (pairedMarks.has(word)) stack.push({ word, index });
    else if (word === ')' && index === 1 && /^\d+$/u.test(words[0])) return;
    else if ([')', ']', '}', '”'].includes(word)) throw new Error('TREE_PARSE');
  });
  const interrupted = stack.length === 1 && ['"', '“'].includes(stack[0].word) && /^[,:]$/u.test(words[stack[0].index - 1] ?? '')
    ? stack[0].index : undefined;
  if (stack.length && interrupted === undefined) throw new Error('TREE_PARSE');
  const delimiters = new Set([...pairs].flat());
  const closingDelimiters = new Set(pairs.values());
  const quotationSpans = [...pairs].filter(([open]) => !brackets.has(words[open]));
  if (interrupted !== undefined) delimiters.add(interrupted);
  const hasGenitive = keys.includes("'s");
  const firstWh = keys.findIndex(key => /^(?:who|what|which|whose|where|when|how)$/u.test(key));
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
  const hasModifiedTemporal = keys.some((word, index) => modifiedClauseMarkers.includes(word)
    && modifiesClause(keys[index - 1], word));
  const hasParticipleCausative = keys.some(word => participleCausatives.test(word));
  const hasBareCausative = keys.some(takesBareObject);
  // Skip productions with missing lexical anchors. The ranked WHNP rule also builds finite relatives.
  const activeRule = (rule: Rule) => (hasTo || rule.rightStarts?.length !== 1 || rule.rightStarts[0] !== 'TO'
    || rule.parent === 'SBAR' && rule.left === 'WHNP')
    && (hasAs || rule !== comparativeStandard && rule !== nominalComparativeStandard && rule !== temporalComparativeStandard)
    && (hasAgo || rule.rightWords?.length !== 1 || rule.rightWords[0] !== 'ago')
    && (hasThan || rule.rightHeadWords?.length !== 1 || rule.rightHeadWords[0] !== 'than')
    && (hasClock || rule !== prepositionClock && rule !== clockSubject)
    && (hasModifiedTemporal || rule !== modifiedTemporalClause && rule !== trailingModifiedTemporalClause)
    && (hasParticipleCausative || rule !== causativeParticiple) && (hasBareCausative || rule !== bareObjectComplement);
  const rulesForLeft: Rule[][] = [];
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
      let rules = leftProductions.get(key);
      if (!rules) {
        rules = allRules.filter(rule => span.has(rule.left));
        if (leftProductions.size < 512) leftProductions.set(key, rules);
      }
      rulesForLeft[id] = rules.filter(activeRule);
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
    const children = span.map((word, index) => ({
      label: word === ',' ? ',' : /^\d+(?:st|nd|rd|th)$/iu.test(word) ? 'JJ'
        : /^\d/u.test(word) ? 'CD' : clockWithMeridiem(span[index - 1], word) ? 'NN' : 'NNP',
      children: [{ label: word, children: [] }],
    }));
    for (const label of ['TMP', 'NP']) put(start, end, label, { cost: 0.2, node: { label: label === 'TMP' ? 'NP-TMP' : 'NP', children } });
  };
  const close = (start: number, end: number) => {
    if (!chart[start][end].size) return false;
    let changed = false;
    for (const rule of unary) {
      const source = chart[start][end].get(rule.child);
      if (!source) continue;
      if (rule.childWords && !(source.node.children.length === 1 && rule.childWords.includes(source.node.children[0].label.toLocaleLowerCase('en')))) continue;
      if (rule.parent === 'WHNP' && rule.child === 'WDT' && subtypeNominals.has(auxiliaryKey(words[end] ?? ''))
        && /^of$/iu.test(words[end + 1] ?? '')) continue;
      // An auxiliary normally requires its complement. A copula in
      // an embedded question can end the first conjunct ("who she is
      // and where she lives"), with its predicate already fronted.
      if (rule.parent === 'VP' && source.node.children.length === 1 && auxiliaryWords.test(auxiliaryKey(source.node.children[0].label))) {
        const before = start > 0 ? words[start - 1].toLocaleLowerCase('en') : '';
        const licensed = rule.strandable || /^(?:to|will|would|can|could|may|might|shall|should|must|not|n't)$/u.test(before)
          || end === words.length || /^[.!?]+$/u.test(words[end] ?? '') || words[end] === ',' || closingDelimiters.has(end)
          || /^(?:—|–|--+)$/u.test(words[end]) && (end + 1 === words.length || closingDelimiters.has(end + 1)
            || start > 1 && words.lastIndexOf(words[end], start - 1) > 0)
          // Lexical have and do can end an object relative before the
          // next finite predicate. Keep perfect and emphatic VPs intact.
          || start >= 2 && /^(?:PRP|NNP?S?)$/u.test(hints[start - 1] ?? '') && /^(?:MD|VB[ZDP])$/u.test(hints[end] ?? '')
            && (/^(?:have|has|had)$/u.test(keys[start]) && !isAttestedParticiple(keys[end])
              || doWords.has(keys[start]) && (hints[end] !== 'VBP' || beWords.has(keys[end])))
          || firstWh >= 0 && firstWh < start && beWords.has(keys[start]) && /^(?:and|but|or|nor)$/u.test(keys[end])
          || words[end] === ':' && ['"', '“', '‘'].includes(words[end + 1]);
        if (!licensed) continue;
      }
      // Keep stranding available for relatives, passives and questions.
      // An immediately following determiner strongly favours an overt
      // complement over an empty PP followed by an unrelated noun phrase.
      const stranding = rule.parent === 'PP' && rule.child === 'IN' && end < words.length
        && (nominalDeterminer.test(keys[end]) || /^(?:(?:its|these|those)$|\d)/u.test(keys[end])) ? 3 : 0;
      const cell = { cost: source.cost + rule.weight + stranding, node: { label: rule.parent, children: [source.node] } };
      if (put(start, end, rule.parent, cell)) changed = true;
    }
    return changed;
  };
  const { hints, candidates } = tagHints(words, pos);
  // The inflection lookup inherits verb and noun senses from a stem.
  // Prefer direct adjectival evidence for an attributive -ing form or
  // a modifier that could also be an adverb before a noun homograph.
  const objectModifier = keys.map((key, i) => i > 0 && /^(?:NN|NNS|JJ|VBG|RB)$/u.test(hints[i] ?? '')
    && /^(?:NNS?|VBZ)$/u.test(hints[i + 1] ?? '') && !auxiliaryWords.test(keys[i - 1])
    && fallbackHeadword(key, 'adjective') && !fallbackHeadword(key, 'verb')
    && (key.endsWith('ing') && !fallbackHeadword(key, 'noun')
      || hints[i + 1] !== 'NN' && fallbackHeadword(key, 'adverb')) && !!objectFrame(keys[i - 1]));
  // A selector can license a finite clause with an -ing subject,
  // with or without an overt complementizer. Keep a selected gerund
  // available when the same governor also accepts that frame.
  const activityClause = keys.map((key, i) => {
    if (!i || objectModifier[i] || !key.endsWith('ing') || !attestedLexicalVerb(key)) return false;
    const marked = keys[i - 1] === 'that';
    const host = i - (marked ? 2 : 1);
    if (host < 0 || !/^VB/u.test(hints[host] ?? '') || !selectsFiniteClause(keys[host])) return false;
    return marked ? 'marked' : selectsGerund(keys[host]) ? 'shared' : 'bare';
  });
  // Lexicalized object names provide nominal evidence after a
  // determiner or alongside another object. Keep verbal alternatives.
  const compounds = keys.map((key, i) => {
    if (!i || !key.endsWith('ing')) return false;
    if (activityClause[i] || /^(?:DT|PRP\$|POS|CD|CC|JJ|,)$/u.test(hints[i - 1] ?? '')) {
      return gerundCompound(key, keys[i + 1], activityClause[i] === 'shared');
    }
    const governor = keys[i - 1];
    return gerundCompound(key, keys[i + 1], selectsGerund(governor))
      && [governor, ...fallbackLemmas(governor, 'verb')].some(lemma =>
        transferVerbs.has(lemma) || plainObjectVerbs.has(lemma) || lemma === 'like');
  });
  for (let i = 3; i + 2 < keys.length; i++) {
    if (hints[i] !== 'CC' || hints[i - 1] !== 'NNS' || hints[i + 2] !== 'NNS') continue;
    const governor = keys[i - 3];
    const reading = parallelGerunds(governor, keys[i - 2], keys[i - 1], keys[i + 1], keys[i + 2]);
    if (reading === 'NP') compounds[i - 2] = compounds[i + 1] = true;
  }
  const activityPredicate = (subject: RawNode, right: Cell, start: number, split: number, end: number): Cell => {
    const object = subject.children[1];
    const plural = object?.label === 'NP' && nominalHeadTag(object) === 'NNS';
    const ambiguous = plural && hints[split - 1] === 'VBZ' && !auxiliaryWords.test(keys[split - 1]);
    // A plural homograph may have biased the following past tense
    // towards a participle. Recover only an attested finite form.
    const head = right.node.children[0];
    const past = ambiguous && !compounds[start] && objectFrame(keys[start]) && head?.label === 'VBN'
      ? chart[split][split + 1].get('VBD') : undefined;
    if (!past && !/^(?:VBZ|VBD|MD)$/u.test(head?.label ?? '')) return right;
    const argument = right.node.children.some(part => /^(?:NP|VP|ADJP)$/u.test(part.label));
    // Avoid closing a relative on a truncated content clause when
    // its final verb can still take the following noun.
    if (!argument && end < words.length && objectFrame(keys[split])
      && (chart[end][end + 1].has('NN') || chart[end][end + 1].has('NNS')) && !chart[end][end + 1].has('VBD')) return right;
    // Singular agreement can override a plural compound reading.
    const agreement = compounds[start] && plural && (head.label === 'VBZ' || keys[split] === 'was');
    const complete = (!compounds[start] || agreement)
      && (object?.label === 'NP' && objectFrame(keys[start]) || object?.label === 'ADVP')
      && (argument || !needsVerbComplement(keys[split]));
    const simple = !object && !compounds[start] && attestedLexicalVerb(keys[split]) && !artifactNouns.has(keys[start])
      && (argument || !/^(?:VBZ|MD)$/u.test(hints[split + 1] ?? '')
        && (activityClause[start] !== 'shared' || prefersFiniteActivity(keys[start - 1], keys[split])));
    if (!simple && !complete) return right;
    // A complete object and an independent predicate can outweigh
    // a misleading finite reading inside the subject.
    const modified = object?.label === 'NP' && subject.children.at(-1)?.label === 'ADVP';
    const bonus = ambiguous || modified && argument ? 7 : agreement || modified ? 5 : complete ? 3.4 : 2.6;
    const node = past ? { ...right.node, children: [past.node, ...right.node.children.slice(1)] } : right.node;
    return { ...right, cost: right.cost - bonus, node };
  };
  const nameParts = words.map(word => /^\p{Lu}[\p{Ll}’'-]+$|^[A-Z]\.$/u.test(word)
    && !closed.some(([, terms]) => terms.includes(word.toLowerCase())) && !Object.hasOwn(auxiliaries, word.toLowerCase()));

  words.forEach((word, index) => {
    if (delimiters.has(index)) return;
    // A capitalized abbreviation can occupy a nominal position even
    // when its lowercase spelling is a closed-class word.
    if (/^[A-Z]{2,}$/u.test(word) && /^(?:DT|PRP\$)$/u.test(hints[index - 1] ?? '')
      && /[a-z]/u.test(words[index - 1]) && closed.some(([, items]) => items.includes(keys[index]))) {
      put(index, index + 1, 'NNP', { cost: 0.4, node: { label: 'NNP', children: [{ label: word, children: [] }] } });
    }
    if (compounds[index]) put(index, index + 1, 'NN', { cost: 0.05,
      node: { label: 'NN', children: [{ label: word, children: [] }] },
    });
    // A following gerund or lexicalized compound supports an agreeing
    // finite verb even if it has a stronger noun or preposition reading.
    if ((hints[index - 1] === 'NNS' || /^(?:we|they|you|i)$/u.test(keys[index - 1]))
      && fallbackVerbReadings.has(keys[index]) && keys[index + 1]?.endsWith('ing')
      && (compounds[index + 1] || selectsGerund(keys[index]) && attestedLexicalVerb(keys[index + 1]))) {
      put(index, index + 1, 'VBP', { cost: 0.05, node: { label: 'VBP', children: [{ label: word, children: [] }] } });
    }
    // Ordinals have strong nominal senses in isolation. A parallel
    // series or an attributive position supplies adjectival evidence.
    if (ordinal.test(keys[index]) && (hints[index + 1]?.startsWith('NN') && /^(?:DT|PRP\$|CC|,)$/u.test(hints[index - 1] ?? '')
      || /^(?:,|and|or)$/u.test(keys[index - 1]) && ordinal.test(keys[index - 2]))) {
      put(index, index + 1, 'JJ', { cost: 0.04, node: { label: 'JJ', children: [{ label: word, children: [] }] } });
    }
    if (filledPause.test(word) && words.every(part => isPunctuation(part) || filledPause.test(part))) put(index, index + 1, 'UH', { cost: 0.05,
      node: { label: 'UH', children: [{ label: word, children: [] }] },
    });
    const terminal = /^[.!?。]+$/u.test(word);
    const dash = /^(?:—|–|--?|-{3,})$/u.test(word);
    const punctuation = terminal || dash || /^[,;:]$/u.test(word);
    const ranked = prefers && (!intersects || intersects(index, index + 1));
    // A determiner licenses a lexical noun even when the closed-class
    // reading of a homograph won outright. Try it only on a failed chart.
    if (prefers && !intersects && index && nominalDeterminer.test(keys[index - 1]) && /^\p{L}[\p{L}-]+$/u.test(word)
      && (pos(word)?.some(([part]) => part === 'noun') || !pos(word) && !closed.some(([, terms]) => terms.includes(keys[index])))) {
      const label = nounNumber(keys[index], keys[index - 1]);
      put(index, index + 1, label, { cost: 2.5, node: { label, children: [{ label: word, children: [] }] } });
    }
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
    if (!punctuation) for (const choice of candidates(index)) put(index, index + 1, choice.tag, { cost: choice.cost, node: { label: choice.tag, children: [{ label: word, children: [] }] } });
    else {
      const tag = terminal ? '.' : word === ';' || dash ? ':' : word;
      const node = { label: tag, children: [{ label: word, children: [] }] };
      put(index, index + 1, tag, { cost: 0.05, node });
      // An ellipsis can interrupt a constituent. Keep the ordinary
      // stop available for complete utterances on both sides.
      if (terminal && index + 1 < words.length && /^\.{3,}$/u.test(word)) {
        const next = keys[index + 1];
        const newSubject = /^(?:PDT|CD|NN\w*|JJ|DT)$/u.test(hints[index + 1] ?? '')
          && (auxiliaryWords.test(keys[index + 2]) || /^NN/u.test(hints[index + 2] ?? '') && auxiliaryWords.test(keys[index + 3]));
        const fresh = index > 0 && (newSubject || /^(?:i|you|he|she|we|they|it|this|that|these|those|someone|anyone|everyone)$/u.test(next)
          || /^\p{Lu}/u.test(words[index + 1]));
        const selected = determinerWords.has(keys[index - 1]) || beWords.has(keys[index - 1])
          || next === 'that' && selectsFiniteClause(keys[index - 1]);
        const stop = word.length > 3 || face.test(words[index + 1]) || next === ',';
        put(index, index + 1, 'PRN', { cost: stop || fresh && !selected ? 8 : 1.1, node: { label: 'PRN', children: [node] } });
      }
    }
    putDate(index, index + 1);
    while (close(index, index + 1)) { /* unary closure */ }
  });

  // Correlative comparatives require two degree phrases. Without a
  // partner, "the better proposal" is an ordinary nominal.
  const pairedDegrees = keys.filter((word, i) => word === 'the' && i + 1 < words.length
    && (/^(?:more|less|fewer)$/u.test(keys[i + 1]) || chart[i + 1][i + 2].has('JJR') || chart[i + 1][i + 2].has('RBR'))).length > 1;
  // An addressee can intervene between the selecting verb and the
  // question. Only cross one nominal, never a PP or another clause.
  const followsRecipient = (at: number) => {
    if (at < 2) return false;
    const before = keys[at - 1];
    if (personalPronouns.test(before) || nameParts[at - 1]) return takesRecipientClause(keys[at - 2]);
    let i = at - 1;
    while (i > 0 && chart[i][i + 1].has('NOM') && !takesRecipientClause(keys[i])) i--;
    return i > 0 && i < at - 1 && nominalDeterminer.test(keys[i]) && takesRecipientClause(keys[i - 1]);
  };
  const embeddedQuestion = keys.map((word, at) => at > 0 && /^(?:which|what|whose|who|whom)$/u.test(word)
    && (selectsInterrogative(keys[at - 1]) && !nominalDeterminer.test(keys[at - 2] ?? '') || followsRecipient(at)));
  const recipientClause = keys.map((word, at) => word === 'that' && followsRecipient(at));
  // Let agreement and the governor distinguish a relative operator,
  // a complementizer and a demonstrative subject on the same span.
  const putThatClauses = (start: number, end: number, marker: Cell, contentHost: boolean) => {
    const tag = hints[start - 1] ?? '';
    const predicate = chart[start + 1][end].get('VP');
    // A finite predicate directly after a nominal relativizer does
    // not need a nominal subject made from its initial participle.
    if (/^NN/u.test(tag) && !contentHost) {
      const initial = predicate?.node.children[0];
      const plural = /^(?:NNS|NNPS)$/u.test(tag);
      // Avoid rewarding a short relative that strands its object,
      // or splits a demonstrative subject from its singular predicate.
      const premature = initial && end === start + 2 && (plural && hints[end] === 'VBZ' && chart[start + 1][end].has('NN')
        || /^(?:VB|VBZ|VBP)$/u.test(initial.label) && hints[end] === 'NNS' && objectFrame(keys[start + 1]));
      const lexical = initial && !premature && chart[start - 1][start].has('NOM') && tag !== 'NNP'
        && (initial.label === 'VBD' && irregularPast.includes(keys[start + 1])
          || (plural ? /^(?:VB|VBP)$/u.test(initial.label) : initial.label === 'VBZ'))
        && attestedLexicalVerb(keys[start + 1]);
      if (predicate && (lexical || /^(?:VBD|VBZ|MD)$/u.test(leftmostTag(predicate.node))
        && (auxiliaryWords.test(keys[start + 1]) || isAttestedParticiple(keys[start + 1])))) {
        const body = lexical ? finitePresent(predicate.node) : predicate.node;
        put(start, end, 'SBAR', { cost: marker.cost + predicate.cost + (lexical ? -1.3 : 0.7), node: { label: 'SBAR', children: [
          { label: 'WHNP', children: [{ ...marker.node, label: 'WDT' }] }, { label: 'S', children: [body] },
        ] } });
      }
    }
    if (contentHost && end - start >= 3) {
      const complementizer = chart[start][start + 1].get('IN');
      const clause = activityClause[start + 1] && chart[start + 1][end].get('S');
      if (complementizer && clause && (clause.node.children[0]?.label === 'VP' && clausalSubject(clause.node)
        || compounds[start + 1] && clause.node.children[0]?.label === 'NP'
          && isPluralSubject(clause.node.children[0]) && independentPredicate(clause.node))) {
        put(start, end, 'SBAR', { cost: complementizer.cost + clause.cost - 1.8,
          node: { label: 'SBAR', children: [complementizer.node, clause.node] } });
      }
      const subject = chart[start + 1][start + 2].get('NP');
      const tail = chart[start + 2][end].get('VP');
      const first = tail?.node.children[0];
      if (complementizer && subject && tail && first && (isPluralSubject(subject.node)
        && (/^(?:VBP|MD|VBD)$/u.test(first.label) || first.label === 'VB' && attestedLexicalVerb(keys[start + 2]))
        || /^(?:this|that)$/u.test(keys[start + 1]) && first.label === 'VBZ')) {
        const body = finitePresent(tail.node);
        put(start, end, 'SBAR', { cost: complementizer.cost + subject.cost + tail.cost - 1.8, node: {
          label: 'SBAR', children: [complementizer.node, { label: 'S', children: [subject.node, body] }],
        } });
      }
    }
    if (/^VB/u.test(tag) && selectsFiniteClause(keys[start - 1])) {
      // After a verb selecting a clause, demonstrative "that" can
      // itself be the subject. Prefer a full complement if one exists.
      const finite = independentPredicate(chart[start + 1][end].get('S')?.node);
      if (predicate?.node.children[0]?.label === 'VBZ' && attestedLexicalVerb(keys[start + 1])
        && (!finite || finite.label === 'VBZ' && hints[start + 1] === 'NNS')) {
        put(start, end, 'SBAR', { cost: marker.cost + predicate.cost - 1.5, node: { label: 'SBAR', children: [
          { label: 'S', children: [{ label: 'NP', children: [marker.node] }, predicate.node] },
        ] } });
      }
    }
  };
  for (let length = 2; length <= words.length; length++) for (let start = 0; start + length <= words.length; start++) {
    const end = start + length;
    const ranked = prefers && (!intersects || intersects(start, end));
    if (length <= 4) putDate(start, end);
    if (length === 3 && end < words.length && keys[start] === '.' && keys[start + 1] === '.' && keys[start + 2] === '.'
      && keys[start - 1] !== '.' && keys[end] !== '.') {
      const marks = [start, start + 1, start + 2].map(i => chart[i][i + 1].get('.')!.node);
      put(start, end, 'PRN', { cost: 1.1, node: { label: 'PRN', children: marks } });
    }
    // WH adverbs can share one clause ("when and where they met").
    // At a right boundary the same coordination can stand alone.
    if (length <= 8 && /^(?:when|where|why|how|who|what)$/u.test(keys[start])) {
      const final = end === words.length || isPunctuation(words[end]);
      const first = chart[start][start + 1].get('WRB');
      if (length === 2 && first && final && /^(?:not|now|then|else|exactly|specifically|again|instead)$/u.test(keys[end - 1])) {
        const modifier = chart[end - 1][end].get('RB');
        const node = modifier?.node ?? { label: 'RB', children: [{ label: words[end - 1], children: [] }] };
        put(start, end, 'WHADVP', { cost: first.cost + (modifier?.cost ?? 0.5),
          node: { label: 'WHADVP', children: [first.node, node] } });
      } else if (length >= 3 && /^(?:and|or)$/u.test(keys[end - 2]) && chart[end - 1][end].has('WRB')) {
        const items: Cell[] = [];
        const comma = keys[end - 3] === ',';
        const last = end - 2 - Number(comma);
        for (let i = start; i < end; i++) {
          const span = chart[i][i + 1];
          const tag = i === end - 2 ? 'CC' : i === last || i < last && (i - start) % 2 ? ',' : 'WRB';
          const item = span.get(tag) ?? (tag === 'WRB' && final && i === start && (span.get('WP') ?? span.get('WDT')));
          if (!item) break;
          items.push(item);
        }
        if (items.length === length && (last - start) % 2 === 1 && (!comma || length > 4)) {
          put(start, end, 'WHADVP', { cost: items.reduce((sum, item) => sum + item.cost, 0) + 0.25,
            node: { label: 'WHADVP', children: items.map(item => item.node) } });
        }
      }
    }
    // A copula can introduce a final interrogative predicate,
    // optionally set off from it by a dash, comma or colon.
    if (length <= 10 && beWords.has(keys[start]) && (end === words.length || isPunctuation(words[end]))) {
      const mark = /^(?:,|:|—|–|--)$/u.test(words[start + 1])
        ? chart[start + 1][start + 2].get(words[start + 1] === ',' ? ',' : ':') : undefined;
      const at = start + 1 + Number(Boolean(mark));
      const nominal = end === at + 1 && /^(?:what|who|whom|which)$/u.test(keys[at]) && words[end]?.includes('?');
      const wh = at < end && chart[at][end].get(nominal ? 'NP' : 'WHADVP');
      const tag = hints[start];
      const copula = wh && tag && /^VB/u.test(tag) && chart[start][start + 1].get(tag);
      if (wh && copula && (mark || wh.node.children.length === 1 || wh.node.children.some(part => part.label === 'CC'))) {
        put(start, end, 'VP', { cost: copula.cost + (mark?.cost ?? 0) + wh.cost,
          node: { label: 'VP', children: [copula.node, ...(mark ? [mark.node] : []), wh.node] } });
      }
    }
    // Coordinated possessive determiners share one overt nominal.
    if (length === 3 && /^(?:and|or|nor)$/u.test(keys[start + 1])) {
      const first = chart[start][start + 1].get('PRP$'), last = chart[start + 2][end].get('PRP$');
      const cc = chart[start + 1][start + 2].get('CC');
      if (first && cc && last) put(start, end, 'PRP$', { cost: first.cost + last.cost + cc.cost + 0.25,
        node: { label: 'NP', children: [first.node, cc.node, last.node] } });
    }
    if (length > 2 && length <= 5 && clockWithMeridiem(words[start], words[start + 1])) {
      // In "the 8 pm train", the whole time modifies the nominal.
      // In "at 8 pm the next day", the date in turn modifies the time.
      const time = chart[start][start + 2].get('NP');
      const rest = chart[start + 2][end];
      const head = rest.get('NOM');
      if (time && head && /^NNS?$/u.test(nominalHeadTag(head.node)) && !timeNouns.has(keys[end - 1])
        && !namedDays.test(keys[end - 1]) && !deicticDays.has(keys[end - 1])) {
        put(start, end, 'NOM', { cost: time.cost + head.cost, node: {
          label: 'NOM', children: [{ ...time.node, label: 'NP-TMP' }, ...head.node.children],
        } });
      }
      const date = calendarAdjunct(chart, words, start + 2, end);
      if (time && date) put(start, end, 'NP', { cost: time.cost + date.cost, node: {
        label: 'NP', children: [time.node, date.node],
      } });
    }
    if (length === 2 && timeModifiers.has(keys[start]) && namedDays.test(keys[end - 1])) {
      const modifier = /^(?:last|next)$/u.test(keys[start]) ? 'JJ' : 'DT';
      const weekday = chart[start + 1][end].get('NNP');
      if (weekday) put(start, end, 'TMP', { cost: weekday.cost + 0.1, node: { label: 'NP-TMP', children: [
        { label: modifier, children: [{ label: words[start], children: [] }] }, weekday.node,
      ] } });
    }
    if (length === 2 && numberedEntity(keys[start], words[start + 1])) {
      const following = chart[end]?.[end + 1];
      // A numeral that starts the following counted object belongs
      // there instead: "gave the class 3 books".
      if ((!following || !following.has('NOM') || following.has('VP') && !following.has('NNS'))
        && !(words[start + 1] === 'I' && following?.has('VP'))) {
        const tag = /^\p{Lu}/u.test(words[start]) ? 'NNP' : nounNumber(keys[start], keys[start - 1]);
        const children = [{ label: tag, children: [{ label: words[start], children: [] }] },
          { label: /^\d/u.test(words[start + 1]) ? 'CD' : 'NNP', children: [{ label: words[start + 1], children: [] }] }];
        for (const label of ['NP', 'NOM']) put(start, end, label, { cost: 0.3, node: { label, children } });
      }
    }
    // Count + interval expresses a rate. Keep the interval inside
    // the measure instead of treating the pair as two objects.
    if (length >= 3 && /^(?:a|an|each|every)$/u.test(keys[end - 2]) && isDurationNoun(keys[end - 1])) {
      const count = chart[start][end - 2].get('NP'), interval = chart[end - 2][end].get('NP');
      const unit = keys[end - 3];
      if (count && interval && /^(?:CD|QP)$/u.test(count.node.children[0].label)
        && (rateUnit(unit) || /^[$£€¥]\d/u.test(unit))) {
        const times = unit === 'times';
        put(start, end, times ? 'TMP' : 'NP', { cost: count.cost + interval.cost - 1, node: {
          label: times ? 'NP-TMP' : 'NP', children: [count.node, { ...interval.node, label: 'NP-TMP' }],
        } });
      }
    }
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
      const contentHost = that && (recipientClause[start] || propositionalNoun.test(host) || /^VB/u.test(tag) && selectsFiniteClause(host));
      const marker = that ? chart[start][start + 1].get('DT') : chart[start][start + 1].get('WHNP');
      if (marker && that) putThatClauses(start, end, marker, contentHost);
      if (marker) for (let split = start + 3; split < end; split++) {
        const modifier = chart[start + 1][split].get('PP');
        const object = modifier?.node.children[1];
        if (!modifier || object?.label !== 'NP') continue;
        if (object.children.length === 1 && ['PDT', 'PRP'].includes(object.children[0].label)
          && chart[split][split + 1].has('NOM')) continue;
        const partitive = embeddedQuestion[start] && keys[start + 1] === 'of';
        const clause = relativeHost && !partitive ? chart[split][end].get('VP') : undefined;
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
    if (length === 2 && keys[start] === 'a' && /^(?:lot|bit|little)$/u.test(keys[end - 1])
      && (keys[end - 1] === 'lot' || !/^(?:of|bit)$/u.test(keys[end]) && (keys[end - 1] !== 'little'
        || !keys[end] || isPunctuation(keys[end]) || !/^NN/u.test(hints[end] ?? '')))) {
      const quantity = chart[start][end - 1].get('DT'), noun = chart[end - 1][end].get('NN');
      if (quantity && noun) put(start, end, 'ADVP', { cost: keys[end] === 'of' && ['PRP', 'NN', 'NNS', 'NNP'].includes(hints[start - 1] ?? '') ? 1 : 3,
        node: { label: 'ADVP', children: [quantity.node, noun.node] } });
    }
    if (keys[end - 1] === 'bit' && keys[end] !== 'of'
      && (length === 3 && keys[start] === 'a' && keys[start + 1] === 'little' || length === 2 && keys[start] === 'a little')) {
      const determiner = chart[start][start + 1].get('DT'), noun = chart[end - 1][end].get('NN');
      const little = length === 3 ? chart[start + 1][start + 2].get('JJ') : undefined;
      if (determiner && noun && (length === 2 || little)) put(start, end, 'ADVP', { cost: 3, node: {
        label: 'ADVP', children: [determiner.node, ...(little ? [little.node] : []), noun.node],
      } });
    }
    if (pairs.get(start) === end - 1 || partialQuote) {
      const bracket = brackets.get(words[start]);
      const quotedEnd = partialQuote ? end : end - 1;
      const omitted = !bracket && words[start + 1] === '...' && start + 2 < quotedEnd;
      const interior = chart[start + 1][quotedEnd];
      const excerpt = omitted ? chart[start + 2][quotedEnd].get('S') : undefined;
      const stop = !bracket && (chart[quotedEnd - 1][quotedEnd].get('.')
        ?? (/^(?:—|–|--+)$/u.test(words[quotedEnd - 1]) ? chart[quotedEnd - 1][quotedEnd].get(':') : undefined));
      const question = stop && words[quotedEnd - 1].includes('?') && chart[start + 1][quotedEnd - 1].get('SBARQ');
      const bodyEnd = quotedEnd - Number(Boolean(stop));
      const body = chart[start + 1][bodyEnd];
      const fragment = !bracket && bodyEnd === start + 2
        && bareQuotedResponse(body, words[start + 1], Boolean(stop && words[quotedEnd - 1].includes('!')));
      const command = !bracket && !words[quotedEnd - 1].includes('?') && commandClause(body);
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
      if (bracket && quotedEnd > start + 2 && words[quotedEnd - 1].includes('?')) {
        const wh = chart[start + 1][quotedEnd - 1].get('WHADVP'), mark = chart[quotedEnd - 1][quotedEnd].get('.');
        if (wh && mark) readings = new Map(interior).set('S', { cost: wh.cost + mark.cost, node: {
          label: 'S', children: [{ label: 'FRAG', children: [wh.node] }, mark.node],
        } });
      }
      if (stop && stop.node.label === ':' && body.get('S') && !readings.has('S')) {
        const clause = body.get('S')!;
        readings = new Map(readings).set('S', { cost: clause.cost + stop.cost, node: {
          label: 'S', children: [...clause.node.children, stop.node],
        } });
      }
      // A punctuated utterance has its own root. Reuse the completed
      // span rather than treating the quoted subject as the subject of
      // the reporting verb. In particular, preserve the boundary after
      // a fronted dependent clause and before a final question tag.
      if (stop && !partialQuote && !omitted && !fragment && !command && !question && bodyEnd > start + 3
        && words.slice(start + 1, bodyEnd).includes(',')) {
        const begin = start + 1;
        const inner = chart.slice(begin, quotedEnd).map(row => row.slice(begin, quotedEnd + 1));
        const local = new Map<number, number>();
        for (const [left, right] of pairs) if (left >= begin && right < quotedEnd) local.set(left - begin, right - begin);
        const sentence = selectChartRoot(words.slice(begin, quotedEnd), pos, inner, local, undefined, nameParts.slice(begin, quotedEnd));
        if (sentence?.node.label === 'S') readings = new Map(readings).set('S', sentence);
      }
      // A reporting clause inside brackets or another quotation has
      // the same argument structure as a freestanding quotation.
      if (quotationSpans.length && (bracket || quotationSpans.length > 1)) {
        const report = reportedQuotation(words, pairs, chart, start + 1, quotedEnd);
        if (report) readings = new Map(readings).set('S', report);
      }
      // Parenthesized author-year citations are nominal as a unit. Keep
      // this reading local to the brackets, away from ordinary dates.
      // Without inversion or a question mark, a parenthetic WH
      // pronoun can itself be the subject of a copular clause.
      if (bracket && start && quotedEnd >= start + 4 && /^(?:who|which)$/u.test(keys[start + 1])
        && beWords.has(keys[start + 2]) && !words[quotedEnd - 1].includes('?')) {
        const operator = chart[start + 1][start + 2].get('WHNP');
        const predicate = chart[start + 2][quotedEnd].get('VP');
        if (operator && predicate && isFiniteVerbPhrase(predicate.node)
          && predicate.node.children[1]?.label === 'NP' && !/^PRP$/u.test(leftmostTag(predicate.node.children[1]))) {
          readings = new Map(readings).set('SBAR', { cost: operator.cost + predicate.cost, node: {
            label: 'SBAR', children: [operator.node, { label: 'S', children: [predicate.node] }],
          } });
        }
      }
      if (bracket && /^[12]\d{3}$/u.test(words[quotedEnd - 1])) {
        const author = chart[start + 1][quotedEnd - 1]?.get('NP');
        const year = chart[quotedEnd - 1][quotedEnd].get('CD');
        if (author && year && /^NNP/u.test(nominalHeadTag(author.node)) && !interior.has('NP')) {
          readings = new Map(readings).set('NP', { cost: author.cost + year.cost + 0.5,
            node: { label: 'NP', children: [author.node, year.node] } });
        }
      }
      if (!bracket && !partialQuote && !omitted) {
        // A single word can be mentioned as a noun regardless of
        // its ordinary part of speech. Preserve the quotation itself.
        if (!stop && bodyEnd === start + 2 && !readings.has('NP') && /^\p{L}/u.test(words[start + 1])
          && (!auxiliaryWords.test(keys[start + 1]) || !start || doWords.has(keys[start - 1]) || nominalDeterminer.test(keys[start - 1]))) {
          readings = new Map(readings).set('NP', { cost: 2, node: { label: 'NP', children: [
            { label: 'NN', children: [{ label: words[start + 1], children: [] }] },
          ] } });
        }
        // A quoted nominal may contain the enclosing sentence's stop.
        // Keep it inside the quotes while allowing the outer determiner.
        if (nominalDeterminer.test(keys[start - 1])) {
          const nominal = body.get('NOM') ?? body.get('NP') ?? body.get('ADJP');
          if (nominal && (stop || !readings.has('NP'))) {
            readings = new Map(readings).set('NP', { cost: nominal.cost + (stop ? stop.cost : 0) + 0.4,
              node: { label: 'NP', children: [nominal.node, ...(stop ? [stop.node] : [])] } });
          }
        }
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
        if (label === '.' && bracket && length === 3 && (words[start] === '(' && words[start + 1] === '?'
          || /^\.{3,}$/u.test(words[start + 1]))) {
          put(start, end, 'PRN', { cost: 0.4, node: { label: 'PRN', children: [
            { label: '-L' + bracket + 'B-', children: [{ label: words[start], children: [] }] },
            cell.node, { label: '-R' + bracket + 'B-', children: [{ label: words[end - 1], children: [] }] },
          ] } });
        }
        const relative = bracket && label === 'SBAR' && parentheticalRelative(cell.node);
        if (!relative && (!['S', 'NP', 'VP', 'ADJP', 'ADVP', 'PP', 'NOM'].includes(label) || bracket && label === 'NOM')) continue;
        const children = [
          { label: bracket ? `-L${bracket}B-` : '``', children: [{ label: words[start], children: [] }] },
          cell.node,
          ...(partialQuote ? [] : [{ label: bracket ? `-R${bracket}B-` : "''", children: [{ label: words[end - 1], children: [] }] }]),
        ];
        const cost = relative ? Math.min(cell.cost, readings.get('S')?.cost ?? Infinity) - 0.2 : cell.cost + 0.1;
        const wrapped = { cost, node: { label, children } };
        // A bracketed restoration can itself supply the subject.
        if (!bracket || label === 'S' || label === 'NP' && start === 0 && end < words.length
          && !/^\d+$/u.test(words[start + 1]) && (bracket === 'S' || /^VB/u.test(hints[end] ?? ''))) {
          put(start, end, label, wrapped);
        }
        const category = bracket ? 'PRN' : label === 'S' ? 'QUOTE' : label;
        put(start, end, category, { ...wrapped, node: { label: category, children } });
      }
    }
    // Quotation marks can emphasize a modal without converting it
    // into the mentioned name of a word. Require its bare predicate.
    if (length >= 4 && pairs.get(start) === start + 2 && !brackets.has(words[start])
      && chart[start + 1][start + 2].has('MD') && chart[start + 3][start + 4].has('VB')) {
      const modal = chart[start + 1][start + 2].get('MD')!, predicate = chart[start + 3][end].get('VP');
      if (predicate && /^VB/u.test(predicate.node.children[0]?.label)) {
        const bare = chart[start + 3][start + 4].get('VB')!.node;
        const vp = { label: 'VP', children: [bare, ...predicate.node.children.slice(1)] };
        put(start, end, 'VP', { cost: modal.cost + predicate.cost + 0.3, node: { label: 'VP', children: [
          { label: '``', children: [{ label: words[start], children: [] }] }, modal.node,
          { label: "''", children: [{ label: words[start + 2], children: [] }] }, vp,
        ] } });
      }
    }
    const boundary = words[start];
    const followsTemporalMarker = temporalMarkers.has(keys[start - 1]);
    const followsComparativeMarker = keys[start - 1] === 'as' || keys[start - 1] === 'than';
    if (length >= 3 && [',', '—', '--', '–', '-', '...'].includes(boundary) && words[end - 1] === boundary) {
      const inside = chart[start + 1][end - 1];
      const asClause = inside.get('SBAR');
      const statement = inside.get('S');
      const fronted = asClause && /^(?:that|whether|because|although|if|since)$/u.test(keys[start - 1])
        && /^(?:if|when|unless|though|after|before|since|while|because|although|as)$/u.test(leftmostWord(asClause.node))
        && independentPredicate(asClause.node.children[1]) ? asClause : undefined;
      // A delimited secondary predicate may interrupt a subject and
      // its finite verb. Require an adjective reading, not just a past
      // participle, so that reduced passives remain noun modifiers.
      const following = hints[end] === 'RB' ? end + 1 : end;
      const predicate = /^(?:MD|VB[DPZ])$/u.test(hints[following] ?? '') || sameFormVerbs.has(keys[following])
        || hints[following] === 'VB' && keys.slice(0, start).some(word => doWords.has(word) || modalWords.has(word));
      const adjective = predicate && /^(?:NNP?S?|PRP|WP)$/u.test(hints[start - 1] ?? '')
        ? inside.get('ADJP') : undefined;
      const depictive = adjective && (/^JJ/u.test(leftmostTag(adjective.node))
        || adjective.node.children.some(part => part.label === 'CC') && attributiveAdjective(adjective.node, pos)
        || leftmostTag(adjective.node) === 'RB' && adjective.node.children[1]?.label === 'ADJP'
          && /^JJ/u.test(leftmostTag(adjective.node.children[1]))
        || leftmostTag(adjective.node) === 'VBN' && pos(leftmostWord(adjective.node))?.some(([part]) => part === 'adjective')
          && !adjective.node.children.some(part => part.label === 'PP' && leftmostWord(part) === 'by')) ? adjective : undefined;
      const nominal = boundary !== ',' && !independentPredicate(statement?.node)
        && (/^(?:DT|PRP\$|NNP|CD)$/u.test(hints[start + 1] ?? '')
          || /^\p{Lu}/u.test(words[start + 1]) && inside.get('NP')?.node.children.some(part => part.label === 'CC')) ? inside.get('NP') : undefined;
      const relative = boundary !== ',' && parentheticalRelative(asClause?.node) ? asClause : undefined;
      const aside = fronted ?? relative ?? nominal ?? commaReducedAsClause(chart, words, pos, start + 1, end - 1)
        ?? (asAsideBody(asClause?.node) ? asClause : undefined)
        ?? inside.get('ADVP') ?? inside.get('PP') ?? depictive ?? (boundary !== ',' || reportingAside(statement?.node) ? statement : undefined);
      const mark = boundary === ',' ? ',' : boundary === '...' ? '.' : ':';
      if (aside && (boundary !== '...' || nominal || relative || asAsideBody(aside.node) || reportingAside(aside.node))) put(start, end, 'PRN', { cost: aside.cost + 0.4, node: {
        label: 'PRN', children: [chart[start][start + 1].get(mark)!.node, aside.node, chart[end - 1][end].get(mark)!.node],
      } });
    }
    for (let split = start + 1; split < end; split++) {
      const leftSpan = chart[start][split], rightSpan = chart[split][end];
      if (!rightSpan.size) continue;
      // A preposition can introduce a gerund clause with a genitive
      // subject. Require a verbal dependent, so "our waiting room"
      // and "her painting of the lake" remain ordinary noun phrases.
      if (split >= start + 2 && (hasGenitive && keys[split - 1] === "'s" || split === start + 2
        && chart[start + 1][split].has('PRP$')) && chart[start][start + 1].has('IN')) {
        const gerund = rightSpan.get('VP');
        const arg = gerund?.node.children[1];
        if (gerund && gerund.node.children[0]?.label === 'VBG' && arg
          && (arg.label === 'ADVP' || arg.label === 'NP' && /^(?:DT|PRP\$?|NNP|CD)$/u.test(leftmostTag(arg)))) {
          const preposition = chart[start][start + 1].get('IN')!;
          const possessor = chart[start + 1][split].get(keys[split - 1] === "'s" ? 'NP' : 'PRP$');
          if (possessor && /^(?:PRP\$|POS)$/u.test(rightmostPreterminal(possessor.node).label)) {
            const subject = possessor.node.label === 'NP' ? possessor.node : { label: 'NP', children: [possessor.node] };
            put(start, end, 'PP', { cost: preposition.cost + possessor.cost + gerund.cost + 0.6, node: {
              label: 'PP', children: [preposition.node, { label: 'S', children: [subject, gerund.node] }],
            } });
          }
        }
      }
      if (!leftSpan.size) continue;
      // Shorter spans have completed closure. Reuse category compatibility, preserving rule order.
      const leftId = categoryId(leftSpan);
      const pair = leftId * spanCount + categoryId(rightSpan);
      let applicable = rulesForPair.get(pair);
      if (!applicable) {
        const leftRules = rulesForLeft[leftId];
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
        if (rule.parent === 'CMP' && !pairedDegrees) continue;
        let left = leftSpan.get(rule.left);
        if (!left) continue;
        let right = rightSpan.get(rule.right);
        if (rule === infinitiveAfterModifierRule) {
          const role = infinitiveAfterModifier(left.node);
          if (!role) continue;
          const object = left.node.children.at(-1);
          if (object?.label === 'NP' && right && licensesNominalInfinitive(object, right.node)) continue;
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
        // A complementizer cannot head a pied-piped preposition phrase.
        if (rule.parent === 'WHPP' && complementizers.has(keys[start])) continue;
        // Relative "that" needs an antecedent. A subject clause
        // beginning with "that" requires the complementizer reading.
        if (rule.parent === 'S' && rule.left === 'SBAR' && rule.right === 'VP'
          && (left.node.children[0]?.label === 'WHNP' && keys[start] === 'that'
            || infinitiveMarker(right.node) >= 0 && /^WH/u.test(left.node.children[0]?.label))) continue;
        // A fronted clausal subject licenses a finite matrix verb. In
        // particular a syncretic participle does not need an implicit
        // auxiliary or a second subjectless clause here.
        if (start === 0 && rule.parent === 'S' && rule.left === 'SBAR' && rule.right === 'VP'
          && !isPunctuation(keys[split - 1]) && left.node.children.some(part => independentPredicate(part))) {
          const head = right.node.children[0]?.label;
          const finite = head === 'VBN' ? chart[split][split + 1].get('VBD')
            : head === 'VB' ? chart[split][split + 1].get('VBZ') : undefined;
          const predicate = finite ? { label: 'VP', children: [finite.node, ...right.node.children.slice(1)] } : right.node;
          if (clausalSubject({ label: 'S', children: [left.node, predicate] })) {
            right = { node: predicate, cost: right.cost - 1.4 };
          }
        }
        if (rule.parent === 'SBARQ' && rule.left === 'WHNP' && rule.right === 'SQ' && beWords.has(keys[split])) {
          const [aux, subject, complement] = right.node.children;
          if (subject?.label === 'NP' && complement && split + 1 < end) {
            // A progressive or an adjective following be can take
            // the fronted subject. Only consider a bare apparent
            // nominal here, never an independent overt pronoun.
            const whole = rightSpan.get('VP');
            const predicate = whole?.node.children[1];
            if (whole && subject.children.length === 1 && subject.children[0].label === 'NN' && complement.label !== 'ADJP'
              && (predicate?.label === 'VP' && leftmostTag(predicate) === 'VBG'
                || predicate?.label === 'ADJP' && leftmostTag(predicate) === 'JJ'
                  && selectsAdjectivePreposition(keys[split + 1], leftmostWord(complement)))) {
              right = { cost: whole.cost - 0.3, node: { label: 'S', children: [whole.node] } };
            } else if (left.node.children.length === 1 && /^(?:DT|PRP\$)$/u.test(leftmostTag(subject))
              && (complement.label === 'PP' && complement.children.some(part => part.label === 'NP')
                || complement.label === 'VP' && leftmostTag(complement) === 'VBG' && complement.children.some(part => part.label === 'NP'))) {
              // In an identification question a complete modifier
              // belongs to the postcopular nominal.
              const nominal = chart[split + 1][end].get('NP');
              if (nominal) right = { cost: right.cost - 0.4, node: { label: 'SQ', children: [aux, nominal.node] } };
            }
          }
        }
        if (rule.left === 'SQ' && rule.parent === 'SQ' && ['INF', 'SBAR'].includes(left.node.children.at(-1)?.label ?? '')) continue;
        // Score a fronted clause at its comma, before an alternative
        // grouping can discard it. The complementizer still needs a
        // complete clause after the interruption.
        if (rule.parent === 'ADJX' && rule.left === 'SBAR' && rule.right === ',' && end < words.length
          && /^(?:that|whether)$/u.test(keys[start - 1]) && /^(?:IN|WRB)$/u.test(leftmostTag(left.node))) {
          right = { ...right, cost: right.cost - 1.2 };
        }
        if (rule.left === 'PRN' && rule.right === 'S' && /^(?:that|if|whether|because|although|since)$/u.test(keys[start - 1])
          && (left.node.children.length === 3 || keys[start] === '...') && independentPredicate(right.node)) right = { ...right, cost: right.cost - 1.2 };
        if (rule.left === 'PRN' && /^(?:ADJP|PP|ADVP)$/u.test(rule.parent)
          && left.node.children.some(part => part.label !== '.')
          && !(beWords.has(keys[start - 1]) && (left.node.children[1]?.label === 'S' || asAsideBody(left.node.children[1])))) continue;
        if (rule.parent === 'S' && rule.left === 'PRN' && start && left.node.children.every(part => part.label === '.')
          && independentPredicate(right.node) && !complementizers.has(keys[start - 1])) continue;
        if (rule.left === 'SEQ' && keys[split - 1] === '...' && independentPredicate(left.node.children[0])) {
          const first = right.node.children[0];
          if (first.label === 'PP' || first.label === 'SQ' && haveWords.has(keys[split - 2])
              && isAttestedParticiple(keys[split])) right = { ...right, cost: right.cost + 2.5 };
        }
        if (rule.parent === 'NOM' && rule.left === 'PRN') {
          // A filled pause or a short reporting aside can interrupt a
          // determiner and its nominal. Preserve the enclosing phrase.
          const inner = left.node.children.find(part => !isPunctuation(part.label));
          if (!/^(?:DT|PRP\$|CD|JJ[RS]?)$/u.test(hints[start - 1] ?? '') || !/^NN/u.test(right.node.children.at(-1)?.label ?? '')
            || !reportingAside(inner) && !left.node.children.every(part => part.label === '.')) continue;
        }
        if (rule.parent === 'SQ' && rule.right === 'SBAR') {
          if (!beWords.has(keys[start])) continue;
          const subject = left.node.children.at(-1);
          const predicate = subject?.label === 'NP' && /^(?:PRP|DT)$/u.test(nominalHeadTag(subject))
            && /^(?:what|who|where|when|why|how)$/u.test(keys[split])
            && /^WH/u.test(right.node.children[0]?.label) && right.node.children.some(finiteClause);
          if (!predicate && (!start || !chart[0][start].has('WHADVP') || !temporalMarkers.has(keys[split]) && keys[split] !== 'when'
            || left.node.children[1]?.label !== 'NP' || left.node.children.some(part => part.label === 'VP' || part.label === 'SBAR')
            || !adverbialClause(left.node, right.node))) continue;
          if (predicate) right = { ...right, cost: right.cost - 2 };
        }
        if (rule.parent === 'SQ' && rule.right === 'INF') {
          const degree = start > 0 && chart[0][start].get('WHADVP')?.node;
          if (!degree || degree.children[1]?.label !== 'ADJP' || left.node.children.length !== 2
            || !beWords.has(keys[start]) || left.node.children[1].label !== 'NP'
            || !selectsAdjectivalForClause(leftmostWord(headWord(degree.children[1])))) continue;
        }
        // Do-support and modals select a bare verb. A homograph can
        // also start an adjective or preposition phrase ("Do you like
        // it?"), or close the subject of the question as a noun.
        if (rule.parent === 'SQ' && rule.left === 'SQ' && (doWords.has(keys[start]) || modalWords.has(keys[start]))
          && /^(?:VB|VBP)$/u.test(rightSpan.get('VP')?.node.children[0]?.label ?? '') && chart[split][split + 1].has('VB')) {
          if (rule.right === 'ADJP' || rule.right === 'PP') continue;
          if (rule.right === 'VP') {
            const subject = left.node.children.at(-1);
            const demonstrative = subject?.label === 'NP' && subject.children.length === 1 && subject.children[0].label === 'DT';
            const wh = start && doWords.has(keys[start]) && split + 1 === end && /^(?:what|which)$/iu.test(keys[start - 1]);
            // A PP can still belong to the relative inside the subject.
            // Do not use its low cost to turn its preposition into the matrix verb.
            const relative = subject?.label === 'NP' && finiteRelativeTail(subject);
            const alternative = relative ? Infinity : Math.min(rightSpan.get('ADJP')?.cost ?? Infinity, rightSpan.get('PP')?.cost ?? Infinity);
            const bare = Math.max(right.cost - 2, Math.min(right.cost, alternative - 0.2));
            const mention = subject?.label === 'NP' && subject.children[0]?.label === '``';
            const preferVerb = subject?.label === 'NP' && (mention || demonstrative || wh && leftmostTag(subject) === 'DT' && !relative);
            right = { ...right, cost: bare - (preferVerb ? 2.2 : 0) };
          }
        }
        if (rule.parent === 'SQ' && rule.right === 'ADJP' && rule.left === 'SQ') {
          if (start && chart[0][start].has('WHNP') && beWords.has(keys[start]) && left.node.children.length === 2
            && left.node.children[1].label === 'NP') {
            // An open complement of a predicative adjective gives the
            // fronted WH phrase a role. Do not absorb that adjective
            // into a postmodifier of the subject or of its relative.
            const gap = copularArgumentSite({ label: 'SQ', children: [...left.node.children, right.node] }, chart[0][start].get('WHNP')?.node);
            const verbal = rightSpan.get('VP')?.node;
            if (gap && !(verbal && (leftmostTag(verbal) === 'VBG' && !selectsAdjectivalForClause(keys[split])
              || isAttestedParticiple(keys[split]) && (selectsObjectInfinitive(keys[split])
                || !selectsAdjectivePreposition(keys[split], leftmostWord(gap)))))) right = { ...right, cost: right.cost - 3 };
          }
          const degree = left.node.children.at(-1);
          if (degree?.label === 'ADVP' && degreeAdverbs.includes(leftmostWord(degree))
            && chart[split - 1][end].has('ADJP')) continue;
        }
        if (rule.parent === 'NP' && rule.left === 'NP' && (rule.right === 'DT' || rule.right === 'PDT')) {
          // A postposed quantifier next to a plural subject precedes
          // its predicate. Preserve regular determiners before nouns.
          const next = chart[end]?.[end + 1];
          if (!next || !['VB', 'VBP', 'VBD', 'MD'].some(tag => next.has(tag))
            || !(isPluralSubject(left.node) || /^(?:they|we|you)$/u.test(leftmostWord(left.node)))) continue;
        }
        if (rule.parent === 'S' && rule.left === 'SBAR' && rule.right === 'S'
          && left.node.children[0]?.label === 'WHNP' && left.node.children[1]?.children[0]?.label === 'SQ') continue;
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
        // A plural lexical subject or an intervening quantifier can
        // obscure a finite main or relative verb. Keep bare forms
        // available in small clauses and infinitival complements.
        if ((rule === subjectVerbRule || rule === contactRelativeRule) && right.node.children[0]?.label === 'VB'
          && ((start === 0 || rule === contactRelativeRule || activityClause[start] && compounds[start]
            || /^(?:,|who|whom|which|that)$/u.test(keys[start - 1])
            || /^(?:where|when|why|how)$/u.test(keys[start - 1]) && beWords.has(keys[start - 3])) && isPluralSubject(left.node)
            || left.node.children[0]?.label === 'NP' && /^(?:DT|PDT)$/u.test(left.node.children.at(-1)!.label))) {
          const present = chart[split][split + 1].get('VBP');
          if (present || /^(?:where|when|why|how)$/u.test(keys[start - 1]) && attestedLexicalVerb(keys[split])) right = { ...right, node: {
            ...right.node, children: [present?.node ?? { ...right.node.children[0], label: 'VBP' }, ...right.node.children.slice(1)],
          } };
        }
        if (rule.parent === 'S' && rule.left === 'VP' && rule.right === 'VP' && activityClause[start]
          && left.node.children[0]?.label === 'VBG') {
          right = activityPredicate(left.node, right, start, split, end);
        }
        if (rule === subjectVerbRule) {
          // A lexicalized compound can itself be the subject. Singular
          // count nouns keep the demonstrative. Plurals take the
          // complementizer outside the subject.
          const demonstrative = keys[start] === 'that' && activityClause[start + 1] === 'marked';
          const modifier = demonstrative ? start + 1 : start;
          const compound = compounds[modifier] && split === modifier + 2;
          if (activityClause[modifier] && (demonstrative && (compound || split === modifier + 1 && artifactNouns.has(keys[modifier]))
            && nominalHeadTag(left.node) === 'NN' && /^VB[ZD]$/u.test(leftmostTag(right.node))
            || !demonstrative && compound && nominalHeadTag(left.node) === 'NNS' && /^VB[PD]$/u.test(leftmostTag(right.node)))) {
            right = { ...right, cost: right.cost - 3 };
          }
          // A bare form between two plurals may be their predicate,
          // not a noun in a compound subject. Require a compatible
          // object frame and independently supported noun readings.
          if (hints[split - 1] === 'NNS' && /^(?:VB|VBP|VBD)$/u.test(right.node.children[0]?.label)
            && isPluralSubject(left.node) && attestedLexicalVerb(keys[split])) {
            const arg = right.node.children[1];
            // An attested plural modifier plus a noun may be the
            // entire subject of a following singular verb. Do not
            // consume that verb's own arguments as a compound object.
            const competing = split + 1 < end && chart[split + 1][split + 2].has('VBZ')
              && chart[split][split + 1].has('NN') && pluralModifiers.has(keys[split - 1])
              || split === start + 1 && keys[start - 1] === 'that' && chart[start][split].has('VBZ')
                && chart[start - 2]?.[start - 1].has('NN');
            const ambiguous = hints[split + 1] === 'VBZ' && end === split + 2;
            const plural = !competing && arg?.label === 'NP' && nominalHeadTag(arg) === 'NNS'
              && (hints[split + 1] === 'NNS' || compounds[split + 1] || objectModifier[split + 1] || ambiguous)
              && objectFrame(keys[split]);
            const activity = arg?.label === 'VP' && leftmostTag(arg) === 'VBG' && selectsGerund(keys[split]);
            if (plural || activity) right = { ...right, cost: right.cost - (ambiguous ? 3.5 : 2.4) };
          }
          if (hasGenitive && keys[split] === "'s" && left.node.children[0]?.label === 'NP'
            && left.node.children.at(-1)?.label === 'PP'
            && /^(?:i|you|we|they)$/u.test(leftmostWord(left.node))) continue;
          // After a relative operator, a plural noun followed by an
          // ambiguous past form can supply the subject and finite verb.
          if (start && /^(?:which|who|whom|that)$/u.test(keys[start - 1]) && !embeddedQuestion[start - 1]
            && right.node.children[0]?.label === 'VBN' && isPluralSubject(left.node)) {
            const finite = finiteAfterRelative(chart, split, end);
            if (finite) right = { ...finite, cost: finite.cost - 1.2 };
          }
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
        if (rule.parent === 'NP' && rule.left === 'DT' && rule.right === 'NOM' && /^(?:this|that)$/u.test(keys[start])
          && nominalHeadTag(right.node) === 'NNS' && (right.node.children[0]?.label === 'QP'
            || end === split + 1 && chart[split][end].has('VBZ') && !singularMassNouns.has(keys[split]))) continue;
        // A naming predicate can assign a quoted title to an object.
        // Require a nominal reading of the entire quoted expression.
        if (rule.right === 'QUOTE' && rule.left === 'VP' && left.node.children.at(-1)?.label === 'NP'
          && rightSpan.has('NP') && [keys[start], ...fallbackLemmas(keys[start], 'verb')].some(lemma => namingVerbs.has(lemma))) {
          right = rightSpan.get('NP')!;
        }
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'SBAR'
          && right.node.children[0]?.label === 'NP' && right.node.children.some(isFiniteVerbPhrase)) {
          // A verb with a complete clausal complement cannot also
          // select a second unmarked finite clause. Keep a contact
          // relative with the noun inside the first complement.
          const last = left.node.children.at(-1);
          const clause = last?.label === 'SBAR' ? last.children.find(part => part.label === 'S') : last;
          if (independentPredicate(clause) || isThatDemonstrative(last)) continue;
        }
        // A contracted day predicate cannot be an inverted operator in front of the following nominal.
        if (hasGenitive && rule.parent === 'SQ' && rule.left === 'VBZ' && keys[start] === "'s" && deicticDays.has(keys[start - 1])) continue;
        if (rule.parent === 'SQ' && rule.left === 'SQ' && rule.right === 'NP') {
          // Inverted be licenses a subject and a nominal predicate.
          // A third nominal can start a contact relative.
          if (beWords.has(keys[start]) && left.node.children.filter(part => part.label === 'NP').length > 1) continue;
          // A relative operator following a lexical noun starts a modifier of the subject.
          const subject = left.node.children.at(-1);
          if (subject?.label === 'NP' && start && (chart[0][start].has('WHADVP') || chart[0][start].has('WHNP'))
            && beWords.has(keys[start]) && /^NN/u.test(nominalHeadTag(subject)) && leftmostTag(right.node) === 'PRP'
            && /^(?:i|we|you|he|she|they|it)$/u.test(keys[split]) && end < words.length && !isPunctuation(keys[end])) continue;
          if (subject?.label === 'NP' && /^(?:who|whom|whose|which|that)$/u.test(keys[split]) && /^NN/u.test(nominalHeadTag(subject))
            && (rightSpan.has('SBAR') || end === split + 1 && end < words.length && !isPunctuation(words[end]))) continue;
          // A wh-predicate leaves the following nominal inside the
          // relative. A polar question with be still needs a predicate.
          if (subject?.label === 'NP' && subject.children.at(-1)?.label === 'SBAR'
            && chart[split - terminalCount(subject)][end].get('NP')?.node.children.at(-1)?.label === 'SBAR') {
            if (start !== 0 || !beWords.has(keys[start]) || end < words.length && !isPunctuation(words[end])) continue;
            right = { ...right, cost: right.cost - 1.6 };
          }
        }
        if (rule.parent === 'SQ' && rule.right === 'NP' && /^VB[DPZ]$/u.test(rule.left)
          && start > 0 && beWords.has(keys[start]) && chart[0][start].has('WHADVP')
          && right.node.children[0]?.label === 'NP' && right.node.children.at(-1)?.label === 'SBAR'
          && timeNouns.has(leftmostWord(headWord(right.node.children[0])))) right = { ...right, cost: right.cost - 4 };
        // An indefinite pronoun can take a PP before the bare
        // matrix verb ("how much would something like that cost?").
        if (rule.parent === 'SQ' && rule.right === 'NP' && /^(?:VB[DPZ]|MD)$/u.test(rule.left)
          && indefinitePronoun.test(keys[split]) && right.node.children.at(-1)?.label === 'PP'
          && end < words.length && chart[end][end + 1].has('VB') && fallbackVerbReadings.has(keys[end])) {
          right = { ...right, cost: right.cost - 3 };
        }
        if (rule.parent === 'SQ' && rule.right === 'NP' && /^(?:VB[DPZ]|MD)$/u.test(rule.left)
          && (start === 0 || chart[0][start].has('WHNP')
            || chart[0][start].has('WHADVP') && beWords.has(keys[start]))) {
          const preference = invertedSubjectPreference(right.node, rule.weight);
          if (preference) right = { ...right, cost: right.cost - preference };
        }
        if (rule.parent === 'SQ' && beWords.has(leftmostWord(left.node))) {
          // A demonstrative can stand alone before a predicate.
          const last = left.node.children.at(-1);
          if (last?.label === 'NP' && last.children.length === 1 && leftmostTag(last) === 'DT'
            && left.node.children.indexOf(last) === (keys[start + 1] === "n't" ? 2 : 1)
            && /^(?:this|that|these|those)$/u.test(leftmostWord(last))
            && (rule.right === 'ADJP' && leftmostTag(right.node) === 'JJ' && !isAttestedParticiple(keys[split])
              || rule.right === 'NP' && right.node.children[0]?.children.at(-1)?.label === 'POS')) {
            right = { ...right, cost: right.cost - 2.5 };
          }
          const predicate = right.node.label === 'VP' ? right.node : right.node.label === 'SQ' ? verbPhraseOf(right.node) : undefined;
          if (predicate && (leftmostTag(predicate) === 'VB'
            || /^VB[PZ]$/u.test(leftmostTag(predicate)) && !isAttestedParticiple(leftmostWord(predicate))
              && rightSpan.has('ADJP'))) continue;
          if (rule.right === 'VP' && left.node.label === 'SQ') {
            const nominal = left.node.children.at(-1);
            if (nominal?.label === 'NP' && left.node.children.filter(child => child.label === 'NP').length > 1) {
              const prior = left.node.children.at(-2);
              const begin = split - terminalCount(nominal);
              const full = chart[begin][end].get('NP');
              if (full && finiteRelativeTail(full.node)) continue;
              if (prior?.label === 'NP' && start && (chart[0][start].has('WHADVP') || chart[0][start].has('WHNP'))) {
                const subject = chart[begin - terminalCount(prior)][end].get('NP');
                if (subject && finiteRelativeTail(subject.node)) continue;
              }
            }
          }
          // After WH + be, an adjective followed by an infinitive
          // supplies the predicate. A bare lower-case adjective is
          // weak evidence for an intervening inverted subject.
          if (start && split === start + 2 && predicate && infinitiveMarker(predicate) >= 0
            && chart[0][start].has('WHNP') && left.node.children[1]?.children[0]?.label === 'NN'
            && chart[start + 1][split].has('JJ') && chart[start + 1][end].has('ADJP')
            && !/^\p{Lu}/u.test(words[start + 1])) continue;
          // Weather it selects the progressive when the complete predicate has that reading.
          if (rule.right === 'ADJP' && weatherProgressiveQuestion(left.node, right.node, rightSpan.get('VP')?.node)) continue;
        }
        if (rule.parent === 'SQ' && rule.left === 'SQ' && rule.right === 'VP'
          && (start === 0 || chart[0][start].has('WHNP') || chart[0][start].has('WHADVP') || chart[0][start].has('WHPP'))) {
          const questionAdjunct = start && (chart[0][start].has('WHADVP') || chart[0][start].has('WHPP')
            || temporalWh(chart[0][start].get('WHNP')?.node));
          const preference = questionAdjunct && doWords.has(keys[start]) && right.node.children[0]?.label === 'VB'
            && left.node.children[1]?.label === 'NP' ? 2.4 : invertedRelativePreference(left.node, right.node);
          if (preference) right = { ...right, cost: right.cost - preference };
        }
        // The completed right span can prove an aside that was too long for the nominal's span.
        if (rule.parent === 'S' && rule.left === 'NP' && rule.right === 'VP' && words[split] === ','
          && commaDelimitedAdjunct(right.node.children[0]) && isFiniteVerbPhrase(right.node)) {
          left = nominalRelativeWithBareObject(chart, words, pos, start, split, true) ?? left;
        }
        if (rule.parent === 'PP' && /^(?:including|excluding|such as)$/u.test(keys[start])
          && /^(?:NP|VP)$/u.test(rule.right) && (isNominalList(right.node)
            || right.node.children.some(part => part.label === 'CC' || part.label === 'SBAR'))) {
          // Prefer a complete series over a single example whose next
          // conjunct would have to become a new predicate.
          right = { ...right, cost: right.cost - (right.node.children.some(part => part.label === ',') ? 2.4 : 1.4) };
        }
        if (rule.parent === 'PP' && rule.left === 'IN') {
          if (keys[start] === 'so that' || singleWord(left.node)?.toLowerCase() === 'that') continue;
          if (keys[start] === 'such as') {
            if (rule.right === 'S' && (pairs.get(split) !== end - 1 || right.node.children[0]?.label !== '``')) continue;
            // A bare action illustrating a task needs positive verbal
            // evidence. Do not turn a series of noun homographs into verbs.
            if (rule.right === 'VP' && leftmostTag(right.node) === 'VB'
              && (rightSpan.has('NP') || right.node.children.length === 1)) continue;
          }
          // In "before they left" the nominative starts a clause. Keep "before them"
          // and comparatives such as "than I" available as prepositional readings.
          if (rule.right === 'NP' && end === split + 1 && /^(?:before|after|since|until|till)$/u.test(keys[start])
            && /^(?:i|he|she|we|they)$/u.test(keys[split]) && leftmostTag(right.node) === 'PRP') continue;
        }
        if ((rule.left === 'CC' && leftmostWord(left.node) === 'so' || rule.right === 'CC' && leftmostWord(right.node) === 'so')
          && !['S', 'SBAR', 'ADJX'].includes(rule.parent)) continue;
        if ((rule.parent === 'SBAR' || rule.parent === 'SBARQ') && rule.left === 'WHNP' && rule.right === 'S'
          && !finiteClause(right.node) && right.node.children[0]?.label === 'NP' && right.node.children[1]?.label === 'ADVP') {
          // A relative subject plus a tensed verb can compete with a
          // fragment headed by its noun homograph ("who lives here").
          const predicate = rightSpan.get('VP');
          if (predicate && isFiniteVerbPhrase(predicate.node) && predicate.cost <= right.cost) {
            right = { cost: predicate.cost, node: { label: 'S', children: [predicate.node] } };
          }
        }
        if (rule.parent === 'SBAR' && ['IN', 'WHADVP', 'WHADJP'].includes(rule.left) && rule.right === 'S'
          && right.node.children.every(child => ['NP', '.', ',', ':'].includes(child.label))) continue;
        if (rule.parent === 'SBAR' && rule.rightHeadWords?.[0] === 'or'
          && !(/^not$/iu.test(words[split + 1] ?? '') && finiteClause(right.node))) continue;
        if (rule.parent === 'S' && rule.left === 'SBAR' && rule.right === 'VP'
          && left.node.children[0]?.label === 'IN' && /^been$/iu.test(words[split - 1])
          && /^(?:have|has|had)$/iu.test(words[split - 2] ?? '') && chart[split][split + 1].has('VBN')) continue;
        if (rule.parent === 'SBAR' && rule.left === 'IN' && rule.right === 'S' && leftmostWord(left.node) === 'as'
          && right.node.children.length === 1 && right.node.children[0].label === 'VP' && leftmostTag(right.node) === 'VB') continue;
        if (rule.right === 'WHADVP' && rule.parent === 'PP' && end < words.length && !isPunctuation(words[end])) continue;
        if (rule.left === 'WHADVP' && left.node.children.some(part => part.label === 'CC')
          && (rule.parent === 'SBARQ' || rule.parent === 'SBAR' && finiteClause(right.node))) {
          right = { ...right, cost: right.cost - 1.4 };
        }
        // A reduced embedded question can end with its WH phrase.
        // Require a selecting head and a right boundary, leaving a
        // following overt clause to the ordinary SBAR productions.
        if (rule.right === 'WHADVP' && /^(?:VP|NP|ADJP)$/u.test(rule.parent)) {
          if (end < words.length && !isPunctuation(words[end]) && !/^(?:and|but|or)$/u.test(keys[end])) continue;
          if (rule.left === 'ADJP' && left.node.children.at(-1)?.label === 'ADJP') continue;
          if (/^(?:and|or)$/u.test(keys[end]) && chart[end + 1]?.[end + 2]?.has('WRB')) continue;
          const governor = rule.left === 'VP' ? contentVerbWord(left.node) : keys[split - 1];
          if (rule.parent === 'VP' ? !selectsShortQuestion(governor)
            : rule.parent === 'ADJP' ? !/^(?:certain|sure|clear|uncertain|unsure|unclear|aware|unaware)$/u.test(governor)
              : !/^(?:ideas?|clues?|notions?|explanations?|questions?|reasons?)$/u.test(governor)) continue;
          // A genuine selecting head outranks an incidental dictionary
          // noun reading of a following question word.
          right = { ...right, cost: right.cost - 1.4 };
          if (rule.left === 'VP') {
            const prior = left.node.children.at(-1)!;
            if (prior.label === 'NP' ? !takesRecipientClause(governor)
              : !/^(?:ADVP|PRT)$/u.test(prior.label)) continue;
          }
        }
        // Reuse dictionary clause frames rather than allowing every verb to absorb a sentence.
        if (rule.parent === 'VP' && verbTags.some(tag => tag === rule.left) && rule.right === 'S') {
          const word = leftmostWord(left.node);
          // The unmarked content frame does not apply to the cutting sense.
          if (/^cut(?:s|ting)?$/u.test(word) || !selectsFiniteClause(word) || !finiteClause(right.node)) continue;
        }
        // Prefer an independently licensed gerund and its plural object
        // over treating the object as a third-person finite predicate.
        if (rule.parent === 'VP' && rule.rightStarts?.[0] === 'VBG' && /^VB/u.test(rule.left)
          && right.node.children[0]?.label === 'VBG' && right.node.children[1]?.label === 'NP'
          && nominalHeadTag(right.node.children[1]) === 'NNS' && chart[split + 1]?.[split + 2]?.has('VBZ')
          && terminalCount(right.node.children[1]) === 1
          && !compounds[split] && !objectModifier[split] && selectsGerund(keys[start]) && objectFrame(keys[split])) {
          right = { ...right, cost: right.cost - 1.8 };
        }
        if (rule.parent === 'VP' && rule.right === 'VP' && /^VB/u.test(rule.left)
          && haveWords.has(leftmostWord(left.node))) {
          const target = right.node.children[headIndex(right.node)];
          const word = target && leftmostWord(target);
          // Perfect have selects a participle, never a third-person
          // singular verb. A plural object may share that spelling.
          if (target?.label === 'VBZ' || target?.label === 'MD') continue;
          // Causative have needs an overt object before a bare verb.
          if (target?.label === 'VB' && word && !irregularParticiples.has(word) && !sameFormVerbs.has(word) && !participle.test(word)) continue;
        }
        if (rule.parent === 'VP' && rule.right === 'ADJP' && /^VB/u.test(rule.left)
          && /^(?:have|has|had|having)$/u.test(keys[start])
          && rightSpan.get('VP')?.node.children.some(part => part.label === 'VBN' && isAttestedParticiple(leftmostWord(part)))) continue;
        // With no complement or extraction site, a lexical adjective
        // can outrank a progressive whose verb requires an object.
        if (rule.parent === 'VP' && rule.right === 'ADJP' && beWords.has(keys[start]) && end === split + 1
          && (end === words.length || isPunctuation(keys[end])) && firstWh < 0 && keys[split].endsWith('ing')
          && fallbackHeadword(keys[split], 'adjective') && needsVerbComplement(keys[split])) {
          right = { ...right, cost: 0.05 };
        }
        // Do not close a relative on an auxiliary and its adverb when
        // the following participle still belongs to that auxiliary.
        if (rule.parent === 'VP' && rule.right === 'ADVP' && /^VB/u.test(rule.left) && end < words.length
          && (haveWords.has(keys[start]) && isAttestedParticiple(keys[end])
            || beWords.has(keys[start]) && (chart[end][end + 1].has('VBN') || chart[end][end + 1].has('VBG')))) continue;
        if (rule.parent === 'VP' && rule.right === 'ADJP' && /^VB/u.test(rule.left) && end === split + 1
          && /^(?:left|right)$/u.test(keys[split]) && rightSpan.has('ADVP') && describesMotion(keys[start])) continue;
        if (quotationSpans.length && rule.parent === 'VP' && rule.right === 'ADJP' && haveWords.has(leftmostWord(left.node))) {
          const report = reportingPredicate(rightSpan.get('VP')?.node)?.verb;
          if (report?.label === 'VBN' && leftmostWord(report) === rightmostWord(right.node)) continue;
        }
        if (rule.parent === 'ADJP' && rule.leftHas?.includes('CC') && (left.node.children[0]?.label === 'CC' || left.node.children.at(-1)?.label === 'CC')) continue;
        if (rule.parent === 'NP' && rule.rightHeadWords?.includes('of') && !right.node.children.some(child => child.label === 'NP')) continue;
        if (rule.parent === 'NP' && rule.right === 'PRN' && nominalAside(right.node.children[1])
          && /^NN/u.test(nominalHeadTag(left.node))) {
          // A parallel aside on each conjunct or a singular subject
          // relative after "and" favours the nearest conjunct. A shared
          // plural relative still modifies the coordination.
          const [prior, cc, last] = left.node.children.slice(-3);
          const aside = right.node.children[1];
          const earlier = prior?.children.at(-1);
          const parallel = earlier?.label === 'PRN' && earlier.children[1]?.label === aside.label && nominalAside(earlier.children[1]);
          const predicate = aside.label === 'SBAR' && aside.children[1]?.children[0];
          const local = predicate && predicate.label === 'VP' && last?.label === 'NP' && !isPluralSubject(last)
            && (leftmostTag(predicate) === 'VBZ' || leftmostWord(predicate) === 'was');
          const shared = predicate && predicate.label === 'VP' && last?.label === 'NP' && !isPluralSubject(last)
            && /^(?:are|were|have|do)$/u.test(leftmostWord(predicate));
          const joint = cc?.label === 'CC' && leftmostWord(cc) === 'and';
          if (joint && shared) right = { ...right, cost: right.cost - 3.5 };
          else if (cc?.label !== 'CC' || !parallel && !(joint && local)) right = { ...right, cost: right.cost - 1.8 };
        }
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'PP'
          && /^(?:including|excluding|such as)$/u.test(keys[split]) && !/^(?:PRP|EX)$/u.test(leftmostTag(left.node))) {
          right = { ...right, cost: right.cost - 1.8 };
        }
        if (rule.parent === 'NP' && rule.left === 'PDT' && rule.right === 'NP'
          && right.node.children[0]?.label === 'NP' && right.node.children.at(-1)?.label === 'SBAR') continue;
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
        if (rule.parent === 'ADJP' && rule.right === 'VP' && rule.leftHas?.includes('RB') && rightmostWord(left.node) !== 'enough') continue;
        // A bare amount after a complete VP can express extent or
        // frequency. Keep a genuine object with a transitive verb.
        // A post-object adverb may have an adjectival reading in the
        // dictionary. Prefer the adjunct at a predicate boundary, except
        // after a verb that licenses a secondary predicate.
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'ADVP' && end === split + 1
          && rightSpan.has('ADJP') && !rightSpan.has('VP') && !rightSpan.has('PRT') && !rightSpan.has('IN')
          && left.node.children.at(-1)?.label === 'NP' && (activityClause[start] || /^VB/u.test(hints[start] ?? ''))
          && (end === words.length || isPunctuation(keys[end]) || activityClause[start] && chart[end][end + 1].has('VBZ'))) {
          const verb = contentVerbWord(left.node);
          if (objectFrame(verb) && !takesParticle(verb, keys[split])
            && ![verb, ...fallbackLemmas(verb, 'verb')].some(lemma => adjectiveObjectVerbs.has(lemma))) {
            right = { ...right, cost: 0.1 };
          }
        }
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'ADVP' && adverbialAmount(right.node) && keys[end] !== 'of') {
          const vp = contentVerbPhrase(left.node);
          const verb = contentVerbWord(vp);
          const complete = vp.children.some(child => /^(?:NP|PP|S|SBAR|ADJP)$/u.test(child.label));
          if (complete || !objectFrame(verb) && !auxiliaryWords.test(verb) && !selectsInfinitive(verb)
            || describesMotion(verb) || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => activityVerbs.has(lemma))) {
            right = { ...right, cost: 0.6 };
          }
        }
        // A dimension selects its unit and the amount must be overt.
        // This cannot turn arbitrary postnominal adjectives into predicates.
        if (rule.parent === 'ADJP' && rule.left === 'NP' && (rule.right === 'JJ' || rule.right === 'JJR')
          && !(adverbialAmount(left.node)
            && keys[split] !== 'bit' && (rule.right === 'JJR' || keys[split - 1] !== 'lot'
              && (!chart[split][split + 1].has('NN') || fallbackAdjectives.has(keys[split]) || isAttestedParticiple(keys[split]))))
          && (!degreeMeasure(keys[split - 1], keys[split]) || /^(?:earlier|later)$/u.test(keys[split]) || !left.node.children.some(part => /^(?:QP|CD)$/u.test(part.label)
            || part.label === 'DT' && /^(?:a|an)$/u.test(leftmostWord(part))))) continue;
        if (rule.parent === 'ADJP' && rule.right === 'INF' && rightmostWord(left.node) !== 'enough'
          && !selectsAdjectivalForClause(auxiliaryKey(headWord(left.node).label))) continue;
        if (rule.parent === 'QP' && rule.right === 'QP' && (right.node.children[0]?.label === 'CD'
          || right.node.children[0]?.label === 'DT' && right.node.children[1]?.label === 'CD')
          && (rule.left === 'IN' || rule.left === 'RB') && approximators.includes(keys[start])) {
          const modifier = keys[start];
          // A comparative preceding a cardinal restricts the quantity.
          // For ambiguous prepositions, keep verb-selected PPs, paths
          // and clock readings competitive.
          const governor = keys[start - 1] ?? '';
          const quantitative = /^(?:(?:more|less|fewer) than|at (?:least|most)|up to)$/u.test(modifier);
          const verbal = /^(?:VB|VBD|VBP|VBZ|VBG|VBN)$/u.test(hints[start - 1] ?? '');
          const argument = verbal && objectFrame(governor) && !describesMotion(governor)
            && !selectsPrepositionalVerb(governor, modifier)
            && ![governor, ...fallbackLemmas(governor, 'verb')].some(word => /^(?:argue|arrive|ask|care|complain|debate|dream|hear|know|learn|look|read|say|tell|think|worry|write)$/u.test(word));
          if (quantitative || argument || hints[start - 1] === 'IN' || !start && !clockPrepositions.includes(modifier)) {
            right = { ...right, cost: right.cost - (quantitative ? 2.7 : 2.1) };
          }
        }
        if (rule.parent === 'QP' && rule.left === 'NP' && rightmostWord(left.node) !== 'times') continue;
        if (rule.parent === 'S' && rule.left === 'PP' && rule.right === 'S'
          && /^(?:more|less|fewer)$/iu.test(words[split]) && rightmostWord(left.node) === 'times') continue;
        // A selected object infinitive is part of the VP, including in a bare coordinated VP.
        if (rule.parent === 'S' && rule.left === 'VB' && rule.right === 'SBAR'
          && objectInfinitive(leftmostWord(left.node), right.node)) continue;
        if (rule.parent === 'NOM' && rule.left === 'NN' && compounds[start] && end === start + 2) {
          right = { ...right, cost: right.cost - 1.8 };
        }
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
        // An infinitive attached to the first object cannot leave
        // its own patient outside as a second object of the matrix verb.
        if (rule.needsObject && left.node.children.at(-1)?.children.some(part => part.label === 'VP' && infinitiveMarker(part) >= 0)) continue;
        // Prefer a finite contact relative to a second object built out
        // of its subject and a past verb read as an adjective.
        if (rule.needsObject && right.node.children[0]?.label === 'NP' && right.node.children[1]?.label === 'ADJP') {
          const relative = rightSpan.get('SBAR')?.node;
          const [subject, clause] = relative?.children ?? [];
          const antecedent = left.node.children.at(-1);
          if (subject?.label === 'NP' && clause && isFiniteVerbPhrase(clause) && antecedent?.label === 'NP'
            && !takesDoubleObject(leftmostWord(left.node)) && nominalObjectGap(antecedent, clause)) continue;
        }
        // Complementizer clauses only form around words that actually introduce a clause.
        if (rule.leftWords && !rule.leftWords.includes(leftmostWord(left.node))) continue;
        if (rule.parent === 'VP' && rule.right === 'NP' && /^VB/u.test(rule.left)
          && compounds[split] && nominalHeadTag(right.node) === 'NNS') right = { ...right, cost: right.cost - 1.3 };
        // An attested object/place can compete with a perception complement.
        // Keep the noun phrase intact. A second reading can expose the event.
        if (rule.parent === 'NOM' && rule.left === 'NN' && end === split + 1 && start >= 2
          && hints[start - 1] === 'DT' && takesBareObject(keys[start - 2])
          && perceptionCompounds.has(keys[start] + '_' + keys[split]) && nominalHeadTag(right.node) === 'NN') {
          right = { ...right, cost: right.cost - 3.4 };
        }
        if (rule.parent === 'VP' && rule.right === 'NP' && /^VB/u.test(rule.left) && objectModifier[split]
          && end === split + 2 && leftmostTag(right.node) === 'JJ' && /^NNS?$/u.test(nominalHeadTag(right.node))) {
          right = { ...right, cost: Math.min(1.1, right.cost) };
        }
        // A mass noun can also be a bare or plural verb. When a verb
        // with no intransitive frame precedes it and a finite predicate
        // follows, keep the nominal as its object ("needed support").
        if (rule.parent === 'VP' && rule.right === 'NP' && /^VB/u.test(rule.left)
          && end === split + 1 && end < words.length && rightSpan.has('VB') && nominalHeadTag(right.node) === 'NN'
          && (chart[end][end + 1].has('VBD') || chart[end][end + 1].has('MD'))
          && needsVerbComplement(keys[start]) && !selectsFiniteClause(keys[start])) right = { ...right, cost: right.cost - 2 };
        // A bare VP cannot begin with a modal or an exclusively
        // tensed form. Keep homographs with a participle or base
        // reading available to causatives and perception verbs.
        if (rule.leftWords === bareComplementVerbs) {
          const tag = right.node.children[0]?.label;
          // Perception and causative verbs normally require an object
          // before a bare predicate. Preserve help, let, and genuine
          // extractions. A lone mass noun can be the entire complement.
          if (tag === 'VB' && rightSpan.has('NP') && end === split + 1 && firstWh < 0
            && !/^(?:help|helps|helped|let|lets|let's|lets us|have|has|had)$/u.test(keys[start])
            && (end === words.length || isPunctuation(keys[end]))) right = { ...right, cost: right.cost + 2.4 };
          if (tag === 'MD' || tag === 'VBZ' || tag === 'VBD'
            && !chart[split][split + 1].has('VB') && !chart[split][split + 1].has('VBN')) continue;
          if (tag === 'VBD' && sameFormVerbs.has(keys[split]) && chart[split][split + 1].has('VB')) {
            right = { ...right, node: { label: 'VP', children: [{ ...right.node.children[0], label: 'VB' }, ...right.node.children.slice(1)] } };
          }
        }
        if (rule.left === 'VBG' && rule.right === 'VP' && keys[start] === 'having' && !markedInfinitive(right.node)) {
          const head = right.node.children.find(part => /^VB/u.test(part.label));
          if (!head || head.label !== 'VBN' && !isAttestedParticiple(leftmostWord(head))) continue;
        }
        if (rule === reducedAdjunct && right.node.children[0]?.label === 'VBD') {
          // A finite past and its participle often share their spelling.
          // Reuse the attested participle without altering the finite VP.
          const participle = chart[split][split + 1].get('VBN');
          if (!participle || right.node.children.some(part => part.label === 'NP')) continue;
          right = { cost: right.cost, node: { label: 'VP', children: [participle.node, ...right.node.children.slice(1)] } };
        }
        if (rule.rightWords && !rule.rightWords.includes(rightmostWord(right.node))) continue;
        if (rule === postposedLimit
          && (!(leftmostTag(left.node) === 'CD' || left.node.children[0]?.label === 'QP'
            || /^(?:hundreds|thousands|millions|billions)$/u.test(keys[split - 1]))
            || keys[end] && !isPunctuation(keys[end]) && !/^(?:CC|MD|VBD|VBZ|VBP)$/u.test(hints[end] ?? ''))) continue;
        if (rule.parent === 'TMP' && (rule.left === 'CD' || rule.left === 'QP') && end < words.length
          && !isPunctuation(words[end]) && !timeModifiers.has(keys[end]) && !/^(?:in|on|before|after|since|during|today|yesterday|already)$/u.test(keys[end])) continue;
        if (rule === elapsedComparison && !elapsedMeasure(left.node)) continue;
        if ((rule === rateExpression || rule === focusedNominal) && keys[start] === 'twice') {
          const multiplier = /^(?:the|my|your|his|her|its|our|their|this|that)$/u.test(keys[split]) && !elapsedMeasure(right.node);
          if (multiplier !== (rule === focusedNominal)) continue;
        }
        if (rule === rateExpression && keys[start] === 'once' && beWords.has(keys[start - 1]) && !elapsedMeasure(right.node)) continue;
        if (rule === rateExpression && /^(?:once|twice)$/u.test(keys[start])
          && /^(?:a|an|each|every)$/u.test(keys[split]) && elapsedMeasure(right.node)) right = { ...right, cost: right.cost - 1.5 };
        if (rule === focusedNominal && /^(?:almost|nearly)$/u.test(keys[start])
          && (!/^(?:an?|every|all|each|no)$/u.test(keys[split]) || !elapsedMeasure(right.node))) continue;
        if (rule === focusedNominal && (left.node.children.length !== 1 || left.node.children[0].label !== 'RB'
          || right.node.children[0]?.label === 'ADVP' || isPunctuation(rightmostWord(right.node)))) continue;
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
        if (rule.parent === 'ADJP' && rule.rightHeadWords?.[0] === 'that'
          && !selectsContentClause(left.node, right.node)) continue;
        if (hasThan && rule.parent === 'ADJP' && rule.left === 'ADJP' && rule.right === 'SBAR' && rule.rightHeadWords?.[0] === 'than') {
          let adjective = left.node;
          while (adjective.label === 'ADJP' && adjective.children.length) adjective = adjective.children[headIndex(adjective)];
          if (adjective.label !== 'JJR') continue;
        }
        if (rule.leftStarts && !rule.leftStarts.includes(leftmostTag(left.node))) continue;
        if (rule.leftNoStart && rule.leftNoStart.includes(leftmostTag(left.node))) continue;
        // A determiner can hide the initial NP of a contact relative.
        // Avoid reading it as an introductory adjunct before a second
        // subject. Preserve the candidate for fragments and restarts.
        if (rule.leftNoStart && left.node.children[0]?.label === 'NP'
          && right.node.children[0]?.label === 'NP' && right.node.children.some(isFiniteVerbPhrase)) {
          left = { ...left, cost: left.cost + 1.5 };
        }
        if (rule.parent === 'S' && rule.left === 'NP' && rule.right === 'ADVP' && split === start + 1
          && start === 0 && leftSpan.has('VB') && rightSpan.has('PRT') && words[end] === ','
          && /^(?:or|and|but)$/u.test(keys[end + 1])) continue;
        if (rule.leftHas && !left.node.children.some(child => rule.leftHas!.includes(child.label))) continue;
        // A subject-auxiliary clause that already has a predicate takes no second one.
        if (rule.leftLacks && left.node.children.some(child => rule.leftLacks!.includes(child.label))) continue;
        if (rule === adjectiveObjectComplement) {
          const object = left.node.children.find(child => child.label === 'NP');
          if (!object) continue;
          // A second object or predicate closes the first object's slot.
          // A pronominal recipient cannot license a predicate across a theme.
          if (left.node.children.slice(left.node.children.indexOf(object) + 1)
            .some(part => ['NP', 'VP', 'INF', 'S', 'SBAR'].includes(part.label))) continue;
          // A pronoun does not license an adjective across a temporal
          // boundary if that adjective completes a finite clause there.
          const tail = left.node.children.at(-1);
          if (tail?.label === 'PP' && temporalMarkers.has(leftmostWord(tail))
            && chart[split - terminalCount(tail)][end].get('SBAR')?.node.children.some(finiteClause)) continue;
          if (!(object.children.length === 1 && object.children[0].label === 'PRP')) {
            const verb = contentVerbWord(left.node);
            if (object !== left.node.children.at(-1) || indefinitePronoun.test(headWord(object).label)
              || ![verb, ...fallbackLemmas(verb, 'verb')].some(lemma => adjectiveObjectVerbs.has(lemma))) continue;
            // A plural object followed by a predicative adjective is
            // stronger than a compound noun ending in its homograph.
            if (nominalHeadTag(object) === 'NNS' && end === split + 1 && rightSpan.has('NN')
              && hints[split] === 'JJ') right = { ...right, cost: right.cost - 1.8 };
          }
        }
        // A wh-determiner takes a nominal, never a separate subject or a second determiner.
        // Keep an overt count noun inside the quantity question.
        // An adverbial "how often" has no such noun.
        if (rule.parent === 'WHNP' && rule.left === 'WRB' && keys[start] === 'how'
          && /^(?:many|much|few|little)$/u.test(keys[split]) && end >= split + 2
          && /^NN/u.test(nominalHeadTag(right.node))) right = { ...right, cost: right.cost - 1.6 };
        if (rule.parent === 'WHNP' && ['WDT', 'WP$'].includes(rule.left) && rule.right === 'NP') {
          if (right.node.children.length === 1 && right.node.children[0].label === 'PRP') continue;
          if (['DT', 'PDT', 'PRP$'].includes(leftmostTag(right.node))
            && !(keys[start] === 'what' && /^(?:a|an)$/u.test(keys[split]))) continue;
        }
        // A nominative pronoun is a subject, so it can never be the object of a transitive verb.
        let nominativePenalty = 0;
        if (rule.rightNotNominative) {
          const word = singleWord(right.node.children.length === 1 && right.node.children[0].label === 'PRP' ? right.node.children[0] : undefined);
          if (word !== undefined && ['i', 'he', 'she', 'we', 'they'].includes(word.toLocaleLowerCase('en'))) {
            if (!rule.needsObject) continue;
            // Keep a noisy-input fallback while preferring a new clause with this subject.
            nominativePenalty = end < words.length && chart[end][end + 1].has('VP') ? 5 : 2;
          }
        }
        // A relative clause ends at its verb phrase; a following ", main clause" is not part of it.
        if (rule.rightNoFronted && isFrontedClause(right.node)) continue;
        if (rule === temporalObject) {
          // A time phrase inside a PP is a regular nominal object.
          // Do not promote an adjunct across a potential extraction site.
          // Even a relative without an overt operator can end in verb + P.
          if (start && chart[start - 1][start].has('VP') && (firstWh >= 0 && firstWh < start
            || !chart[start - 1][start].has('NOM') || selectsPrepositionalVerb(keys[start - 1], keys[start]))) continue;
          right = { ...right, node: { ...right.node, label: 'NP' } };
        }
        if (rule.parent === 'SBAR' && rule.left === 'WHNP' && rule.right === 'VP') {
          const single = left.node.children.length === 1;
          const subject = embeddedQuestion[start] && (single ? /^(?:who|what|which)$/u.test(keys[start])
            : (/^NN/u.test(nominalHeadTag(left.node)) || left.node.children[1].label === 'PP' && keys[start + 1] === 'of')
              && (keys[start] !== 'what' || hasComplement(right.node)));
          // Lexical do takes an object. An embedded relative with no
          // other verb is not an inverted question with two subjects.
          const lexicalDo = single && /^(?:who|that|which)$/u.test(keys[start])
            && /^(?:did|does|do)$/u.test(keys[split]) && right.node.children[1]?.label === 'NP';
          const predicate = subject ? finiteAfterRelative(chart, split, end) : right;
          if (predicate && isFiniteVerbPhrase(predicate.node) && (subject || lexicalDo
            || ranked && single && /^(?:who|which|that)$/u.test(leftmostWord(left.node)))) {
            put(start, end, 'SBAR', { cost: left.cost + predicate.cost + rule.weight, node: {
              label: 'SBAR', children: [left.node, { label: 'S', children: [predicate.node] }],
            } });
          }
        }
        if (rule === nominalWhClause && embeddedQuestion[start] && right.node.children[0]?.label === 'NP'
          && right.node.children[1]?.label === 'VP' && (keys[start] !== 'which' || split > start + 1)
          && (extractionSite(right.node.children[1], true, left.node) || strandedModifier(contentVerbPhrase(right.node.children[1]).children))) {
          // A second overt subject and an unsaturated predicate license
          // object extraction even when the verb also has a noun reading.
          right = { ...right, cost: right.cost - 1.6 };
        }
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'VP' && rule.rightStarts?.includes('VBN')
          && right.node.children[0]?.label === 'VBD') {
          right = reducedPassive(chart, keys, hints, start, split, end, left.node, right) ?? right;
        }
        if (rule === causativeParticiple) {
          const verb = left.node.children[headIndex(left.node)];
          if (left.node.children.at(-1)?.label !== 'NP' || !verb || !/^VB/u.test(verb.label)
            || left.node.children.at(-1)!.children.some(part => part.label === 'VP' && infinitiveMarker(part) >= 0)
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
        // A modal or do requires the base form, even with a negator
        // and pre-verbal adverbs. Avoid reinterpreting a plural object
        // as the tensed predicate when a bare reading is available.
        if (rule === preverbalAdverb && start && split > start + 1 && leftmostTag(right.node) === 'VBZ') {
          const operator = auxiliaryKey(keys[start - 1], keys[start] === "n't");
          if ((modalWords.has(operator) || doWords.has(operator) || operator === 'to')
            && chart[start + 1][end].get('VP')?.node.children[0]?.label === 'VB') right = { ...right, cost: right.cost + 2.5 };
        }
        if (rule === bareObjectComplement) {
          const governor = left.node.children[headIndex(left.node)];
          if (left.node.children.at(-1)?.label !== 'NP' || !governor || !/^VB/u.test(governor.label)
            || !takesBareObject(leftmostWord(governor))) continue;
          const permissive = permissiveForms.has(leftmostWord(governor));
          const extracted = firstWh >= 0 && firstWh < start && /^(?:what|which|whose|whom?)$/u.test(keys[firstWh]);
          // Preserve an existing small clause and allow low coordination
          // of bare verbs before rewarding a competing VP split.
          const object = left.node.children.at(-1)!;
          const [initial, coordinator, final] = right.node.children;
          const coordinated = initial?.label === 'VP' && coordinator?.label === 'CC'
            && final?.label === 'VP' && right.node.children.length === 3;
          const smallClause = permissive && !coordinated && leftmostTag(object) === 'PRP'
            && chart[start + 1][end].has('SBAR') && initial?.label === 'VB'
            && (chart[split][split + 1].get('NN')?.cost ?? Infinity) > right.cost + 1;
          const governorWord = leftmostWord(governor);
          const activity = !smallClause && (coordinated
            ? bareActivityAfterObject(object, initial, governorWord, !fallbackHeadword(leftmostWord(final), 'noun'))
              && bareActivityAfterObject(object, final, governorWord, !fallbackHeadword(leftmostWord(initial), 'noun'))
            : bareActivityAfterObject(object, right.node, governorWord));
          if (!permissive && !extracted && !activity) continue;
          const first = right.node.children[0];
          const word = first && leftmostWord(first);
          // Recover bare have/do and same-form verbs from an otherwise tensed chart analysis.
          if (coordinated && activity) {
            const bare = (vp: RawNode) => ({ ...vp, children: [{ ...vp.children[0], label: 'VB' }, ...vp.children.slice(1)] });
            right = { ...right, node: { label: 'VP', children: [bare(initial), coordinator, bare(final)] } };
          } else if (word && (first.label === 'VBP' && (activity || word === 'have' || word === 'do')
            || first.label === 'VBD' && sameFormVerbs.has(word))) {
            right = { ...right, node: { label: 'VP', children: [{ ...first, label: 'VB' }, ...right.node.children.slice(1)] } };
          } else if (first?.label !== 'VB' || right.node.children.length < 2 && !extracted && !activity) continue;
          if (extracted && attestedLexicalVerb(word)) right = { ...right, cost: right.cost - 1.6 };
          else if (activity) right = { ...right, cost: right.cost - (coordinated ? 3.2 : 2.5) };
        }
        if (rule.rightStarts) {
          const overt = right.node.children[0]?.label === '.' && /^\.{3,}$/u.test(keys[split])
            ? right.node.children.find(part => !isPunctuation(part.label)) : undefined;
          const tag = leftmostTag(overt ?? right.node);
          // A preverbal negator or adverb can precede the infinitive
          // marker without changing the selector or its controller.
          const focusedObject = rule.needsObject && right.node.children[0]?.label === 'ADVP'
            && focusedNominal.leftWords?.includes(leftmostWord(right.node)) && right.node.children[1]?.label === 'NP';
          const quantified = rule.needsObject && right.node.children[0]?.label === 'QP' && takesDoubleObject(contentVerbWord(left.node));
          // A delimited interruption may come between a complementizer
          // and the subject. Only license it before a finite clause.
          const aside = rule === markedFiniteClause && right.node.children[0];
          const interruptedClause = aside && (aside.label === 'PRN' && aside.children.length === 3
            && independentPredicate({ ...right.node, children: right.node.children.slice(1) })
            || (tag === 'IN' || tag === 'WRB') && /^(?:that|whether)$/u.test(keys[start]) && aside.label === 'ADJX'
              && aside.children[0]?.label === 'SBAR' && independentPredicate(clauseAfterFrontedAdjunct(right.node)));
          if (interruptedClause && aside.label === 'PRN' && /^(?:that|whether)$/u.test(keys[start])) right = { ...right, cost: right.cost - 1.2 };
          // A plural subject can start with a comparative or a
          // superlative. Singular "that" cannot determine that NP.
          const modifiedSubject = rule === markedFiniteClause && (tag === 'JJS' || tag === 'JJR')
            && right.node.children[0]?.label === 'NP' && nominalHeadTag(right.node.children[0]) === 'NNS'
            && independentPredicate(right.node);
          if (modifiedSubject) right = { ...right, cost: right.cost - 1.2 };
          if (!interruptedClause && !modifiedSubject && !focusedObject && !quantified && !rule.rightStarts.includes(tag) && !(tag === 'RB' && rule.rightStarts.includes('TO')
            && right.node.label === 'VP' && infinitiveMarker(right.node) > 0)) continue;
          // An adverb before the finite verb can also follow a relative subject gap.
          if (rule === markedFiniteClause && tag === 'RB' && !independentPredicate(clauseAfterFrontedAdjunct(right.node))) continue;
        }
        if (rule.parent === 'VP' && rule.left === 'VBG' && rule.right === 'VP' && keys[start] === 'going'
          && infinitiveMarker(right.node) >= 0 && (firstWh >= 0 && firstWh < start && /^(?:what|which|whose|whom)$/u.test(keys[firstWh])
            && leftmostTag(right.node) === 'TO'
            && !(hints[end] === 'IN' && (!keys[end + 1] || isPunctuation(keys[end + 1])))
            // A complete PP can modify the infinitive without filling
            // its object. A stranded preposition has its own open slot.
            && !right.node.children.some(child => child.label === 'VP' && child.children.some(item =>
              item.label === 'NP' || item.label === 'PP' && item.children.length === 1))
            || nominalDeterminer.test(keys[split + 2]) || /^(?:me|her|him|it|them|us|you)$/u.test(keys[split + 2]))) {
          right = { ...right, cost: right.cost - (bareDestination.has(keys[split + 1]) ? 4.4 : 1.5) };
        }
        if (rule === predicativeNominal) {
          // A medial adverb can intervene between be and its nominal
          // predicate. A location can itself end a complete clause.
          const [verb, adverb] = left.node.children;
          if (!beWords.has(keys[start]) || !/^VB/u.test(verb.label) || !adverb || left.node.children.length !== 2
            || !/^(?:DT|PRP\$?|NNPS?|NNS?|WP|WDT)$/u.test(leftmostTag(right.node))
            || /^(?:as|too|so|very|almost|more|less|most|least|over|under|quite|only|just)$/u.test(keys[split - 1])
            || /^NN/u.test(leftmostTag(right.node)) && (chart[split][split + 1].has('JJ') || chart[split][split + 1].has('VBG')
              || chart[split][split + 1].has('VBN') || chart[split][split + 1].has('RB'))
            || adverb.label !== 'ADVP' || !/^RB/u.test(leftmostTag(adverb)) || adverb.children.some(part => part.label === 'NP')
            || /^(?:there|here|away|home|outside|inside|abroad|back|out|in|up|down|gone)$/u.test(leftmostWord(adverb))) continue;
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
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'NP' && rule.leftStarts?.includes('VBN')) {
          if (left.node.children[contentHeadIndex(left.node)]?.label === 'VP') continue;
          // Prefer the entire object over a stray adjective followed by
          // a second complement. A heavy object with its own determiner
          // can still follow a genuine predicate adjective.
          const modifier = left.node.children.at(-1);
          if (modifier && /^(?:ADJP|ADVP)$/u.test(modifier.label) && /^NN/u.test(leftmostTag(right.node))) {
            const nominal = chart[split - terminalCount(modifier)][end].get('NP');
            if (nominal && /^JJ/u.test(leftmostTag(nominal.node))) continue;
          }
        }
        if (rule.parent === 'SBAR' && rule.left === 'WHPP' && rule.right === 'S'
          && right.node.children[0]?.label === 'ADJX'
          && right.node.children[1]?.children[0]?.label === 'CC') continue;
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.rightStarts?.[0] === 'TO') {
          // Preserve the overt subject in "for NP to ..." unless
          // "for" itself belongs to a prepositional verb.
          if (keys[start - 1] === 'for' && !selectsPrepositionalVerb(keys[start - 2] ?? '', 'for')
            && !licensesNominalInfinitive(left.node, right.node)) continue;
          const preference = nominalInfinitivePreference(left.node, right.node, keys[start - 1] ?? '',
            words[end] && !isPunctuation(words[end]) ? hints[end] : undefined);
          if (preference === undefined) continue;
          if (preference) right = { ...right, cost: right.cost - preference };
        }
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
        // A genitive inside the object or a PP can still select a
        // nominal gerund. Don't strand the possessor before a new VP.
        // A contracted auxiliary, or a gerund taking its own direct
        // object, keeps its verbal reading.
        if (hasGenitive && keys[split - 1] === "'s" && rule.right === 'VP'
          && right.node.children[0]?.label === 'VBG' && rightmostPreterminal(left.node).label === 'POS'
          && (chart[split][split + 1].has('NN') && right.node.children.slice(1).every(child => child.label === 'PP')
            || rule.left === 'VP' && selectsFiniteClause(contentVerbWord(left.node)))) participialPreference = 2.5;
        if (rule.parent === 'VP' && rule.left === 'VP' && rule.right === 'VP' && rule.rightStarts?.[0] === 'VBG') {
          const head = auxiliaryKey(headWord(left.node).label);
          const complement = left.node.children.at(-1);
          if (complement?.label === 'NP' && /^(?:spend|spends|spent|spending)$/u.test(head)
            && isDurationNoun(auxiliaryKey(headWord(complement).label))) participialPreference = -2;
          // Prefer a local reduced relative when the object supplies
          // the participle's subject, including inside a selected PP.
          const object = complement?.label === 'NP' ? complement
            : complement?.label === 'PP' && (selectsPrepositionalVerb(head, leftmostWord(complement))
              || /^(?:at|to|of|about)$/u.test(leftmostWord(complement))) ? complement.children[1] : undefined;
          if (object?.label === 'NP' && /^NN/u.test(nominalHeadTag(object)) && !selectsObjectActivity(head)
            && keys[split] !== 'using' && !participialPreposition.test(keys[split])
            && !calendarModifier(object) && !isDurationNoun(auxiliaryKey(headWord(object).label))
            && ![head, ...fallbackLemmas(head, 'verb')].some(lemma => /^(?:distribute|spend)$/u.test(lemma))
            && !object.children.some(part => ['SBAR', 'VP', 'PRN', 'POS'].includes(part.label))
            && !describesMotion(head) && (/^(?:NP|PP|ADVP|CC)$/u.test(right.node.children[1]?.label ?? '') || hints[split + 1] === 'IN')) participialPreference = 1.2;
          if (complement?.label === 'NP' && selectsObjectActivity(head)
            && (nominalHeadTag(complement) === 'NNS' || leftmostWord(complement) === 'her'
              && nominalHeadTag(complement) === 'PRP' && (firstWh >= 0 && firstWh < start || /^(?:MD|VB[DPZ])$/u.test(hints[end] ?? '')))
            && !complement.children.some(part => ['SBAR', 'VP', 'PRN', 'POS'].includes(part.label))) participialPreference = -1.8;
          if (complement?.label === 'PP' && selectsPrepositionalVerb(head, leftmostWord(complement))) {
            const nominal = complement.children[1], tail = nominal?.children.at(-1);
            // A participle can modify the noun inside "the percentage of apartments entering ...".
            if (nominal?.label === 'NP' && tail?.label === 'PP' && leftmostWord(tail) === 'of') participialPreference = 2.5;
          }
        }
        if (rule.parent === 'NP' && rule.left === 'NP' && rule.right === 'VP' && leftmostTag(right.node) === 'VBG') {
          const tail = left.node.children.at(-1);
          // A plural noun preceding a transitive participle with its
          // own object is unlikely to form a three-noun compound.
          if ((tail?.label === 'NNS' || tail?.label === 'NOM') && nominalHeadTag(left.node) === 'NNS'
            && (!beWords.has(keys[start - 1]) || keys[start - 2] === 'there') && chart[split][split + 1].has('NN')
            && !calendarModifier(left.node) && !isDurationNoun(keys[split - 1])
            && (!chart[split - 1][split].has('VBZ') || !/^(?:a|an|this|that)$/u.test(keys[start])
              && (hints[split - 1] === 'NNS' || /^(?:DT|PRP\$|CD)$/u.test(hints[start] ?? '')))
            && keys[split] !== 'using' && !participialPreposition.test(keys[split])) {
            if (right.node.children[1]?.label === 'NP' && objectFrame(keys[split])) participialPreference = -2;
            if (right.node.children[1]?.label === 'PP') participialPreference = -1.4;
          }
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
        let relativePenalty = rule.parent === 'INF' && rule.left === 'NP' && start > 0
          && completedController(keys[start - 1], left.node) ? -1.6 : 0;
        if (rule.parent === 'VP' && rule.left === 'VP') {
          if (rule.right === 'SBAR') relativePenalty = relativeAttachmentPenalty(left.node, right.node);
          if (rule.right === 'WHNP' && embeddedQuestion[split] && end < words.length
            && ['VBD', 'VBP', 'VBZ', 'MD'].some(tag => chart[end][end + 1].has(tag))) relativePenalty = 3;
          // An echo question can end a clause. After a nominal, prefer an
          // available finite relative, even at the edge of a nested VP.
          if (rule.right === 'WHNP' && /^(?:who|which|whom)$/u.test(keys[split])
            && /^NN/u.test(rightmostPreterminal(left.node).label)) {
            const relative = rightSpan.get('SBAR')?.node;
            if (relative?.children[0]?.label === 'WHNP' && relative.children[0].children.length === 1
              && relative.children[1]?.label === 'S' && relative.children[1].children.some(isFiniteVerbPhrase)
              && (relative.children[1].children[0]?.label === 'NP' || !selectsContentClause(left.node, relative))) continue;
            if (split + 1 === end && end < words.length
              && ['VBD', 'VBP', 'VBZ', 'MD'].some(tag => chart[end][end + 1].has(tag))) relativePenalty = 3;
          }
        }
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
        const tagPenalty = rule.parent === 'TG' && !questionTag({ label: 'TG', children: [left.node, right.node] }) ? 4 : 0;
        const last = end - 1;
        // A verb–noun homograph may finish an inverted question as a bare verb. Do can also be lexical.
        const doOperator = rule.parent === 'SQ' && rule.right === 'NP' && /^VB/u.test(rule.left) && doWords.has(leftmostWord(left.node));
        // A relative's own finite verb ("the people we trust") is not
        // a missing matrix predicate, even when it also has a VB reading.
        const missingPredicate = rule.parent === 'SQ' && (rule.left === 'MD' || doOperator) && rule.right === 'NP'
          && last > split && chart[split][last].has('NP') && chart[last][end].has('VB')
          && finiteRelativeTail(right.node)?.vp.children.at(-1)?.label !== 'VBP'
          && fallbackVerbReadings.has(auxiliaryKey(words[last])) ? doOperator ? 0.6 : 3 : 0;
        // Prefer attaching a subject-final adverbial to the following predicate.
        const asidePenalty = rule.parent === 'S' && rule.left === 'NP' && rule.right === 'VP'
          && commaDelimitedAdjunct(left.node.children.at(-1)) ? 1 : 0;
        // A fragment reading should not consume a possible matrix verb as an NP modifier.
        const modifier = rule.parent === 'S' && rule.left === 'NP' && rule.right === 'ADVP' ? left.node.children.at(-1) : undefined;
        const fragmentPenalty = modifier && left.node.children[0]?.label === 'NP'
          && (modifier.label === 'SBAR' && !chart[split][split + 1].has('VBD') && finiteRelativeTail(left.node)
              && independentPredicate(chart[start][split].get('S')?.node)
            || modifier.label === 'PP' && pos(leftmostWord(modifier))?.some(([part]) => part === 'verb')
            || modifier.label === 'NOM' && chart[split - 1][split].has('VBZ') && chart[start][split - 1].has('NP')
            || hasGenitive && left.node.children[0].children.at(-1)?.label === 'POS'
              && chart[start][split].has('S') && independentPredicate(chart[start][split].get('S')?.node)) ? 2.5 : 0;
        // An overt dated genitive can close the object instead of absorbing the verb into a nominal compound.
        const possessiveObject = hasGenitive && rule.parent === 'VP' && rule.right === 'NP' && datedGenitiveObject(left.node, right.node) ? -2 : 0;
        put(start, end, rule.parent, { cost: possessiveObject + (postpositive ? 3 : 0) + tagPenalty + left.cost + right.cost + rule.weight + attachmentPenalty(rule, left.node, rightNode) + relativePenalty + nominativePenalty + asidePenalty + fragmentPenalty + controlPenalty + missingPredicate + absolutePreference + participialPreference + timePreference + readinessPenalty, node: combine(rule.parent, rule, left.node, rightNode) });
      }
    }
    // Duration-taking keeps the measured interval separate from the experiencer and the infinitive.
    if (end - start >= 3 && durationTaking[start]) {
      const fronted = frontedDuration(keys, start);
      for (let split = start + (fronted ? 1 : 2); split < end - 1; split++) {
        if (!fronted && !isDurationNoun(keys[split - 1])) continue;
        const bare = chart[split][end].get('VP');
        const marked = chart[split][end].get('INF');
        const preposition = chart[split][end].get('PP');
        const recovered = bareInfinitiveFromPreposition(preposition?.node);
        const infinitive = bare && leftmostTag(bare.node) === 'TO' ? bare
          : marked && leftmostWord(marked.node) === 'for' ? marked
            : preposition && recovered ? { cost: preposition.cost, node: recovered } : undefined;
        if (!infinitive) continue;
        // In a question the interval is already fronted. Otherwise its
        // left edge disambiguates "took us a day" from "took a day".
        const last = fronted ? split : split - 1;
        for (let middle = fronted ? split : start + 1; middle <= last; middle++) {
          const duration = fronted ? undefined : chart[middle][split].get('NP');
          if (!fronted && (!duration || !isDurationNoun(auxiliaryKey(headWord(duration.node).label))
            || duration.node.children.slice(0, -1).some(part => /^(?:NNP?S?|NP|NOM)$/u.test(part.label)))) continue;
          const experiencer = middle > start + 1 ? chart[start + 1][middle].get('NP') : undefined;
          if (middle > start + 1 && (!experiencer || !/^(?:PRP|NNP?S?)$/u.test(nominalHeadTag(experiencer.node))
            || /^(?:i|he|she|we|they)$/u.test(leftmostWord(experiencer.node)))) continue;
          if (fronted && experiencer && end === split + 2 && leftmostWord(infinitive.node) === 'to' && bareDestination.has(keys[split + 1])) continue;
          for (const tag of verbTags) {
            const head = chart[start][start + 1].get(tag);
            if (!head) continue;
            const children = [head.node];
            if (experiencer) children.push(experiencer.node);
            if (duration) children.push(duration.node);
            children.push(infinitive.node);
            const cost = head.cost + (experiencer?.cost ?? 0) + (duration ? duration.cost + 0.3 : -1) + infinitive.cost;
            put(start, end, 'VP', { cost, node: { label: 'VP', children } });
          }
        }
      }
    }
    // A negative clitic travels with the fronted operator. Keeping
    // both leaves in the same SQ allows a nominal predicate to follow
    // the subject, just as in the uncontracted positive question.
    if (length >= 3 && keys[start + 1] === "n't" && beWords.has(keys[start])
      && (!start || chart[0][start].has('WHNP') || chart[0][start].has('WHADVP') || /^[“"]$/u.test(words[start - 1]))) {
      const head = chart[start][start + 1];
      const verb = head.get('VBZ') ?? head.get('VBD') ?? head.get('VBP');
      const clitic = chart[start + 1][start + 2].get('RB');
      const subject = chart[start + 2][end].get('NP');
      if (verb && subject && clitic) put(start, end, 'SQ', {
        cost: verb.cost + clitic.cost + subject.cost + 0.7 - invertedSubjectPreference(subject.node, 0.7),
        node: { label: 'SQ', children: [verb.node, clitic.node, subject.node] },
      });
    }
    // The same pronominal inversion can stand on its own or close
    // a coordination. Require a boundary on both sides to avoid
    // cutting off the predicate of a full question or a comma tag.
    if (length === 3 && (keys[start + 1] === "n't" || keys[end - 1] === 'not')
      && (!start || /^(?:and|or|but|yet|why|["“‘])$/u.test(keys[start - 1]))
      && (end === words.length || /^(?:[.!?]+|,|and|or|but|["”’])$/u.test(keys[end]))) {
      const tag = chart[start][end].get('TGC');
      const short = tag && shortInversion(tag.node);
      if (short) put(start, end, 'SQ', { cost: tag.cost, node: { label: 'SQ', children: short.parts } });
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
      if (chart[middle][middle + 1].has(':') && /^(?::|—|--|–)$/u.test(keys[middle])) {
        const phrase = introducedPhrase(chart, keys, start, middle, end);
        if (phrase && put(start, end, phrase.node.label, phrase)) while (close(start, end)) { /* complete the phrase */ }
      }
      if (chart[middle][middle + 1].has(',')) {
        // A comma between attributive adjectives does not close the
        // nominal. Require a following modifier and a separate noun.
        const adjective = chart[start][middle].get('ADJP');
        const tail = chart[middle + 1][end].get('NOM');
        // A serial comma introduces the last adjective of an existing
        // list. Otherwise ", and ..." can open an independent clause.
        const series = keys[middle + 1] === 'but' || keys[start - 1] === ',' && /^(?:and|or)$/u.test(keys[middle + 1])
          ? chart[middle + 1][middle + 2].get('CC') : undefined;
        const modifierPhrase = adjective && adjective.node.children.every(part => /^(?:JJ[RS]?|RB[RS]?|ADVP|ADJP|QP|VB[GN])$/u.test(part.label))
          && attributiveAdjective(adjective.node, pos) ? adjective : undefined;
        const more = modifierPhrase && middle + (series ? 2 : 1) < end && chart[middle + (series ? 2 : 1)][end].get('ADJP');
        // After a closing comma an ambiguous final adjective may be
        // the main predicate ("They, who were tired, left").
        const predicate = more && chart[middle + 1][end].get('VP');
        if (modifierPhrase && more && (series || more.node.children.some(part => part.label === 'CC' || part.label === ',')
          || beWords.has(keys[start - 1]) && (end === words.length || isPunctuation(words[end]))
            && (!predicate || predicate.cost >= more.cost || !keys.slice(0, start).includes(',')))
          && attributiveAdjective(more.node, pos)) {
          const comma = chart[middle][middle + 1].get(',')!;
          put(start, end, 'ADJP', { cost: modifierPhrase.cost + more.cost + comma.cost + (series?.cost ?? 0) - 0.2, node: {
            label: 'ADJP', children: [modifierPhrase.node, comma.node, ...(series ? [series.node] : []), more.node],
          } });
        }
        if (modifierPhrase && tail && tail.node.children.length >= 2
          && /^(?:JJ[RS]?|ADJP)$/u.test(tail.node.children[0].label) && /^NN/u.test(tail.node.children.at(-1)!.label)
          && !tail.node.children[0].children.some(part => part.label === 'CC' || part.label === ',')
          && (!beWords.has(keys[start - 1]) || tail.node.children.at(-1)?.label === 'NNS')) {
          const modifier = modifierPhrase.node.children.length === 1 ? modifierPhrase.node.children[0] : modifierPhrase.node;
          const comma = chart[middle][middle + 1].get(',')!;
          put(start, end, 'NOM', { cost: modifierPhrase.cost + comma.cost + tail.cost + 0.1, node: {
            label: 'NOM', children: [modifier, comma.node, ...tail.node.children],
          } });
          while (close(start, end)) { /* allow a bare plural nominal */ }
        }
        const prior = chart[start][middle].get('S'), next = chart[middle + 1][end].get('S');
        const supplement = chart[middle + 1][end].get('PP');
        if (prior && supplement && independentPredicate(prior.node) && supplement.node.children[0]?.label === 'RB'
          && supplement.node.children[1]?.label === 'PP'
          && (end === words.length || /^[,.;!?]$/u.test(words[end]))) {
          const comma = chart[middle][middle + 1].get(',')!;
          put(start, end, 'S', { cost: prior.cost + comma.cost + supplement.cost + 0.65, node: {
            label: 'S', children: [...prior.node.children, comma.node, supplement.node],
          } });
        }
        const relativeClause = chart[middle + 1][end].get('SBAR');
        const matrix = prior?.node.children.at(-1);
        if (prior && matrix?.label === 'VP' && relativeClause && independentPredicate(prior.node)
          && relativeClause.node.children[0]?.label === 'IN' && adverbialClause(matrix, relativeClause.node)
          && (end === words.length || /^[,.;!?]$/u.test(words[end]))) {
          const comma = chart[middle][middle + 1].get(',')!;
          const main = { label: 'S', children: [...prior.node.children, comma.node] };
          put(start, end, 'S', { cost: prior.cost + comma.cost + relativeClause.cost + 0.45, node: {
            label: 'S', children: [main, relativeClause.node],
          } });
        }
        if (prior && independentPredicate(prior.node) && relativeClause && leftmostWord(relativeClause.node) === 'which'
          && relativeClause.node.children[0]?.label === 'WHNP' && !['NP', 'PP'].includes(prior.node.children.at(-1)?.children.at(-1)?.label ?? '')) {
          const comma = chart[middle][middle + 1].get(',')!;
          put(start, end, 'S', { cost: prior.cost + comma.cost + relativeClause.cost + 0.5, node: {
            label: 'S', children: [prior.node, comma.node, relativeClause.node],
          } });
        }
        // A subordinator's complement ends at the boundary before a new matrix clause.
        const embedded = /^(?:if|when|whenever|while|although|though|unless|as|had)$/iu.test(words[start - 1] ?? '');
        const comment = middle === start + 2 && discourseComment(words[start], words[start + 1]);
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
        // A coordinator, a sequence adverb or parallel inflected verbs
        // with their own objects can license a shared subject.
        const firstVP = chart[start][middle].get('VP');
        if (firstVP) {
          const conjunction = auxiliaryKey(words[middle + 1]) === 'so' ? undefined : chart[middle + 1][middle + 2].get('CC');
          const afterComma = middle + (conjunction ? 2 : 1);
          const rest = afterComma < end ? chart[afterComma][end].get('VP') : undefined;
          const tag = leftmostTag(firstVP.node);
          const sequenced = !conjunction && rest?.node.children[0]?.label === 'ADVP'
            && /^(?:then|next|finally|afterwards?|subsequently)$/u.test(keys[afterComma]) && rest.node.children[1];
          // Present-tense non-third-person forms coincide with the
          // bare verb in later conjuncts when the subject is shared.
          const nextTag = rest && leftmostTag(sequenced || rest.node);
          const parallel = (tag === 'VBD' || tag === 'VBZ') && tag === nextTag
            && firstVP.node.children[0]?.label === tag && rest?.node.children[0]?.label === tag
            && firstVP.node.children[1]?.label === 'NP' && rest.node.children[1]?.label === 'NP'
            && !auxiliaryWords.test(keys[start]) && !auxiliaryWords.test(keys[afterComma])
            // An inverted speaker would have to agree with the reporting verb.
            && (!isReportingVerb(keys[afterComma]) || tag === 'VBZ' && isPluralSubject(rest.node.children[1]));
          if (rest && /^(?:VB|VBD|VBP|VBZ|VBG)$/u.test(tag) && (tag === nextTag || tag === 'VBP' && nextTag === 'VB')
            && (conjunction ? words[start - 1] === ',' : sequenced || parallel || rest.node.children.some(child => child.label === 'CC'))) {
            const comma = chart[middle][middle + 1].get(',')!;
            const children = conjunction
              ? [{ label: 'VP', children: [...firstVP.node.children, comma.node] }, conjunction.node, rest.node]
              : [firstVP.node, comma.node, rest.node];
            put(start, end, 'VP', { cost: firstVP.cost + rest.cost + comma.cost + (conjunction?.cost ?? 0)
              + coordinationCost.VP - (tag === 'VBG' && firstVP.node.children[1]?.label === 'NP' ? 1.4 : 0),
              node: { label: 'VP', children } });
          }
        }
        if (words[middle + 1].toLowerCase().endsWith('ing')) {
          const matrix = chart[start][middle].get('S'), supplement = chart[middle + 1][end].get('VP');
          if (matrix && finiteClause(matrix.node) && supplement && leftmostTag(supplement.node) === 'VBG'
            && (ranked || (supplement.node.children.some(part => ['NP', 'PP', 'ADVP', 'CC'].includes(part.label))
              || supplement.node.children.length === 1 && (end === words.length || /^[.?!]$/u.test(keys[end])))
              && !participialPreposition.test(keys[middle + 1]))) {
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
        // A list of examples modifies the adjacent class. Keep a
        // clause-level supplement available after a full predicate.
        const examples = /^(?:including|excluding|such as)$/u.test(keys[middle + 1])
          && chart[middle + 1][end - Number(finalComma)].get('PP');
        if (left && examples && !independentPredicate(chart[start][middle].get('S')?.node)
          && !/^(?:PRP|EX)$/u.test(leftmostTag(left.node))) {
          const comma = chart[middle][middle + 1].get(',')!.node;
          put(start, end, 'NP', { cost: left.cost + examples.cost - 0.8, node: {
            label: 'NP', children: [left.node, comma, examples.node, ...(finalComma ? [chart[end - 1][end].get(',')!.node] : [])],
          } });
          while (close(start, end)) { /* close the modified nominal */ }
        }
        // A reduced relative can interrupt the subject before its finite predicate.
        let reduced = finalComma && chart[middle + 1][end - 1].get('VP');
        if (left && reduced && reduced.node.children[0]?.label === 'VBD') {
          reduced = reducedPassive(chart, keys, hints, start, middle + 1, end, left.node, reduced, true);
        }
        if (left && reduced && /^(?:VBN|VBG)$/u.test(leftmostTag(reduced.node))
          && !(reduced.node.children.length === 1 && words[end]?.toLowerCase() === 'and'
            && chart[middle + 1][end - 1].has('NP') && /ing$/u.test(keys[middle - 1]))) {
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
      const additive = keys[middle] === 'as well as' || keys[middle] === 'rather than' ? connective.get('IN') : undefined;
      const conjunction = additive ? { ...additive, node: { ...additive.node, label: 'CC' } } : connective.get('CC');
      if (!conjunction) continue;
      // Result-clause “so” coordinates clauses. The degree adverb does not coordinate phrases.
      const labels = additive ? ['VP', 'NP', 'ADJP', 'ADVP', 'PP'] : keys[middle] === 'so' ? ['S'] : ['S', 'VP', 'NP', 'ADJP', 'ADVP', 'PP'];
      if ((additive || /^(?:and|but|or|nor)$/u.test(keys[middle])) && /^(?:that|whether|who|whom|whose|what|which|how|where|when|why)$/u.test(keys[middle + 1])) {
        const comma = keys[middle - 1] === ',' ? chart[middle - 1][middle].get(',') : undefined;
        const left = chart[start][middle - Number(Boolean(comma))].get('SBAR'), right = chart[middle + 1][end].get('SBAR');
        const marked = (cell: Cell | undefined) => cell?.node.children[0]?.label === 'IN'
          && leftmostWord(cell.node) === 'that' && cell.node.children.some(finiteClause);
        const existential = left?.node.children[0]?.label === 'NP' && left.node.children[0].children[0]?.label === 'EX'
          && left.node.children.some(isFiniteVerbPhrase);
        // Parallel interrogative complements each have a WH phrase
        // and a finite predicate. Neither is a new matrix question.
        const question = (cell: Cell) => (/^WH/u.test(cell.node.children[0]?.label) || leftmostWord(cell.node) === 'whether')
          && cell.node.children.some(part => finiteClause(part) || part.label === 'VP' && markedInfinitive(part));
        // A shared preposition scopes over both questions. Coordinate
        // pied-piped phrases only when both carry their preposition.
        const parallel = left && right && question(left) && question(right)
          && (left.node.children[0].label !== 'WHPP' || right.node.children[0].label === 'WHPP');
        if (left && right && ((marked(left) || existential) && marked(right) || parallel)) {
          // Parallel markers disambiguate the second embedded clause.
          // Charge the WH-to-SBAR attachment only once for the pair.
          const joining = parallel ? -(right.node.children[0].label === 'WHADVP' ? adverbialWhClause : nominalWhClause).weight : 0.05;
          if (put(start, end, 'SBAR', { cost: left.cost + right.cost + conjunction.cost + (comma?.cost ?? 0) + joining,
            node: { label: 'SBAR', children: [left.node, ...(comma ? [comma.node] : []), conjunction.node, right.node] } })) coordinated = true;
        }
      }
      for (const label of labels) {
        const pause = additive && keys[middle - 1] === ',' ? chart[middle - 1][middle].get(',') : undefined;
        const left = chart[start][middle - Number(Boolean(pause))].get(label), right = chart[middle + 1][end].get(label);
        if (!left || !right) continue;
        if (additive) {
          // Parallel objects share a governor. A supplementary nominal
          // after the subject need not change subject agreement.
          if (label === 'NP' && (!start || !/^(?:VB\w?|IN|TO|RP)$/u.test(hints[start - 1] ?? ''))) continue;
          if (label === 'VP' && (leftmostTag(left.node) !== leftmostTag(right.node)
            || keys[middle] === 'rather than' && leftmostTag(right.node) === 'VB')) continue;
        }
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
        // Do not strand the copula inside a VP coordination when it
        // ends a subordinate question. Prefer the two full predicates.
        const stranded = label === 'VP' && firstWh >= 0 && firstWh < start && middle === start + 1 && beWords.has(keys[start])
          && right.node.children.length > 1;
        const parallel = label === 'NP' ? parallelNominals(left.node, right.node) : 0;
        // Match parallel gerunds before attaching the second one
        // to a higher, finite predicate.
        const progressive = label === 'VP' && leftmostTag(left.node) === 'VBG';
        const gerunds = progressive && leftmostTag(right.node) === 'VBG'
          && !compounds[middle + 1] && !participialPreposition.test(keys[middle + 1])
          && (!beWords.has(keys[start - 1]) || left.node.children.length > 1 || right.node.children.length > 1);
        // A bare verb cannot share a progressive auxiliary. If the
        // objects themselves coordinate, keep that analysis available.
        const lower = left.node.children[1];
        const mixed = label === 'VP' && leftmostTag(right.node) === 'VB' && chart[middle + 1][end].has('NP')
          && (progressive && lower?.label === 'NP' || lower?.label === 'VP' && leftmostTag(lower) === 'VBG'
            && lower.children[1]?.label === 'NP' && hints[middle + 1] === 'NN');
        const pairedObjects = gerunds && left.node.children[1]?.label === 'NP' && right.node.children[1]?.label === 'NP';
        const pairedCompounds = label === 'NP' && compounds[start] && compounds[middle + 1]
          && middle === start + 2 && end === middle + 3;
        const infinitives = label === 'VP' && markedInfinitive(left.node) && markedInfinitive(right.node);
        const cost = left.cost + right.cost + conjunction.cost + coordinationCost[label] - (infinitives ? 1.1 : 0)
          + (stranded || mixed ? 2 : 0) - parallel - (pairedObjects || pairedCompounds ? 2.4 : gerunds ? 1.3 : 0) - (additive ? 1.4 : 0);
        if (put(start, end, label, { cost: cost + (pause?.cost ?? 0),
          node: { label, children: [left.node, ...(pause ? [pause.node] : []), conjunction.node, right.node] } })) coordinated = true;
        if (!pause && label === 'VP' && left.node.children.length === 1 && right.node.children.length === 2) {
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

// Recognize only a complete time expression. A following noun can
// instead head a compound, as in "last week's meeting".
function calendarAdjunct(chart: Map<string, Cell>[][], words: string[], start: number, end: number): Cell | undefined {
  const span = chart[start][end];
  const time = span.get('TMP');
  if (time?.node.label === 'NP-TMP') return time;
  const day = words[end - 1].toLowerCase();
  if (!timeNouns.has(day) && !namedDays.test(day)) return;
  const length = end - start;
  if (!(length === 1 && namedDays.test(day)
    || length === 2 && /^(?:last|next|every|each|all|this|that|one)$/iu.test(words[start])
    || length === 3 && /^the$/iu.test(words[start]) && /^(?:next|following|previous|same)$/iu.test(words[start + 1]))) return;
  const noun = time ?? span.get('NP');
  if (noun) return { cost: noun.cost, node: { ...noun.node, label: 'NP-TMP' } };
}

function selectChartRoot(
  words: string[], pos: PosLookup, chart: Map<string, Cell>[][],
  pairs: ReadonlyMap<number, number>, interrupted: number | undefined, nameParts: readonly boolean[],
): Cell | undefined {
  let best = chart[0][words.length].get('S');
  const bracket = words[0] === '(' ? 'R' : words[0] === '[' ? 'S' : undefined;
  const numberAt = bracket ? 1 : 0;
  if (words.length > numberAt + 2 && /^\d{1,3}$/u.test(words[numberAt])
    && (bracket ? pairs.get(0) === 2 : words[1] === ')')) {
    const body = chart[numberAt + 2][words.length].get('S');
    if (body) best = { cost: body.cost, node: { label: 'S', children: [
      { label: 'LS', children: [
        ...(bracket ? [{ label: '-L' + bracket + 'B-', children: [{ label: words[0], children: [] }] }] : []),
        { label: 'CD', children: [{ label: words[numberAt], children: [] }] },
        { label: '-R' + (bracket ?? 'R') + 'B-', children: [{ label: words[numberAt + 1], children: [] }] },
      ] },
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
      let complete = chart[0][i].get('S') ?? chart[0][i].get('SBAR');
      // Speech can restart before an auxiliary receives its complement.
      // Only recover an overt subject + finite auxiliary when the
      // resumption itself is a full clause and the chart failed.
      if (!complete && i >= 2 && restartAuxiliary(auxiliaryKey(words[i - 1]))) {
        const span = chart[i - 1][i];
        const auxiliary = span.get('MD') ?? span.get('VBD') ?? span.get('VBP') ?? span.get('VBZ');
        const prior = chart[0][i - 1];
        const subject = prior.get('NP');
        const parts = subject ? [subject.node] : prior.get('S')?.node.children;
        if (auxiliary && parts?.at(-1)?.label === 'NP' && parts.slice(0, -1).every(part => /^(?:ADVP|CC|ADJX)$/u.test(part.label))) {
          complete = { cost: auxiliary.cost, node: { label: 'S', children: [
            ...parts, { label: 'VP', children: [auxiliary.node] },
          ] } };
        }
      }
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
  // A short calendar adjunct need not be comma-delimited. Require
  // an overt new subject, and keep a finite predicate outside a
  // genuine relative ("Every day we spend together is special").
  for (let i = clauseStart + 1; i <= clauseStart + 3 && i < words.length - 1; i++) {
    if (!/^(?:i|you|he|she|we|they|it|the|my|your|his|her|our|their)$/iu.test(words[i])) continue;
    const time = calendarAdjunct(chart, words, clauseStart, i);
    const main = time && chart[i][words.length].get('S');
    if (!time || !main || !independentPredicate(main.node)) continue;
    if (independentPredicate(best?.node)) continue;
    const prefix = clauseStart ? [chart[0][1].get('CC')!.node] : [];
    return { cost: time.cost + main.cost, node: { label: 'S', children: [...prefix, time.node, main.node] } };
  }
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
    const adjunct = chart[clauseStart][comma].get('SBAR');
    const original = chart[comma + 1][words.length].get('S');
    const clause = adjunct?.node.children.find(child => child.label === 'S');
    if (!original) continue;
    let matrix = original;
    const prep = chart[clauseStart][comma].get('PP');
    const opener = chart[clauseStart][comma + 1].get('ADJX');
    const infinitive = chart[clauseStart][comma].get('VP');
    const purpose = infinitive && leftmostTag(infinitive.node) === 'TO';
    const reducedAdjective = adjunct?.node.children[0]?.label === 'IN' && adjunct.node.children[1]?.label === 'ADJP';
    const subordinate = adjunct && /^(?:if|when|whenever|unless|although|though|while|because|after|before|once|until)$/u.test(leftmostWord(adjunct.node))
      && (reducedAdjective || clause && independentPredicate(clause));
    // A full clause following a fronted adjunct needs the same protection
    // against a relative swallowing its predicate as a sentence on its own.
    if (prep || adjunct || opener) {
      const stop = chart[words.length - 1][words.length].get('.');
      const end = words.length - Number(Boolean(stop));
      // The fronted clause ends at its comma even before a command.
      // A base form may also be a past tense ("read", "put", "set").
      if ((purpose || subordinate) && comma + 1 < end && !words.at(-1)?.includes('?')
        && !matrix.node.children.some(child => child.label === 'NP')) {
        const command = chart[comma + 1][end].get('VP');
        const bare = chart[comma + 1][comma + 2].get('VB');
        const first = command?.node.children[0];
        const retag = bare && first && /^(?:VBD|VBP|VBN)$/u.test(first.label) && sameFormVerbs.has(leftmostWord(first));
        if (command && (isImperativeVerbPhrase(command.node) || retag)) {
          const vp = retag ? { label: 'VP', children: [bare.node, ...command.node.children.slice(1)] } : command.node;
          const punctuation = chart[comma][comma + 1].get(',')!;
          const intro = purpose ? [{ label: 'ADJX', children: [infinitive.node, punctuation.node] }] : [adjunct!.node, punctuation.node];
          const prefix = clauseStart ? [chart[0][1].get('CC')!.node] : [];
          best = { cost: command.cost + punctuation.cost + (purpose ? infinitive.cost : adjunct!.cost), node: {
            label: 'S', children: [...prefix, ...intro, { label: 'S', children: [vp] }, ...(stop ? [stop.node] : [])],
          } };
          break;
        }
      }
      const separated = relativeBeforeAdjunct(chart, words, end, matrix.node, stop, comma + 1);
      if (separated) matrix = separated;
      else if (!independentPredicate(matrix.node)) matrix = finalRelativePredicate(chart, words, end, stop, comma + 1) ?? matrix;
    }
    const predicate = clause?.children.find(child => child.label === 'VP');
    const finiteAdjunct = predicate && adjunct?.node.children[0]?.label === 'IN';
    const reduced = adjunct?.node.children[0]?.label === 'IN' && adjunct.node.children[1]?.label === 'VP'
      && /^(?:VBG|VBN)$/u.test(leftmostTag(adjunct.node.children[1]));
    const nominalReading = prep?.node.children[0]?.label === 'IN'
      && !words.slice(clauseStart, comma).includes(',')
      && !/^(?:if|when|whenever|unless|although|though|whereas|while|because|whether|that)$/u.test(leftmostWord(prep.node));
    const hasMatrixPredicate = independentPredicate(matrix.node);
    // Respect the chart's complete opening adjunct when it licenses a
    // purpose infinitive over a competing PP, or when the following
    // relative needed a new boundary (including a fronted wh-clause).
    const cc = clauseStart ? chart[0][1].get('CC') : undefined;
    const prefix = cc ? [cc.node] : [];
    const time = calendarAdjunct(chart, words, clauseStart, comma);
    if (hasMatrixPredicate && time) {
      const mark = chart[comma][comma + 1].get(',')!;
      best = { cost: matrix.cost + time.cost + mark.cost + (cc?.cost ?? 0), node: {
        label: 'S', children: [...prefix, time.node, mark.node, matrix.node],
      } };
      break;
    }
    if (opener && hasMatrixPredicate && (matrix !== original && !reduced && !finiteAdjunct
      || opener.node.children[0]?.label === 'ADVP' && /^(?:once|twice)$/u.test(leftmostWord(opener.node))
        && opener.node.children[0].children[1]?.label === 'NP' && elapsedMeasure(opener.node.children[0].children[1])
      || infinitive && opener.node.children[0] === infinitive.node && leftmostTag(infinitive.node) === 'TO')) {
      best = { cost: opener.cost + matrix.cost + (cc?.cost ?? 0),
        node: { label: 'S', children: [...prefix, opener.node, matrix.node] } };
      break;
    }
    const selected = reduced || reducedAdjective && hasMatrixPredicate && !nominalReading || finiteAdjunct && (!nominalReading || isFiniteVerbPhrase(predicate))
      ? adjunct : nominalReading && hasMatrixPredicate ? prep
        : infinitive && leftmostTag(infinitive.node) === 'TO' && hasMatrixPredicate ? infinitive : undefined;
    if (!selected) continue;
    const punctuation = chart[comma][comma + 1].get(',')!;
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
    // A dash or colon can introduce an independent short question.
    if (stop && end >= 4 && words[end].includes('?') && /^(?:—|–|--|:)$/u.test(words[end - 2])) {
      const main = chart[0][end - 2].get('S'), mark = chart[end - 2][end - 1].get(':');
      const remnant = chart[end - 1][end].get('WHADVP');
      const predicate = main && independentPredicate(main.node);
      if (main && mark && remnant && predicate && !beWords.has(leftmostWord(predicate))) {
        return { cost: main.cost + mark.cost + remnant.cost + stop.cost, node: { label: 'S', children: [
          main.node, mark.node, { label: 'S', children: [{ label: 'FRAG', children: [remnant.node] }] }, stop.node,
        ] } };
      }
    }
    // A second question can leave its verb unspoken. Require
    // the first question to be complete before attaching the remnant.
    if (end >= 4 && words.at(-1)?.includes('?') && /^(?:and|or)$/iu.test(words[end - 2])) {
      const comma = words[end - 3] === ',' ? chart[end - 3][end - 2].get(',') : undefined;
      const boundary = end - 2 - Number(Boolean(comma));
      const question = chart[0][boundary].get('SBARQ');
      const cue = chart[end - 2][end - 1].get('CC'), wh = chart[end - 1][end].get('WHADVP');
      if (question && cue && wh && stop && question.node.children.some(part => part.label === 'SQ'
        || part.label === 'S' && part.children.some(isFiniteVerbPhrase))) {
        return { cost: question.cost + cue.cost + wh.cost + stop.cost, node: { label: 'S', children: [
          question.node, ...(comma ? [comma.node] : []), cue.node, { label: 'FRAG', children: [wh.node] }, stop.node,
        ] } };
      }
    }
    // Do and have are also lexical imperatives. An overt object
    // without a question mark cannot be a post-auxiliary subject.
    if (/^(?:do|have)$/iu.test(words[0]) && !words.at(-1)?.includes('?') && best?.node.children[0]?.label === 'SQ') {
      const vp = chart[0][end].get('VP');
      const [verb, object] = vp?.node.children ?? [];
      if (vp && vp.node.children.length === 2 && verb.label === 'VBP' && object.label === 'NP'
        && (/^(?:it|him|us|them|her|me)$/u.test(leftmostWord(object)) || /^(?:DT|PRP\$)$/u.test(leftmostTag(object)))) {
        return { cost: vp.cost + (stop?.cost ?? 0), node: { label: 'S', children: [
          { label: 'VP', children: [{ ...verb, label: 'VB' }, object] }, ...(stop ? [stop.node] : []),
        ] } };
      }
    }
    const supplement = finalCommaSupplement(words, chart, end, stop);
    if (supplement) return supplement;
    // A final tag scopes over the complete utterance, including
    // any subordinate clauses following the matrix predicate.
    for (const at of [end - 3, end - 4]) {
      if (at <= 0 || words[at] !== ',') continue;
      const tag = chart[at][end].get('TG');
      if (!tag || !questionTag(tag.node) || !chart[0][at].has('S')) continue;
      const command = /^(?:will|would|can|could)$/iu.test(words[at + 1]) && words[at + 2]?.toLowerCase() === 'you'
        && commandClause(chart[0][at]);
      const main = command || selectChartRoot(words.slice(0, at), pos, chart, pairs, interrupted, nameParts);
      if (main && (command || finiteClause(main.node)
        || independentPredicate(clauseAfterFrontedAdjunct(main.node)))) return {
        cost: main.cost + tag.cost + (stop?.cost ?? 0),
        node: { label: 'S', children: [main.node, tag.node, ...(stop ? [stop.node] : [])] },
      };
    }
    // A complete subject question may otherwise be cut before a
    // final adjunct, leaving a fragment as the matrix predicate.
    const lead = best?.node.children[0];
    if (lead?.label === 'SBAR' && lead.children[0]?.label === 'WHNP' && best
      && !clausalSubject(best.node) && (!independentPredicate(clauseAfterFrontedAdjunct(best.node.children[1]))
        || temporalMarkers.has(rightmostWord(lead)))) {
      const question = chart[0][end].get('SBARQ');
      const body = question?.node.children[1];
      if (question && body?.label === 'S' && body.children.length === 1 && isFiniteVerbPhrase(body.children[0])) {
        best = { cost: question.cost + (stop?.cost ?? 0), node: { label: 'S', children: [question.node, ...(stop ? [stop.node] : [])] } };
      }
    }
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
    const separated = relativeBeforeAdjunct(chart, words, end, best?.node, stop);
    if (separated) return separated;
    const nominal = chart[0][end].get('NP');
    const relative = nominal?.node.children.at(-1);
    if (nominal && relative?.label === 'SBAR' && relative.children.length === 2 && relative.children[0].label === 'WHNP'
      && /^(?:left|right)$/iu.test(words[end - 1])) {
      const vp = verbPhraseOf(relative.children[1]);
      const tail = vp?.children.at(-1);
      if (vp && tail?.label === 'ADVP' && describesMotion(leftmostWord(vp))) return {
        cost: nominal.cost + (stop?.cost ?? 0), node: { label: 'NP', children: [...nominal.node.children, ...(stop ? [stop.node] : [])] },
      };
    }
    const relativeBody = relative?.label === 'SBAR' && relative.children[0]?.label === 'WHNP' && /^that$/u.test(leftmostWord(relative))
      ? relative.children[1] : undefined;
    const relativePredicate = relativeBody?.label === 'S' && relativeBody?.children[0]?.label === 'PP' ? relativeBody.children[1] : undefined;
    // Searching from token zero would fold an already resolved opening
    // adjunct into the relative subject and undo its matrix boundary.
    const matrix = clauseAfterFrontedAdjunct(best?.node);
    const matrixHead = independentPredicate(matrix);
    // Competing chart parses can share a verb token. Keep an independent
    // predicate if the subject already contains a complete relative.
    if (nominal && relativePredicate && isFiniteVerbPhrase(relativePredicate) && (!matrixHead
      || relativePredicate.children.includes(matrixHead) && !matrix?.children.some(part => part.label === 'NP' && finiteRelativeTail(part)))) {
      return { cost: nominal.cost + (stop?.cost ?? 0), node: { label: 'NP', children: [...nominal.node.children, ...(stop ? [stop.node] : [])] } };
    }
    const nominalRelative = nominalRelativeWithBareObject(chart, words, pos, 0, end);
    if (nominalRelative) return { cost: nominalRelative.cost + (stop?.cost ?? 0), node: {
      label: 'NP', children: [...nominalRelative.node.children, ...(stop ? [stop.node] : [])],
    } };
    if (!matrixHead) {
      best = finalSingularRelativePredicate(chart, words, pos, end, stop)
        ?? finalRelativePredicate(chart, words, end, stop)
        ?? finiteControlCoordination(chart, words, best?.node, end, stop)
        ?? finitePredicateBeforeRemnant(chart, best?.node, end, stop) ?? best;
    }
    const wh = stop?.node.children[0].label.includes('?') ? chart[0][end].get('WHADVP')
      ?? (end === 1 && /^(?:who|whom|what|which)$/iu.test(words[0]) ? chart[0][end].get('WHNP') : undefined) : undefined;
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
  // Consecutive utterances can have independent attributions.
  // Only split at the outer boundary of a complete quote, never
  // between a quote and a following reporting clause.
  const firstEnd = pairs.get(0);
  if (!best && firstEnd && !brackets.has(words[0])) {
    for (let next = firstEnd + 1; next < words.length - 1; next++) {
      const last = pairs.get(next);
      if (!last || brackets.has(words[next])) continue;
      const stop = next > firstEnd + 1 && chart[next - 1][next].get('.');
      if (next > firstEnd + 1 && !stop) continue;
      const first = stop ? leadingQuotation(words.slice(0, next - 1), firstEnd, chart, pos) : chart[0][next].get('S');
      const second = last === words.length - 1 ? chart[next][words.length].get('S')
        : leadingQuotation(words.slice(next), last - next, chart.slice(next).map(row => row.slice(next)), pos);
      if (first && second) return { cost: first.cost + second.cost, node: {
        label: 'S', children: [first.node, ...(stop ? [stop.node] : []), second.node],
      } };
    }
  }
  return leadingQuotation(words, pairs.get(0), chart, pos)
    ?? reportedQuotation(words, pairs, chart, 0, words.length, interrupted) ?? best;
}

// A quoted predicate or reported utterance belongs to its matrix clause even with a separator.
function reportedQuotation(words: string[], pairs: ReadonlyMap<number, number>, chart: Map<string, Cell>[][],
  start: number, limit: number, interrupted?: number) {
  let best: Cell | undefined;
  for (let at = start + 2; at < limit - 1; at++) {
    if (!['"', '“', '‘'].includes(words[at])) continue;
    const end = pairs.get(at) !== undefined ? pairs.get(at)! + 1 : interrupted === at ? limit : 0;
    const stop = end === limit - 1 ? chart[end][limit].get('.') : undefined;
    if (end !== limit && !stop) continue;
    const separator = /^[,:]$/u.test(words[at - 1]) ? chart[at - 1][at].get(words[at - 1]) : undefined;
    const quote = chart[at][end].get('QUOTE'), frame = chart[start][at - Number(Boolean(separator))].get('S');
    const clause = clauseAfterFrontedAdjunct(frame?.node);
    const predicate = clause?.children.at(-1);
    const copula = predicate?.label === 'VP' && predicate.children.length === 1
      && beWords.has(leftmostWord(predicate)) && clause?.children[0]?.label === 'NP';
    if (!quote || !frame || !predicate || !(copula || separator && reportingPredicate(predicate))) continue;
    // Preserve fronted adjuncts and the original chart cells. Only
    // the reporting predicate gains the separator and quotation.
    const attach = (part: RawNode): RawNode => {
      if (part === predicate) return { ...part, children: [...part.children, ...(separator ? [separator.node] : []), quote.node] };
      if (part.label !== 'S') return part;
      return { ...part, children: part.children.map(attach) };
    };
    const node = attach(frame.node);
    if (stop) node.children.push(stop.node);
    best = { cost: frame.cost + quote.cost + (separator?.cost ?? 0) + (stop?.cost ?? 0), node };
  }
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
  const tail = chart[end - 1][end];
  if (tail.has('VBD') || !tail.has('NNS') && !tail.has('NN')) return;
  const objectReadings = pos(words[end - 1]);
  if (!objectReadings?.some(([part]) => part === 'noun')) return;
  const verbWord = auxiliaryKey(words[end - 2]);
  const action = [verbWord, ...fallbackLemmas(verbWord, 'verb')].some(lemma => objectActions.has(lemma)
    || pursuitActions.has(lemma) || nominalRelativeActions.has(lemma));
  // A following finite verb supports a bare plural or mass object
  // ("who bought tickets returned", "who like music left"). A bridge
  // verb may instead introduce a complete clause ("who said prices fell").
  const nextVerb = end < words.length && (chart[end][end + 1].has('VBD') || chart[end][end + 1].has('MD'));
  const finalPast = nextVerb && chart[end][end + 1].has('VBD') && (!words[end + 1] || isPunctuation(words[end + 1]));
  const transitive = nextVerb && !auxiliaryWords.test(verbWord) && !propositionalNoun.test(auxiliaryKey(words[markerAt - 1]))
    && (action || !selectsFiniteClause(verbWord) || finalPast && !isReportingVerb(verbWord)) && objectFrame(verbWord);
  if (!action && !transitive) return;
  const object = tail.get('NNS') ?? (transitive ? tail.get('NN') : undefined);
  if (!object) return;
  if (!transitive && number !== 'NNS') {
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
  const relative = subjectRelative(antecedent, words[markerAt], verb, { cost: object.cost, node: { label: 'NP', children: [object.node] } });
  // Waive the relative's ambiguity penalty when both predicates are licensed.
  return transitive ? { ...relative, cost: relative.cost - 2 } : relative;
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

// A relative may absorb both the matrix verb and the subject after
// "before", leaving the last verb as a spurious root. Require two
// independently complete chart spans before moving the boundary.
function relativeBeforeAdjunct(chart: Map<string, Cell>[][], words: string[], end: number, best?: RawNode, stop?: Cell, start = 0) {
  if (best?.label !== 'S') return;
  const first = best.children[0];
  const subject = first?.label === 'S' ? first.children[0] : first;
  if (subject?.label !== 'NP') return;
  const hasRelative = (np: RawNode) => np.children.some(part => part.label === 'SBAR');
  if (!hasRelative(subject) && !(subject.children[0]?.label === 'NP' && hasRelative(subject.children[0]))) return;
  const boundary = independentPredicate(best) ? start + terminalCount(subject) : end;
  const finish = (nominal: RawNode, predicate: RawNode, cost: number) => ({
    cost: cost + (stop?.cost ?? 0), node: { label: 'S', children: [nominal, predicate, ...(stop ? [stop.node] : [])] },
  });
  for (let at = start + 3; at + 2 < end; at++) {
    if (words[at - 1] === ',' || !/^(?:before|after|when|while|because|since|until|although|unless|once|whenever)$/iu.test(words[at])) continue;
    const prefix = chart[start][at].get('S');
    const main = independentPredicate(prefix?.node) ? prefix : finalRelativePredicate(chart, words, at, undefined, start);
    const [nominal, predicate] = main?.node.children ?? [];
    if (main && main.node.children.length === 2 && nominal.label === 'NP' && predicate.label === 'VP'
      && hasRelative(nominal) && !(predicate.children[0]?.label === 'VBZ' && isPluralSubject(nominal))) {
      if (at >= boundary) continue;
      const adjunct = chart[at][end].get('SBAR');
      if (adjunct && independentPredicate(adjunct.node.children[1]) && adverbialClause(predicate, adjunct.node)) {
        return finish(nominal, { label: 'VP', children: [...predicate.children, adjunct.node] }, main.cost + adjunct.cost);
      }
      continue;
    }
    // With only a relative NP before the marker, the adjunct belongs
    // inside that relative. Reserve a separate finite matrix predicate.
    const prior = chart[start][at].get('NP');
    const relative = prior?.node.children.at(-1);
    if (!prior || relative?.label !== 'SBAR' || relative.children.length !== 2) continue;
    const [operator, body] = relative.children;
    const vp = verbPhraseOf(body);
    if (!vp || !isFiniteVerbPhrase(vp) || body !== vp && body.children.at(-1) !== vp
      || !['WHNP', 'WHPP', 'WHADVP', 'NP'].includes(operator.label) && leftmostWord(operator) !== 'that') continue;
    if (operator.label === 'IN' && propositionalNoun.test(leftmostWord(headWord(prior.node)))) continue;
    // Respect an already complete adjunct before the matrix, including
    // a long matrix with its own complement or coordination.
    const current = at < boundary && boundary < end ? chart[at][boundary].get('SBAR') : undefined;
    if (current && independentPredicate(current.node.children[1]) && adverbialClause(vp, current.node)) {
      const attached = (part: RawNode): boolean => part.children.some(child =>
        part.label === 'VP' && child.label === 'SBAR' && leftmostWord(child) === leftmostWord(current.node)
        || child.children.length > 0 && attached(child));
      if (attached(subject)) continue;
    }
    for (let split = end - 1; split >= at + 3; split--) {
      if (current && split !== boundary) continue;
      const adjunct = chart[at][split].get('SBAR');
      if (!adjunct || !independentPredicate(adjunct.node.children[1]) || !adverbialClause(vp, adjunct.node)) continue;
      const matrix = finiteAfterRelative(chart, split, end);
      if (!matrix || !/^(?:VBD|VBZ|MD)$/u.test(leftmostTag(matrix.node))) continue;
      const modified = { label: 'VP', children: [...vp.children, adjunct.node] };
      const extended = body === vp ? modified : { label: 'S', children: [...body.children.slice(0, -1), modified] };
      const children = [...prior.node.children.slice(0, -1), { label: 'SBAR', children: [operator, extended] }];
      return finish({ label: 'NP', children }, matrix.node, prior.cost + adjunct.cost + matrix.cost);
    }
  }
}

function finiteAfterRelative(chart: Map<string, Cell>[][], split: number, end: number) {
  const predicate = chart[split][end].get('VP');
  if (!predicate || predicate.node.children[0]?.label !== 'VBN') return predicate;
  // Two adjacent past forms can make the second one rank first as a
  // participle. Require a finite reading actually present in the chart.
  const past = chart[split][split + 1].get('VBD');
  if (past) return { cost: predicate.cost, node: { label: 'VP', children: [past.node, ...predicate.node.children.slice(1)] } };
}

function finalRelativePredicate(chart: Map<string, Cell>[][], words: string[], end: number, stop?: Cell, start = 0) {
  let best: Cell | undefined;
  for (let split = start + 3; split < end; split++) {
    const key = auxiliaryKey(words[split]);
    if (!irregularPast.includes(key) && !(/ed$/u.test(key) && isAttestedParticiple(key))) continue;
    const subject = chart[start][split].get('NP');
    let predicate = finiteAfterRelative(chart, split, end);
    let antecedent = subject?.node;
    // A determiner or a coordinator can place the final relative one NP lower.
    while (antecedent?.children.at(-1)?.label === 'NP'
      && (antecedent.children[0].label === 'PDT' || antecedent.children.at(-2)?.label === 'CC')) {
      antecedent = antecedent.children.at(-1);
    }
    const relative = antecedent?.children.at(-1);
    if (!subject || !predicate || relative?.label !== 'SBAR' || leftmostTag(predicate.node) !== 'VBD') continue;
    // A fused relative ("what she bought") has no separate antecedent.
    if (/^W/u.test(leftmostTag(subject.node))) continue;
    const [finite, modifier] = predicate.node.children;
    if (finite.label === 'VBD' && !auxiliaryWords.test(key) && modifier?.label === 'ADJP' && predicate.node.children.length === 2) {
      const adverb = chart[split + 1][end].get('ADVP');
      if (adverb) predicate = { cost: predicate.cost, node: { label: 'VP', children: [finite, adverb.node] } };
    }
    const hasObject = modifier?.label === 'NP' && /^(?:DT|PRP\$)$/u.test(leftmostTag(modifier)) && !beWords.has(key) && objectFrame(key);
    if (predicate.node.children.slice(hasObject ? 2 : 1).some(part => !['ADVP', 'PRT', 'PP', 'NP-TMP'].includes(part.label))) continue;
    const [operator, body] = relative.children;
    const vp = body && verbPhraseOf(body);
    const verb = vp?.children.find(part => /^VB/u.test(part.label));
    if (!vp || !isFiniteVerbPhrase(vp) || !verb) continue;
    // A verb like "read" can select either an NP or a finite clause.
    // Reuse the lexical object frame only for a complete nominal object.
    const object = vp.children[1];
    // An accusative pronoun cannot supply the subject of a finite complement.
    const directObject = vp.children.length === 2 && object.label === 'NP' && (
      nominalHeadTag(object) === 'PRP' && /^(?:me|him|her|us|them)$/u.test(leftmostWord(object))
      || /^(?:NN|NNS)$/u.test(nominalHeadTag(object)) && (supportsObjectRelative(object, vp)
        || (transferRole(object) === 'theme' || /^NN/u.test(leftmostTag(object))) && objectFrame(leftmostWord(verb))));
    if (!directObject && vp.children.length > 1 && selectsFiniteClause(leftmostWord(verb))) {
      // A bridge verb inside a relative may already have its complete
      // finite complement. Do not strand an auxiliary in that complement.
      const tail = vp.children.at(-1)!;
      const embedded = tail.label === 'SBAR' && leftmostWord(tail) === 'that' ? tail.children[1] : tail;
      const finite = independentPredicate(embedded);
      if (!finite || !embedded) continue;
      const last = rightmostPreterminal(embedded);
      if (auxiliaryWords.test(leftmostWord(last)) || key === 'left' && describesMotion(leftmostWord(last))) continue;
    }
    if (auxiliaryWords.test(leftmostWord(verb)) && vp.children.every(part => part === verb || part.label === 'ADVP')) continue;
    if (!directObject && key === 'left' && !body.children.some(part => part.label === 'NP')
      && (describesMotion(leftmostWord(verb)) || /^(?:turn|look|face)/u.test(leftmostWord(verb)))) continue;
    const gap = operator?.label === 'NP' || operator?.label === 'IN' && leftmostWord(operator) === 'that' ? extractionSite(vp) : undefined;
    if (operator?.label !== 'WHNP' && !isThatDemonstrative(operator)
      && !(gap && antecedent && (supportsObjectRelative(antecedent, gap) || nominalObjectGap(antecedent, gap)))) continue;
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

function normalizeSentence(node: RawNode) {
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
  liftFinalStop(root);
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
    const command = span.get('VB');
    if (command && adjective && command.cost < adjective.cost && fallbackVerbReadings.has(word.toLowerCase())) return;
    if (adjective?.node.children[0]?.label === 'JJ') return adjective;
  }
}

function leadingQuotation(words: string[], end: number | undefined, chart: Map<string, Cell>[][], pos?: PosLookup): Cell | undefined {
  if (end === undefined || end < 2 || brackets.has(words[0]) || end + 1 >= words.length) return;
  // The reporting comma may be printed on either side of the quote.
  const separator = chart[end + 1][end + 2].get(',');
  const first = end + 1 + Number(Boolean(separator)), last = words.length;
  if (first >= last) return;
  let matrix = chart[first][last].get('S');
  const frame = clauseAfterFrontedAdjunct(matrix?.node);
  const verb = frame?.children.find(child => child.label === 'VP');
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
  if (!matrix || !question && matrix.node.label !== 'SINV' && (frame?.children[0]?.label !== 'NP'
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
  const command = !punctuationQuestion ? commandClause(content) : undefined;
  const whQuestion = content.get('SBARQ');
  const statement = content.get('S');
  const [opener, matrixClause] = statement?.node.children ?? [];
  const temporalClause = opener?.label === 'ADJX' ? opener.children[0] : opener;
  // A separate finite matrix clause makes a “when” opener temporal.
  const temporal = word === 'when' && temporalClause?.label === 'SBAR'
    && independentPredicate(temporalClause.children[1]) && independentPredicate(matrixClause) ? statement : undefined;
  const phrase = response ?? (punctuationQuestion ? whQuestion : temporal) ?? content.get('WHNP') ?? name ?? command ?? whQuestion
    ?? statement ?? content.get('NP') ?? content.get('VP');
  if (!phrase) return;
  const fullClause = ['S', 'SBARQ'].includes(phrase.node.label);
  const fragment = phrase.node.label === 'UH' ? { label: 'INTJ', children: [phrase.node] } : phrase.node;
  const speech = { label: fullClause ? phrase.node.label : 'FRAG', children: [
    { label: '``', children: [{ label: words[0], children: [] }] },
    ...(fullClause ? phrase.node.children : [fragment]), ...(ellipsis ? [ellipsis.node] : []), ...(stop ? [stop.node] : []),
    { label: "''", children: [{ label: words[end], children: [] }] }, ...(separator ? [separator.node] : []),
  ] };
  const body = frame && frame !== matrix.node && matrix.node.children[1] === frame && matrix.node.children[0].label === 'ADJX'
    ? [matrix.node.children[0], ...frame.children, ...matrix.node.children.slice(2)] : matrix.node.children;
  return { cost: matrix.cost + phrase.cost + (separator?.cost ?? 0), node: { label: matrix.node.label, children: [speech, ...body] } };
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

// A model may omit PTB's -TMP function tag. Recover only a calendrical
// modifier in a potential object gap, never a bare duration or "the day".
function calendarModifier(node: RawNode) {
  if (node.label !== 'NP' || node.children.length > 3) return false;
  const day = leftmostWord(headWord(node));
  if (node.children.length === 1) return deicticDays.has(day);
  if (!timeNouns.has(day) && !namedDays.test(day)) return false;
  return node.children.length === 2 ? /^(?:every|each|last|next|this|that)$/u.test(leftmostWord(node))
    : leftmostWord(node) === 'the' && /^(?:next|following|previous|same)$/u.test(leftmostWord(node.children[1]));
}

function allowsObjectBeforeAdjunct(vp: RawNode) {
  const complements = vp.children.filter(child => complementLabels.has(child.label));
  if (!complements.length) return false;
  const remaining = complements.filter(child => !adverbialClause(vp, child) && !asAsideBody(child));
  if (!remaining.length) return vp.children.some(part => /^VB/u.test(part.label)) && !passiveParticiple(vp);
  if (remaining.some(child => !calendarModifier(child) && (child.label !== 'PP' || !adjunctPrepositions.has(leftmostWord(child))))) return false;
  const verb = vp.children.find(child => /^VB/u.test(child.label));
  if (!verb) return false;
  return likelyObjectGap(leftmostWord(verb));
}

function likelyObjectGap(word:string) {
  return needsVerbComplement(word) || [word, ...fallbackLemmas(word, 'verb')].some(lemma =>
    objectActions.has(lemma) || plainObjectVerbs.has(lemma) || nominalRelativeActions.has(lemma) || pursuitActions.has(lemma) || /^(?:file|get|meet|win)$/u.test(lemma));
}

// The chart can attach the second subject and bare predicate outside
// the question. Only extend an existing object gap across two matching
// frames. A second operator, a finite verb or an overt object blocks this.
export function sharedQuestion(node: RawNode): RawNode | undefined {
  if (node.label!=='S' || node.children[1]?.label!=='CC') return;
  const [first, join, right, ...stop] = node.children;
  if (right?.label!=='S' || !/^(?:and|or)$/u.test(leftmostWord(join)) || !stop.every(part=>isPunctuation(part.label))) return;
  const question = first.label==='S' && first.children.length===1 ? first.children[0] : first;
  const [wh, sq] = question.children;
  if (question.label!=='SBARQ' || question.children.length!==2 || wh.label!=='WHNP' || sq.label!=='SQ') return;
  const [aux, subject, vp] = sq.children;
  const [other, predicate] = right.children;
  if (sq.children.length!==3 || subject.label!=='NP' || vp.label!=='VP' || vp.children.length!==2
    || !/^(?:do|does|did)$/u.test(leftmostWord(aux)) || vp.children[0].label!=='VB'
    || right.children.length!==2 || other.label!=='NP' || predicate.label!=='VP' || predicate.children.length!==1) return;
  const gap=vp.children[1], verb=predicate.children[0];
  if (!isTraceLabel(gap.label) || !/^(?:VB|VBP|VBD)$/u.test(verb.label)
    || !directObjectFrames.has(leftmostWord(verb)) || !likelyObjectGap(leftmostWord(verb))) return;
  const left={label:'S',children:[subject,vp]};
  const second={label:'S',children:[other,{label:'VP',children:[{...verb,label:'VB'},{label:gap.label,children:[]}]}]};
  const coordination={label:'S',children:[left,join,second]};
  return {...node,children:[{...question,children:[wh,{...sq,children:[aux,coordination]}]},...stop]};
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
  // A passive naming predicate has both a patient and an independent
  // predicative complement ("what is it called?").
  if (!verb || !takesDoubleObject(leftmostWord(verb))
    && !(verb.label === 'VBN' && !objects.length && marker === 'what' && namingPredicate.test(leftmostWord(verb)))) return;
  if (!objects.length && verb.label === 'VBN' && (marker === 'what' || antecedent && transferRole(antecedent) === 'theme')) {
    const recipient = vp.children.findIndex(child => child.label === 't' || isTraceLabel(child.label));
    if (recipient >= 0) return recipient + 1;
  }
  if (objects.length !== 1 || objects[0].label !== 'NP' || calendarModifier(objects[0])) return;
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
  if (antecedent && !missing && overt === 'recipient' && nominalHeadTag(objects[0]) === 'PRP'
    && !propositionalNoun.test(leftmostWord(headWord(antecedent)))) return object + 1;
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
  if (prep === 'on' && isGoForm(predicate)) return modifier;
  if ([predicate, ...fallbackLemmas(predicate, 'verb')].some(lemma => /^(?:live|reside|dwell|stay|sleep|sit|stand|work)$/u.test(lemma))) return modifier;
}

function prepositionGap(site: RawNode) {
  // The chart can also tag a lone locative as an adverb or adjective before extraction.
  return ['PP', 'ADVP', 'ADJP', 'PRT'].includes(site.label);
}

// The complement of a predicative adjective can contain the open
// argument. Follow only an overt infinitive, a selected content
// clause, or a stranded preposition. Do not search inside nominals.
function copularArgumentSite(frame: RawNode, wh?: RawNode): RawNode | undefined {
  const predicate = frame.children.find(part => part.label === 'ADJP' || part.label === 'PP');
  if (!predicate || frame.children.some(part => part.label === 'VP' || part.label === 'CC')) return;
  // In "what it is like", the apparent adjective heads a stranded PP.
  if (wh && leftmostWord(wh) === 'what' && predicate.children.length === 1 && leftmostWord(predicate) === 'like') return predicate;
  const content = frame.children.find(child => child.label === 'SBAR' && leftmostWord(child) === 'that');
  if (content && predicate.label === 'ADJP' && selectsContentClause(frame, content)) {
    const body = content.children.find(child => child.label === 'S');
    const embedded = body && verbPhraseOf(body);
    if (embedded) return extractionSite(embedded, true, wh);
  }
  let phrase = predicate;
  while (phrase.label === 'ADJP') {
    if (phrase.children.some(part => part.label === 'CC')) return;
    const part = phrase.children.at(-1);
    if (!part) return;
    if (part.label === 'VP' && infinitiveMarker(part) >= 0) return extractionSite(part, true, wh);
    if (part.label === 'SBAR' && part.children[0]?.label === 'IN' && part.children[1]?.label === 'S') {
      const body = verbPhraseOf(part.children[1]);
      if (body && (leftmostWord(part) === 'for' && infinitiveMarker(body) >= 0
        || leftmostWord(part) === 'that' && selectsContentClause(phrase, part))) return extractionSite(body, true, wh);
    }
    phrase = part;
  }
  if (phrase.label === 'PP' && phrase.children.length === 1 && /^(?:IN|TO)$/u.test(phrase.children[0].label)) return phrase;
}

function objectBeforePurpose(verb: string) {
  return purposeInfinitive(verb) || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => /^(?:create|design|make|produce)$/u.test(lemma));
}

// The relative in an it-cleft has its own gap. If the focus is
// questioned, its separate argument position precedes that relative.
function openCleft(vp: RawNode) {
  const [copula, relative] = vp.children;
  return vp.label === 'VP' && vp.children.length === 2 && /^VB/u.test(copula.label) && beWords.has(leftmostWord(copula))
    && relative.label === 'SBAR' && relative.children[0]?.label === 'WHNP' && /^(?:who|whom|that)$/u.test(leftmostWord(relative));
}

// A quoted utterance is a separate domain. Models put its delimiters
// inside the quoted S or around it in the reporting VP.
function delimitedClause(vp: RawNode, part: RawNode, clause: RawNode) {
  const enclosed = (left?: RawNode, right?: RawNode) => left && right && isPunctuation(left.label)
    && isPunctuation(right.label) && pairedMarks.get(leftmostWord(left)) === leftmostWord(right);
  const i = vp.children.indexOf(part);
  return enclosed(clause.children[0], clause.children.at(-1)) || enclosed(vp.children[i - 1], vp.children[i + 1]);
}

// Follow auxiliary projections before locating an object or a stranded preposition.
function extractionSite(vp: RawNode, overtObject = false, wh?: RawNode, shared = false): RawNode | undefined {
  if (vp.children.some(child => child.label === 'CC' || child.label === 'CONJP')) return shared ? vp : undefined;
  // PTB parsers can wrap a selected infinitive in S. Cross it only
  // when the selector licenses the frame, never into a purpose clause.
  const selector = vp.children.find(child => /^VB/u.test(child.label));
  const verb = selector && leftmostWord(selector);
  if (overtObject && openCleft(vp)) return vp;
  if (overtObject && verb && (beWords.has(verb) || /^(?:remain|seem|stay)(?:s|ed|ing)?$/u.test(verb))
    && vp.children.some(part => part.label === 'ADJP' || part.label === 'PP' && leftmostWord(part) === 'like')) return copularArgumentSite(vp, wh);
  // Some constituency models put the controller inside S. Require the
  // governor to license that subject and the actual nonfinite form.
  const wrapped = verb && overtObject ? vp.children.find(child => {
    if (child.label !== 'S' || child.children.length > 2) return false;
    const body = child.children.at(-1);
    if (body?.label !== 'VP') return false;
    if (child.children.length === 2) return child.children[0].label === 'NP'
      && (infinitiveMarker(body) >= 0 && selectsObjectInfinitive(verb)
        || leftmostTag(body) === 'VB' && takesBareObject(verb)
        || leftmostTag(body) === 'VBG' && selectsObjectActivity(verb));
    return infinitiveMarker(body) >= 0 && (selectsInfinitive(verb) || takesObjectControl(verb) || useVerb.test(verb) || objectBeforePurpose(verb))
      || leftmostTag(body) === 'VBG' && selectsGerund(verb);
  }) : undefined;
  const nested = wrapped?.children.at(-1) ?? vp.children.find(child => child.label === 'VP');
  if (nested) {
    const complement = vp.children.filter(child => child !== wrapped && ['NP', 'PP', 'SBAR', 'S'].includes(child.label) && !adverbialClause(vp, child));
    if (wrapped && !complement.length && wrapped.children.length === 2) return extractionSite(nested, true, wh, shared);
    // A perception or causative verb admits two positions. The lower
    // object may be extracted only when its subject is independently
    // realized (including the patient of a passive).
    if (verb && (leftmostTag(nested) === 'VB' && takesBareObject(verb)
      || leftmostTag(nested) === 'VBG' && selectsObjectActivity(verb))) {
      const promoted = selector?.label === 'VBN' && vp.children.some(part => part.label === 't' || isTraceLabel(part.label));
      if (complement.length === 1 && complement[0].label === 'NP' || promoted) return extractionSite(nested, overtObject, wh, shared);
      if (overtObject && !complement.length && (takesBareObject(verb) || !objectFrame(contentVerbWord(nested))
        || hasComplement(nested) && !selectsGerund(verb) || wh && /^(?:who|whom)$/u.test(leftmostWord(wh)))) return vp;
    }
    if (verb && overtObject && infinitiveMarker(nested) >= 0) {
      if (wh && isDurationTake(verb) && temporalWh(wh) && leftmostWord(wh) === 'how') return vp;
      if (objectBeforePurpose(verb)) return complement.length ? undefined : vp;
      // A filled lower object favors an instrument gap on "use".
      // An open lower slot still permits habitual "used to read ...".
      if ((useVerb.test(verb) || /^need(?:s|ed|ing)?$/u.test(verb)) && !complement.length
        && contentVerbPhrase(nested).children.some(part => part.label === 'NP' && !calendarModifier(part))) return vp;
      if (complement.length === 1 && complement[0].label === 'NP' && selectsObjectInfinitive(verb)) return extractionSite(nested, overtObject, wh, shared);
      if (takesObjectControl(verb) && (complement.length === 0 || complement.length === 1 && complement[0].label === 'NP')) {
        // A promoted passive patient already fills the controller slot.
        const patient = selector?.label === 'VBN' && vp.children.some(part => part.label === 't' || isTraceLabel(part.label));
        return complement.length || patient ? extractionSite(nested, overtObject, wh, shared) : vp;
      }
    }
    return complement.length ? undefined : extractionSite(nested, overtObject, wh, shared);
  }
  const stranded = vp.children.find(child => child.label === 'PP' && child.children.length === 1 && ['IN', 'TO'].includes(child.children[0].label));
  if (stranded) return stranded;
  if (overtObject && wh) {
    if (verb && /^(?:who|whom)$/u.test(leftmostWord(wh))
      && [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => lemma === 'speak' || lemma === 'talk')
      && vp.children.some(part => part.label === 'PP' && /^(?:to|with)$/u.test(leftmostWord(part)))) return;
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
  const recipient = complement && takesRecipientClause(contentVerbWord(vp)) && vp.children[1]?.label === 'NP'
    ? vp.children[1] : undefined;
  if (clause && embedded && !vp.children.some(child => child !== clause && child !== recipient && ['NP', 'PP', 'S', 'ADJP'].includes(child.label))) {
    if (delimitedClause(vp, complement ?? zeroComplement ?? clause, clause)
      || overtObject && verb && !selectsFiniteClause(verb) && !takesRecipientClause(verb) && !isReportingVerb(verb)) return;
    // A zero-complementizer subject gap belongs inside the embedded clause.
    if (!clause.children.some(child => ['NP', 'PRP', 'EX', 'SBAR', 'S'].includes(child.label))) return complement ? undefined : clause;
    return extractionSite(embedded, overtObject, wh, shared);
  }
  return !hasComplement(vp) || overtObject && (objectBeforePreposition(vp) || allowsObjectBeforeAdjunct(vp)
    || (wh?.label === 'NP' || wh?.label === 'WHNP') && nominalObjectGap(wh, vp, true)
    || doubleObjectPosition(vp, wh) !== undefined) ? vp : undefined;
}

// A shared object requires a vacant slot in *each* predicate. Check
// both arms before wrapping a flat coordination or inserting any gap.
function sharedObjectSites(site: RawNode, wh?: RawNode) {
  const at = site.children.findIndex(child => child.label === 'CC' || child.label === 'CONJP');
  if (site.label !== 'VP' || at < 0) return [site];
  if (temporalWh(wh) || !/^(?:and|or|nor|but)$/u.test(leftmostWord(site.children[at]))) return [];
  const branches = [site.children.slice(0, at), site.children.slice(at + 1)].map(parts =>
    parts.length === 1 && parts[0].label === 'VP' ? parts[0] : { label: 'VP', children: parts });
  const targets: RawNode[] = [];
  for (const branch of branches) {
    if (!branch.children.some(part => /^VB/u.test(part.label) || part.label === 'VP')) return [];
    const target = extractionSite(branch, true, wh);
    if (target?.label !== 'VP' || !objectFrame(contentVerbWord(target))
      || target.children.some(part => part.label === 'NP' || part.label === 't' || isTraceLabel(part.label))) return [];
    targets.push(target);
  }
  site.children = [branches[0], site.children[at], branches[1]];
  return targets;
}

// "Where ... from?" leaves a complement inside a preposition.
// Without an overt preposition the ordinary adverbial gap suffices.
function adverbPreposition(wh: RawNode | undefined, vp: RawNode) {
  if (wh?.label !== 'WHADVP' || wh.children.length !== 1) return;
  const marker = leftmostWord(wh);
  if (marker !== 'where' && marker !== 'when') return;
  return contentVerbPhrase(vp).children.find(part => part.label === 'PP' && part.children.length === 1
    && /^(?:IN|TO)$/u.test(part.children[0].label)
    && (marker === 'where' ? /^(?:from|to|at)$/u : /^(?:from|until|since)$/u).test(leftmostWord(part)));
}

// Reason and free locative/manner adjuncts can modify the complete
// proposition. Keep selected complements and infinitival adjuncts low.
function insertWhAdjunct(vp: RawNode, wh: RawNode, gap: RawNode, clausal = false) {
  const adverb = wh.label === 'WHADVP';
  const part = { label: adverb ? 'ADVP' : 'PP', children: [gap] };
  const marker = leftmostWord(wh);
  // Manner and location can describe a passive event. Keep the object
  // with its transitive predicate and a directional goal with its path.
  const event = (marker === 'how' || marker === 'where') && passiveParticiple(vp);
  const manner = marker === 'how' && vp.children.some(child => child.label === 'NP');
  const verb = marker === 'where' ? contentVerbWord(vp) : '';
  const locative = verb && (selectsObjectPP(verb, 'at')
    || vp.children.some(child => child.label === 'PP' && /^(?:into|onto)$/u.test(leftmostWord(child)))
    || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => /^(?:appear|arise|exist|happen|occur)$/u.test(lemma)));
  const high = adverb && wh.children.length === 1 && (marker === 'why'
    || clausal && isFiniteVerbPhrase(vp) && !event && !manner && !locative);
  if (high) vp.children.unshift(part);
  else vp.children.push(part);
}

function isAdverbialWh(node: RawNode): boolean {
  return node.label === 'WHADVP' && (node.children.length === 1 || node.children.some(part => part.label === 'CC')
    || firstWord(node)?.label.toLocaleLowerCase('en') === 'how' && node.children.some(child => ['ADJP', 'ADVP'].includes(child.label)));
}

// A fronted interval leaves an optional experiencer beside take.
// Require the expletive and its own auxiliary chain, not a prior clause.
function frontedDuration(keys: string[], start: number) {
  let i = start - 1;
  while (i >= 0 && auxiliaryWords.test(keys[i])) i--;
  if (keys[i--] !== 'it') return false;
  while (i >= 0 && auxiliaryWords.test(keys[i])) i--;
  return keys[i] === 'long' ? keys[i - 1] === 'how'
    : keys[i - 2] === 'how' && /^(?:many|much)$/u.test(keys[i - 1]) && isDurationNoun(keys[i]);
}

function temporalWh(wh: RawNode | undefined) {
  if (wh?.label !== 'WHNP' || !/^(?:what|which|how)$/u.test(leftmostWord(wh))) return false;
  const nominal = wh.children.find(part => part.label === 'NOM' || part.label === 'NP');
  if (!nominal) return false;
  const head = leftmostWord(headWord(nominal));
  return leftmostWord(wh) === 'how' ? isDurationNoun(head) || head === 'times' : timeNouns.has(head);
}

// A time nominal can also be an argument ("which day did she choose").
// Prefer an adjunct only for event timing or an already filled object.
const timedEvents = new Set('arrive begin call close come compete depart die end finish graduate happen land leave meet occur open return sleep start stay stop wake work'.split(' '));
function temporalWhSite(wh: RawNode | undefined, vp: RawNode, site: RawNode | undefined, passive: RawNode | undefined) {
  if (!temporalWh(wh)) return;
  if (wh && leftmostWord(wh) === 'how') {
    const matrix = contentVerbPhrase(vp);
    const word = contentVerbWord(matrix);
    if (isDurationTake(word) && isDurationNoun(leftmostWord(headWord(wh)))) return;
    if (leftmostWord(headWord(wh)) === 'times'
      || [word, ...fallbackLemmas(word, 'verb')].some(lemma => durationPredicates.has(lemma))) return matrix;
  }
  if (site && site.label !== 'VP') return;
  const target = site ?? contentVerbPhrase(vp);
  const verb = contentVerbWord(target);
  if (beWords.has(verb)) return;
  if ((target === passive || target.children.some(child => child.label === 'NP')) && !takesDoubleObject(verb)
    || describesMotion(verb) || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => timedEvents.has(lemma))) return target;
}

// A fronted predicative adjective leaves an AP slot after the copula, not an adverbial slot.
function copularGapSite(clause: RawNode, vp: RawNode | undefined): RawNode | undefined {
  const site = vp ? extractionSite(vp) : clause;
  if (!site?.children.some(child => /^VB/u.test(child.label) && beWords.has(auxiliaryKey(firstWord(child)?.label ?? '')))) return;
  if (site.children.some(part => part.label === 'ADVP' && locativeAdverb.test(leftmostWord(headWord(part))))) return;
  if (site.label === 'VP') return !hasComplement(site) ? site : undefined;
  if (site.label === 'SQ' && site.children.filter(child => child.label === 'NP').length === 1 && !site.children.some(child => ['VP', 'ADJP', 'PP'].includes(child.label))) return site;
}

// A fronted predicate can leave its complement in situ. In "how easy
// is it to read ...", the gap precedes the infinitive and belongs to be.
function degreeCopula(wh: RawNode, clause: RawNode) {
  if (leftmostWord(wh) !== 'how' || !['ADJP', 'ADVP'].includes(wh.children[1]?.label)) return;
  const subject = clause.children.find(part => part.label === 'NP');
  if (!subject) return;
  const predicate = clause.label === 'SQ' && beWords.has(leftmostWord(clause))
    ? clause : clause.children.find(part => part.label === 'VP');
  if (!predicate || !beWords.has(leftmostWord(predicate))) return;
  const word = leftmostWord(headWord(wh.children[1]));
  if (wh.children[1].label === 'ADVP' && !/^(?:far|close|high|low|deep|early|late|fast|long|hard|well)$/u.test(word)) return;
  return { predicate, subject, word };
}

function degreeComplement(word: string, part: RawNode) {
  if (part.label === 'PP') {
    const prep = leftmostWord(part);
    return selectsAdjectivePreposition(word, prep) || prep === 'for' && selectsAdjectivalForClause(word)
      || temporalMarkers.has(prep) && word !== 'long';
  }
  if (part.label === 'VP' && infinitiveMarker(part) >= 0) return infinitiveAdjective.test(word) || licensesInfinitiveExtraposition(word);
  if (part.label !== 'SBAR' || part.children[1]?.label !== 'S') return false;
  const marker = leftmostWord(part);
  return marker === 'for' ? selectsAdjectivalForClause(word) && part.children[1].children.some(node => node.label === 'VP' && infinitiveMarker(node) >= 0)
    : marker === 'that' && selectsAdjectivalThat(word);
}

function normalizeDegreeQuestion(children: RawNode[]) {
  const [wh, clause] = children;
  if (wh?.label !== 'WHADVP' || !clause || !['S', 'SQ'].includes(clause.label)) return;
  // With an adverb of manner a postnominal adjective is the overt
  // predicate ("how closely is X related to Y"), not part of X.
  const inverted = clause.children[1];
  if (clause.label === 'SQ' && clause.children.length === 2 && beWords.has(leftmostWord(clause))
    && inverted?.label === 'NP' && inverted.children.length === 2 && inverted.children[0].label === 'NP'
    && inverted.children[1].label === 'ADJP' && wh.children[1]?.label === 'ADVP' && /ly$/u.test(leftmostWord(wh.children[1]))) {
    clause.children.splice(1, 1, ...inverted.children);
  }
  const frame = degreeCopula(wh, clause);
  if (!frame) return;
  const { predicate, subject, word } = frame;
  // A non-adverbial degree word such as "old" still supplies the
  // predicate when the subject has a PP postmodifier.
  const location = predicate.children[2];
  if (predicate === clause && predicate.children.length === 3 && location?.label === 'PP'
    && location.children[1]?.label === 'NP' && !degreeComplement(word, location)
    && !/^(?:PRP|NNP|EX)$/u.test(leftmostTag(subject)) && (selectsNominalPreposition(leftmostWord(headWord(subject)), leftmostWord(location))
      || wh.children[1].label === 'ADJP' && !/^(?:long|early|late|fast|hard|well)$/u.test(word))) {
    predicate.children.splice(1, 2, { label: 'NP', children: [subject, location] });
    return;
  }
  const [nominal, complement] = subject.children;
  // A time clause after the inverted subject ordinarily modifies the
  // predication. Keep relatives on temporal antecedents such as "the day".
  if (clause === predicate && subject === clause.children.at(-1) && subject.children.length === 2
    && nominal.label === 'NP' && complement.label === 'SBAR' && complement.children.length === 2) {
    const [marker, body] = complement.children;
    const temporal = body.label === 'S' && (leftmostWord(marker) === 'when' || temporalMarkers.has(leftmostWord(marker)))
      && !timeNouns.has(leftmostWord(headWord(nominal)));
    if (temporal || leftmostTag(nominal) === 'PRP' && degreeComplement(word, complement)) {
      if (marker.label === 'WHNP' && leftmostWord(marker) === 'that' && marker.children.length === 1) {
        complement.children = [{ ...marker.children[0], label: 'IN' }, body];
      }
      clause.children.splice(-1, 1, nominal, complement);
    }
  }
  // Flat adverbs alternate with predicative adjectives. A selected
  // PP distinguishes "how close is X to Y" from "how long was X in Y".
  const degree = wh.children[1];
  if (degree.label === 'ADVP' && degree.children.length === 1 && degree.children[0].label === 'RB'
    && predicate.children.some(part => part.label === 'PP' && degreeComplement(word, part))) {
    degree.label = 'ADJP';
    degree.children[0].label = 'JJ';
  }
  const tail = predicate.children.at(-1);
  if (tail?.label !== 'VP' || tail.children.length !== 2 || !selectsAdjectivalForClause(word)) return;
  const [pp, infinitive] = tail.children;
  if (pp.label === 'PP' && pp.children.length === 2 && leftmostWord(pp) === 'for' && pp.children[1].label === 'NP'
    && infinitive.label === 'VP' && infinitiveMarker(infinitive) >= 0) {
    predicate.children.splice(-1, 1, { label: 'SBAR', children: [pp.children[0], { label: 'S', children: [pp.children[1], infinitive] }] });
  }
}

function whPredicateSite(wh: RawNode | undefined, clause: RawNode, vp: RawNode | undefined) {
  if (!wh) return;
  if (wh.label === 'WHNP') {
    const frame = whCopulaFrame(clause);
    if (!frame || frame.adjective || !/^(?:who|what|which|whose)$/u.test(leftmostWord(wh))
      || frame.nominal.children.some(part => part.label === 'EX' || isTraceLabel(part.label))) return;
    const position = clause.children.indexOf(frame.nominal) + 1;
    // A negative or a focus adverb may precede the subject. The nominal
    // predicate follows that subject and precedes trailing adjuncts.
    return { host: clause, label: 'NP', position };
  }
  if (wh.label !== 'WHADJP' && !(wh.label === 'WHADVP' && ['how', 'where', 'when'].includes(leftmostWord(wh)))) return;
  const frame = degreeCopula(wh, clause);
  if (wh.children[1]?.label === 'ADVP' && /ly$/u.test(leftmostWord(wh.children[1]))) return;
  let host: RawNode | undefined;
  if (frame && wh.children[1].label === 'ADJP') {
    const tail = frame.predicate.children.slice(frame.predicate === clause ? 2 : 1);
    if (tail.length && tail.every((part, i) => degreeComplement(frame.word, part)
      || part.label === 'SBAR' && adverbialClause(frame.predicate, part)
      || i === 1 && frame.word === 'far' && leftmostWord(tail[0]) === 'from' && part.label === 'PP' && leftmostWord(part) === 'to')) host = frame.predicate;
  }
  host ??= copularGapSite(clause, vp);
  if (!host) return;
  const label = ['where', 'when'].includes(leftmostWord(wh)) ? 'PP' : 'ADJP';
  const edge = host.children.findIndex(part => ['VP', 'SBAR', 'PP', 'ADVP', 'NP-TMP'].includes(part.label));
  return { host, label, position: edge < 0 ? host.children.length : edge };
}

function insertPredicateGap(site: NonNullable<ReturnType<typeof whPredicateSite>>, gap: RawNode) {
  site.host.children.splice(site.position, 0, { label: site.label, children: [gap] });
}

// A trace is the empty node the moved constituent left behind; it is filled in by the index pass.
function trace(): RawNode {
  return { label: 't', children: [] };
}

// A nominal object precedes trailing adjuncts at its own extraction site.
function insertNominalGap(site: RawNode, gap: RawNode, wh?: RawNode) {
  if (site.label === 'S') { site.children.unshift(gap); return; }
  if (openCleft(site)) { site.children.splice(1, 0, gap); return; }
  if (prepositionGap(site)) {
    if (site.label !== 'PP' || site.children[0].label === 'JJ') { site.label = 'PP'; site.children[0].label = 'IN'; }
    site.children.push(gap);
    return;
  }
  if (wh && temporalWh(wh) && isDurationTake(contentVerbWord(site))) {
    const activity = site.children.findIndex(child => child.label === 'VP' && infinitiveMarker(child) >= 0 || child.label === 'SBAR');
    if (activity > 0) { site.children.splice(activity, 0, gap); return; }
  }
  const doubleObject = doubleObjectPosition(site, wh);
  if (doubleObject !== undefined) { site.children.splice(doubleObject, 0, gap); return; }
  if (particleWithLocativeObject(site)) {
    const [, particle, object] = site.children;
    site.children.splice(1, 2, gap, { label: 'PP', children: [{ ...particle.children[0], label: 'IN' }, object] });
    return;
  }
  const verb = site.children.findIndex(child => /^VB/u.test(child.label));
  for (const part of site.children) if (calendarModifier(part)) part.label = 'NP-TMP';
  const adjunct = verb < 0 ? -1 : site.children.findIndex((child, index) =>
    index > verb && (['ADVP', 'NP-TMP', 'PP'].includes(child.label) || adverbialClause(site, child) || asAsideBody(child)
      || child.label === 'VP' && (infinitiveMarker(child) >= 0 || /^(?:VB|VBG)$/u.test(leftmostTag(child)))
      || child.label === 'S' && child.children.length === 1 && child.children[0].label === 'VP'
        && (infinitiveMarker(child.children[0]) >= 0 || leftmostTag(child) === 'VBG')));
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
    && passive.children.some(child => child.label === 'VBN' && isImpersonalReport(firstWord(child)?.label ?? ''));
}

// A stranded preposition or a concrete antecedent with a transitive reading supports relative that.
const objectActions = new Set('borrow build buy carry choose clean collect design fix lend make open own paint purchase read repair replace return sell use visit wash wear write'.split(' '));
const writtenObjects = new Set('article document essay letter manuscript message note paper poem report story text'.split(' '));
const pursuitActions = new Set(['chase', 'pursue']);
const nominalRelativeActions = new Set('catch eat fill follow grow hunt inspect observe pack plant print see study train watch'.split(' '));
const contentObjectActions = new Set('discover discuss express find make propose reject reveal revise write'.split(' '));
// Keep lexical headwords distinct from similar inflections ("seed" vs
// "see"). Absence of a bare frame is evidence, not a hard parse veto.
function objectFrame(word: string) {
  const key = auxiliaryKey(word);
  if (fallbackVerbReadings.has(key)) return directObjectFrames.get(key);
  for (const lemma of fallbackLemmas(key, 'verb')) {
    const frame = directObjectFrames.get(lemma);
    if (frame) return frame;
  }
}
function needsVerbComplement(word: string) {
  return objectFrame(word) === 'noBareFrame';
}

// With two available frames, a verb like "helps" can close a finite
// complement. An ordinary plural object should stay inside the gerund.
function prefersFiniteActivity(governor: string, predicate: string) {
  if (![governor, ...fallbackLemmas(governor, 'verb')].some(lemma => finiteActivitySelectors.has(lemma))) return false;
  const frame = objectFrame(predicate);
  if (frame === 'noBareFrame' || fallbackLemmas(predicate, 'noun').some(lemma => artifactNouns.has(lemma))) return false;
  if (!frame && !fallbackHeadword(predicate, 'noun')) return true;
  const readings = new Map(fallbackPos(predicate));
  return (readings.get('verb') ?? 0) > (readings.get('noun') ?? 0);
}

function adjunctAntecedent(noun: string) {
  return timeNouns.has(noun) || /^(?:reason|way|place|spot|location)$/u.test(noun);
}

function nominalObjectGap(antecedent: RawNode, site: RawNode, allowAdjuncts = false) {
  if (site.label !== 'VP' || passiveParticiple(site) || !site.children.some(child => /^VB/u.test(child.label))) return false;
  const noun = leftmostWord(headWord(antecedent));
  if (adjunctAntecedent(noun) || namedDays.test(noun) || deicticDays.has(noun)
    || calendarMonth(noun) >= 0) return false;
  const verb = contentVerbWord(site);
  // A following non-selected PP need not fill a transitive verb's
  // object slot. Never cross an overt argument or another gap.
  if (hasComplement(site) && (!allowAdjuncts || site.children.some(part => part.label === 'VP' || isTraceLabel(part.label)
    || complementLabels.has(part.label) && (part.label !== 'PP' || !/^(?:at|for|from|in|on|to|with|during|after|before|by)$/u.test(leftmostWord(part))
      || selectsPrepositionalVerb(verb, leftmostWord(part)))))) return false;
  if (propositionalNoun.test(noun)) return allowAdjuncts && [verb, ...fallbackLemmas(verb, 'verb')].some(word => contentObjectActions.has(word));
  if (auxiliaryWords.test(verb)) return allowAdjuncts && doWords.has(verb);
  const frame = objectFrame(verb);
  // A noun denoting a proposition can introduce a complete statement.
  // An alternating verb alone cannot disambiguate this reading.
  if (frame !== 'noBareFrame' && (/^(?:reports?|stor(?:y|ies)|messages?|announcements?|statements?|warnings?|opinions?|views?|proof|knowledge|information)$/u.test(noun)
    || evaluativeNoun.test(noun) && /^(?:a|an|no)$/u.test(leftmostWord(antecedent))
      && ![verb, ...fallbackLemmas(verb, 'verb')].some(word => contentObjectActions.has(word)))) return false;
  return Boolean(frame);
}
function supportsObjectRelative(antecedent: RawNode, site: RawNode) {
  const noun = headWord(antecedent).label.toLowerCase();
  const verb = firstWord(site.children.find(child => /^VB/u.test(child.label)))?.label.toLowerCase();
  const readings = verb ? [verb, ...fallbackLemmas(verb, 'verb')] : [];
  if (site.label === 'PP') return true;
  if (propositionalNoun.test(noun)) return readings.some(word => contentObjectActions.has(word));
  if (verb && (takesObjectControl(verb) || useVerb.test(verb)) && site.children.some(part => part.label === 'VP' && infinitiveMarker(part) >= 0)) return true;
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

// Without a comma a fronted condition can absorb the entire main
// clause as a contact relative. Require a second finite subject–verb
// pair, no selected missing argument and an independent chart boundary.
function recoverFrontedClause(input: string, root: RawNode) {
  const [marker, body, ...tail] = root.children;
  if (root.label !== 'SBAR' || marker?.label !== 'IN' || !independentPredicate(body)
    || !/^(?:if|unless|although|though|while|because|after|before|once|until)$/u.test(leftmostWord(marker))
    || tail.some(node => node.label !== '.')) return;
  const vp = verbPhraseOf(body);
  const object = vp && contentVerbPhrase(vp).children.at(-1);
  if (object?.label !== 'NP' || object.children.length !== 2) return;
  const [noun, modifier] = object.children;
  if (noun.label !== 'NP' || modifier.label !== 'SBAR' || modifier.children.length !== 1) return;
  const clause = modifier.children[0];
  const predicate = verbPhraseOf(clause);
  if (!predicate || !independentPredicate(clause)) return;
  const site = contentVerbPhrase(predicate);
  if (!hasComplement(site) && (needsVerbComplement(contentVerbWord(site)) || supportsObjectRelative(noun,site))) return;
  let chart: RawNode;
  try { chart = parseTaggedSentence(input); } catch { return; }
  const [adjunct, matrix] = chart.children;
  if (chart.label !== 'S' || adjunct?.label !== 'SBAR' || !independentPredicate(adjunct.children[1])
    || !independentPredicate(matrix) || relativeBoundaryWords(chart) !== relativeBoundaryWords(root)
    || relativeBoundaryWords(matrix) !== relativeBoundaryWords(clause)) return;
  // Keep the model's internal modifiers, tags and original punctuation.
  Object.assign(object,noun);
  return indexMovement({ label: 'S', children: [{ label: 'SBAR', children: [marker,body] },clause,...tail] }, 'model');
}

export function recoverModelRelativeBoundary(input: string, root: RawNode) {
  const fronted = recoverFrontedClause(input,root);
  if (fronted) return fronted;
  const [modelSubject, modelPredicate, ...rest] = root.children;
  // Some models bury the main verb in a relative after inverted do, or leave
  // the final predicate outside SQ. Require a complete, aligned WH analysis.
  if (['SBARQ', 'SBAR'].includes(root.label) && modelSubject?.label === 'WHNP'
    && ['SQ', 'S'].includes(modelPredicate?.label) && doWords.has(leftmostWord(modelPredicate))
    && (rest.some(part => part.label === 'VP') || modelPredicate.children.length === 1
      && modelPredicate.children[0].children.some(part => part.label === 'NP' && part.children.some(child => child.label === 'SBAR')))) {
    let chart: RawNode;
    try { chart = parseTaggedSentence(input); } catch { return; }
    const question = chart.label === 'SBARQ' ? chart : chart.children.find(part => part.label === 'SBARQ');
    const sq = question?.children.find(part => part.label === 'SQ');
    if (sq && sq.children.some(part => part.label === 'NP') && sq.children.some(part => part.label === 'VP' && leftmostTag(part) === 'VB')
      && labelIndex(firstWord(question)?.label ?? '') && relativeBoundaryWords(chart) === relativeBoundaryWords(root)) return chart;
  }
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
  // An isolated NP can hide the sentence's last finite verb inside
  // its relative ("the student who is here left"). Require an already
  // complete relative and the same independent matrix predicate.
  if (vp.children.length === 3 && whCategory === 'WHNP' && relativeVerb && /^VB/u.test(relativeVerb.label)
    && (possibleMain.label === 'NP' && possibleObject.label === 'S' && leftmostTag(possibleObject) === 'JJ'
      || possibleMain.label === 'ADVP' && locativeAdverb.test(leftmostWord(possibleMain))
        && possibleObject.label === 'VP' && leftmostTag(possibleObject) === 'VBN')
    && terminalCount(possibleObject) === 1 && irregularPast.includes(leftmostWord(possibleObject))) {
    let chart: RawNode;
    try { chart = parseTaggedSentence(input); } catch { return; }
    const [subj, main] = chart.children;
    if (chart.label === 'S' && subj?.label === 'NP' && subj.children.at(-1)?.label === 'SBAR'
      && main && isFiniteVerbPhrase(main) && relativeBoundaryWords(main) === relativeBoundaryWords(possibleObject)
      && relativeBoundaryWords(chart) === relativeBoundaryWords(root)) return chart;
  }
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

// A model may attach a cleft relative beside its focus, inside "it",
// or parse its relativizer as the demonstrative subject of a finite S.
function recoverCleft(clause: RawNode, question: boolean) {
  const inverted = clause.label === 'SQ';
  let subject = clause.children[inverted ? 1 : 0];
  const vp = inverted ? clause : clause.children[1];
  if (inverted && !question || subject?.label !== 'NP' || leftmostWord(subject) !== 'it'
    || !vp || !['VP', 'SQ'].includes(vp.label) || !beWords.has(leftmostWord(vp))) return;
  const [copula] = vp.children;
  const parts = vp.children.slice(inverted ? 2 : 1);
  // "Who was [it that ...]?" has an expletive followed by the cleft clause.
  const assemble = () => inverted ? { label: 'SQ', children: [copula, subject, ...parts] }
    : { label: 'S', children: [subject, { label: 'VP', children: [copula, ...parts] }, ...clause.children.slice(2)] };
  if (!parts.length && question && subject.children.length === 2 && subject.children[0].label === 'NP'
    && subject.children[1].label === 'SBAR') {
    parts.push(subject.children[1]);
    subject = subject.children[0];
    if (parts[0].children[0]?.label === 'WHNP') return assemble();
  }
  if (subject.children.length !== 1) return;
  const [article, noun] = parts[0]?.children ?? [];
  if (question && parts.length === 1 && parts[0].label === 'NP' && parts[0].children.length === 2
    && article.label === 'DT' && leftmostWord(article) === 'that' && noun.label === 'NN'
    && (irregularPast.includes(leftmostWord(noun)) || /ed$/u.test(leftmostWord(noun)) && attestedLexicalVerb(leftmostWord(noun)))) {
    parts.splice(0, 1, { label: 'NP', children: [article] }, { label: 'VP', children: [{ ...noun, label: 'VBD' }] });
  }
  const relative = parts.at(-1);
  let marker: RawNode, body: RawNode;
  if (parts.length === 2 && question && isThatDemonstrative(parts[0]) && relative && isFiniteVerbPhrase(relative)) {
    marker = parts[0].children[0];
    body = { label: 'S', children: [relative] };
    parts.shift();
  } else {
    if (relative?.label !== 'SBAR') return;
    const before = parts.slice(0, -1).filter(p => ![',', 'PRN', 'ADVP'].includes(p.label));
    const focus = before.length === 1 && before[0].label === 'NP' ? before[0] : undefined;
    if (!focus && (!question || before.length)) return;
    if (focus) {
      const head = leftmostWord(headWord(focus));
      if (propositionalNoun.test(head) || adjunctAntecedent(head) || /^(?:a|an|no)$/u.test(leftmostWord(focus))) return;
    }
    const [first, second] = relative.children;
    if (relative.children.length === 2 && isThatDemonstrative(first) && isFiniteVerbPhrase(second)) {
      marker = first.children[0];
      body = { label: 'S', children: [second] };
    } else if (relative.children.length === 1 && first.label === 'S' && isThatDemonstrative(first.children[0])) {
      marker = first.children[0].children[0];
      body = { label: 'S', children: first.children.slice(1) };
    } else if (relative.children.length === 2 && first.label === 'IN' && leftmostWord(first) === 'that' && second.label === 'S') {
      marker = first;
      body = second;
      if (body.children.some(part => part.label === 'NP')) {
        const predicate = verbPhraseOf(body);
        const site = predicate && extractionSite(predicate, true, focus);
        if (!site || focus && !supportsObjectRelative(focus, site) && !nominalObjectGap(focus, site, true)) return;
      }
    } else return;
    if (!body.children.some(isFiniteVerbPhrase)) return;
  }
  const wh = { label: 'WHNP', children: [{ ...marker, label: 'WDT' }] };
  parts[parts.length - 1] = { label: 'SBAR', children: [wh, body] };
  return assemble();
}

// A PTB adapter may leave the final verb of a selected finite clause in
// its participial reading. Only a past-tense homograph can supply tense.
function modelPastHead(vp: RawNode) {
  const head = vp.children.find(part => part.label !== 'ADVP' && part.label !== 'RB');
  if (vp.label !== 'VP' || head?.label !== 'VBN' || !singleWord(head)) return;
  const word = leftmostWord(head);
  if (irregularPast.includes(word) || /ed$/u.test(word) && !fallbackVerbReadings.has(word) && isAttestedParticiple(word)) return head;
}

function possibleFiniteSubject(node: RawNode) {
  return node.label === 'NP' && !(nominalHeadTag(node) === 'PRP' && /^(?:me|him|her|us|them)$/u.test(leftmostWord(node)));
}

// An incomplete temporal SBAR can trap the predicate in a subject NP,
// leaving its own finite verb to take the extracted object. Require two
// overt subjects, an open transitive predicate and an independent event.
function recoverWhTemporalClause(body: RawNode) {
  const [group, event] = body.children;
  if (body.children.length !== 2 || !['NP', 'S'].includes(group.label) || group.children.length !== 2
    || event.children.length !== 1 || !isFiniteVerbPhrase(event) && !modelPastHead(event)) return;
  const [subject, predicate] = group.children;
  const head = modelPastHead(predicate);
  const adjunct = predicate.children[1];
  if (!possibleFiniteSubject(subject) || !head || predicate.children.length !== 2 || !objectFrame(leftmostWord(head))
    || !['SBAR', 'PP'].includes(adjunct.label) || adjunct.children.length !== 2) return;
  const [marker, nominal] = adjunct.children;
  const word = leftmostWord(event);
  if (marker.label !== 'IN' || !temporalMarkers.has(leftmostWord(marker)) || !possibleFiniteSubject(nominal)
    || adjunct.label === 'PP' && group.label === 'NP' && isFiniteVerbPhrase(event) && objectFrame(word)
    || ![word, ...fallbackLemmas(word, 'verb')].some(lemma => timedEvents.has(lemma))) return;
  adjunct.label = 'SBAR';
  adjunct.children[1] = { label: 'S', children: [nominal, event] };
  body.children = [subject, predicate];
}

// Follow the selected complement spine of a nominal question. Do not
// enter relatives, adjuncts, quotation or object + participle frames.
function recoverWhComplement(vp: RawNode) {
  const frame = contentVerbPhrase(vp);
  const [head, complement] = frame.children;
  if (frame.children.length !== 2 || !/^VB/u.test(head.label)) return;
  const verb = leftmostWord(head);
  if (!selectsFiniteClause(verb)) return;
  const marker = complement.children[0];
  const marked = complement.label === 'SBAR' && complement.children.length === 2 && marker.label === 'IN' && leftmostWord(marker) === 'that';
  const body = complement.label === 'SBAR' && (marked || complement.children.length === 1) ? complement.children.at(-1)! : complement;
  if (complement.label === 'S' && (selectsObjectActivity(verb) || takesBareObject(verb) || selectsObjectPredicate(verb) || takesObjectControl(verb))) return;
  if (body.label !== 'S' && !(marked && body.label === 'NP')) return;
  if (body.label === 'S') recoverWhTemporalClause(body);
  const predicate = body.children.at(-1);
  if (predicate?.label !== 'VP' || !(body.children.length === 2 && possibleFiniteSubject(body.children[0])
    || !marked && body.children.length === 1)) return;
  const past = modelPastHead(predicate);
  if (past) {
    const word = leftmostWord(past);
    // An overt that + S already licenses the clause. With weaker
    // evidence require an open slot, possibly in a stranded PP.
    const stranded = predicate.children.some(part => part.label === 'PP' && part.children.length === 1 && /^(?:IN|TO)$/u.test(part.children[0].label));
    if (body.children.length === 2 && !(marked && body.label === 'S') && !stranded && (!objectFrame(word) && !selectsFiniteClause(word)
      || predicate.children.some(part => part.label === 'NP' && !calendarModifier(part)))) return;
    const adjunct = predicate.children.at(-1);
    if (adjunct?.label === 'SBAR' && temporalMarkers.has(leftmostWord(adjunct))) {
      const clause = adjunct.children[1];
      if (clause?.label === 'S' && clause.children.length === 2 && possibleFiniteSubject(clause.children[0])) {
        const finite = modelPastHead(clause.children[1]);
        if (finite) finite.label = 'VBD';
      }
    }
    past.label = 'VBD';
    body.label = 'S';
    if (marked) recoverThatPredicate(frame, head);
  }
  if (isFiniteVerbPhrase(predicate)) recoverWhComplement(predicate);
}

// The noun governed by a fronted wh determiner may be isolated as a
// FRAG. Require a complete inverted question on the far side of it.
function recoverWhPreposition(root: RawNode) {
  const [wh, fragment, next] = root.children;
  const determiner = wh?.children[1];
  if (wh?.label !== 'WHPP' || wh.children.length !== 2 || !/^(?:IN|TO)$/u.test(wh.children[0].label) || determiner?.label !== 'WHNP'
    || determiner.children.length !== 1 || determiner.children[0].label !== 'WDT' || fragment?.label !== 'FRAG') return;
  const [nominal, inner] = fragment.children;
  const clause = inner ?? next;
  if (nominal?.label !== 'NP' || nominal.children.length !== 1 || !/^(?:NN|NNS)$/u.test(nominal.children[0].label)
    || fragment.children.length > 2 || !root.children.slice(inner ? 2 : 3).every(part => part.label === '.')
    || !clause || !['SQ', 'VP'].includes(clause.label) || clause.children.length !== 3) return;
  const [operator, subject, predicate] = clause.children;
  if (!(operator.label === 'MD' || doWords.has(leftmostWord(operator))) || !possibleFiniteSubject(subject) || predicate.label !== 'VP'
    || leftmostTag(predicate) !== 'VB') return;
  determiner.children.push(...nominal.children);
  root.label = 'SBARQ';
  clause.label = 'SQ';
  root.children.splice(1, inner ? 1 : 2, clause);
}

// A matrix wh subject need not trigger inversion. Require a direct
// question and a finite predicate selecting its own content clause.
function recoverMatrixWhSubject(root: RawNode) {
  if (!['S', 'SBAR', 'SBARQ'].includes(root.label) || ![3, 4].includes(root.children.length)) return;
  const [subject, middle] = root.children;
  const stop = root.children.at(-1)!;
  if (!['NP', 'WHNP'].includes(subject.label) || stop.label !== '.' || singleWord(stop) !== '?') return;
  const frame = root.children.at(-2)!;
  if (root.label === 'SBARQ' && subject.label === 'WHNP' && frame.label === 'SQ' && root.children.length === 3) return;
  const predicate = frame.label === 'SQ' && frame.children.length === 1 ? frame.children[0] : frame;
  if (!isFiniteVerbPhrase(predicate)) return;
  const vp = contentVerbPhrase(predicate);
  const content = vp.children.at(-1);
  if (!selectsFiniteClause(contentVerbWord(vp)) || content?.label !== 'SBAR') return;
  const clause = content.children.at(-1);
  const marker = content.children[0];
  if (clause?.label !== 'S' || !clause.children.some(possibleFiniteSubject) || !(content.children.length === 1
    || content.children.length === 2 && marker.label === 'IN' && leftmostWord(marker) === 'that')) return;
  const lower = verbPhraseOf(clause);
  if (!lower || !isFiniteVerbPhrase(lower) && !modelPastHead(lower)) return;
  // A separately projected subject relative already owns its trace.
  const relative = root.children.length === 4 ? middle : undefined;
  if (relative && !(relative.label === 'SBAR' && relative.children[0]?.label === 'WHNP'
    && relative.children[1]?.label === 'S' && relative.children[1].children[0]?.label === 't')) return;
  let nominal = subject;
  while (['NP', 'WHNP'].includes(nominal.children[0]?.label) && nominal.children.slice(1).every(part => part.label === 'PP')) {
    nominal = nominal.children[0];
  }
  const determiner = nominal.children[0];
  if (!determiner || !['DT', 'WDT', 'WP$', 'PRP$'].includes(determiner.label) || !/^(?:which|whose)$/u.test(leftmostWord(determiner))) return;
  const head = nominal.children.at(-1)!;
  const partitive = head === determiner && leftmostWord(head) === 'which' && subject.children[1]?.label === 'PP'
    && leftmostWord(subject.children[1]) === 'of' && subject.children[1].children[1]?.label === 'NP';
  const noun = head.label === 'PRP' && fallbackHeadword(leftmostWord(head), 'noun')
    && !closed.some(([tag, words]) => tag === 'PRP' && words.includes(leftmostWord(head)));
  if (!partitive && !noun && !/^NN/u.test(head.label)) return;
  if (noun) head.label = 'NN';
  determiner.label = leftmostWord(determiner) === 'whose' ? 'WP$' : 'WDT';
  const wh = { label: 'WHNP', children: relative ? [subject, relative] : subject.children };
  root.label = 'SBARQ';
  root.children.splice(0, root.children.length, wh, { label: 'S', children: [predicate] }, stop);
}

function recoverModelQuestion(question: RawNode) {
  const [wh, clause] = question.children;
  if (wh?.label !== 'WHNP' || !['S', 'SQ'].includes(clause?.label)) return;
  const vp = verbPhraseOf(clause);
  if (!vp || !clause.children.some(possibleFiniteSubject)) return;
  const [determiner, noun] = wh.children;
  if (wh.children.length === 2 && determiner.label === 'WDT' && noun.label === 'VBZ'
    && !leftmostWord(noun).endsWith('s') && fallbackHeadword(leftmostWord(noun), 'noun')) noun.label = 'NN';
  recoverWhComplement(vp);
  // Both conjuncts under inverted do or a modal must be bare
  // verbs. Leave nominal complements and mixed frames intact.
  const [first, conjunction, second] = vp.children;
  if (clause.label === 'SQ' && (doWords.has(leftmostWord(clause)) || clause.children[0].label === 'MD')
    && vp.children.length === 3 && first.label === 'VB' && conjunction.label === 'CC' && second.label === 'NN'
    && /^(?:and|or)$/u.test(leftmostWord(conjunction)) && objectFrame(leftmostWord(first))
    && directObjectFrames.has(leftmostWord(second))) second.label = 'VB';
}

/**
 * Adds movement traces and coindexes each with its antecedent. The pass runs after the tree is
 * complete because a trace's position depends on the clause shape: an object relative puts it at
 * the end of the verb phrase, a passive puts it in the object slot of the participle, and a
 * subject gap puts it at the left edge of the clause.
 */
export function indexMovement(root: RawNode, source: 'chart' | 'model' = 'chart'): RawNode {
  const pairs: { trace: RawNode; filler: RawNode; passive?: boolean }[] = [];
  const reserved = new Set<number>();
  const bindObject = (site: RawNode, filler: RawNode, wh?: RawNode) => {
    for (const target of sharedObjectSites(site, wh)) {
      const gap = trace();
      insertNominalGap(target, gap, wh);
      pairs.push({ trace: gap, filler });
    }
  };
  // Nested clauses and nominals own their extraction gaps.
  // The patient slot in a passive is independent of a WH adjunct.
  const lowerHasTrace = (node: RawNode, adjunct = false): boolean => node.children.some(child =>
    isTraceLabel(child.label) || pairs.some(pair => pair.trace === child && !(adjunct && pair.passive))
    || !['NP', 'SBAR', 'S', 'SQ', 'SBARQ'].includes(child.label) && lowerHasTrace(child, adjunct));
  const walk = (node: RawNode, insideNominal: boolean, previous?: RawNode, parent?: RawNode, selected = false, whScope = false): RawNode => {
    if (node.label === 'S' || node.label === 'SQ') node = recoverCleft(node, whScope) ?? node;
    const originalIndex = labelIndex(node.label);
    if (originalIndex !== undefined) reserved.add(originalIndex);
    const children: RawNode[] = [];
    // Retain the host across delimiters and coordinated questions.
    const nominal = node.label === 'NP' || insideNominal && (node.label === 'SBAR' || node.label === 'PRN');
    const question = node.label === 'SBAR' && node.children[0]?.label === 'SBAR'
      && node.children.some(child => child.label === 'CC') && (selected || !!parent && selectsContentClause(parent, node));
    // A questioned cleft can be embedded under a bridge verb.
    // Do not carry that question through nominal or adjunct islands.
    const fronted = (node.label === 'SBAR' || node.label === 'SBARQ') && node.children[0]?.label === 'WHNP'
      || whScope && (node.label === 'S' || node.label === 'SQ' || node.label === 'VP' && selectsFiniteClause(contentVerbWord(node))
        || node.label === 'SBAR' && leftmostWord(node) === 'that')
        && !node.children.some(part => part.label === 'CC' || part.label === 'CONJP');
    node.children.forEach((child, index) => children.push(walk(child, nominal,
      node.label === 'NP' && children.length ? { label: 'NP', children: [...children] } : children[index - 1], node, question,
      fronted && (child.label !== 'S' || !delimitedClause(node, child, child)))));
    const copy: RawNode = { label: node.label, children };
    if (source === 'model' && !parent) recoverMatrixWhSubject(copy);
    if (source === 'chart' && copy.label === 'NP' && children.length === 2 && children[0].label === 'NP'
      && children[1].label === 'VP' && infinitiveMarker(children[1]) >= 0) {
      const site = infinitiveRelativeSite(children[0], children[1]);
      if (site) {
        const gap = trace();
        insertNominalGap(site, gap, children[0]);
        pairs.push({ trace: gap, filler: headWord(children[0]) });
        children[1] = { label: 'SBAR', children: [children[1]] };
      }
    }
    if (source === 'model' && (copy.label === 'SBARQ' || copy.label === 'SBAR')) {
      if (!parent && copy.label === 'SBAR') recoverWhPreposition(copy);
      recoverModelQuestion(copy);
    }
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
          || supportsObjectRelative(previous, site) || nominalObjectGap(previous, site, true) || doubleObjectPosition(site, previous) !== undefined
          || !propositionalNoun.test(leftmostWord(headWord(previous))) && !adjunctAntecedent(leftmostWord(headWord(previous)))
            && allowsObjectBeforeAdjunct(site))) {
          children[0] = { label: 'WHNP', children: [{ ...marker, label: 'WDT' }] };
        }
      }
      const wh = children.find(child => whLabels.has(child.label) || child.label === 'PP' && child.children.some(part => part.label === 'WHNP'));
      const word = wh ? firstWord(wh) : undefined;
      const thatRelative = (wh?.label === 'WHNP' || wh?.label === 'WDT') && word?.label.toLocaleLowerCase('en') === 'that';
      // The preceding nominal supplies its grammatical head, excluding postmodifiers.
      const headOfNominal = previous ? headWord(previous) : undefined;
      const filler = thatRelative ? word : fillerOf(wh) ?? (wh ? undefined : headOfNominal);
      const unmarked = !wh && insideNominal && previous?.label === 'NP' && (children.length === 1 && clause?.label === 'S'
        || children.length === 2 && subject?.label === 'NP' && predicate?.label === 'VP');
      const bareSite = unmarked && vp ? extractionSite(vp, true, previous) : undefined;
      const bareHead = !wh && insideNominal && headOfNominal ? auxiliaryKey(headOfNominal.label) : '';
      const zeroRelative = unmarked && bareSite && (supportsObjectRelative(previous, bareSite)
        || nominalObjectGap(previous, bareSite, true)
        || source === 'chart' && !propositionalNoun.test(bareHead) || allowsObjectBeforeAdjunct(bareSite) && !propositionalNoun.test(bareHead));
      const adjunctHost = adjunctAntecedent(bareHead);
      const markedAdjunct = !wh && marker?.label === 'IN' && leftmostWord(marker) === 'that';
      let zeroAdjunct = false;
      if (adjunctHost && vp && (unmarked || markedAdjunct) && !(bareSite && prepositionGap(bareSite))) {
        const verb = contentVerbWord(vp);
        zeroAdjunct = (unmarked && !zeroRelative || markedAdjunct && hasComplement(contentVerbPhrase(vp)))
          || timeNouns.has(bareHead) && [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => timedEvents.has(lemma))
          || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => /^(?:arise|arrive|come|go|happen|leave|live|occur|sleep|stay)$/u.test(lemma));
      }
      if (clause && vp && filler && (source === 'chart' || wh || zeroRelative || zeroAdjunct)) {
        // A zero relative puts the subject beside the verb phrase instead of inside an S node.
        const clauseIsPhrase = clause.label === 'VP';
        const hasSubject = clauseIsPhrase
          ? children.some(child => child !== clause && ['NP', 'PRP', 'EX'].includes(child.label))
          : clause.children.some(child => ['NP', 'PRP', 'EX'].includes(child.label));
        // A fronted wh-subject leaves a subject gap, not an object gap.
        // In an infinitival question the implicit subject is independent
        // of the WH phrase. Both VP and S(VP) occur in parser output.
        const infinitival = !hasSubject && wh && infinitiveMarker(vp) >= 0;
        const subjectless = clause.label === 'S' && !hasSubject && !infinitival;
        // The unresolved complementizer reading carries no movement index.
        const thatClause = children[0]?.label === 'IN' && (firstWord(children[0])?.label ?? '').toLocaleLowerCase('en') === 'that';
        const operatorMarked = !thatClause && (wh !== undefined || !children.some(child => child.label === 'IN'));
        // A reflexive subject marks an appositive ("she herself arrived"), not a relative clause.
        const subjectNode = clauseIsPhrase ? children.find(child => child !== clause && ['NP', 'PRP'].includes(child.label)) : clause.children.find(child => ['NP', 'PRP'].includes(child.label));
        const reflexive = /^(?:my|your|him|her|it|our|them)sel(?:f|ves)$/u.test((firstWord(subjectNode)?.label ?? '').toLocaleLowerCase('en'));
        const argument = (thatRelative || unmarked || insideNominal && wh?.label === 'WHNP' && word?.label.toLowerCase() === 'which') && previous?.label === 'NP' ? previous : wh;
        const site = extractionSite(vp, wh?.label === 'WHNP' || Boolean(zeroRelative), argument, wh?.label === 'WHNP');
        const timeSite = hasSubject && !insideNominal && wh && !lowerHasTrace(vp, true)
          && temporalWhSite(wh, vp, site, passiveParticiple(vp));
        const objectGap = (zeroRelative && !zeroAdjunct || wh?.label === 'WHNP') && operatorMarked && (hasSubject || infinitival)
          && !reflexive && site !== undefined && (!lowerHasTrace(site) || doubleObjectPosition(site, argument) !== undefined);
        // Relative adjuncts keep an adverbial or prepositional gap, never an object gap.
        // "About when ..." and "that is when ..." select a temporal
        // complement. An ordinary time adjunct needs no extra gap.
        const temporalComplement = word?.label.toLowerCase() === 'when' && !!parent && parent.children.length === 2
          && (parent.label === 'PP' && /^(?:about|of|over|on|from|by)$/u.test(leftmostWord(parent))
            || parent.label === 'VP' && beWords.has(leftmostWord(parent)));
        const selectedWhen = word?.label.toLocaleLowerCase('en') === 'when' && (infinitival || selected || temporalComplement || parent && previous?.label !== ','
          && (selectsContentClause(parent, node) || clausalSubject(parent) === node));
        const adverbialGap = wh && (wh.label === 'WHPP' || isAdverbialWh(wh) && (insideNominal || selectedWhen || word?.label.toLocaleLowerCase('en') !== 'when')) && !lowerHasTrace(vp, true);
        const predicateSite = whPredicateSite(wh, clause, vp);
        const preposition = adverbialGap && adverbPreposition(wh, vp);
        if (objectGap && !timeSite) bindObject(site!, filler, argument);
        else if (timeSite || adverbialGap || predicateSite || zeroAdjunct && hasSubject && !reflexive && !lowerHasTrace(vp)) {
          const gap = trace();
          if (timeSite) timeSite.children.push({ label: 'NP-TMP', children: [gap] });
          else if (preposition) preposition.children.push(gap);
          else if (predicateSite) insertPredicateGap(predicateSite, gap);
          else {
            const host = infinitival && word && /^(?:when|where)$/u.test(leftmostWord(word)) ? contentVerbPhrase(vp) : vp;
            if (zeroAdjunct || !wh) host.children.push({ label: 'ADVP', children: [gap] });
            else {
              // A manner clause governed by a preposition can describe
              // a transitive event under a modal ("on how we can build a shelter").
              const marker = leftmostWord(wh);
              const manner = marker === 'how' && hasSubject && parent?.label === 'PP'
                && contentVerbPhrase(host).children.some(part => part.label === 'NP');
              insertWhAdjunct(host, wh, gap, temporalComplement || marker === 'where' || marker === 'how' && !manner);
            }
          }
          pairs.push({ trace: gap, filler });
        } else if (subjectless && filler && (wh?.label === 'WHNP' || !wh && !insideNominal && previous !== undefined && ['NP', 'PRP'].includes(previous.label))) {
          // Only nominal operators can supply a subject. A preceding
          // object cannot turn "when asked" into a subject relative.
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
      const copular = !vp && clause?.label === 'SQ' && clause.children.some(part => /^VB/u.test(part.label) && beWords.has(leftmostWord(part)))
        && (clause.children.some(part => part.label === 'ADJP' || part.label === 'PP'
          || part.label === 'ADVP' && locativeAdverb.test(leftmostWord(headWord(part))))
          || wh?.label === 'WHADVP' && clause.children.filter(part => part.label === 'NP').length === 2);
      const filler = fillerOf(wh);
      if (wh && clause && filler) {
        const subjectless = !clause.children.some(child => ['NP', 'PRP', 'EX'].includes(child.label));
        const predicateSite = whPredicateSite(wh, clause, vp);
        if (predicateSite && !lowerHasTrace(predicateSite.host)) {
          const gap = trace();
          insertPredicateGap(predicateSite, gap);
          pairs.push({ trace: gap, filler });
        } else if (wh.label === 'WHNP' && subjectless) {
          const gap = trace();
          clause.children.unshift(gap);
          pairs.push({ trace: gap, filler });
        } else if (wh.label === 'WHNP' && clause.label === 'SQ' && clause.children.length === 3
          && beWords.has(leftmostWord(clause)) && clause.children[1].label === 'NP' && leftmostWord(clause.children[1]) === 'it'
          && clause.children[2].label === 'SBAR' && clause.children[2].children[0]?.label === 'WHNP') {
          const gap = trace();
          clause.children.splice(2, 0, gap);
          pairs.push({ trace: gap, filler });
        } else if (copular && !lowerHasTrace(clause)) {
          const site = wh.label === 'WHNP' ? copularArgumentSite(clause, wh)
            : wh.label === 'WHADVP' && leftmostWord(wh) === 'where'
              ? clause.children.find(part => part.label === 'PP' && part.children.length === 1 && leftmostWord(part) === 'from') : undefined;
          if (site || isAdverbialWh(wh)) {
            const gap = trace();
            if (site) insertNominalGap(site, gap, wh);
            else clause.children.push({ label: 'ADVP', children: [gap] });
            pairs.push({ trace: gap, filler });
          }
        } else if (vp) {
          const embedded = vp.children.find(part => part.label === 'S' && part.children.length === 1 && isFiniteVerbPhrase(part.children[0]));
          const bridge = vp.children.find(part => /^VB/u.test(part.label));
          if (wh.label === 'WHNP' && embedded && bridge && selectsFiniteClause(leftmostWord(bridge)) && !lowerHasTrace(embedded)) {
            const gap = trace();
            embedded.children.unshift(gap);
            pairs.push({ trace: gap, filler });
            return copy;
          }
          const candidate = wh.label === 'WHNP' ? extractionSite(vp, true, wh, true) : adverbPreposition(wh, vp);
          const timeSite = !subjectless && !lowerHasTrace(vp, true)
            && temporalWhSite(wh, vp, candidate, passiveParticiple(clause.label === 'SQ' ? clause : vp));
          const site = candidate && (!lowerHasTrace(candidate) || doubleObjectPosition(candidate, wh) !== undefined) ? candidate : undefined;
          const adjunct = isAdverbialWh(wh) && !lowerHasTrace(vp, true);
          const prepositional = (wh.label === 'WHPP' || wh.label === 'PP') && !lowerHasTrace(vp, true);
          if (site && !timeSite) bindObject(site, filler, wh);
          else if (timeSite || adjunct || prepositional) {
            const gap = trace();
            if (timeSite) timeSite.children.push({ label: 'NP-TMP', children: [gap] });
            else insertWhAdjunct(vp, wh, gap);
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
      // A passive of “put X on the table” retains the locative PP.
      // Resolve this before either an overt subject or WH fills X.
      if (passive && particleWithLocativeObject(passive)) {
        const [, particle, object] = passive.children;
        passive.children.splice(1, 2, {label:'PP', children:[{...particle.children[0],label:'IN'},object]});
      }
      const preposition = passive?.children.find(child => child.label === 'PP' && ['IN', 'TO'].includes(child.children[0]?.label)
        && child.children.slice(1).every(part => part.label === 't' || isTraceLabel(part.label)));
      const verb = passive?.children.find(child => child.label === 'VBN');
      const head = verb && leftmostWord(verb);
      const prep = preposition && leftmostWord(preposition);
      const interveningOperator = parent && ['SBAR', 'SBARQ'].includes(parent.label)
        && parent.children.some(part => part.label === 'WHNP' || part.label === 'WHPP');
      // A fronted agent binds stranded “by”. An ordinary prepositional
      // passive (“the child was laughed at”) still has just one slot.
      const separatePP = preposition && head && prep && (prep === 'by' && whScope
        || selectsObjectPP(head, prep) && (!selectsPrepositionalVerb(head, prep) || preposition.children.length > 1 || interveningOperator));
      if (subject && passive && !expletivePassive(subject, passive)
        && (!lowerHasTrace(passive) || separatePP && preposition.children.length > 1)) {
        const gap = trace();
        // A separately selected PP leaves the passive patient in its own object slot.
        const host = preposition && !separatePP && preposition.children.length === 1 ? preposition : passive;
        host.children.splice(passiveArgumentPosition(host), 0, gap);
        pairs.push({ trace: gap, filler: headWord(subject), passive: true });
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
  if (nominal.label !== 'NP' || !pp.children.some(part => part.label === 'NP' || part.label === 'VP')) return false;
  // Exemplification modifies the class being illustrated, including a coordinated class.
  if (leftmostWord(pp) === 'such as') return true;
  // "the effect of X on Y": an intervening of-complement leaves the
  // head noun available. Never reach across a relative or coordination.
  const tail = nominal.children.at(-1);
  const head = tail?.label === 'PP' && leftmostWord(tail) === 'of' && nominal.children.length === 2
    ? nominal.children[0] : tail;
  return head && /^NN/u.test(nominalHeadTag(head)) && selectsNominalPreposition(leftmostWord(headWord(head)), leftmostWord(pp));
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
      if (verb && selectsObjectPP(leftmostWord(verb), leftmostWord(modifier))) continue;
      // In a double-object frame the goal NP includes its own descriptor.
      // A temporal PP or a pronoun cannot license this reading.
      const recipient = verb && owner === governor && parts[i + 1]?.label === 'NP'
        && takesDoubleObject(leftmostWord(verb)) && /^NN/u.test(nominalHeadTag(nominal))
        && transferRole(nominal) === 'recipient' && /^(?:in|with|from|at|on|near|by)$/u.test(leftmostWord(modifier))
        && modifier.children[1]?.label === 'NP' && !timeNouns.has(leftmostWord(headWord(modifier.children[1])));
      if (!recipient && !selectsNominalPP(nominal, modifier)) {
        // The innermost noun can select the PP instead, as in
        // "the cause of a delay in production".
        const tail = nominal.children.at(-1);
        const inner = tail?.children[1];
        if (tail?.label !== 'PP' || leftmostWord(tail) !== 'of' || tail.children.length !== 2 || !inner
          || !selectsNominalPP(inner, modifier)) continue;
        owner = tail.children;
        position = 1;
        nominal = inner;
      }
    } else {
      const [marker, body] = modifier.children;
      const overtThatRelative = marker?.label === 'WHNP' && leftmostWord(marker) === 'that'
        || isThatDemonstrative(marker) && body && isFiniteVerbPhrase(body);
      if (!body || nominal.children[0]?.label === 'PRP') continue;
      if (verb && takesRecipientClause(leftmostWord(verb)) && leftmostWord(parts[i - 1]) === 'to') continue;
      const bare = marker.label === 'NP' && !isThatDemonstrative(marker) && body.label === 'VP';
      const vp = bare ? body : marker.label === 'IN' && leftmostWord(marker) === 'that' && body.label === 'S'
        && body.children.some(part => part.label === 'NP') && verbPhraseOf(body);
      const site = vp && isFiniteVerbPhrase(vp) ? extractionSite(vp, true, nominal) : undefined;
      const noun = leftmostWord(headWord(nominal));
      const proposition = propositionalNoun.test(noun);
      const governingVerb = verb && leftmostWord(verb);
      const recipient = governingVerb && takesRecipientClause(governingVerb);
      const openObject = !throughPP || !bare && (!governingVerb || !isReportingVerb(governingVerb));
      const argument = site && !recipient && (!bare || !proposition)
        && (supportsObjectRelative(nominal, site) || openObject && nominalObjectGap(nominal, site, !bare)
          || doubleObjectPosition(site, nominal) !== undefined || !proposition && !adjunctAntecedent(noun) && allowsObjectBeforeAdjunct(site));
      const locative = marker.label === 'NP' && body.label === 'VP' && !proposition && strandedLocative(body);
      const content = !bare && vp && isFiniteVerbPhrase(vp) && (proposition || !recipient && !throughPP && adjunctAntecedent(noun));
      const modifierInPP = throughPP && (marker.label === 'WHNP' && /^(?:who|which|that)$/u.test(leftmostWord(marker))
        || marker.label === 'NP' && isFiniteVerbPhrase(body) && extractionSite(body)
        || vp && parts[i - 1].label === 'ADJP' && isFiniteVerbPhrase(vp) && !proposition && allowsObjectBeforeAdjunct(vp));
      if (!content && !overtThatRelative && !argument && !locative && !modifierInPP) continue;
    }
    owner[position] = { label: 'NP', children: [nominal, modifier] };
    parts.splice(i--, 1);
  }
}

const durationPredicates = new Set('wait last stay live sleep work rest walk travel drive train sit stand remain pause linger practice'.split(' '));

function normalizeDuration(children: RawNode[]) {
  const verb = children.find(part => /^VB/u.test(part.label));
  if (!verb) return;
  for (const part of children) {
    if (part.label !== 'NP') continue;
    const word = leftmostWord(verb);
    if (calendarModifier(part) && (describesMotion(word) || [word, ...fallbackLemmas(word, 'verb')].some(lemma => timedEvents.has(lemma)))) {
      part.label = 'NP-TMP';
      continue;
    }
    const [first, second] = part.children;
    const measure = first?.label === 'ADVP' && second?.label === 'NP' ? second
      : first?.label === 'NP' && (second?.label === 'NP-TMP' || second?.label === 'RB' && adverbialPP.test(leftmostWord(second))) ? first : part;
    if (!/^(?:CD|QP)$/u.test(measure.children[0]?.label) || !elapsedMeasure(measure)) continue;
    if ([word, ...fallbackLemmas(word, 'verb')].some(lemma => durationPredicates.has(lemma))) part.label = 'NP-TMP';
  }
}

// After a lexical action, the degree phrase modifies manner ("ran
// fast enough to win"). Keep the adjective after a linking verb.
// A superlative following an object expresses degree. Retain nominal
// "the best" when the verb still requires an object or a predicate.
function normalizeSuperlative(children: RawNode[], fronted = false) {
  const [verb, object, end] = children;
  if (children.length !== (fronted ? 2 : 3) || !/^VB/u.test(verb.label)
    || !fronted && object.label !== 'NP') return;
  const phrase = fronted ? object : end;
  const word = leftmostWord(verb);
  if (auxiliaryWords.test(word) || selectsObjectPredicate(word) || takesDoubleObject(word)
    || fronted && !objectFrame(word)) return;
  const article = phrase.children[0];
  const definite = phrase.label === 'NP' && phrase.children.length === 2 && article.label === 'DT' && leftmostWord(article) === 'the';
  if (!definite && !(phrase.label === 'ADJP' && phrase.children.length === 1)) return;
  const tail = phrase.children.at(-1)!;
  const adverb = tail.label === 'ADJP' && tail.children.length === 1 ? tail.children[0] : tail;
  if (!/^JJ[SR]?$/u.test(adverb.label) || !/^(?:best|worst|most|least)$/u.test(leftmostWord(adverb))) return;
  children[children.length - 1] = { label: 'ADVP', children: [...(definite ? [article] : []), { ...adverb, label: 'RBS' }] };
}

function normalizeMannerDegree(children: RawNode[]) {
  const [head, tail] = children;
  if (children.length !== 2 || !/^VB/u.test(head.label) || !['ADJP', 'VP'].includes(tail.label)) return;
  const [modifier, second, last] = tail.children;
  // A comparative can measure the manner of an activity. Copular
  // predicates keep their adjective reading ("she is a bit taller").
  if (tail.label === 'ADJP' && tail.children.length === 2 && adverbialAmount(modifier)
    && /^JJR?$/u.test(second.label) && /^(?:longer|harder|faster|slower|further|farther|earlier|later|better|worse|more|less|closer)$/u.test(leftmostWord(second))) {
    const verb = leftmostWord(head);
    if (describesMotion(verb) || [verb, ...fallbackLemmas(verb, 'verb')].some(lemma => activityVerbs.has(lemma))) {
      children[1] = { label: 'ADVP', children: [modifier, { ...second, label: 'RBR' }] };
    }
  }
  if (!modifier || !second || tail.children.length !== 3) return;
  const nested = modifier.label === 'ADVP' && modifier.children.length === 2;
  if (nested && (modifier.children[1].label !== 'ADVP' || modifier.children[1].children.length !== 1)) return;
  const adverb = nested ? modifier.children[0] : modifier;
  const degree = nested ? modifier.children[1].children[0] : second;
  if (degree?.label !== 'RB' || leftmostWord(degree) !== 'enough'
    || (nested ? second.label !== 'TO' || last.label !== 'VP' : last.label !== 'VP' || infinitiveMarker(last) < 0)) return;
  const word = leftmostWord(head);
  if (auxiliaryWords.test(word) || word.startsWith("'") || [word, ...fallbackLemmas(word, 'verb')].some(lemma => lexicalLinkingVerbs.has(lemma))
    || adverb.label !== 'RB' && !(adverb.label === 'JJ' && fallbackPos(leftmostWord(adverb))?.some(([part]) => part === 'adverb'))) return;
  children.splice(1, 1, { label: 'ADVP', children: [{ ...adverb, label: 'RB' }, degree] },
    nested ? { label: 'VP', children: [second, last] } : last);
}

// The chart can promote a VP to S to accommodate a separator or a
// preverbal adverb. Two predicates still share the overt subject if
// the second conjunct consists only of a verb phrase and its modifiers.
function sharedSubjectCoordination(parts: RawNode[]): RawNode | undefined {
  const [left, cc, right, ...rest] = parts;
  if (left?.label !== 'S' || cc?.label !== 'CC' || right?.label !== 'S'
    || !/^(?:and|but|or|nor|yet)$/u.test(leftmostWord(cc)) || !rest.every(part => isPunctuation(part.label))) return;
  // Reassociate a right branch only when its first predicate needs
  // the subject on the left. Keep any following full clause separate.
  if (right.children[0]?.label === 'S' && right.children[1]?.label === 'CC' && right.children[2]?.label === 'S') {
    const shared = sharedSubjectCoordination([left, cc, right.children[0]]);
    if (shared) return { label: 'S', children: [shared, ...right.children.slice(1), ...rest] };
  }
  const start = left.children[0]?.label === 'NP' ? 1 : 0;
  const first = left.children[start], last = right.children.find(child => child.label === 'VP');
  if (first?.label !== 'VP' || !last || !left.children.slice(start + 1).every(child => child.label === ','
      || child.label === '.' && /^\.{3,}$/u.test(leftmostWord(child)))
    || !right.children.every(child => child === last || child.label === 'ADVP' || isPunctuation(child.label))) return;
  if (!start && !(isImperativeVerbPhrase(first) && isImperativeVerbPhrase(last))) return;
  const second = right.children.length === 1 ? last : { label: 'VP', children: right.children.flatMap(child =>
    child === last ? last.children : [child]) };
  const predicate = { label: 'VP', children: [first, ...left.children.slice(start + 1), cc, second] };
  return { label: 'S', children: [...left.children.slice(0, start), predicate, ...rest] };
}

// A selected preposition may stand immediately before a time or
// place adjunct. Keep compositional PPs ("from behind the house",
// "until after dinner") intact. A particle still belongs to its verb.
function strandedModifier(children: RawNode[]) {
  const outer = children.at(-1);
  if (outer?.label !== 'PP' || outer.children.length !== 2) return;
  const [prep, adjunct] = outer.children;
  if (adjunct.label !== 'PP' || adjunct.children.length !== 2 || !/^(?:IN|TO)$/u.test(prep.label)) return;
  const verb = children.find(part => /^VB/u.test(part.label));
  if (!verb) return;
  const head = leftmostWord(verb), word = leftmostWord(prep), next = leftmostWord(adjunct);
  const temporal = temporalMarkers.has(next) || next === 'during';
  if (!temporal && !/^(?:at|in|on|inside|outside|near|with)$/u.test(next)) return;
  const selected = selectsPrepositionalVerb(head, word) || selectsStranded(head, word);
  if (word === next && !selected) return;
  const object = children.some(part => part.label === 'NP');
  const particle = !object && prepositionalParticles.has(word) && takesParticle(head, word);
  if (!selected && !particle && !(object && selectsObjectPP(head, word))
    && !/^(?:about|at|for|to|on|with|next to)$/u.test(word) && !(temporal && /^(?:in|from|along)$/u.test(word))) return;
  const terminal = particle ? { label: 'PRT', children: [{ ...prep, label: 'RP' }] } : { label: 'PP', children: [prep] };
  const modifier = temporal && adjunct.children[1].label === 'S' ? { ...adjunct, label: 'SBAR' } : adjunct;
  return [terminal, modifier];
}

// The same final "to" is a preposition in "who we spoke to" and
// an infinitive marker in "we wanted to". Only a selecting predicate
// can license the second reading. Never manufacture the missing verb.
function recoverInfinitiveMarker(label: string, parts: RawNode[], possibleExtraction: boolean) {
  const last = parts.at(-1);
  if (last?.label !== 'PP' || last.children.length !== 1 || last.children[0].label !== 'IN' || leftmostWord(last) !== 'to') return;
  const head = parts.findIndex(part => label === 'VP' ? /^VB/u.test(part.label) : part.label === 'JJ');
  if (head < 0) return;
  const word = leftmostWord(parts[head]);
  const object = parts[head + 1]?.label === 'NP';
  const modifiers = parts.slice(head + 1 + Number(object), -1);
  if (modifiers.some(part => part.label !== 'ADVP')) return;
  if (label === 'ADJP') {
    if (object || !infinitiveAdjective.test(word) && !/^(?:unwilling|afraid|free|prepared)$/u.test(word)) return;
  } else if (object) {
    if (!takesObjectControl(word) && ![word, ...fallbackLemmas(word, 'verb')].some(lemma =>
      /^(?:expect|prefer|want|need|like|love|hate)$/u.test(lemma))) return;
    if (possibleExtraction && (selectsStranded(word, 'to') || selectsObjectPP(word, 'to'))) return;
  } else {
    const passive = parts[head].label === 'VBN' && (takesObjectControl(word) || word === 'supposed');
    if (!passive && !selectsInfinitive(word) && !/^(?:have|has|had|having|used|going|like[ds]?|love[ds]?|hate[ds]?)$/u.test(word)) return;
    if (possibleExtraction && (selectsPrepositionalVerb(word, 'to') || selectsStranded(word, 'to')
      || /^(?:going|used|agree[ds]?|consent(?:s|ed)?)$/u.test(word))) return;
  }
  const modifier = modifiers.at(-1);
  const negated = modifier && leftmostWord(modifier) === 'not';
  const marker = { ...last.children[0], label: 'TO' };
  const count = negated ? 2 : 1;
  parts.splice(parts.length - count, count, { label: 'VP', children: negated ? [modifier, marker] : [marker] });
}

// The low-ranked comma + verb/adverb + NP rule can also rescue a
// supplement when the chart has no full second clause. Only leave TG
// on a genuine short inversion. Ordinary words must not become auxiliaries.
function nonInvertedTail(children: RawNode[]): RawNode | undefined {
  const [main, tag, ...rest] = children;
  if (tag?.label !== 'TG' || questionTag(tag)) return;
  const [comma, clause] = tag.children;
  const [head, tail, ...extra] = clause.children.flatMap(part => part.label === 'TGC' ? part.children : [part]);
  const nominal = tail.label === 'NP' && !extra.length;
  const last = main.children.at(-1);
  if (nominal && head.label === 'RB') {
    const noun = { label: 'NP', children: [{ label: 'ADVP', children: [head] }, tail] };
    const aside = { label: 'PRN', children: [comma, noun] };
    let target = main;
    while (/^(?:S|VP|PP|SBAR)$/u.test(target.label) && target.children.length) target = target.children.at(-1)!;
    if (target.label === 'NP') {
      target.children.push(aside);
      return { label: 'S', children: [main, ...rest] };
    }
    return { label: 'S', children: [main, aside, ...rest] };
  }
  const predicate = { label: 'VP', children: [head, tail, ...extra] };
  if (nominal && main.label === 'S' && main.children[0]?.label === 'NP' && last?.label === 'ADVP' && !finiteClause(main)) {
    return { label: 'S', children: [...main.children, comma, predicate, ...rest] };
  }
  if (nominal && main.label === 'S' && last?.label === 'VP' && /^(?:VBD|VBP|VBZ)$/u.test(head.label)
    && leftmostTag(last) === head.label) {
    const series = { label: 'VP', children: [last, comma, predicate] };
    return { label: 'S', children: [...main.children.slice(0, -1), series, ...rest] };
  }
  return { label: 'S', children: [main, { label: 'PRN', children: [comma, predicate] }, ...rest] };
}

function normalize(node: RawNode, possibleExtraction = false): RawNode {
  // Chart labels have meaning only on branches. A leaf such as an
  // acronym may have exactly the spelling of a category or helper.
  if (!node.children.length) return { label: node.label, children: [] };
  const embedded = possibleExtraction || node.label === 'SBAR' || node.label === 'SBARQ';
  const children = node.children.map(child => normalize(child, embedded));
  if (node.label === 'VP' || node.label === 'ADJP') recoverInfinitiveMarker(node.label, children, possibleExtraction);
  if (node.label === 'SBARQ' || node.label === 'SBAR') normalizeDegreeQuestion(children);
  if (node.label === 'S' && children[1]?.label === 'TG') {
    const supplement = nonInvertedTail(children);
    if (supplement) return supplement;
  }
  if (node.label === 'S' && children[1]?.label === 'CC') {
    const shared = sharedSubjectCoordination(children);
    if (shared) return shared;
  }
  if (node.label === 'QUOTE') return { label: 'S', children };
  // Chart-only helpers must not leak into the PTB-labelled drawing.
  if (node.label === 'TMP' || node.label === 'NP-TMP') {
    return { label: 'NP-TMP', children: children.flatMap(child => child.label === 'NOM' ? child.children : [child]) };
  }
  if (node.label === 'INF') return { label: children[0]?.label === 'IN' ? 'SBAR' : 'S', children };
  if (node.label === 'S' && children[0]?.label === 'SBAR' && children[1]?.label === 'VP'
    && ['that', 'whether'].includes(leftmostWord(children[0]))) {
    // An adjacent verb inside the subject clause can bias the tagger toward VBN.
    const predicate = children[1].children[0];
    if (predicate?.label === 'VBN' && /ed$/u.test(leftmostWord(predicate))) predicate.label = 'VBD';
  }
  // The appositive chain uses helper labels while charting; the drawing shows plain NPs.
  if (node.label === 'NPA' || node.label === 'NPB') return { label: 'NP', children };
  if (node.label === 'ADVP' && children.length === 2 && children[0].label === 'NP' && children[1].label === 'RB'
    && elapsedComparison.rightWords?.includes(leftmostWord(children[1]))) children[1].label = 'RBR';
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
    // The unit heads a percentage. Keep the approximator with the number.
    const [modifier, quantity] = flat[0]?.children ?? [];
    if (flat[0]?.label === 'QP' && flat[0].children.length === 2
      && /^(?:RB|IN)$/u.test(modifier.label) && quantity.label === 'QP' && quantity.children.length === 2
      && quantity.children[1].label === 'NN' && compoundMeasures.includes(leftmostWord(quantity.children[1]))) {
      const [number, unit] = quantity.children;
      flat.splice(0, 1, { label: 'QP', children: [modifier, { label: 'QP', children: [number] }] }, unit);
    }
    if (flat.length > 2 && flat[2].label === 'PRN' && clockWithMeridiem(leftmostWord(flat[0]), leftmostWord(flat[1]))) {
      flat.splice(0, 2, { label: 'NP', children: flat.slice(0, 2) });
    }
    // The degree marker and its adjective form one modifier. The
    // preceding modifier in a comma-separated series has its own scope.
    for (let i = 1; i + 2 < flat.length; i++) {
      if (!/^(?:DT|PRP\$|,)$/u.test(flat[i - 1].label) || !/^JJ/u.test(flat[i].label)
        || !/^(?:more|most|less|least)$/u.test(leftmostWord(flat[i])) || flat[i + 1].label !== 'JJ' || !/^NN/u.test(flat[i + 2].label)) continue;
      const degree = /^(?:most|least)$/u.test(leftmostWord(flat[i])) ? 'RBS' : 'RBR';
      flat.splice(i, 2, { label: 'ADJP', children: [{ ...flat[i], label: degree }, flat[i + 1]] });
    }
    // A determiner over an already determined nominal stays one flat phrase, as in PTB II:
    // "such a lovely day" and "both the boys" have no nominal inside a nominal.
    const stacked = flat.length === 2 && ['DT', 'PDT', 'PRP$', 'CD'].includes(flat[0].label) && flat[1].label === 'NP'
      && ['DT', 'PDT', 'PRP$', 'CD'].includes(flat[1].children[0]?.label ?? '');
    return { label: 'NP', children: stacked ? [flat[0], ...flat[1].children] : flat };
  }
  if (node.label === 'SBARQ') {
    const wh = children.find(child => child.label === 'WHNP');
    const inverted = children.find(child => child.label === 'SQ');
    if (wh?.label === 'WHNP' && inverted?.children.some(part => part.label === 'NP')) {
      const predicate = inverted.children.find(part => part.label === 'VP');
      if (predicate) normalizeSuperlative(predicate.children, true);
    }
    const passive = inverted?.children.find(child => child.label === 'NP' && child.children.length === 1 && child.children[0].label === 'NN' && irregularParticiples.has(firstWord(child)?.label.toLocaleLowerCase('en') ?? ''));
    // In “Who was given a prize?” a retained object also identifies
    // the participle, even without an overt by-agent.
    const retainedObject = passive && inverted?.children[1] === passive && inverted.children[2]?.label === 'NP'
      && takesDoubleObject(leftmostWord(passive));
    const agent = inverted?.children.filter(child => child.label === 'NP').length === 1
      && inverted.children.some(child => child.label === 'PP' && leftmostWord(child) === 'by');
    if (wh && passive && inverted && (agent || retainedObject)
      && inverted.children.some(child => /^VB/u.test(child.label) && beWords.has(auxiliaryKey(firstWord(child)?.label ?? '')))) {
      passive.label = 'VP';
      passive.children[0].label = 'VBN';
      const position = inverted.children.indexOf(passive);
      passive.children.push(...inverted.children.slice(position + 1));
      inverted.label = 'S';
      inverted.children = [{ label: 'VP', children: inverted.children.slice(0, position + 1) }];
    }
    const clause = children.find(child => child.label === 'S');
    const nominal = clause?.children.find(child => child.label === 'NP');
    if (wh?.children.length === 1 && wh.children[0].label === 'WDT' && firstWord(wh)?.label.toLocaleLowerCase('en') === 'which' && nominal && ['NN', 'NNS'].includes(nominal.children[0]?.label ?? '')) {
      wh.children.push(nominal);
      clause!.children = clause!.children.filter(child => child !== nominal);
    }
  }
  if (node.label === 'VP') {
    const separated = possibleExtraction && strandedModifier(children);
    if (separated) children.splice(-1, 1, ...separated);
    // A day adverb can follow a stranded preposition without being its
    // object. Keep temporal PPs ("by tomorrow", "since yesterday") intact.
    if (possibleExtraction && children.length === 2 && /^VB/u.test(children[0].label) && children[1].label === 'PP') {
      const [prep, day] = children[1].children;
      const verb = leftmostWord(children[0]);
      if (day?.label === 'NP' && children[1].children.length === 2 && day.children.length === 1
        && deicticDays.has(leftmostWord(day)) && /^(?:to|with|on|at)$/u.test(leftmostWord(prep))
        && (selectsStranded(verb, leftmostWord(prep)) || selectsPrepositionalVerb(verb, leftmostWord(prep))
          || isReportingVerb(verb) || [verb, ...fallbackLemmas(verb, 'verb')].some(word => /^(?:speak|talk|listen|meet)$/u.test(word)))) {
        children[1] = { label: 'PP', children: [prep] };
        children.push({ label: 'ADVP', children: [{ ...day.children[0], label: 'RB' }] });
      }
    }
    // A medial clause interrupts the copula and its predicate. Its
    // scope is the VP, even when the chart first joins it to the right.
    const predicate = children[1], aside = predicate?.children[0];
    if (beWords.has(leftmostWord(children[0])) && /^(?:ADJP|ADVP|PP|NP)$/u.test(predicate?.label)
      && aside?.label === 'PRN' && (aside.children[1]?.label === 'S' || asAsideBody(aside.children[1]))
      && predicate.children.length > 1) {
      children.splice(1, 1, aside, { ...predicate, children: predicate.children.slice(1) });
    }
    normalizeDuration(children);
    normalizeSuperlative(children);
    normalizeMannerDegree(children);
    attachNominalModifiers(children);
  }
  if (node.label === 'VP' || node.label === 'SQ') {
    const perfect = children.some(child => /^VB/u.test(child.label) && haveWords.has(auxiliaryKey(firstWord(child)?.label ?? '')));
    const be = children.some(child => /^VB/u.test(child.label) && beWords.has(auxiliaryKey(firstWord(child)?.label ?? '')));
    if (be && node.label === 'VP' && beWords.has(leftmostWord(children[0]))) {
      const [, complement, time] = children;
      const head = complement?.children[0];
      if (head && complement.children.length === 1) {
        const word = leftmostWord(head);
        // A predicative -ing adjective has no object. Leave a potential
        // extraction site intact until movement has been resolved.
        if (!possibleExtraction && /^(?:VBZ|VBP|VBD)$/u.test(children[0].label)
          && children.length === 2 && complement.label === 'VP' && head.label === 'VBG'
          && needsVerbComplement(word) && fallbackPos(word)?.some(([part]) => part === 'adjective')) {
          complement.label = 'ADJP';
          head.label = 'JJ';
        }
        // A dated event can license the verbal reading of an -ed form.
        if (complement.label === 'ADJP' && head.label === 'JJ' && isAttestedParticiple(word) && objectFrame(word)) {
          const readings = new Map(fallbackPos(word));
          if (!readings.has('adjective') || time?.label === 'NP-TMP' && !hasAdjectivalFrame(word)
            && (readings.get('verb') ?? 0) > (readings.get('adjective') ?? 0)) {
            complement.label = 'VP';
            head.label = 'VBN';
          }
        }
      }
    }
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

const mandativeVerbs = new Set('advise demand insist order propose recommend request require suggest urge'.split(' '));

// A parenthetical parsed before the matrix verb can be a supplement to
// the immediately preceding NP. Leave adverbs and genuine questions alone.
function attachNominalAside(clause: RawNode) {
  const at = clause.children.findIndex(part => part.label === 'VP');
  const subject = clause.children[at - 1], predicate = clause.children[at];
  const aside = predicate?.children[0];
  if (subject?.label !== 'NP' || aside?.label !== 'PRN' || aside.children.length !== 3) return;
  const [open, body, close] = aside.children;
  if (!(open.label === ':' && close.label === ':' || open.label === '.' && leftmostWord(open) === '...' && leftmostWord(close) === '...'
    || /^-L[RSC]B-$/u.test(open.label))) return;
  const content = body.label === 'S' && body.children.length === 1 ? body.children[0] : body;
  if (nominalAside(content)) {
    aside.children[1] = content.label === 'SBARQ' ? { ...content, label: 'SBAR' } : content;
  } else if (content.label === 'NP' && (/^(?:DT|PRP\$|NNP|CD)$/u.test(leftmostTag(content))
    || content.children.some(part => part.label === 'CC'))) {
    aside.children[1] = content;
  } else return;
  predicate.children.shift();
  clause.children[at - 1] = { label: 'NP', children: [subject, aside] };
}

function recoverThatPredicate(phrase: RawNode, selector: RawNode) {
  const that = phrase.children.find(part => part.label === 'SBAR' && part.children[0]?.label === 'IN' && leftmostWord(part) === 'that');
  const clause = that?.children[1];
  if (clause?.label !== 'S' || clause.children[0]?.label !== 'NP') return;
  const vp = verbPhraseOf(clause);
  const predicate = vp?.children.find(part => !['ADVP', 'RB'].includes(part.label));
  if (!predicate || !singleWord(predicate)) return;
  const base = leftmostWord(predicate);
  const governor = leftmostWord(selector);
  const mandative = [governor, ...fallbackLemmas(governor, 'verb')].find(lemma => mandativeVerbs.has(lemma));
  const subject = clause.children[0];
  const agreement = isPluralSubject(subject) || /^(?:i|you|we|they)$/u.test(leftmostWord(subject));
  // Ordinary plural agreement also looks like a bare stem. Perfect have
  // after evidential suggest/insist favours an indicative reading.
  if (!mandative || agreement && /^(?:suggest|insist)$/u.test(mandative) && base === 'have' && vp?.children.some(part => part.label === 'VP')) {
    if (agreement && predicate.label === 'VB' && base !== 'be') predicate.label = 'VBP';
    return;
  }
  // Only a bare stem supports the mandative reading. Keep overt tense and
  // modals, including indicative complements of ambiguous verbs like suggest.
  if ((predicate.label === 'VBP' || predicate.label === 'NN' || predicate.label === 'VBD' && sameFormVerbs.has(base))
    && (fallbackVerbReadings.has(base) || base === 'be')) predicate.label = 'VB';
}

const finiteBe = /^(?:am|is|are|was|were|'s)$/u;
const demonstrative = /^(?:this|that|these|those)$/u;

// Peel only empty unary shells. In particular, never cross an overt
// subject, subordinate clause or a coordination boundary.
function questionBody(parts: RawNode[]) {
  while (parts.length === 1 && ['S', 'SQ', 'SINV'].includes(parts[0].label)) parts = parts[0].children;
  const [head, ...rest] = parts;
  if (rest.length && head && ['SQ','VP'].includes(head.label) && terminalCount(head) === 1 && finiteBe.test(leftmostWord(head))) {
    let verb = head;
    while (verb.children[0]?.children.length) verb = verb.children[0];
    return [verb, ...rest];
  }
  return parts;
}

// A fronted question may be followed by a second independent question
// or by the finite complement of a bridge verb. The two domains must
// already be separate before the bottom-up movement pass starts.
function recoverQuestionBoundary(node: RawNode) {
  const [wh, clause, join, second, tail, ...stop] = node.children;
  if (wh?.label !== 'WHNP' || clause?.label !== 'SQ') return;
  if (join?.label === 'CC' && whLabels.has(second?.label) && tail?.label === 'SQ' && stop.every(part => isPunctuation(part.label))) {
    node.label = 'S';
    node.children = [{ label: 'SBARQ', children: [wh,clause] }, join, { label: 'SBARQ', children: [second,tail] }, ...stop];
    return;
  }
  if (join?.label !== 'SQ' || join.children.length !== 1 || !isFiniteVerbPhrase(join.children[0])
    || !node.children.slice(3).every(part => isPunctuation(part.label))) return;
  const verb = clause.children.at(-1);
  if (verb?.label !== 'VP' || verb.children.length !== 1 || !selectsFiniteClause(leftmostWord(verb))) return;
  node.children.splice(2, 1);
  verb.children.push({ label: 'S', children: join.children });
}

function detachQuestionVocative(body: RawNode[]) {
  const [operator, subject] = body;
  const name = body.at(-1)!;
  if (!finiteBe.test(leftmostWord(operator)) || subject?.label !== 'NP' || leftmostWord(subject) !== 'you'
    || !['NP','VP'].includes(name.label) || !/^NNP?$/u.test(leftmostTag(name))
    || !/^\p{Lu}/u.test(firstWord(name)?.label ?? '')) return;
  const internal = subject.children.at(-1)?.label === ',';
  const comma = internal ? subject.children.at(-1) : body[2];
  if (comma?.label !== ',' || body.length !== (internal ? 3 : 4)) return;
  if (internal) {
    subject.children.pop();
    if (subject.children.length === 1 && subject.children[0].label === 'NP') subject.children = subject.children[0].children;
  }
  body.splice(2,body.length - 2,{ label: 'PRN', children: [comma, { ...name, label: 'NP' }] });
}

// Some PTB tokenizers leave the interrogative and finite clitic in one
// token. Split the actual spelling, including its original apostrophe.
function splitWhClitic(parts: RawNode[]) {
  if (parts.length === 1 && parts[0].label === 'VP') parts = parts[0].children;
  const [first, ...tail] = parts;
  if (!first || !tail.length || terminalCount(first) !== 1) return;
  const token = firstWord(first)?.label;
  const match = /^(who|what|which|where|how|when|why)(['’](?:s|re))$/iu.exec(token ?? '');
  if (!match) return;
  const [, word, ending] = match;
  const nominal = /^(?:who|what|which)$/iu.test(word);
  const tag = (label: string, value: string) => ({ label, children: [{ label: value, children: [] }] });
  const wh = { label: nominal ? 'WHNP' : 'WHADVP', children: [tag(nominal ? 'WP' : 'WRB', word)] };
  const operator = tag(ending.length === 2 ? 'VBZ' : 'VBP', ending);
  if (tail.every(part => /^NN/u.test(part.label))) return [wh, operator, { label: 'NP', children: tail }];
  return [wh, operator, ...tail];
}

// Normalize a single postcopular argument before deciding whether
// the WH phrase or the overt nominal occupies the subject position.
function copulaArguments(body: RawNode[], marker: string, nominal: boolean) {
  const [verb, nested] = body;
  const key = leftmostWord(verb);
  if (nominal && body.length >= 3) detachQuestionVocative(body);
  if (body.length === 2 && nested.label === 'S' && nested.children.length === 2
    && nested.children[0].label === 'NP' && nested.children[1].label === 'VP'
    && /^(?:VBG|VBN)$/u.test(leftmostTag(nested.children[1]))) body = [verb, ...nested.children];
  const part = body[1];
  // A stranded complement can disambiguate a nominal/participle
  // boundary, as in “Who was the present given to?”.
  const prep = body[2];
  if (nominal && part?.label==='NP' && part.children.length>=2 && body.length===3
    && prep.label==='PP' && prep.children.length===1) {
    const last=part.children.at(-1)!, noun=part.children.at(-2)!;
    if (last.label==='NN' && isAttestedParticiple(leftmostWord(last)) && selectsObjectPP(leftmostWord(last),leftmostWord(prep))
      && (/^NN/u.test(noun.label) || noun.label==='JJ' && fallbackHeadword(leftmostWord(noun),'noun'))) {
      part.children.pop();
      if (noun.label==='JJ') noun.label='NN';
      body[2]={label:'VP',children:[{...last,label:'VBN'},prep]};
    }
  }
  // A bare title or a retained object can be grouped with a
  // prenominal participle in the chart (“Who was elected president?”).
  if (nominal && part?.label === 'NP' && part.children.length === 2) {
    const [modifier, noun] = part.children;
    const head = modifier.label === 'ADJP' && modifier.children.length === 1 ? modifier.children[0] : modifier;
    const word = leftmostWord(head);
    if (/^(?:JJ|VBN)$/u.test(head.label) && /^NN/u.test(noun.label) && isAttestedParticiple(word)
      && (namingPredicate.test(word) || takesDoubleObject(word))) {
      body.splice(1,body.length-1,{ label:'VP', children:[{...head,label:'VBN'}, {label:'NP',children:[noun]}, ...body.slice(2)] });
      return body;
    }
  }
  if (nominal && body.length === 2 && /^(?:NP|ADJP)$/u.test(part.label) && terminalCount(part) === 1
    && /^(?:chosen|elected|appointed|selected)$/u.test(leftmostWord(part))) {
    part.label = 'VP';
    part.children = [{label:'VBN',children:[firstWord(part)!]}];
  }
  if (body.length === 2 && part.label === 'NP' && part.children.length === 2) {
    const [det, extra] = part.children;
    if (demonstrative.test(leftmostWord(det)) && extra.label === 'X' && extra.children[0]?.label === 'IN' && terminalCount(extra) === 1) {
      part.children.pop();
      const prep = { label: 'PP', children: extra.children };
      body.push(prep);
    }
  }
  if (body.length === 2 && terminalCount(part) === 1) {
    const word = leftmostWord(part);
    if (demonstrative.test(word) || marker === 'which' && word === 'which') {
      part.label = 'NP';
      part.children = [{ label: word === 'which' ? 'PRP' : 'DT', children: [firstWord(part)!] }];
    } else if (part.label === 'VP' && leftmostTag(part) === 'VB' && fallbackHeadword(word, 'noun')) {
      part.label = 'NP';
      part.children[0].label = 'NN';
    } else if (part.label === 'NP' && leftmostTag(part) === 'JJ' && /^(?:are|were)$/u.test(key)
      && word.endsWith('s') && fallbackLemmas(word, 'noun').length) part.children[0].label = 'NNS';
  }
  return body;
}

function recoverInvertedPredicate(clause: RawNode, after: RawNode, marker: string, nominal: boolean) {
  const body = clause.children;
  const [verb] = body;
  // Predicative locatives and adjectives can be mistagged as one
  // nominal. A post-subject single preposition can instead be stranded.
  const tail = body.at(-1)!;
  if (nominal && body.length === 3 && after.children.length === 1 && /^(?:you|we)$/u.test(leftmostWord(after))
    && terminalCount(tail) === 1 && /^(?:NNS|VBZ)$/u.test(leftmostTag(tail))
    && fallbackLemmas(leftmostWord(tail), 'noun').length) {
    // Plural pronominal subjects may contain an appositive noun
    // ("you students"). A finite -s verb cannot agree with this subject.
    after.children.push({ label: 'NNS', children: [firstWord(tail)!] });
    body.pop();
    return;
  }
  if (marker === 'who' && leftmostWord(after) === 'that' &&
    (after === tail && body.length === 2 && after.children.length === 2 && after.children[1].label === 'JJ'
      || after !== tail && terminalCount(after) === 1 && tail.label === 'ADJP' && body.length === 3)) {
    const degree = { label: 'RB', children: [firstWord(after)!] };
    const adjective = after === tail ? after.children.slice(1) : tail.children;
    clause.label = 'S';
    clause.children = [{ label: 'VP', children: [verb,{ label: 'ADJP', children: [degree,...adjective] }] }];
    return;
  }
  if (tail.label === 'ADJP' && tail.children.length === 1 && tail.children[0].label === 'RB') tail.label = 'ADVP';
  const leaf = after.children.length === 1 && after.children[0];
  if (leaf && singleWord(leaf) && (locativeAdverb.test(leftmostWord(leaf)) || leaf.label === 'JJ')) {
    after.label = leaf.label === 'JJ' ? 'ADJP' : 'ADVP';
    if (after.label === 'ADVP') leaf.label = 'RB';
    clause.label = 'S';
    clause.children = [{ label: 'VP', children: body }];
    return;
  }
  if (tail === after) return;
  const last = leftmostWord(tail);
  if (terminalCount(tail) === 1 && /^(?:like|for|about|from|with|of|to|at|in|on)$/u.test(last)
    && (['ADJP','ADVP','PP'].includes(tail.label) || tail.label === 'VP' && last === 'like')) {
    tail.label = 'PP';
    tail.children[0].label = 'IN';
  } else if (terminalCount(tail) === 1 && ['NP', 'VP'].includes(tail.label) && deicticAdverbs.has(last)) {
    tail.label = 'ADVP';
    tail.children[0].label = 'RB';
  } else if (tail.label === 'RB') {
    body[body.length - 1] = { label: 'ADVP', children: [tail] };
  }
  if (tail.label === 'VP') {
    const head = tail.children[0];
    if (head?.label === 'NN' && progressiveForm(last) && fallbackLemmas(last, 'verb').length) head.label = 'VBG';
    const complement = tail.children.at(-1);
    if (complement && ['PP','PRT'].includes(complement.label) && complement.children.length === 1
      && (leftmostWord(complement) === 'by' || selectsObjectPP(last, leftmostWord(complement))) && isAttestedParticiple(last)) {
      // The passive patient and the object of the stranded P are distinct.
      if (head.label === 'VBD') head.label = 'VBN';
      complement.label = 'PP';
      if (complement.children[0].label === 'RP') complement.children[0].label = 'IN';
    }
    const infinitive = complement?.label === 'S' && complement.children.length === 1 ? complement.children[0] : complement;
    if (infinitive?.label === 'VP' && infinitive.children[0]?.label === 'TO') {
      if (infinitive.children.length === 1 && !selectsInfinitive(leftmostWord(tail))) {
        tail.children[tail.children.length - 1] = { label: 'PP', children: [{ ...infinitive.children[0], label: 'IN' }] };
      } else if (last === 'going' && infinitiveMarker(infinitive) === 0) tail.children[tail.children.length - 1] = infinitive;
    }
  }
}

// A parser can return WH + VP, WH + SQ(VP), or even a standalone
// SBAR. Only a finite, independent question licenses this repair. In
// particular, keep the lower S of "I wonder who you are" intact.
function recoverDirectQuestion(node: RawNode, independent: boolean) {
  if (node.label !== 'SBARQ' && !(independent && ['SBAR', 'S', 'FRAG', 'SQ', 'SINV', 'NP', 'INTJ'].includes(node.label))) return;
  if (node.label === 'SBARQ') recoverQuestionBoundary(node);
  const content = node.children.filter(part => !isPunctuation(part.label));
  if (!content.length || content.some((part, i) => part !== node.children[i])) return;
  const parts = (independent ? splitWhClitic(content) : undefined) ?? content;
  const [wh] = parts;
  if (!wh || parts.length < 2) return;
  const marker = leftmostWord(wh);
  const nominal = /^(?:who|what|which|whose|whom)$/u.test(marker);
  const adverb = wh.label === 'ADVP' && wh.children[0]?.label === 'WRB';
  if (!(whLabels.has(wh.label) || wh.label === 'NP' && nominal || adverb)) return;
  const end = node.children.slice(content.length);
  let body = questionBody(parts.slice(1));
  const focus = (part: RawNode) => terminalCount(part) === 1 && (
    ['ADVP', 'WHADVP', 'RB'].includes(part.label) && /^(?:exactly|really|precisely)$/u.test(leftmostWord(part))
    || part.label === 'NP' && leftmostWord(part) === 'else')
    || part.label === 'PP' && leftmostWord(part) === 'on' && leftmostWord(headWord(part.children[1] ?? part)) === 'earth';
  const modifier = body.length > 1 && focus(body[0]) ? body[0] : undefined;
  if (modifier) body = questionBody(body.slice(1));
  const vp = body.length === 1 && body[0].label === 'VP' ? body[0] : undefined;
  if (vp) body = vp.children;
  const [verb] = body;
  // Fragments lack a recoverable finite predicate and do not warrant
  // a subject chain, even if the chart wrapped the fragment in an S.
  if (independent && nominal && body.length === 1 && (verb.label === 'PP' && leftmostWord(verb) === 'about'
    || /^VB/u.test(verb.label) && finiteBe.test(leftmostWord(verb)))) {
    node.label = 'FRAG';
    node.children = [wh,vp ?? verb,...end];
    return;
  }
  if (!verb || verb.children.length !== 1 || verb.children[0].children.length) return;
  const key = leftmostWord(verb);
  const be = finiteBe.test(key);
  if (!be && !/^(?:VB[DZP]|MD)$/u.test(verb.label)) return;
  // A complete SQ(VP) with a lexical predicate already has the right
  // subject slot. Leave reporting and relative-clause recovery to their
  // own passes, which also distinguish questions from exclamations.
  if (!be && (node.label !== 'SBARQ' || wh.label !== 'WHNP' || parts[1]?.label === 'SQ' && vp)) return;
  if (be) body = copulaArguments(body,marker,nominal);
  const rest = body.slice(1);
  const after = rest.find(part => !['ADVP','RB','PRN'].includes(part.label));
  const overt = after?.label === 'NP';
  const auxiliary = be || verb.label === 'MD' || doWords.has(key) || haveWords.has(key);
  const inversion = auxiliary && overt && (be || rest.some(part => part.label === 'VP'));
  if (!nominal && !inversion || !rest.length && auxiliary) return;
  if (!vp && !be && !inversion && !rest.some(part => part.label === 'VP')
    && !(overt && (doWords.has(key) || haveWords.has(key)) && rest.length === 1)) return;
  if (!be && inversion && parts[1]?.label === 'SQ' && body === parts[1].children) return;
  if (be) verb.label = /^(?:was|were)$/u.test(key) ? 'VBD' : /^(?:is|'s)$/u.test(key) ? 'VBZ' : 'VBP';
  if (nominal) {
    if (wh.label !== 'WHNP' && wh.label !== 'NP') wh.children = [{ ...wh }];
    wh.label = 'WHNP';
    const tag = wh.children[0];
    if (tag?.label === 'DT') tag.label = marker === 'whose' ? 'WP$' : 'WDT';
  } else if (adverb) wh.label = 'WHADVP';
  else if (marker === 'how' && wh.label === 'WHNP' && wh.children[1]?.label === 'JJ') wh.label = 'WHADJP';
  if (modifier) wh.children.push(['RB','PP'].includes(modifier.label) ? modifier : { ...modifier.children[0], label: 'RB' });
  node.label = 'SBARQ';
  const clause: RawNode = { label: 'SQ', children: body };
  node.children = [wh, clause, ...end];
  if (!inversion) {
    clause.label = 'S';
    clause.children = [vp ?? { label: 'VP', children: body }];
    return;
  }
  if (be && after) recoverInvertedPredicate(clause,after,marker,nominal);
}

// “Who was invited and then praised?” may arrive as two subjectless
// clauses. Only share be if the next predicate is participial and has
// an open argument. A finite continuation such as “then left” stays active.
function recoverParallelPredicate(node:RawNode) {
  const [left,join,right]=node.children;
  if (node.label!=='S' || node.children.length!==3 || join.label!=='CC'
    || left.label!=='S' || left.children.length!==1 || right.label!=='S' || right.children.length!==2) return;
  const [first]=left.children, [modifier,next]=right.children;
  if (first.label!=='VP' || first.children.length!==2 || modifier.label!=='ADVP' || next.label!=='VP'
    || next.children.length!==1 || leftmostWord(modifier)!=='then') return;
  const [aux,predicate]=first.children, [verb]=next.children;
  if (passiveParticiple(first)!==predicate || !/^(?:VBD|VBN)$/u.test(verb.label)) return;
  const word=leftmostWord(verb);
  const parallel=isAttestedParticiple(word) && (verb.label==='VBN' || needsVerbComplement(word) || takesObjectControl(word)
    || namingPredicate.test(word) || /^(?:hired|promoted|demoted|dismissed|recruited)$/u.test(word));
  const second={label:'VP',children:[modifier,{...verb,label:parallel ? 'VBN' : verb.label}]};
  const predicates={label:'VP',children:[parallel ? predicate : first,join,second]};
  node.children=[parallel ? {label:'VP',children:[aux,predicates]} : predicates];
}

// Follow the selected predicate across structural subjects and modifiers, never across a
// separately introduced clause. Model preterminal tags use the same selection test.
export function recoverClauseGrammar(root: RawNode): RawNode {
  const verb = (node: RawNode) => node.label === 'VP' ? node.children.find(part => /^VB|^MD$/u.test(part.label)) : undefined;
  const knownVerb = (word: string) => fallbackVerbReadings.has(word) || fallbackLemmas(word, 'verb').some(lemma => fallbackVerbReadings.has(lemma));
  const walk = (node: RawNode, parent?: RawNode) => {
    if (!node.children.length) return;
    recoverDirectQuestion(node, !parent || parent === root && ['S','FRAG'].includes(parent.label)
      && parent.children.every(part => part === node || isPunctuation(part.label)));
    if (node === root && node.label === 'S' && node.children[0]?.label === 'SBAR' && node.children[1]?.label === 'S') {
      // In a WH subject clause the matrix linking verb can be mistaken
      // for a plural nominal after be. Keep the gap in the first clause.
      const [subject, matrix] = node.children;
      const predicate = subject.children[1]?.children.at(-1);
      const noun = predicate?.children.at(-1);
      if (subject.children[0]?.label.startsWith('WH') && predicate?.label === 'VP' && predicate.children.length === 2
        && finiteBe.test(leftmostWord(predicate)) && noun?.label === 'NP' && terminalCount(noun) === 1
        && /^(?:remains|becomes|seems|stays)$/u.test(leftmostWord(noun))
        && matrix.children.length === 1 && ['NP','ADJP'].includes(matrix.children[0].label)) {
        predicate.children.pop();
        matrix.label = 'VP';
        matrix.children.unshift({label:'VBZ',children:[firstWord(noun)!]});
      }
    }
    node.children.forEach(child => walk(child, node));
    if (parent?.label==='SBARQ' && parent.children[0]?.label==='WHNP') recoverParallelPredicate(node);
    if (node.label === 'NNS' && singularMassNouns.has(leftmostWord(node))) node.label = 'NN';
    if (node.label === 'SBAR' && node.children.length === 2 && node.children[0].label === 'WHNP') {
      // Some PTB adapters project a complete subject-predicate pair as
      // NP under a wh operator. A participial nominal is not a clause.
      const body = node.children[1];
      const predicate = body.children[0];
      if (body.label === 'S' && body.children.length === 1 && predicate?.label === 'SQ' && finiteBe.test(leftmostWord(predicate))
        && /^VB/u.test(predicate.children[0]?.label ?? '')) predicate.label = 'VP';
      if (body.label === 'NP' && body.children.length === 2 && body.children[0].label === 'NP'
        && isFiniteVerbPhrase(body.children[1])) body.label = 'S';
    }
    if (node.label === 'SQ' && parent?.label !== 'SBARQ') {
      const operator = node.children[0];
      const at = node.children[1]?.label === 'RB' && auxiliaryKey(leftmostWord(node.children[1])) === "n't" ? 2 : 1;
      const subject = node.children[at];
      // A polar question needs a predicate. A postmodifier can supply
      // it only when the operator has no other complement.
      if (node.children.length === at + 1 && /^VB/u.test(operator.label) && beWords.has(leftmostWord(operator))
        && subject.label === 'NP' && subject.children.length === 2 && subject.children[0].label === 'NP') {
        const [nominal, predicate] = subject.children;
        if (predicate.label === 'ADJP' || predicate.label === 'VP' && /^(?:TO|VBG|VBN)$/u.test(leftmostTag(predicate))
          || predicate.label === 'SBAR' && predicate.children[0]?.label === 'IN' && /^(?:that|whether)$/u.test(leftmostWord(predicate))) {
          node.children.splice(at, 1, nominal, predicate);
        }
      }
    }
    if (node.label === 'S' || node.label === 'SQ') {
      attachNominalAside(node);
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
      if (node.label === 'VP' && selector && /^VB/u.test(selector.label)) recoverThatPredicate(node, selector);
      let predicate = operator < 0 ? undefined : node.children.slice(operator + 1).find(part => part.label === 'VP');
      let target = predicate && verb(predicate);
      const key = selector && leftmostWord(selector);
      const complement = node.children[operator + 1];
      if (finiteBe.test(key) && complement?.label === 'ADJP' && complement.children.length === 1
        && complement.children[0].label === 'NNP') complement.label = 'NP';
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
        const stranded = predicate?.children.find(part => part.label === 'PP' && part.children.length === 1
          && selectsAdjectivePreposition(word, leftmostWord(part)));
        if (beWords.has(key) && stranded && predicate && /^(?:VBD|VBN)$/u.test(target.label)) {
          predicate.label = 'ADJP';
          target.label = 'JJ';
        }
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
          && (!adjective || predicate?.children.some(part => part.label === 'VP' && infinitiveMarker(part) >= 0
            && (selectsObjectInfinitive(word) || takesObjectControl(word) || /^(?:supposed|expected|meant)$/u.test(word))
            || part.label === 'VP' && leftmostTag(part) === 'VBG' && selectsObjectActivity(word)
            || part.label === 'PP'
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
    const frame = whCopulaFrame(clause);
    if (frame && (frame.adjective || /^(?:a|an|some|any)$/u.test(leftmostWord(frame.nominal)))) {
      // A predicative adjective or an indefinite class description
      // leaves the wh phrase in the subject role.
      if (frame.adjective) {
        frame.nominal.label = 'ADJP';
        frame.adjective.label = 'JJ';
      }
      const at = clause.children.indexOf(frame.copula);
      const end = clause.children.indexOf(frame.nominal);
      clause.label = 'S';
      clause.children.splice(at, end - at + 1, { label: 'VP', children: clause.children.slice(at, end + 1) });
      return;
    }
    const [operator, complement] = clause.children;
    if (clause.children.length === 2 && complement?.label === 'NP') {
      const word = leftmostWord(operator), leaf = complement.children[0];
      if (doWords.has(word) || /^(?:have|has|had)$/u.test(word)) {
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
    const [selector, tail, ...modifiers] = matrix.children;
    if (selector !== head || !tail || !['ADJP', 'ADVP', 'NP', 'VP'].includes(tail.label)
      || !modifiers.every(part => part.label === 'ADVP' || adverbialClause(matrix, part))) return;
    const [predicate, ...adverbs] = tail.children;
    if (!predicate || !adverbs.every(part => part.label === 'ADVP')) return;
    const word = leftmostWord(predicate);
    const regular = predicate.label === 'VBN' && /ed$/u.test(word) && knownVerb(word)
      && !selectsObjectPredicate(leftmostWord(head)) && !takesObjectControl(leftmostWord(head)) && !selectsInfinitive(leftmostWord(head));
    if (!singleWord(predicate) || !(irregularPast.includes(word) || regular)) return;
    // A bare finite past after a bridge verb has an open embedded subject.
    matrix.children.splice(1, matrix.children.length - 1, { label: 'S', children: [
      { label: 'VP', children: [{ ...predicate, label: 'VBD' }, ...adverbs, ...modifiers] },
    ] });
  };
  walk(root);
  return root;
}
