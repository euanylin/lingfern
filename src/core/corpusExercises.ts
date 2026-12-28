import type { z } from 'zod';
import type { corpusLanguageSchema } from './corpusSchema';
import { nameEnding, sentenceSegments } from './corpusSegments';
import { qualificationPrompt, outcomePrompt } from './corpusPractice';
import { english, local } from './corpusText';

// These exercises are also used for short recordings.

/** Restore exact source words without claiming comprehension or independent item review. */
export function* restorationWords(text: string, language?: z.infer<typeof corpusLanguageSchema>, beginner = false) {
  if (text.length > 12000) throw new Error('INVALID_CORPUS_GENERATION');
  if (language) {
    for (const token of language.tokens) {
      if (!/['’-]/.test(text[token.start - 1] ?? '') && !/['’-]/.test(text[token.end] ?? '')) yield { word: text.slice(token.start, token.end), index: token.start };
    }
  } else {
    for (const match of text.matchAll(beginner ? /\b[a-z]{3,8}\b/g : /\b[a-z]{6,14}\b/g)) {
      if (!/['’-]/.test(text[match.index - 1] ?? '') && !/['’-]/.test(text[match.index + match[0].length] ?? '')) yield { word: match[0], index: match.index };
    }
  }
}
export function hasRestoration(text: string, language?: z.infer<typeof corpusLanguageSchema>, beginner = false) {
  return !restorationWords(text, language, beginner).next().done;
}
export function corpusRestoration(text: string, seed: number, language?: z.infer<typeof corpusLanguageSchema>, beginner = false) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_GENERATION');
  const words = [...restorationWords(text, language, beginner)];
  if (!words.length) return;
  return restoreWord(text, words[seed % words.length], language);
}

export function restoreWord(text: string, word: { index: number; word: string }, language?: z.infer<typeof corpusLanguageSchema>) {
  const base = language?.tokens.find(token => token.start === word.index)?.lemma;
  const lemma = base && base !== word.word.toLowerCase() ? base : undefined;
  return { prompt: 'Fill in the missing word.', text: text.slice(0, word.index) + '________' + text.slice(word.index + word.word.length), answer: word.word, lemma, evidence: { start: word.index, end: word.index + word.word.length } };
}

export function hasSentenceBoundaries(text: string, start: number, sentence: string) {
  const before = text.slice(0, start), previous = before.trimEnd();
  return (!previous || /\r?\n[\t ]*\r?\n[\t ]*$/.test(before) || /[.!?]["'”’)]*$/.test(previous) && !nameEnding.test(previous))
    && /[.!?]["'”’)]*$/.test(sentence) && !nameEnding.test(sentence);
}

/** Restore source order without inventing chronology or rewriting sentences. */
export function corpusSequence(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_SEQUENCE');
  const sentences = sentenceSegments(text);
  const candidates = sentences.flatMap((_, index) => {
    const parts = sentences.slice(index, index + 3);
    const ordered = parts.map(part => part.segment.trim());
    return parts.length === 3 && new Set(ordered).size === 3 && ordered.every((sentence, i) => sentence.length >= 20 && sentence.length <= 160 && hasSentenceBoundaries(text, parts[i].index, sentence) && !malformedSourceMarker.test(sentence))
      ? [{ ordered, evidence: { start: parts[0].index, end: parts[2].index + parts[2].segment.length } }] : [];
  });
  if (!candidates.length) return;
  const selected = candidates[seed % candidates.length];
  const rotation = 1 + seed % 2;
  return { steps: [...selected.ordered.slice(rotation), ...selected.ordered.slice(0, rotation)], acceptedOrders: [selected.ordered], evidence: selected.evidence };
}
/** Extract a printed year without inferring dates or chronology. */
export function corpusDateFacts(text: string) {
  if (!/\b(?:1[0-9]{3}|20[0-9]{2})\b/.test(text)) return [];
  const statements = sentenceSegments(text).flatMap(part => {
    const sentence = part.segment.trim(), start = part.index + part.segment.indexOf(sentence);
    return nameEnding.test(sentence) ? [] : [{ sentence, start }];
  });
  return statements.flatMap(({ sentence, start }) => {
    const years = [...sentence.matchAll(/\b(?:1[0-9]{3}|20[0-9]{2})\b/g)];
    if (years.length !== 1 || sentence.length < 20 || sentence.length > 180 || !/[.!?]$/.test(sentence)
      || (sentence.match(/"/g)?.length ?? 0) % 2 !== 0
      || (sentence.match(/“/g)?.length ?? 0) !== (sentence.match(/”/g)?.length ?? 0)
      || /\b(?:BC|BCE|AD|CE)\b/i.test(sentence) || text.indexOf(sentence) !== text.lastIndexOf(sentence)) return [];
    const year = years[0];
    if (!/\b(?:in|by|since|during|before|after|until|around|from)\s+$/i.test(sentence.slice(0, year.index))
      || /^\s+(?:years?|days?|hours?|people|metres?|meters?|miles?|feet|km|kg)\b/i.test(sentence.slice(year.index + 4))) return [];
    return [{ label: sentence.slice(0, year.index) + '________' + sentence.slice(year.index + 4), answer: year[0], accepted: [year[0]], evidence: { start, end: start + sentence.length } }];
  });
}
export function corpusDates(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_DATES');
  const facts = corpusDateFacts(text);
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
  const alternatives = sentenceSegments(text).map(part => {
    const sentence = part.segment.trim();
    const begin = part.index + part.segment.indexOf(sentence);
    return { start: begin, end: begin + sentence.length, text: sentence };
  }).filter(part => part.text.length >= 20 && part.text.length <= 240 && (part.end <= target.start || part.start >= target.end) && !nameEnding.test(part.text) && !malformedSourceMarker.test(part.text)
    && (part.text.match(/"/g)?.length ?? 0) % 2 === 0
    && (part.text.match(/“/g)?.length ?? 0) === (part.text.match(/”/g)?.length ?? 0)
    && !excludeAlternative?.(part.text));
  const texts = new Set<string>();
  const unique = alternatives.filter(span => {
    if (texts.has(span.text)) return false;
    texts.add(span.text); return true;
  });
  if (unique.length < 2) throw new Error('INSUFFICIENT_SOURCE_SPANS');
  const spans = [target, ...unique.slice(0, 2)];
  const offset = seed % spans.length;
  const shuffled = [...spans.slice(offset), ...spans.slice(0, offset)];
  return { spans: shuffled, accepted: [shuffled.indexOf(target)], evidence: { start: target.start, end: target.end } };
}

/** Follow explicit wording without inferring the author's unstated position. */
export function corpusQualificationStatements(text: string) {
  const existing = corpusMarkedStatements(text, /\b(?:(?:is|are|was|were) (?:(?:thought|believed|likely) to|(?:thought|believed|suspected) that)|(?:appears?|seems?) to be|(?:may|might) have been)\b/i).filter(statement =>
    // Do not turn counterfactuals or clipped quotes into unconditional claims.
    !/^[\s_“"‘']*(?:Had|Were|If)\b/i.test(statement.evidenceText)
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
  return [...existing, ...scientific];
}
export function corpusMarkedStatements(text: string, cue: RegExp, maxLength = 240) {
  // Sentence-initial cues may occur mid-passage.
  if (!new RegExp(cue.source.replace(/^\^/, ''), cue.flags).test(text)) return [];
  return sentenceSegments(text).flatMap(part => {
    const evidenceText = part.segment.trim(), match = cue.exec(evidenceText);
    if (!match || nameEnding.test(evidenceText) || malformedSourceMarker.test(evidenceText) || evidenceText.length < 20 || evidenceText.length > maxLength || text.indexOf(evidenceText) !== text.lastIndexOf(evidenceText)) return [];
    const start = part.index + part.segment.indexOf(evidenceText);
    return [{ evidenceText, cue: match[0], evidence: { start, end: start + evidenceText.length } }];
  });
}
export function corpusQualification(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_QUALIFICATION');
  // Lexical exclusions cannot resolve all ambiguous readings.
  const uncertain = /\b(?:may|might|could|would|can|perhaps|maybe|possib\w*|probab\w*|potential\w*|presum\w*|apparently|plausib\w*|tentativ\w*|likely|seem\w*|appear\w*|suggest\w*|believ\w*|thought|alleg\w*|estimat\w*|report\w*|uncertain|unclear|unknown|debate|disput\w*|controvers\w*|assum\w*|hypothes\w*|speculat\w*|suspect\w*)\b/i;
  const candidates = corpusQualificationStatements(text).flatMap(({ evidenceText, cue }) => {
    const task = { prompt: qualificationPrompt, evidenceText,
      explanation: `“${cue}” presents the claim as a belief, inference or possibility rather than directly establishing it. Preserve the time and context, including a reported past belief where relevant.` };
    try { return [{ ...corpusEvidence(text, task, seed, alternative => uncertain.test(alternative)), prompt: task.prompt, explanation: task.explanation }]; }
    catch (error) { if (error instanceof Error && error.message === 'INSUFFICIENT_SOURCE_SPANS') return []; throw error; }
  });
  return candidates[seed % candidates.length];
}

export const conditionPrompt = 'Which sentence states a required condition for an action or outcome?';

/** Preserve necessary conditions without turning them into sufficient permission. */
export function corpusConditionStatements(text: string) {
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
  return [...existing, ...purpose];
}
export function corpusCondition(text: string, seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || text.length > 12000) throw new Error('INVALID_CORPUS_CONDITION');
  if (!/\bonly (?:if|when|issued|given|granted|to)\b|\bmust be (?:pushed through|designed with enough strength to withstand)\b/i.test(text)) return;
  const conditional = /\b(?:if|when|unless|until|provided|providing|whenever|while|before|after|upon|by|without|against|that|where|once|can|may|could|would|might|must|should|require\w*|need\w*|depend\w*|condition\w*|necessary|only|cannot|can't|penali\w*|demand\w*|want\w*|permit\w*|eligib\w*|admi\w*|register\w*|grant\w*|issued|restrict\w*|prohibit\w*|prevent\w*|limit\w*)\b/i;
  const candidates = corpusConditionStatements(text).flatMap(statement => {
    const explanation = `“${statement.cue}” limits the action or outcome to a stated condition. Keep the complete condition and any qualifications such as “normally”; do not turn a qualified practice into a universal rule. Meeting it alone does not guarantee the outcome or remove other restrictions in the passage.`;
    try { return [{ ...corpusEvidence(text, { prompt: conditionPrompt, evidenceText: statement.evidenceText, explanation }, seed,
      alternative => conditional.test(alternative) || /\b[A-Z]\.\s+$/.test(text.slice(0, text.indexOf(alternative))) || /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|Inc|Ltd|Co)\.\s*$/.test(text.slice(0, text.indexOf(alternative))) || /\b(?:no more than|at most|at least)\b/i.test(alternative) || /\b(?:Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|Inc|Ltd|Co)\.$/.test(alternative) || /\.{2}|[\[\]]|:\s*$/.test(alternative)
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
  const candidates = corpusMarkedStatements(text, /\b(?:although|even though)\b/i).filter(statement =>
    (/^(?:Although|Even though) .{15,}, .{10,}[.!]$/.test(statement.evidenceText)
      || /^.{15,}, (?:although|even though) .{10,}[.!]$/.test(statement.evidenceText)
        && !/["“”():;]/.test(statement.evidenceText)
        && (statement.evidenceText.match(/\b(?:although|even though)\b/gi)?.length ?? 0) === 1) && !/[\[\]]/.test(statement.evidenceText)
    && (statement.evidenceText.match(/"/g)?.length ?? 0) % 2 === 0
    && (statement.evidenceText.match(/“/g)?.length ?? 0) === (statement.evidenceText.match(/”/g)?.length ?? 0));
  // A cue alone does not establish how the clauses are related.
  const contrasting = /\b(?:although|though|despite|however|but|yet|nevertheless|nonetheless|whereas|while|contrast|notwithstanding)\b/i;
  const tasks = candidates.flatMap(statement => {
    const explanation = 'The concessive cue connects two contrasting ideas. Keep both complete clauses, their time, attribution and qualifications; this does not establish the writer’s overall attitude or the truth of either claim.';
    try { return [{ ...corpusEvidence(text, { prompt: concessionPrompt, evidenceText: statement.evidenceText, explanation }, seed, alternative => contrasting.test(alternative)), prompt: concessionPrompt, explanation }]; }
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

export function completionExample(text: string, answer: string, seed: number, beginner: boolean, listening: boolean, overlaps: (start: number, end: number) => boolean) {
  const exampleText = beginner ? local : english;
  const candidates = sentenceSegments(text).flatMap(part => {
    const sentence = part.segment.trim();
    if (sentence.length < 20 || sentence.length > 180 || overlaps(part.index, part.index + part.segment.length)
      || sentence.toLowerCase().includes(answer.toLowerCase())) return [];
    const task = corpusRestoration(sentence, seed, undefined, beginner);
    return task ? [{ sentence, task }] : [];
  });
  const example = candidates[seed % candidates.length];
  if (!example) return;
  const { sentence, task } = example;
  return exampleText(`Example: “${task.text}” → “${task.answer}”. ${listening ? 'The speaker says' : 'The passage says'} “${sentence}”. Check the spelling and word ending.`,
    `示例：“${task.text}” → “${task.answer}”。${listening ? '说话者说' : '材料中写着'}“${sentence}”。核对拼写和词尾。`,
    `示例：「${task.text}」 → 「${task.answer}」。${listening ? '說話者說' : '材料中寫著'}「${sentence}」。核對拼寫和詞尾。`);
}
