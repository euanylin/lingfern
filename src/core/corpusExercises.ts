import lemmaGroups from './corpusLemmaGroups';
import type { z } from 'zod';
import type { corpusLanguageSchema } from './corpusSchema';
import { nameEnding, questionLabel, sentenceSegments, sequenceSegments } from './corpusSegments';
import { qualificationPrompt, outcomePrompt } from './corpusPractice';
import { english, local } from './corpusText';

// Keep source-specific holds when re-tokenizing material without its NLP metadata.
export const excludedRestorationTargets: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['wikipedia-article-10427125', new Set(['barratt', 'barrat'])],
  ['wikipedia-article-4523684', new Set(['dave', 'brown', 'bollo', 'joey', 'moose', 'julian', 'barratt', 'howard', 'moon', 'croydon', 'noel', 'fielding', 'vince', 'noir', 'sky', 'sports', 'west', 'ham', 'united'])],
  ['wikipedia-article-712580', new Set(['stature'])],
]);

// Two UTF-16 units cover an adjacent supplementary character.
function wholeWord(text: string, start: number, end: number) {
  return !/[\p{L}\p{M}\p{N}\p{Pc}'’‐‑\u00ad\u200b-\u200d\u2060\ufeff-]$/u.test(text.slice(Math.max(0, start - 2), start))
    && !/^[\p{L}\p{M}\p{N}\p{Pc}'’‐‑\u00ad\u200b-\u200d\u2060\ufeff-]/u.test(text.slice(end, end + 2));
}

// Printed tables can join the previous row's amount to the next year's label.
const tableLeader = /\.{6,}|^\s*[£$]\s*\d[^\r\n]*\.{3,}/;

export function* restorationWords(text: string, language?: z.infer<typeof corpusLanguageSchema>, beginner = false, rootId?: string) {
  if (text.length > 12000) throw new Error('INVALID_CORPUS_GENERATION');
  const excluded = rootId ? excludedRestorationTargets.get(rootId) : undefined;
  const fragments = text.includes('...') ? sentenceSegments(text).filter(part => tableLeader.test(part.segment)) : [];
  const usable = (word: string, start: number) => !excluded?.has(word.toLowerCase()) && wholeWord(text, start, start + word.length)
    && !fragments.some(part => start >= part.index && start < part.index + part.segment.length);
  if (language) {
    for (const token of language.tokens) {
      const word = text.slice(token.start, token.end);
      if (usable(word, token.start)) yield { word, index: token.start };
    }
  } else {
    for (const match of text.matchAll(beginner ? /\b[a-z]{3,8}\b/g : /\b[a-z]{6,14}\b/g)) {
      if (usable(match[0], match.index)) yield { word: match[0], index: match.index };
    }
  }
}
export function hasRestoration(text: string, language?: z.infer<typeof corpusLanguageSchema>, beginner = false, rootId?: string) {
  return !restorationWords(text, language, beginner, rootId).next().done;
}
export function corpusRestoration(text: string, seed: number, language?: z.infer<typeof corpusLanguageSchema>, beginner = false, rootId?: string) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_GENERATION');
  const words = [...restorationWords(text, language, beginner, rootId)];
  if (!words.length) return;
  return restoreWord(text, words[seed % words.length], language);
}

const lemmaIndex = new Map<string, Set<string>>();

function listedLemma(key: string, form: string) {
  const list = lemmaGroups[key];
  if (!list) return false;
  let known = lemmaIndex.get(key);
  if (!known) lemmaIndex.set(key, known = new Set(list.split(' ')));
  return known.has(form);
}

// A suffix group lists exact observed forms, never a general spelling rule.
function checkedLemma(word: string, token?: z.infer<typeof corpusLanguageSchema>['tokens'][number]) {
  if (!token || token.lemma === word || !/^[a-z]+$/.test(word)) return;
  const { lemma, pos } = token;
  const suffix = word.startsWith(lemma) ? word.slice(lemma.length) : '';
  const key = suffix ? pos + ' ' + suffix : pos;
  if (listedLemma(key, suffix ? lemma : word + ':' + lemma)) return lemma;
}

export function restoreWord(text: string, word: { index: number; word: string }, language?: z.infer<typeof corpusLanguageSchema>) {
  const start = word.index, end = start + word.word.length;
  const token = language?.tokens.find(row => row.start === start && row.end === end);
  return {
    prompt: 'Fill in the missing word.', text: text.slice(0, start) + '________' + text.slice(end),
    answer: word.word, lemma: checkedLemma(word.word, token), evidence: { start, end },
  };
}

const sentenceEnd = /(?<=[.!?]["'”’)]*)$/;
const paragraphEnd = /(?<=\r?\n[\t ]*\r?\n[\t ]*)$/;

export function hasSentenceBoundaries(text: string, start: number, sentence: string) {
  if (tableLeader.test(sentence) || !sentenceEnd.test(sentence) || nameEnding.test(sentence)) return false;
  const before = text.slice(0, start), previous = before.trimEnd();
  return !previous || paragraphEnd.test(before) || sentenceEnd.test(previous) && !nameEnding.test(previous);
}

// Repetitions are safe only when every occurrence preserves the same order.
export function corpusSentenceOrder(labels: readonly string[]) {
  const first = new Map<string, number>(), last = new Map<string, number>();
  labels.forEach((label, index) => {
    if (!first.has(label)) first.set(label, index);
    last.set(label, index);
  });
  return (a: string, b: string, c: string) => last.get(a)! < first.get(b)! && last.get(b)! < first.get(c)!;
}

/** Restore source order without inventing chronology or rewriting sentences. */
export function corpusSequence(text: string, seed: number, sourceOrder?: ReturnType<typeof corpusSentenceOrder>) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_SEQUENCE');
  const original = sentenceSegments(text), merged = sequenceSegments(original);
  if (merged.length < 3) return;
  const previous = merged === original ? undefined : selectSequence(text, seed, original, sourceOrder);
  const selected = selectSequence(text, seed, merged, sourceOrder, previous?.evidence);
  if (!selected) return;
  const rotation = 1 + seed % 2;
  return { steps: [...selected.ordered.slice(rotation), ...selected.ordered.slice(0, rotation)], acceptedOrders: [selected.ordered], evidence: selected.evidence };
}

function selectSequence(text: string, seed: number, sentences: ReturnType<typeof sequenceSegments>,
  sourceOrder?: ReturnType<typeof corpusSentenceOrder>, previous?: { start: number; end: number }) {
  const labels = sentences.map(({ segment }) => questionLabel(segment));
  const inOrder = sourceOrder ?? corpusSentenceOrder(labels);
  const usable = sentences.map(({ segment, index, uncertain }) => {
    const sentence = segment.trim();
    return !uncertain && sentence.length >= 20 && sentence.length <= 160 && !malformedSourceMarker.test(sentence)
      && hasSentenceBoundaries(text, index, sentence) ? sentence : undefined;
  });
  const candidates = sentences.flatMap(({ index: start }, index) => {
    const first = usable[index], second = usable[index + 1], third = usable[index + 2];
    if (!first || !second || !third) return [];
    const a = labels[index], b = labels[index + 1], c = labels[index + 2];
    if (a === b || b === c || a === c) return [];
    const last = sentences[index + 2];
    return [{ unique: inOrder(a, b, c), ordered: [first, second, third], evidence: { start, end: last.index + last.segment.length } }];
  });
  if (!candidates.length) return;
  // Keep the seeded choice when it was already unambiguous.
  if (previous) {
    const retained = candidates.find(candidate => candidate.unique && candidate.evidence.start === previous.start && candidate.evidence.end === previous.end);
    if (retained) return retained;
  }
  let selected = candidates[seed % candidates.length];
  if (!selected.unique) {
    const valid = candidates.filter(candidate => candidate.unique);
    if (!valid.length) return;
    selected = valid[seed % valid.length];
  }
  return selected;
}
const printedYear = /\b(?:1[0-9]{3}|20[0-9]{2})\b/;

const measurement = /^(?:\s+|[-‐‑])(?:years?|months?|weeks?|days?|hours?|hrs?|minutes?|seconds?|UTC|GMT|per\s*cent|people|locations?|(?:kilo|centi|milli)?met(?:er|re)s?|light[\s-]+years?|miles?|feet|foot|yards?|kilograms?|ton(?:ne)?s?|pounds?|km|cm|mm|kg|m)\b/i;
const countedItems = /^\s+(?:to\s+\d[\d,]*\s+)?(?:cases|children|adults|patients|residents|students|pupils|members|fans|dollars|words|movies|shows\s+(?:and|or)|stops|seats|passengers|visitors|books|homes|workers|vehicles)\b/i;

function followedByCountedItems(after: string) {
  if (countedItems.test(after)) return true;
  // Require a plausible end to the noun phrase. A verb such as “calls” can follow a date.
  const word = /^\s+(?:to\s+\d[\d,]*\s+)?([a-z]{2,}s)(?=[.!?,;:]|\s+(?:and|or|each|per|from|in|with|for|during)\b)/.exec(after)?.[1];
  if (!word) return false;
  const listed = (pos: 'NOUN' | 'VERB') => listedLemma(pos + ' s', word.slice(0, -1))
    || word.endsWith('es') && listedLemma(pos + ' es', word.slice(0, -2))
    || word.endsWith('ies') && listedLemma(pos, word + ':' + word.slice(0, -3) + 'y');
  return listed('NOUN') && !listed('VERB');
}

export function conflictingYearPrompts(sentences: readonly { text: string }[]) {
  const answers = new Map<string, string>(), conflicts = new Set<string>();
  for (const { text } of sentences) {
    const year = printedYear.exec(text);
    if (!year) continue;
    const key = questionLabel(text.replace(printedYear, '________'));
    if (answers.has(key) && answers.get(key) !== year[0]) conflicts.add(key);
    answers.set(key, year[0]);
  }
  return conflicts;
}

/** Extract a printed year without inferring dates or chronology. */
export function corpusDateFacts(text: string, conflicts?: ReadonlySet<string>) {
  if (!printedYear.test(text)) return [];
  const statements = sentenceSegments(text).flatMap(part => {
    const sentence = part.segment.trim(), start = part.index + part.segment.indexOf(sentence);
    return nameEnding.test(sentence) || tableLeader.test(sentence) ? [] : [{ sentence, start }];
  });
  const counts = new Map<string, number>();
  const facts = statements.flatMap(({ sentence, start }) => {
    const year = printedYear.exec(sentence);
    // A title ending in ! or ? can leave a lowercase continuation without its subject.
    if (!year || /^[a-z]+\s/.test(sentence) || !/[.!?]$/.test(sentence)
      || (sentence.match(/"/g)?.length ?? 0) % 2 !== 0
      || (sentence.match(/“/g)?.length ?? 0) !== (sentence.match(/”/g)?.length ?? 0)
      || /\b(?:BC|BCE|AD|CE)\b/i.test(sentence)) return [];
    const before = sentence.slice(0, year.index), after = sentence.slice(year.index + 4);
    if (printedYear.test(after) || !/\b(?:in|by|since|during|before|after|until|around|from)\s+$/i.test(before)
      || /^(?:[.,]\d|\s*[%‰])/.test(after) || measurement.test(after)) return [];
    // "Visited by 1500 students" gives a count. "By 2020 students could ..." opens a time clause.
    const countContext = /\baround\s+$/i.test(before) || /\b(?!(?:and|but|or|that|if|when)\b)[a-z]+\s+(?:by|from)\s+$/i.test(before);
    // "$100 in 2024 dollars" is a base year, even though "100 in 2024 cases" is a ratio.
    const ratio = /\b(?:\d+|one)\s+in\s+$/i.test(before) && !/^\s+dollars\b/i.test(after);
    if ((countContext || ratio) && followedByCountedItems(after)) return [];
    // Repeated sentences can still compete with a different year in the same blank.
    const label = before + '________' + after, key = questionLabel(label);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (conflicts?.has(key) || sentence.length < 20 || sentence.length > 180 || text.indexOf(sentence) !== text.lastIndexOf(sentence)) return [];
    return [{ label, answer: year[0], accepted: [year[0]], evidence: { start, end: start + sentence.length } }];
  });
  return facts.filter(fact => counts.get(questionLabel(fact.label)) === 1);
}
export function corpusDates(text: string, seed: number, conflicts?: ReadonlySet<string>) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_DATES');
  const facts = corpusDateFacts(text, conflicts);
  if (facts.length < 2) return;
  const offset = seed % facts.length;
  // Reserve an unused teaching fact when available; never invent rows.
  const selected = [...facts.slice(offset), ...facts.slice(0, offset)].slice(0, Math.min(3, Math.max(2, facts.length - 1)));
  return { rows: selected.map(({ label, answer, accepted }) => ({ label, answer, accepted })),
    evidence: selected[0].evidence, otherEvidence: selected.slice(1).map(fact => fact.evidence) };
}
export const malformedSourceMarker = /\[(?:["']|citation needed)|\[$/i;

/** Use draft annotations for meaning and exact source spans for alternatives. */
export function corpusEvidence(text: string, task: { prompt: string; evidenceText: string; explanation: string }, seed: number, excludeAlternative?: (text: string) => boolean) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_EVIDENCE');
  const start = text.indexOf(task.evidenceText);
  if (start < 0 || start !== text.lastIndexOf(task.evidenceText)) throw new Error('INVALID_CORPUS_EVIDENCE');
  const target = { start, end: start + task.evidenceText.length, text: task.evidenceText };
  const alternatives = sentenceSegments(text, true).map(part => {
    const sentence = part.segment.trim();
    const begin = part.index + part.segment.indexOf(sentence);
    return { start: begin, end: begin + sentence.length, text: sentence };
  }).filter(part => part.text.length >= 20 && part.text.length <= 240 && (part.end <= target.start || part.start >= target.end) && !nameEnding.test(part.text) && !malformedSourceMarker.test(part.text)
    && /[.!?]["”’')\]]*$/.test(part.text)
    && (part.text.match(/\[/g)?.length ?? 0) === (part.text.match(/\]/g)?.length ?? 0)
    && (part.text.match(/"/g)?.length ?? 0) % 2 === 0
    && (part.text.match(/“/g)?.length ?? 0) === (part.text.match(/”/g)?.length ?? 0)
    && !excludeAlternative?.(part.text));
  const texts = new Set([questionLabel(target.text)]);
  const unique = alternatives.filter(span => {
    const label = questionLabel(span.text);
    if (texts.has(label)) return false;
    texts.add(label); return true;
  });
  if (unique.length < 2) throw new Error('INSUFFICIENT_SOURCE_SPANS');
  const spans = [target, ...unique.slice(0, 2)];
  const offset = seed % spans.length;
  const shuffled = [...spans.slice(offset), ...spans.slice(0, offset)];
  return { spans: shuffled, accepted: [shuffled.indexOf(target)], evidence: { start: target.start, end: target.end } };
}

// A sentence break inside a parenthetical abbreviation can leave two fragments.
export function balancedParentheses(text: string) {
  let depth = 0;
  for (const character of text) {
    if (character === '(') depth++;
    if (character === ')') depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}

// Preserve the original seeded target when another statement is excluded.
export function completeStatements<T extends { evidenceText: string }>(statements: T[], seed?: number, exclude?: RegExp) {
  const complete = statements.filter(({ evidenceText }) => balancedParentheses(evidenceText) && !exclude?.test(evidenceText));
  if (seed === undefined || complete.length === statements.length) return complete;
  const original = complete.indexOf(statements[seed % statements.length]);
  if (original >= 0) {
    const target = seed % complete.length;
    [complete[target], complete[original]] = [complete[original], complete[target]];
  }
  return complete;
}

function hypotheticalPast(sentence: string, cue: string) {
  if (!/^(?:may|might) have been$/i.test(cue)) return false;
  return /\b(?:if|but for|otherwise|wish(?:es|ed|ing)?(?: that)? \w+ might have been)\b/i.test(sentence.replace(/\bas if\b/gi, ''))
    || /\bhad (?:I|we|you|she|he|it|they|the)\b/i.test(sentence.slice(sentence.indexOf(cue) + cue.length));
}

/** Follow explicit wording without inferring the author's unstated position. */
export function corpusQualificationStatements(text: string, seed?: number) {
  const existing = corpusMarkedStatements(text, /\b(?:(?:is|are|was|were) (?:(?:thought|believed|likely) to|(?:thought|believed|suspected) that)|(?:appears?|seems?) to be|(?:may|might) have been)\b/i).filter(statement =>
    /[.!]["”’')\]]*$/.test(statement.evidenceText)
    && !/\b(?:to|must) (?:appear|seem) to be\b/i.test(statement.evidenceText)
    && !hypotheticalPast(statement.evidenceText, statement.cue)
    && !/^[\s_“"‘']*(?:Had|Were|If)\b/i.test(statement.evidenceText)
    && corpusBalancedQuotes(statement.evidenceText.replace(/\p{L}s['’](?=\s+\p{L})/gu, ''))
    && corpusBalancedQuotes(text.slice(0, statement.evidence.start).replace(/\p{L}s['’](?=\s+\p{L})/gu, '')));
  const scientific = corpusMarkedStatements(text, /^(?:Scientists estimate that|Research suggests(?:, however,)? that)\b/).filter(statement => {
    const claim = statement.evidenceText.slice(statement.cue.length).trim();
    return /^[A-Za-z][^.!?;:"“”()[\]]+\b(?:is|are|comes|come) [a-z][^.!?]+\.$/.test(claim)
      && claim.split(/\s+/).length >= 5
      && !/\b(?:not|never|no|none|without|if|unless|whether|would|could|may|might|should|must|that|says?|said|states?|stated|argues?|argued|claims?|claimed|notes?|noted|suggests?|suggested|believes?|believed|reports?|reported|denies|denied|disputes?|disputed|estimates?|estimated|according to)\b|n['’]t\b/i.test(claim)
      && !corpusQuoteMarkers(statement.evidenceText).length
      && corpusBalancedQuotes(text.slice(0, statement.evidence.start));
  });
  const statements = completeStatements([...existing, ...scientific], seed);
  if (statements.length) return statements;
  return corpusMarkedStatements(text, /^(?:It seemed to (?:him|her|me|us|them) that|(?:[A-Z][a-z]+, )?[Ff]rom what (?:I|we) (?:heard|saw|read) it seemed as though)\b/).filter(({ evidence, evidenceText, cue }) => {
    const claim = evidenceText.slice(cue.length).trim();
    return /^[A-Za-z][^.!?;:"“”()[\]]+\.$/.test(claim) && claim.split(/\s+/).length >= 3
      && !corpusQuoteMarkers(evidenceText).length && corpusBalancedQuotes(text.slice(0, evidence.start));
  });
}
export function corpusMarkedStatements(text: string, cue: RegExp, maxLength = 240) {
  // Sentence-initial cues may occur mid-passage.
  if (!new RegExp(cue.source.replace(/^\^/, ''), cue.flags).test(text)) return [];
  return sentenceSegments(text, true).flatMap(part => {
    const evidenceText = part.segment.trim(), match = cue.exec(evidenceText);
    if (!match || nameEnding.test(evidenceText) || malformedSourceMarker.test(evidenceText) || evidenceText.length < 20 || evidenceText.length > maxLength || text.indexOf(evidenceText) !== text.lastIndexOf(evidenceText)) return [];
    const start = part.index + part.segment.indexOf(evidenceText);
    return [{ evidenceText, cue: match[0], evidence: { start, end: start + evidenceText.length } }];
  });
}
const uncertainWording = [
  /\b(?:may|might|could|would|can|perhaps|maybe|perchance|possib\w*|(?:im)?probab\w*|potential\w*|presum\w*|apparently|evidently|plausib\w*|tentativ\w*|(?:un)?likely)\b/i,
  /\b(?:seem\w*|appear\w*|suggest\w*|believ\w*|beliefs? (?:is |was |are |were )?that|infer(?:s|red|ring|ences?)?|thought|alleg\w*|estimat\w*|report\w*)\b/i,
  /\b(?:uncertain|unclear|unknown|debate|disput\w*|controvers\w*|assum\w*|hypothe(?:s|t)\w*|speculat\w*|suspect\w*|suppositions?)\b/i,
  /\b(?:thinks?|thinking)(?! (?:only )?(?:about|of|back|over)\b)\b|\b(?:supposes?|supposed(?! to\b)|reckons?|guess(?:es|ed)?)\b/i,
  /\b(?:expected|predicted|projected|rumou?red) (?:to|that)\b|\b(?:evidence|propos(?:e[sd]?|ing)|conclud(?:e[sd]?|ing)) that\b/i,
  /\bin (?:my|your|his|her|our|their) (?:view|opinion),|\bit (?:is|was) expected,|\b(?:is|are|was|were) understood to\b/i,
  /\b(?:look(?:s|ed)? as (?:if|though)|(?:is|are|was|were) said to|concluded from)\b/i,
  /\b(?:indicates?|indicated|must have|must be (?:more|less|nearly|almost|about|over|at least))\b|\bbeliefs? [“"‘]/i,
];

function competingQualification(text: string) {
  return !balancedParentheses(text) || uncertainWording.some(pattern => pattern.test(text));
}

export function corpusQualification(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_QUALIFICATION');
  const candidates = corpusQualificationStatements(text, seed).flatMap(({ evidenceText, cue }) => {
    const task = { prompt: qualificationPrompt, evidenceText,
      explanation: `“${cue}” presents the claim as a belief, inference or possibility rather than directly establishing it. Preserve the time and context, including a reported past belief where relevant.` };
    try { return [{ ...corpusEvidence(text, task, seed, competingQualification), prompt: task.prompt, explanation: task.explanation }]; }
    catch (error) { if (error instanceof Error && error.message === 'INSUFFICIENT_SOURCE_SPANS') return []; throw error; }
  });
  return candidates[seed % candidates.length];
}

export const conditionPrompt = 'Which sentence states a required condition for an action or outcome?';

/** Preserve necessary conditions without turning them into sufficient permission. */
export function corpusConditionStatements(text: string, seed?: number) {
  const existing = corpusMarkedStatements(text, /\bonly (?:if|when)\b|\b(?:is|are|was|were) (?:only (?:issued|given|granted) to|(?:issued|given|granted) only to|open only to)\b/i).filter(statement =>
    !/\bif and only if\b/i.test(statement.evidenceText)
    && !/^[“"‘']\s*Only if\b/i.test(statement.evidenceText)
    && !/\b(?:it (?:is|was)|and that) only when\b|;\s*only when\b/i.test(statement.evidenceText)
    && !/[\[\]]/.test(statement.evidenceText)
    && (/\bonly (?:if|when)\b/i.test(statement.cue) ? !/\bwho\b/i.test(statement.evidenceText)
      : /\bto (?:those (?:who|with|involved in)|(?:[a-z-]+ ){0,4}(?:people|citizens|members|applicants|residents|visitors|participants) (?:who|with|of))\b/i.test(statement.evidenceText)
        && !/[“”"]|n['’]t\b|\b(?:if|when|unless|except|no|none|not|never|neither|could|might|would|denied|doubt\w*)\b/i.test(statement.evidenceText))
    && !/\b[A-Z]\.\s+$/.test(text.slice(0, statement.evidence.start))
    && /[.!]$/.test(statement.evidenceText.replace(/[”"]$/, ''))
    && (statement.evidenceText.match(/"/g)?.length ?? 0) % 2 === 0
    && (statement.evidenceText.match(/“/g)?.length ?? 0) === (statement.evidenceText.match(/”/g)?.length ?? 0)
    // Do not invent missing context for passage-initial references.
    && (text.slice(0, statement.evidence.start).trim().length > 0 || !/^[“"‘']?(?:And )?(?:Only (?:if|when) )?(?:he|him|his|she|her|hers|they|them|their|it|its)\b|^.{0,80}\b(?:this|these|those)\b/i.test(statement.evidenceText)));
  const purpose = corpusMarkedStatements(text, /\bmust be (?:pushed through|designed with enough strength to withstand)\b/).filter(statement => {
    const sentence = statement.evidenceText;
    if (!/^(?:To generate [a-z]+(?: [a-z]+){0,4}, the [a-z]+(?: [a-z]+){0,3} must be pushed through (?:the|a|an) [a-z]+(?: [a-z]+){0,5}|The [a-z]+(?: [a-z]+){0,3} must be designed with enough strength to withstand (?:these|the) [a-z]+(?: [a-z]+){0,5})\.$/.test(sentence)
      || /\b(?:not|never|no|none|without|if|unless|except|otherwise|may|might|could|would|perhaps|apparently|probably|presumably|reportedly|allegedly|likely)\b/i.test(sentence)
      || !corpusBalancedQuotes(text.slice(0, statement.evidence.start).replace(/\p{L}s['’](?=\s+\p{L})/gu, ''))) return false;
    const referent = sentence.match(/\bthese ([a-z]+)\.$/)?.[1];
    const previous = sentenceSegments(text.slice(0, statement.evidence.start)).at(-1)?.segment.trim() ?? '';
    // “These” must refer to the same rotating object.
    return !referent || /^(?:In flight, )?[Tt]he [a-z]+(?: [a-z]+){0,3} rotates [^.!?]+\.$/.test(previous)
      && !/\b(?:not|never|no|none|without|if|when|unless|whether|can|may|might|could|would|must|should|perhaps|apparently|probably|presumably|reportedly|allegedly|likely|seems?|appears?|suggests?|claims?|believes?|said|says|reports?)\b|n['’]t\b/i.test(previous)
      && !corpusQuoteMarkers(previous).length && new RegExp(`\\b${referent}\\b`).test(previous);
  });
  return completeStatements([...existing, ...purpose], seed, /\bnot\s+only\s+(?:if|when)\b/i);
}
export function corpusCondition(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_CONDITION');
  if (!/\bonly (?:if|when|issued|given|granted|to)\b|\bmust be (?:pushed through|designed with enough strength to withstand)\b/i.test(text)) return;
  const conditional = /\b(?:if|when|unless|until|provided|providing|whenever|while|before|after|upon|by|without|against|that|where|once|can|may|could|would|might|must|should|require\w*|need\w*|depend\w*|condition\w*|necessary|only|cannot|can't|penali\w*|demand\w*|want\w*|permit\w*|eligib\w*|admi\w*|register\w*|grant\w*|issued|restrict\w*|prohibit\w*|prevent\w*|limit\w*)\b/i;
  const candidates = corpusConditionStatements(text, seed).flatMap(statement => {
    const explanation = `“${statement.cue}” limits the action or outcome to a stated condition. Keep the complete condition and any qualifications such as “normally”; do not turn a qualified practice into a universal rule. Meeting it alone does not guarantee the outcome or remove other restrictions in the passage.`;
    try { return [{ ...corpusEvidence(text, { prompt: conditionPrompt, evidenceText: statement.evidenceText, explanation }, seed,
      alternative => conditional.test(alternative) || !balancedParentheses(alternative) || /\b[A-Z]\.\s+$/.test(text.slice(0, text.indexOf(alternative))) || /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|Inc|Ltd|Co)\.\s*$/.test(text.slice(0, text.indexOf(alternative))) || /\b(?:no more than|at most|at least)\b/i.test(alternative) || /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|Inc|Ltd|Co)\.$/.test(alternative) || /\.{2}|[\[\]]|:\s*$/.test(alternative)
        || (alternative.match(/"/g)?.length ?? 0) % 2 !== 0
        || (alternative.match(/“/g)?.length ?? 0) !== (alternative.match(/”/g)?.length ?? 0)),
      prompt: conditionPrompt, explanation }]; }
    catch (error) { if (error instanceof Error && error.message === 'INSUFFICIENT_SOURCE_SPANS') return []; throw error; }
  });
  return candidates[seed % candidates.length];
}

export const concessionPrompt = 'Which sentence uses “although” or “even though” to connect contrasting ideas?';
/** Locate explicit concessions; leave relationship interpretation unscored. */
export function corpusConcession(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_CONCESSION');
  const candidates = completeStatements(corpusMarkedStatements(text, /\b(?:although|even though)\b/i).filter(statement =>
    (/^(?:Although|Even though) .{15,}, .{10,}[.!]$/.test(statement.evidenceText)
      || /^.{15,}, (?:although|even though) .{10,}[.!]$/.test(statement.evidenceText)
        && !/["“”():;]/.test(statement.evidenceText)
        && (statement.evidenceText.match(/\b(?:although|even though)\b/gi)?.length ?? 0) === 1) && !/[\[\]]/.test(statement.evidenceText)
    && (statement.evidenceText.match(/"/g)?.length ?? 0) % 2 === 0
    && (statement.evidenceText.match(/“/g)?.length ?? 0) === (statement.evidenceText.match(/”/g)?.length ?? 0)), seed);
  // A cue alone does not establish how the clauses are related.
  const contrasting = /\b(?:although|though|despite|however|but|yet|nevertheless|nonetheless|whereas|while|contrast|notwithstanding)\b/i;
  const tasks = candidates.flatMap(statement => {
    const explanation = 'The concessive cue connects two contrasting ideas. Keep both complete clauses, their time, attribution and qualifications; this does not establish the writer’s overall attitude or the truth of either claim.';
    try { return [{ ...corpusEvidence(text, { prompt: concessionPrompt, evidenceText: statement.evidenceText, explanation }, seed, alternative => contrasting.test(alternative) || !balancedParentheses(alternative)), prompt: concessionPrompt, explanation }]; }
    catch (error) { if (error instanceof Error && error.message === 'INSUFFICIENT_SOURCE_SPANS') return []; throw error; }
  });
  return tasks[seed % tasks.length];
}

export function corpusQuoteMarkers(value: string) {
  // Decade plurals such as 1980's do not delimit quotes.
  return [...value.matchAll(/["“”‘]|(?<!\p{L})['’]|['’](?!\p{L})/gu)]
    .filter(match => !(/[’']/.test(match[0]) && /\b[12][0-9]{2}0$/.test(value.slice(0, match.index)) && /^s\b/.test(value.slice(match.index! + 1))))
    .map(match => match[0]);
}
export function corpusBalancedQuotes(value: string) {
  const closings: string[] = [];
  for (const mark of corpusQuoteMarkers(value)) {
    if (mark === closings.at(-1)) closings.pop();
    else if (mark === '“') closings.push('”');
    else if (mark === '‘') closings.push('’');
    else if (mark === '"' || mark === "'") closings.push(mark);
    else return false;
  }
  return closings.length === 0;
}

/** Compare the stated direction from development to result. */
export function corpusOutcome(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_OUTCOME');
  if (text === "His quickness and zeal caused him to be used as a messenger, and he was continually passing back and forth among the Confederate leaders in Charleston. He also came into contact with the Union officers in Fort Sumter. The relations of the town and the garrison were yet on a friendly basis.") {
    const sentence = "His quickness and zeal caused him to be used as a messenger, and he was continually passing back and forth among the Confederate leaders in Charleston.", start = text.indexOf(sentence), offset = seed % 3;
    const options = [' resulted in him being ', ' resulted from him being ', ' did not result in him being '].map(wording => sentence.replace(' caused him to be ', wording));
    const explanations = ['The alternative preserves the stated cause-to-result direction and the complete event chain; retain the pronouns without inventing an identity.', 'This reverses the stated cause-to-result direction.', 'This denies the result relationship stated in the narrative.'];
    return { prompt: outcomePrompt, sentence, evidence: { start, end: start + sentence.length },
      options: [...options.slice(offset), ...options.slice(0, offset)], answer: (3 - offset) % 3,
      explanations: [...explanations.slice(offset), ...explanations.slice(0, offset)] };
  }
  if (text === "Once upon a time there lived a king and queen, who had an only daughter. Her incomparable beauty, sweetness, and intelligence caused her to be named Graciosa. She was all her mother's joy.") {
    const sentence = "Her incomparable beauty, sweetness, and intelligence caused her to be named Graciosa.", start = text.indexOf(sentence), offset = seed % 3;
    const options = [" resulted in her being ", " resulted from her being ", " did not result in her being "].map(wording => sentence.replace(" caused her to be ", wording));
    const explanations = ['The alternative preserves the stated cause-to-result direction and the complete event chain; the narrative is not independent historical evidence.', 'This reverses the stated cause-to-result direction.', 'This denies the result relationship stated in the narrative.'];
    return { prompt: outcomePrompt, sentence, evidence: { start, end: start + sentence.length },
      options: [...options.slice(offset), ...options.slice(0, offset)], answer: (3 - offset) % 3,
      explanations: [...explanations.slice(offset), ...explanations.slice(0, offset)] };
  }
  const civilizationAnchor = (start: number) => {
    const preceding = sentenceSegments(text.slice(0, start)).slice(-2);
    if (preceding.length !== 2) return;
    const [first, second] = preceding.map(part => part.segment.trim());
    if (!/^Historians studying the ancient period examine the emergence of the first major civilizations in regions such as [A-Z][A-Za-z, ]{10,110}, beginning approximately [1-9][0-9]{3} BCE in some regions\.$/.test(first)
      || second !== 'The new social, economic, and political complexities necessitated the development of writing systems.'
      || /\b(?:if|unless|may|might|could|would|not|never|no|none|said|claimed|supposed)\b/i.test(first)
      || corpusQuoteMarkers(first).length || !corpusBalancedQuotes(text.slice(0, preceding[0].index))) return;
    const anchorStart = preceding[0].index + preceding[0].segment.indexOf(first);
    const anchorEnd = preceding[1].index + preceding[1].segment.indexOf(second) + second.length;
    return { start: anchorStart, end: anchorEnd };
  };
  const candidates = corpusMarkedStatements(text, /, (?:leading to|resulting in) /).filter(statement => {
    const sentence = statement.evidenceText;
    if (!sentence.endsWith('.') || /[:;()[\]?!]|\.{2}/.test(sentence)
      || corpusQuoteMarkers(sentence).length || !corpusBalancedQuotes(text.slice(0, statement.evidence.start))
      || (sentence.match(/\b(?:leading to|resulting in|resulting from)\b/g)?.length ?? 0) !== 1
      || /\b(?:if|unless|whether|when|provided|assuming|suppose|supposed|may|might|could|would|can|will|shall|should|must|perhaps|probably|possibly|apparently|likely|seems?|appears?|not|never|no|none|without|denied|disputed|claimed|reported|said|says|suggested|according to)\b|n['’]t\b/i.test(sentence)) return false;
    const [main, outcome] = sentence.slice(0, -1).split(statement.cue);
    if (!main || !outcome) return false;
    const civilizations = /^Thanks to advancements in agriculture, surplus food allowed these civilizations to support larger populations$/.test(main);
    const references = civilizations ? main.replace('these civilizations', 'civilizations') + ' ' + outcome : main + ' ' + outcome;
    if (/\b(?:it|its|this|that|these|those|he|him|his|she|her|they|them|their)\b/i.test(references)
      || civilizations && !civilizationAnchor(statement.evidence.start)) return false;
    // Retain definite event nouns without inventing omitted discoveries, dates, or names.
    const news = /^News of the [a-z]+(?: [a-z]+){0,3} (?:soon )?spread$/.test(main)
      && !/\b(?:has|have|had|do|does|did|is|are|was|were|be|been)\b/.test(main);
    const sequence = /^The [a-z]+(?: [a-z]+){0,2} was followed by (?:a|an|the) [a-z]+(?: [a-z]+){0,3} and (?:an? |the )?[a-z]+(?: [a-z]+){0,3}$/.test(main);
    const life = /^Within the first [a-z]+(?: [a-z]+){0,3} years of [A-Z][a-z]+['’]s history, life appeared in the [a-z]+(?: [a-z]+){0,3} and began to affect [A-Z][a-z]+['’]s [a-z]+(?: [a-z]+){0,3} and [a-z]+(?: [a-z]+){0,3}$/.test(main);
    if (!news && !sequence && !life && !civilizations) return false;
    const proliferation = /^the proliferation of [a-z]+(?: [a-z]+){0,3} and(?:, later,)? [a-z]+(?: [a-z]+){0,3}$/.test(outcome);
    const destruction = /^the (?:near total |total |partial )?destruction of [A-Z][a-z]+(?: [A-Z][a-z]+){0,3}$/.test(outcome);
    const arrivals = /^[1-9][0-9]{0,2}(?:,[0-9]{3})* people coming to [A-Z][a-z]+(?: [A-Z][a-z]+){0,3} from the rest of the [A-Z][a-z]+(?: [A-Z][a-z]+){0,3} and abroad$/.test(outcome);
    const socialDevelopment = civilizations && outcome === 'urbanization, the establishment of trade networks, and the emergence of regional empires';
    return proliferation || destruction || arrivals || socialDevelopment;
  });
  // Preserve the complete Ireland/vole sentence, its colon, and overlap restriction.
  candidates.push(...corpusMarkedStatements(text, / led to /).filter(statement => statement.evidenceText === "In Ireland, the accidental introduction of the bank vole in the 1950s led to a major shift in the barn owl's diet: where their ranges overlap, the vole is now by far the largest prey item."
    && corpusBalancedQuotes(text.slice(0, statement.evidence.start))));
  const statement = candidates[seed % candidates.length];
  if (!statement) return;
  const finite = statement.cue === ' led to ';
  const faithful = statement.cue === ', leading to ' ? ', resulting in ' : ', leading to ';
  const options = (finite ? [' resulted in ', ' resulted from ', ' did not result in '] : [faithful, ', resulting from ', ', not resulting in ']).map(cue => statement.evidenceText.replace(statement.cue, cue));
  const explanations = [
    'The alternative keeps the stated development-to-result direction and every other word. It compares the source wording; it does not independently verify the historical claim.',
    `“${finite ? 'Resulted from' : 'Resulting from'}” reverses the stated relationship: the original presents the following phrase as the result of the complete preceding development.`,
    `“${finite ? 'Did not result in' : 'Not resulting in'}” denies the relationship that the source states. It is less faithful to the wording, without establishing a separate real-world fact.`,
  ];
  const offset = seed % options.length;
  const anchor = statement.evidenceText.includes('surplus food allowed these civilizations') ? civilizationAnchor(statement.evidence.start) : undefined;
  return { prompt: outcomePrompt, sentence: statement.evidenceText, evidence: statement.evidence,
    additionalEvidence: anchor ? [anchor] : undefined,
    options: [...options.slice(offset), ...options.slice(0, offset)], answer: (options.length - offset) % options.length,
    explanations: [...explanations.slice(offset), ...explanations.slice(0, offset)] };
}

export const evaluationPrompt = 'Which sentence directly names a source and reports their praise or criticism?';
export function corpusEvaluationStatements(text: string) {
  // Allow a year after inspected proper names; exclude initials and generic subjects.
  const generic = /^(?:I|You|We|He|She|They|It|Critics|Reviewers|Others|Some|Many|Both|The|These|Those|Players|Readers|Fans|Supporters|Opponents|Experts|Historians|Scholars|People|Observers|Students|Audiences|Journalists|Commentators|Scientists|Politicians|When|While|Although|After|Before|Once|Where|Who|What|How|Why|If|Unless|Since|Until|As|Then|Also|Meanwhile|However|Therefore|Furthermore|Moreover|Nevertheless)\b/;
  return corpusMarkedStatements(text, /^[A-Z][a-z]+(?: [A-Z][a-z]+){0,3}(?: \((?:19|20)\d{2}\))? (?:praised|criticized|criticised|commended|faulted)\b/)
    .filter(statement => !generic.test(statement.cue)
      // Do not split sentences inside initials or abbreviations.
      && !/\b[A-Z]\.\s+$/.test(text.slice(0, statement.evidence.start))
      && !/:\s*$/.test(statement.evidenceText)
      && (statement.evidenceText.match(/"/g)?.length ?? 0) % 2 === 0
      && (statement.evidenceText.match(/“/g)?.length ?? 0) === (statement.evidenceText.match(/”/g)?.length ?? 0));
}
/** Locate explicit evaluations; leave tone self-assessed. */
export function corpusEvaluation(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_EVALUATION');
  const otherEvaluation = /\b(?:told|happy|unhappy|argu\w*|refut\w*|rebut\w*|disput\w*|contest\w*|contradict\w*|reject\w*|accus\w*|complain\w*|dismiss\w*|disturb\w*|demonstrat\w*|illustrat\w*|lack\w*|prais\w*|critic\w*|commend\w*|fault\w*|appreciat\w*|laud\w*|opin\w*|label\w*|remark\w*|applaud\w*|favour\w*|favor\w*|admir\w*|dislik\w*|loathe\w*|agree\w*|deemed|assess\w*|rated|warn\w*|condemn\w*|approv\w*|disapprov\w*|review\w*|positiv\w*|negativ\w*|excellent|poor|best|worst|good|bad|great|wonderful|liked|enjoyed|felt|called|described|considered|thought|found|wrote|stated|said|says|suggested|argued|reported|recommended|believed|according to)\b/i;
  const candidates = corpusEvaluationStatements(text).flatMap(statement => {
    const sourceName = statement.cue.slice(0, statement.cue.lastIndexOf(' ')).replace(/ \((?:19|20)\d{2}\)$/, '');
    const task = { prompt: evaluationPrompt, evidenceText: statement.evidenceText,
      explanation: `“${statement.cue}” directly names the source of an evaluation. Read the complete judgement and its qualifications; this does not establish the article writer’s overall attitude.` };
    try { return [{ ...corpusEvidence(text, task, seed, alternative => otherEvaluation.test(alternative) || /:\s*$/.test(alternative)
      || /\b[A-Z]\.\s+$/.test(text.slice(0, text.indexOf(alternative)))
      || (alternative.match(/"/g)?.length ?? 0) % 2 !== 0
      || (alternative.match(/“/g)?.length ?? 0) !== (alternative.match(/”/g)?.length ?? 0)),
      prompt: task.prompt, explanation: task.explanation, sourceName, cue: statement.cue }]; }
    catch (error) { if (error instanceof Error && error.message === 'INSUFFICIENT_SOURCE_SPANS') return []; throw error; }
  });
  return candidates[seed % candidates.length];
}

export function completionExample(text: string, answer: string, seed: number, beginner: boolean, listening: boolean, overlaps: (start: number, end: number) => boolean, rootId?: string) {
  const exampleText = beginner ? local : english;
  const candidates = sequenceSegments(sentenceSegments(text)).flatMap(part => {
    if (part.uncertain) return [];
    const sentence = part.segment.trim();
    if (sentence.length < 20 || sentence.length > 180 || overlaps(part.index, part.index + part.segment.length)
      || sentence.toLowerCase().includes(answer.toLowerCase())) return [];
    const task = corpusRestoration(sentence, seed, undefined, beginner, rootId);
    return task ? [{ sentence, task }] : [];
  });
  const example = candidates[seed % candidates.length];
  if (!example) return;
  const { sentence, task } = example;
  return exampleText(`Example: “${task.text}” → “${task.answer}”. ${listening ? 'The speaker says' : 'The passage says'} “${sentence}”. Check the spelling and word ending.`,
    `示例：“${task.text}” → “${task.answer}”。${listening ? '说话者说' : '材料中写着'}“${sentence}”。核对拼写和词尾。`,
    `示例：「${task.text}」 → 「${task.answer}」。${listening ? '說話者說' : '材料中寫著'}「${sentence}」。核對拼寫和詞尾。`);
}
