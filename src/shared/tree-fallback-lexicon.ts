import { decodePos, lemmaCandidates, posLookup, type WordNetPos } from './wordnet-pos';

// Each headword is stored once. The tagger still uses dominant readings for its
// grammatical shortcuts and can consult all four sense counts in ambiguous contexts.
export function buildFallbackLexicon(groups: [number, string][], exceptions: Record<string, string[]>, objectCodes: string) {
  const buckets = new Map<string, Record<string, number>>();
  const sets = { noun: new Set<string>(), verb: new Set<string>(), adjective: new Set<string>(), adverb: new Set<string>() };
  const fallbackVerbReadings = new Set<string>();
  const directObjectFrames = new Map<string, 'alternating' | 'noBareFrame'>();
  let verbIndex = 0;
  for (const [packed, words] of groups) {
    const counts = decodePos(packed);
    const best = Math.max(...Object.values(counts));
    const dominant = (['noun', 'verb', 'adjective', 'adverb'] as const).filter(part => counts[part] === best && best >= 3);
    for (const word of words.split(' ')) {
      let bucket = buckets.get(word[0]);
      if (!bucket) { bucket = Object.create(null) as Record<string, number>; buckets.set(word[0], bucket); }
      bucket[word] = packed;
      for (const part of dominant) sets[part].add(word);
      if (counts.verb) {
        fallbackVerbReadings.add(word);
        const frame = objectCodes[verbIndex++];
        if (frame === '1') directObjectFrames.set(word, 'alternating');
        if (frame === '2') directObjectFrames.set(word, 'noBareFrame');
      }
    }
  }
  return {
    fallbackNouns: sets.noun, fallbackVerbs: sets.verb, fallbackAdjectives: sets.adjective, fallbackAdverbs: sets.adverb,
    fallbackVerbReadings, directObjectFrames, fallbackPos: posLookup(buckets, exceptions),
    // Morphology needs evidence for the base itself, before POS inference.
    fallbackHeadword: (word: string, part: WordNetPos) => decodePos(buckets.get(word[0])?.[word] ?? 0)[part] > 0,
    fallbackLemmas: (word: string, part: WordNetPos) => lemmaCandidates(word, exceptions, part),
  };
}
