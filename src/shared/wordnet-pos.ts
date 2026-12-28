// Load only the compact Open English WordNet POS buckets needed by the parser.
import inflectionPos from '../../content/tree-inflection-pos.json' with { type: 'json' };

export type WordNetPos = 'noun' | 'verb' | 'adjective' | 'adverb';

export type PosLookup = (word: string) => readonly (readonly [WordNetPos, number])[] | undefined;

const base = '/dictionary/oewn-2025/';
const parts: WordNetPos[] = ['noun', 'verb', 'adjective', 'adverb'];
const inflectionMasks: Readonly<Record<string, Readonly<Record<string, number>>>> = inflectionPos.forms;
const buckets = new Map<string, Promise<Record<string, number>>>();

function bucket(letter: string) {
  if (!buckets.has(letter)) buckets.set(letter, fetch(`${base}pos-${letter}.json`).then(async response => {
    if (!response.ok) { await response.body?.cancel().catch(() => {}); throw new Error('DICTIONARY_UNAVAILABLE'); }
    return response.json() as Promise<Record<string, number>>;
  }).catch(error => { buckets.delete(letter); throw error; }));
  return buckets.get(letter)!;
}

let forms: Promise<Record<string, string[]>> | undefined;
function inflections() {
  forms ??= fetch(`${base}forms.json`).then(async response => {
    if (!response.ok) { await response.body?.cancel().catch(() => {}); throw new Error('DICTIONARY_UNAVAILABLE'); }
    return response.json() as Promise<Record<string, string[]>>;
  }).catch(error => { forms = undefined; throw error; });
  return forms;
}

export function decodePos(value: number): Record<WordNetPos, number> {
  return { noun: value & 15, verb: (value >> 4) & 15, adjective: (value >> 8) & 15, adverb: (value >> 12) & 15 };
}

// Limit inferred stem readings by suffix so "news" cannot inherit the adjective "new".
const suffixReadings: Record<string, WordNetPos[]> = {
  nounVerb: ['noun', 'verb'],
  verbNounAdjective: ['verb', 'noun', 'adjective'],
  verbAdjective: ['verb', 'adjective'],
  degree: ['adjective', 'adverb'],
};

function normalizeTerm(word: string) {
  return word.normalize('NFKC').toLocaleLowerCase('en-US').replaceAll('’', "'");
}

export function lemmaReadings(word: string, forms: Record<string, string[]> = {}) {
  const term = normalizeTerm(word);
  const out: { candidate: string; allowed?: WordNetPos[] }[] = [];
  const seen = new Set<string>();
  const declared = Object.hasOwn(forms, term) ? forms[term] : [];
  const masks = Object.hasOwn(inflectionMasks, term) ? inflectionMasks[term] : undefined;
  for (const candidate of declared) {
    if (candidate === term || seen.has(candidate)) continue;
    seen.add(candidate);
    const mask = masks && Object.hasOwn(masks, candidate) ? masks[candidate] : undefined;
    const allowed = mask === undefined ? undefined : parts.filter((_, index) => mask & (1 << index));
    out.push(allowed ? { candidate, allowed } : { candidate });
  }
  const add = (value: string, allowed: WordNetPos[]) => {
    if (value.length <= 1 || value === term) return;
    if (seen.has(value)) {
      // Preserve both the attested inflection classes and ordinary productive inflections.
      const reading = out.find(item => item.candidate === value);
      if (reading) {
        const other = reading.allowed?.filter(part => !allowed.includes(part));
        reading.allowed = other?.length ? [...allowed, ...other] : allowed;
      }
      return;
    }
    seen.add(value);
    out.push({ candidate: value, allowed });
  };
  const nounVerb = suffixReadings.nounVerb;
  const verbNounAdjective = suffixReadings.verbNounAdjective;
  const verbAdjective = suffixReadings.verbAdjective;
  const degree = suffixReadings.degree;
  if (/ies$/.test(term) && term.length > 4) { add(`${term.slice(0, -3)}y`, nounVerb); add(term.slice(0, -3), nounVerb); }
  if (/ied$/.test(term) && term.length > 4) add(`${term.slice(0, -3)}y`, verbAdjective);
  if (/(?:s|x|z|ch|sh)es$/.test(term) && term.length > 4) add(term.slice(0, -2), nounVerb);
  if (/oes$/.test(term) && term.length > 3) add(term.slice(0, -2), nounVerb);
  // The same ending can add -es to a consonant stem or -s to an existing final e.
  if (/s$/.test(term) && !/(?:ss|us|is|ous)$/.test(term) && term.length > 3) add(term.slice(0, -1), nounVerb);
  if (/ing$/.test(term) && term.length > 4) {
    const stem = term.slice(0, -3);
    add(stem, verbNounAdjective); add(`${stem}e`, verbNounAdjective);
    if (stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1), verbNounAdjective);
  }
  if (/ed$/.test(term) && term.length > 3) {
    const stem = term.slice(0, -2);
    add(stem, verbAdjective); add(`${stem}e`, verbAdjective);
    if (stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1), verbAdjective);
  }
  const degreeSuffix = term.endsWith('est') ? 3 : term.endsWith('er') ? 2 : 0;
  if (degreeSuffix && term.length > degreeSuffix + 2) {
    const stem = term.slice(0, -degreeSuffix);
    add(stem, degree); add(`${stem}e`, degree);
    if (stem.endsWith('i')) add(`${stem.slice(0, -1)}y`, degree);
    if (stem.at(-1) === stem.at(-2)) add(stem.slice(0, -1), degree);
  }
  return out.slice(0, 12);
}

export function lemmaCandidates(word: string, forms: Record<string, string[]> = {}, part?: WordNetPos) {
  return lemmaReadings(word, forms).filter(reading => !part || !reading.allowed || reading.allowed.includes(part)).map(reading => reading.candidate);
}

export function resolvePos(word: string, bucketsByLetter: Map<string, Record<string, number>>, forms: Record<string, string[]> = {}): Record<WordNetPos, number> {
  const term = normalizeTerm(word);
  const read = (candidate: string) => {
    const letter = /^[a-z]$/.test(candidate[0] ?? '') ? candidate[0] : '0';
    return bucketsByLetter.get(letter)?.[candidate];
  };
  const totals = { noun: 0, verb: 0, adjective: 0, adverb: 0 };
  const merge = (value: number | undefined, allowed?: WordNetPos[]) => {
    if (value === undefined) return;
    const counts = decodePos(value);
    for (const part of parts) if (!allowed || allowed.includes(part)) totals[part] = Math.max(totals[part], counts[part]);
  };
  merge(read(term));
  // Restrict inherited readings to attested or productive inflection classes.
  for (const reading of lemmaReadings(term, forms)) merge(read(reading.candidate), reading.allowed);
  return totals;
}

export function posLookup(loaded: Map<string, Record<string, number>>, forms: Record<string, string[]>): PosLookup {
  return word => {
    const counts = resolvePos(word, loaded, forms);
    const ordered = parts.filter(part => counts[part] > 0).map(part => [part, counts[part]] as const);
    return ordered.length ? ordered : undefined;
  };
}

// Returns undefined when no bucket could be loaded, so callers fall back to built-in guesses.
export async function loadWordNetPos(words: readonly string[], extraHeadwords?: ReadonlyMap<string, number>): Promise<PosLookup | undefined> {
  const terms = words.map(word => normalizeTerm(word).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean);
  const letters = [...new Set(terms.map(word => /^[a-z]$/.test(word[0]) ? word[0] : '0'))];
  if (!letters.length) return undefined;
  // Start independent downloads together. Offline, first check that a
  // surface bucket is installed before asking for its irregular forms.
  const readForms = () => inflections().catch(() => ({}));
  const pendingForms = globalThis.navigator?.onLine === false ? undefined : readForms();
  const results = await Promise.allSettled(letters.map(letter => bucket(letter)));
  const loaded = new Map<string, Record<string, number>>();
  results.forEach((result, index) => { if (result.status === 'fulfilled') loaded.set(letters[index], result.value); });
  if (!loaded.size) return undefined;
  const forms = await (pendingForms ?? readForms());
  // Resolve irregulars alongside direct entries, including cross-bucket forms like "went" to "go".
  const extra = new Map<string, Set<string>>();
  for (const word of terms) for (const { candidate } of lemmaReadings(word, forms)) {
    const letter = /^[a-z]$/.test(candidate[0] ?? '') ? candidate[0] : '0';
    if (loaded.has(letter)) continue;
    if (!extra.has(letter)) extra.set(letter, new Set());
    extra.get(letter)!.add(candidate);
  }
  const missing = [...extra.keys()];
  const additional = await Promise.allSettled(missing.map(letter => {
    // Never replace a surface bucket or supply just part of a lemma request.
    const needed = [...extra.get(letter)!];
    if (extraHeadwords && !letters.includes(letter) && needed.every(word => extraHeadwords.has(word))) {
      return Object.fromEntries(needed.map(word => [word, extraHeadwords.get(word)!]));
    }
    return bucket(letter);
  }));
  additional.forEach((result, index) => { if (result.status === 'fulfilled') loaded.set(missing[index], result.value); });
  return posLookup(loaded, forms);
}
