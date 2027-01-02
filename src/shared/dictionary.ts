import { acceptsEnglishSForm, doublingRule, englishSForm, internalPlurals, needsK } from './english-spelling';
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
  alternatives?: string[];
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
  const start = term.lastIndexOf(' ') + 1;
  const word = term.slice(start), compound = compoundBases.get(word);
  const listed = Object.hasOwn(forms, term) ? forms[term] : compound ? [term.slice(0, start) + compound] : [];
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
  if (word.endsWith('zzes') && englishSForm(word.slice(0, -3)) === word) candidates.add(term.slice(0, -3));
  if (/(?:li|wi|kni|wol|thie|sel|lea|loa|shel|cal|hal|scar|hoo|dwar)ves$/.test(term)) {
    candidates.add(term.slice(0, -3) + 'f');
    candidates.add(term.slice(0, -3) + 'fe');
  }
  const stem = /^(.{2,})(?:ing|ed)$/.exec(term)?.[1];
  let missingDouble: string | undefined;
  if (stem) {
    const past = term.endsWith('ed');
    const last = stem[stem.length - 1];
    const double = stem !== 'bus' && /^(?:[^aeiouy]*|qu)[aeiou][bdfgklmnprstz]$/.test(stem);
    const silentE = past || !/[eoy]$/.test(stem) || /(?:ey|queu)$/.test(stem);
    const attested = forms[stem + last + 'ing']?.includes(stem);
    if (doublingRule(stem, attested) === 'required') missingDouble = stem;
    if (silentE && (double || attested || /(?:e|[^aeiou]y)ed$/.test(term))) candidates.add(stem + 'e');
    const keepE = !past && /(?:[eioy]e|inge|queue|^cue|^age|^be)$/.test(stem);
    if (!double && (!stem.endsWith('e') || keepE) && !(past && /[^aeiou]y$/.test(stem))) candidates.add(stem);
    if (silentE) candidates.add(stem + 'e');
    const doubled = last === stem.at(-2) && /[aeiou][bdfgklmnprstvz]{2}$/.test(stem);
    if (doubled || stem.endsWith('ick')) candidates.add(stem.slice(0, -1));
    if (term.endsWith('ying')) candidates.add(stem.slice(0, -1) + 'ie');
    if (term.length > 4 && term.endsWith('ied')) candidates.add(term.slice(0, -3) + 'y');
  }
  candidates.delete(term);
  return { declared, irregularMan, missingDouble, candidates: [...candidates].slice(0, 12), irregularPast: term.endsWith('ed') ? extra?.irregularPast : undefined };
}

// The installed forms list records stressed exceptions such as referred and deterred.
// Do not infer doubling from an unstressed ending or a long vowel alone.
const keepFinal = /(?:[aeiou][a-z]*(?:en|er|on|or)|develop|edit|limit|visit|(?:ai|ea|ee|oa|oo).)$/;

// Explicit entries, including regional spellings, bypass this check.
function inferredVerb(term: string, base: string) {
  if (base.includes(' ')) return false;
  const suffix = term.endsWith('ing') ? 'ing' : term.endsWith('ed') ? 'ed' : '';
  if (!suffix) return true;
  if (term.endsWith('ied') && /[aeiou]y$/.test(base)) return false;
  if (term === base + suffix) return !needsK(base)
    && !(suffix === 'ing' && /(?:lie|^vie)$/.test(base));
  if (term !== base + base.at(-1) + suffix) return true;
  return !keepFinal.test(base);
}

function supportsInflection(term: string, base: string, entries: DictionarySense[], irregularMan: boolean, irregularPast?: string[]) {
  // The usage entry for other / another also covers standalone others.
  if (term === 'others' && base === 'other') return true;
  const verb = !term.endsWith('men') && !irregularPast?.includes(base) && inferredVerb(term, base);
  const irregularPhrase = / (?:oxes|foots|mouses|gooses)$/.test(term) && term !== 'computer mouses';
  const noun = !irregularPhrase && !irregularMan && /(?:s|men)$/.test(term)
    && !/(?:^oxes|(?:child|tooth|sheep|dormouse|fieldmouse|titmouse|shrewmouse|forefoot|hindfoot)s)$/.test(term);
  // Apply the same spelling rules to a compound's final word as to a single word.
  const start = base.lastIndexOf(' ') + 1;
  const head = base.slice(start), word = term.slice(start);
  // Preserve optional -oes spellings outside the regular -os families.
  const optionalOes = head.endsWith('o') && word === head + 'es'
    && !/(?:[aeiou]o|logo|condo|hairdo|weirdo|piano|photo|^tango|^bingo|^ego|^amigo|^to-do)$/.test(head);
  const spelling = (pos: 'N' | 'V') => {
    if (!word.endsWith('s')) return true;
    if (pos === 'N') {
      if (base === 'still life') return word === 'lifes';
      if (start && head === 'do') return word === 'dos';
      if (head === 'dwarf' && word === 'dwarves') return true;
      if (/^(?:aphid|caryatid|chili)$/.test(head) && word === head + 'es') return true;
    }
    return optionalOes || acceptsEnglishSForm(head, word, pos);
  };
  return entries.some(({ pos }) => pos === 'verb' && verb && spelling('V') || pos === 'noun' && noun && spelling('N'));
}

async function senses(term: string) {
  const first = term[0];
  const bucket = /^[a-z]$/.test(first) ? first : '0';
  const words = await asset(`${bucket}.json`, bucketSchema);
  return Object.hasOwn(words, term) ? words[term] : [];
}

// Most dictionary phrases inflect the first word. These compounds inflect the last.
const verbFinal = new Set([
  'bar hop', 'bar mitzvah', 'barrage jam', 'bat mitzvah', 'belly dance', 'black market',
  'black marketeer', 'blanket jam', 'body guard', 'break dance', 'bullet vote', 'carpet bomb',
  'cell phone', 'center punch', 'cold work', 'contra danse', 'crash land', 'cross examine',
  'cross question', 'date stamp', 'deep freeze', 'dip solder', 'double birdie', 'double bogey',
  'double crochet', 'double cross', 'double dye', 'double stitch', 'double tongue', 'dry clean',
  'factor analyse', 'factor analyze', 'fast dye', 'figure skate', 'folk dance', 'fund raise',
  'gold plate', 'goose step', 'hang glide', 'hard surface', 'ice skate', 'island hop', 'letter bomb',
  'lock pick', 'machine gun', 'machine wash', 'mercy kill', 'net fish', 'nolle pros', 'nolle prosequi',
  'oven broil', 'pan roast', 'peer review', 'point jam', 'purl stitch', 'roller skate', 'sand cast',
  'scotch tape', 'shell stitch', 'single crochet', 'single stitch', 'ski jump', 'skin pop', 'sky dive',
  'slam dance', 'speed skate', 'spot jam', 'spot promote', 'square dance', 'stage direct',
  'steam clean', 'stir fry', 'strip mine', 'surface mine', 'tap dance', 'tape record', 'test drive',
  'test fly', 'tumble dry', 'water ski',
]);
const verbModifiers = new Set([...verbFinal].map(phrase => phrase.split(' ')[0]));

async function inflectedVerbPhrase(term: string, forms: Record<string, string[]>) {
  const split = term.indexOf(' ');
  const first = term.slice(0, split), rest = term.slice(split + 1);
  for (const final of [false, true]) {
    if (final && (!verbModifiers.has(first) || rest.includes(' '))) break;
    const word = final ? rest : first;
    const { candidates, declared, irregularPast, missingDouble } = await candidateTerms(word, forms);
    for (const base of candidates) {
      const phrase = final ? first + ' ' + base : base + ' ' + rest;
      if (verbFinal.has(phrase) !== final || base === missingDouble) continue;
      const entries = await senses(phrase);
      const readings = entries.filter(entry => entry.pos === 'verb');
      if (!readings.length) continue;
      if (declared.includes(base)) {
        // The forms index also contains noun plurals and comparative adjectives.
        const allowed = await import('./wordnet-pos')
          .then(({ lemmaCandidates }) => lemmaCandidates(word, { [word]: declared }, 'verb').includes(base)).catch(() => false);
        if (!allowed || !(await senses(base)).some(entry => entry.pos === 'verb')) continue;
      } else if (!supportsInflection(word, base, readings, false, irregularPast)) continue;
      return { matched: phrase, senses: entries };
    }
  }
}

export async function lookupDictionary(raw: string): Promise<DictionaryResult> {
  const term = normaliseTerm(raw);
  if (!term) return { term: '', matched: '', senses: [], course: [] };
  const course = courseEntries.filter((_, index) => courseTerms[index] === term);
  let matched = term, suggestion: string | undefined;
  const alternatives: string[] = [];
  let found = await senses(term).catch(error => { if (course.length) return [] as DictionarySense[]; throw error; });
  if (!found.length && course[0]?.senseId) {
    const mapped = await resolveSense(course[0].senseId).catch(() => undefined);
    if (mapped) { matched = mapped.term; found = [mapped.sense]; }
  }
  if (!found.length && !course.length) {
    const forms = await asset('forms.json', formsSchema);
    const { declared, candidates, irregularMan, irregularPast, missingDouble } = await candidateTerms(term, forms);
    for (const candidate of candidates) {
      // An optional reading must not require another dictionary download.
      if (found.length && candidate[0] !== term[0] && candidate[0] !== matched[0]) continue;
      const entries = await senses(candidate);
      if (!entries.length) continue;
      // Suggest attested forms and other verb readings, not speculative plurals such as has → ha.
      const readings = found.length ? entries.filter(sense => sense.pos === 'verb') : entries;
      if (!declared.includes(candidate) && (candidate === missingDouble || !supportsInflection(term, candidate, readings, irregularMan, irregularPast))) {
        if (found.length) continue;
        // Prefer the attested verb over unrelated entries (set over sett, demur over demure).
        if (candidate === missingDouble || irregularPast?.includes(candidate)) suggestion = candidate;
        else if (candidate.length >= 3) suggestion ??= candidate;
        continue;
      }
      if (found.length) alternatives.push(candidate);
      else {
        matched = candidate;
        found = entries;
      }
    }
    if (!found.length && term.includes(' ')) {
      const phrase = await inflectedVerbPhrase(term, forms);
      if (phrase) return { term, ...phrase, course };
    }
  }
  const senseId = course[0]?.senseId;
  if (senseId) found = [...found].sort((a, b) => Number(b.id === senseId) - Number(a.id === senseId));
  return { term, matched, senses: found, course,
    ...(alternatives.length ? { alternatives } : {}), ...(!found.length && suggestion ? { suggestion } : {}) };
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
