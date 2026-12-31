import { acceptsEnglishSForm, englishSForm, internalPlurals, needsK, requiresDoubling } from './english-spelling';
import { referenceJson } from './referenceJson';
import { z } from 'zod';
import course from '../../content/dictionary-course.json';
import symbolTerms from './dictionary-symbols.json';

const senseSchema = z.object({ id: z.string().min(1), pos: z.enum(['noun', 'verb', 'adjective', 'adverb']), definition: z.string().min(1), example: z.string().optional() }).strict();
const bucketSchema = z.record(z.string(), z.array(senseSchema));
const formsSchema = z.record(z.string(), z.array(z.string().min(1)));
const headwordsSchema = z.array(z.string().min(1)).min(1).max(150_000);
const courseSchema = z.object({ reviewStatus: z.literal('draft'), source: z.string(), entries: z.array(z.object({ term: z.string(), senseId: z.string().nullable(), definition: z.string().min(1), example: z.string().min(1) }).strict()) }).strict();
const courseEntries = courseSchema.parse(course).entries;
type DictionarySense = z.infer<typeof senseSchema>;
export type DictionaryResult = {
  term: string;
  matched: string;
  senses: DictionarySense[];
  course: typeof courseEntries;
  suggestion?: string;
};
const base = '/dictionary/oewn-2025/';
const cache = new Map<string, Promise<unknown>>();
async function asset<T>(name: string, schema: z.ZodType<T>): Promise<T> {
  if (!cache.has(name)) cache.set(name, referenceJson(base + name, 'DICTIONARY_UNAVAILABLE')
    .then(value => schema.parse(value)).catch(error => { cache.delete(name); throw error; }));
  return cache.get(name) as Promise<T>;
}

const standardTerm = /^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u;

function dictionaryQuery(value: string, prefix: boolean) {
  const term = value.normalize('NFKC').toLocaleLowerCase('en-US').replaceAll('’', "'").replaceAll('‐', '-').trim().replace(/\s+/g, ' ');
  if (term.length > 80) return '';
  if (standardTerm.test(term)) return term;
  if (!/[\p{L}\p{N}]/u.test(term)) return '';
  return symbolTerms.some(word => prefix ? word.startsWith(term) : word === term) ? term : '';
}

// A partial symbol spelling is valid only for suggestions.
export const normaliseTerm = (value: string) => dictionaryQuery(value, false);
export const dictionaryPrefix = (value: string) => dictionaryQuery(value, true);
const courseTerms = courseEntries.map(entry => normaliseTerm(entry.term));

function distanceWithin(a: string, b: string, limit: number, letters: number, previous: Uint8Array, current: Uint8Array) {
  // At least max(lengths) - limit units must match. Repeats and bit
  // collisions can only overcount matches, so this never drops a possible hit.
  let lowerBound = Math.max(a.length, b.length);
  for (let i = 0; i < b.length; i++) lowerBound -= (letters >>> (b.charCodeAt(i) & 31)) & 1;
  if (lowerBound > limit) return lowerBound;

  for (let j = 0; j <= limit + 1; j++) previous[j] = j;
  for (let i = 1; i <= a.length; i++) {
    current[0] = i;
    let closest = i;
    const start = Math.max(1, i - limit), end = Math.min(b.length, i + limit);
    // Skip cells outside the allowed edit-distance band.
    if (start > 1) current[start - 1] = limit + 1;
    for (let j = start; j <= end; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + Number(a[i - 1] !== b[j - 1]));
      closest = Math.min(closest, current[j]);
    }
    if (end < b.length) current[end + 1] = limit + 1;
    if (closest > limit) return limit + 1;
    [previous, current] = [current, previous];
  }
  return previous[b.length];
}

export function rankDictionarySuggestions(raw: string, headwords: string[]) {
  const term = dictionaryPrefix(raw);
  if (!term) return [];
  const prefixOnly = !standardTerm.test(term);
  const limit = Math.min(4, Math.max(2, Math.ceil(term.length / 3)));
  const matches: { word: string; distance: number; prefix: boolean }[] = [];
  // Reuse two distance rows for the whole query.
  const previous = new Uint8Array(term.length + limit + 1), current = new Uint8Array(previous.length);
  let letters = 0;
  for (let i = 0; i < term.length; i++) letters |= 1 << (term.charCodeAt(i) & 31);
  for (const word of headwords) {
    const prefix = word.startsWith(term);
    if (!prefix && (prefixOnly || Math.abs(word.length - term.length) > limit)) continue;
    const distance = prefix ? word.length - term.length : distanceWithin(term, word, limit, letters, previous, current);
    if (prefix || distance <= limit) matches.push({ word, distance, prefix });
  }
  matches.sort((a, b) => a.distance - b.distance || Number(b.prefix) - Number(a.prefix) || a.word.localeCompare(b.word, 'en'));
  return matches.slice(0, 64).map(match => match.word);
}

export async function suggestDictionary(raw: string, isCurrent?: () => boolean) {
  const term = dictionaryPrefix(raw);
  if (!term) return [];
  const headwords = await asset('headwords.json', headwordsSchema).catch(() => []);
  if (isCurrent && !isCurrent()) return [];
  const indexed = standardTerm.test(term) ? rankDictionarySuggestions(term, headwords) : [];
  if (headwords.length) indexed.push(...symbolTerms);
  return rankDictionarySuggestions(term, [...new Set([...indexed, ...courseTerms])]);
}

const compoundBases = new Map([...internalPlurals].map(([base,word]) => [word,base]));

async function candidateTerms(term: string, forms: Record<string, string[]>) {
  const compound = compoundBases.get(term);
  const listed = Object.hasOwn(forms, term) ? forms[term] : compound ? [compound] : [];
  // A missing supplemental chunk must not block the installed dictionary.
  const extra = listed.length ? undefined : await import('./dictionary-inflections.json')
    .then(module => module.default).catch(() => undefined);
  const supplement: Record<string, string> | undefined = extra?.forms;
  const declared = supplement && Object.hasOwn(supplement, term) ? [supplement[term]] : listed;
  const candidates = new Set(declared);
  // A paired entry (spokeswoman) or a recorded plural distinguishes fireman from human.
  let irregularMan = false;
  const men = term.endsWith('men');
  if (men && term.length > 3 || term.endsWith('mans') && term.length > 4) {
    const head = term.slice(0, men ? -3 : -4);
    const base = head + 'man';
    const irregular = base.endsWith('woman') || head.endsWith(' ') || supplement?.[head + 'men'] === base
      || (await senses(head + 'woman')).some(sense => sense.pos === 'noun');
    // In a phrase such as "broth of a man", man is not the head.
    if (men && irregular && !/\b(?:a|of) $/.test(head)) candidates.add(base);
    irregularMan = !men && irregular;
  }
  // Prefer -s on silent-e stems, but keep common -es spellings ahead of it.
  if (term.length > 3 && /(?:[xz]|ss|[cs]h|do|go|lens)es$/.test(term)) candidates.add(term.slice(0, -2));
  if (term.length > 2 && term.endsWith('s')) {
    const base = term.slice(0, -1);
    const head = base.slice(base.lastIndexOf(' ') + 1);
    if (!/(?:[sxzy]|[cs]h)$/.test(head) || englishSForm(head) === head + 's') candidates.add(base);
  }
  if (/(?:[^aeiou]|qu)ies$/.test(term)) candidates.add(term.slice(0, -3) + 'y');
  if (term.length > 3 && /(?:[sxzo]|[cs]h|^aphid|^caryatid|^chili)es$/.test(term)) candidates.add(term.slice(0, -2));
  if (/(?:li|wi|kni|wol|thie|sel|lea|loa|shel|cal|hal|scar|hoo|dwar)ves$/.test(term)) {
    candidates.add(term.slice(0, -3) + 'f');
    candidates.add(term.slice(0, -3) + 'fe');
  }
  const stem = /^(.{2,})(?:ing|ed)$/.exec(term)?.[1];
  if (stem) {
    const past = term.endsWith('ed');
    const last = stem[stem.length - 1];
    const double = stem !== 'bus' && /^(?:[^aeiouy]*|qu)[aeiou][bdfgklmnprstz]$/.test(stem);
    const silentE = past || !/[eoy]$/.test(stem) || /(?:ey|queu)$/.test(stem);
    if (silentE && (double || forms[stem + last + 'ing']?.includes(stem) || /(?:e|[^aeiou]y)ed$/.test(term))) candidates.add(stem + 'e');
    const keepE = !past && /(?:[eioy]e|inge|queue|^cue|^age|^be)$/.test(stem);
    if (!double && (!stem.endsWith('e') || keepE) && !(past && /[^aeiou]y$/.test(stem))) candidates.add(stem);
    if (silentE) candidates.add(stem + 'e');
    const doubled = last === stem.at(-2) && /[aeiou][bdfgklmnprstvz]{2}$/.test(stem);
    if (doubled || stem.endsWith('ick')) candidates.add(stem.slice(0, -1));
    if (term.endsWith('ying')) candidates.add(stem.slice(0, -1) + 'ie');
    if (term.length > 4 && term.endsWith('ied')) candidates.add(term.slice(0, -3) + 'y');
  }
  candidates.delete(term);
  return { declared, irregularMan, candidates: [...candidates].slice(0, 12), irregularPast: term.endsWith('ed') ? extra?.irregularPast : undefined };
}

const keepFinal = new Set([
  'abandon', 'answer', 'develop', 'enter', 'happen', 'limit', 'listen', 'offer', 'open', 'order', 'visit',
]);

// Explicit entries, including regional spellings, bypass this check.
function inferredVerb(term: string, base: string) {
  const suffix = term.endsWith('ing') ? 'ing' : term.endsWith('ed') ? 'ed' : '';
  if (!suffix) return true;
  if (term.endsWith('ied') && /[aeiou]y$/.test(base)) return false;
  if (term === base + suffix) return !needsK(base) && !requiresDoubling(base)
    && !(suffix === 'ing' && /(?:lie|^vie)$/.test(base));
  if (term !== base + base.at(-1) + suffix) return true;
  return !keepFinal.has(base) && !/(?:ai|ea|ee|oa|oo).$/.test(base);
}

function supportsInflection(term: string, base: string, entries: DictionarySense[], irregularMan: boolean, irregularPast?: string[]) {
  // The usage entry for other / another also covers standalone others.
  if (term === 'others' && base === 'other') return true;
  const verb = !term.endsWith('men') && !irregularPast?.includes(base) && inferredVerb(term, base);
  const irregularPhrase = / (?:oxes|foots|mouses|gooses)$/.test(term) && term !== 'computer mouses';
  const noun = !irregularPhrase && !irregularMan && /(?:s|men)$/.test(term)
    && (term === 'lowlifes' || !/(?:^oxes|(?:child|tooth|sheep|wife|life|shelf|knife|thief|wolf|dormouse|fieldmouse|titmouse|shrewmouse|forefoot|hindfoot)s)$/.test(term));
  // Preserve optional -oes spellings outside the regular -os families.
  const optionalOes = base.endsWith('o') && term === base + 'es'
    && !/(?:[aeiou]o|logo|condo|hairdo|weirdo|piano|photo|^tango|^bingo|^ego|^amigo|^to-do)$/.test(base);
  const spelling = (pos: 'N' | 'V') => !term.endsWith('s') || base.includes(' ') || optionalOes ||
    acceptsEnglishSForm(base,term,pos) ||
    pos === 'N' && /^(?:aphid|caryatid|chili)$/.test(base) && term === base + 'es';
  return entries.some(({ pos }) => pos === 'verb' && verb && spelling('V') || pos === 'noun' && noun && spelling('N'));
}

async function senses(term: string) {
  const first = term[0];
  const bucket = /^[a-z]$/.test(first) ? first : '0';
  const words = await asset(`${bucket}.json`, bucketSchema);
  return Object.hasOwn(words, term) ? words[term] : [];
}

export async function lookupDictionary(raw: string): Promise<DictionaryResult> {
  const term = normaliseTerm(raw);
  if (!term) return { term: '', matched: '', senses: [], course: [] };
  const course = courseEntries.filter((_, index) => courseTerms[index] === term);
  let matched = term, suggestion: string | undefined;
  let found = await senses(term).catch(error => { if (course.length) return [] as DictionarySense[]; throw error; });
  if (!found.length && course[0]?.senseId) {
    const mapped = await resolveSense(course[0].senseId).catch(() => undefined);
    if (mapped) { matched = mapped.term; found = [mapped.sense]; }
  }
  if (!found.length && !course.length) {
    const forms = await asset('forms.json', formsSchema);
    const { declared, candidates, irregularMan, irregularPast } = await candidateTerms(term, forms);
    for (const candidate of candidates) {
      const entries = await senses(candidate);
      if (!entries.length) continue;
      if (!declared.includes(candidate) && !supportsInflection(term, candidate, entries, irregularMan, irregularPast)) {
        // Prefer an irregular verb over an unrelated noun (set over sett).
        if (irregularPast?.includes(candidate)) suggestion = candidate;
        else if (candidate.length >= 3) suggestion ??= candidate;
        continue;
      }
      matched = candidate;
      found = entries;
      break;
    }
  }
  const senseId = course[0]?.senseId;
  if (senseId) found = [...found].sort((a, b) => Number(b.id === senseId) - Number(a.id === senseId));
  return { term, matched, senses: found, course, ...(!found.length && suggestion ? { suggestion } : {}) };
}


// Resolve exact lemma-bearing OEWN sense IDs from the installed dictionary.
async function resolveSense(memoryId: string) {
  const match = /^([^%]{1,80})%[1-5]:[0-9]{2}:[0-9]{2}:[^:]*:[^:]*$/.exec(memoryId);
  if (!match) return undefined;
  const term = normaliseTerm(match[1].replaceAll('_', ' '));
  if (!term) return undefined;
  const sense = (await senses(term)).find(entry => entry.id === memoryId);
  return sense && { term, sense };
}

export async function lookupDictionarySense(memoryId: string) {
  const mapped = await resolveSense(memoryId);
  return mapped && { term: mapped.term, definition: mapped.sense.definition };
}
