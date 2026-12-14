import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import inflectionPos from '../content/tree-inflection-pos.json' with { type: 'json' };
import { lemmaCandidates } from '../src/shared/wordnet-pos.ts';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const dictionary = new URL('public/dictionary/oewn-2025/', root);
const target = new URL('src/shared/tree-lexicon.ts', root);

const frames = JSON.parse(readFileSync(new URL('content/tree-clause-frames.json', root), 'utf8'));
assert.equal(frames.sourceSha256, '7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51');
assert.equal(inflectionPos.sourceSha256, frames.sourceSha256);
const clauseLemmas = new Set(Object.keys(frames.verbs));
for (const [word, senses] of Object.entries(frames.verbs)) {
  assert(/^[a-z]+$/u.test(word) && Array.isArray(senses) && senses.length > 0);
  assert(senses.every(sense => sense.id.startsWith(`${word}%2:`) && sense.frames.length > 0 && sense.frames.every(frame => ['via-that', 'nonreferential-sent'].includes(frame))));
}
assert.equal(frames.objectInfinitiveFrame, 'vtaa-to-inf');
const objectLemmas = new Set(Object.keys(frames.objectInfinitives));
for (const [word, senses] of Object.entries(frames.objectInfinitives)) {
  assert(/^[a-z]+$/u.test(word) && senses.length > 0 && senses.every(sense => sense.startsWith(`${word}%2:`)));
}
const objectWords = new Set(objectLemmas);
const forms = JSON.parse(readFileSync(new URL('forms.json', dictionary), 'utf8'));
const packedWords = new Map();
const singleSensePlurals = [];
const objectNouns = new Set();
const temporalEvents = new Set();
const feelings = new Set();
const verbParticles = new Map();
const clauseWords = new Set(clauseLemmas);
for (const [word, lemmas] of Object.entries(forms)) {
  if (!/^[a-z]+$/u.test(word)) continue;
  const verbLemmas = new Set(lemmaCandidates(word, forms, 'verb'));
  if (lemmas.some(lemma => verbLemmas.has(lemma) && clauseLemmas.has(lemma))) clauseWords.add(word);
  if (lemmas.some(lemma => verbLemmas.has(lemma) && objectLemmas.has(lemma))) objectWords.add(word);
}
const buckets = readdirSync(dictionary).filter(name => /^pos-[a-z0-9]\.json$/u.test(name)).sort();

for (const name of buckets) {
  const data = JSON.parse(readFileSync(new URL(name, dictionary), 'utf8'));
  const senses = JSON.parse(readFileSync(new URL(name.slice(4), dictionary), 'utf8'));
  for (const [word, packed] of Object.entries(data)) {
    const phrasal = /^([a-z]+) (along|apart|away|back|down|off|out|up)$/u.exec(word);
    if (phrasal && (packed >> 4 & 15)) {
      const [, verb, particle] = phrasal;
      if (!verbParticles.has(particle)) verbParticles.set(particle, new Set());
      verbParticles.get(particle).add(verb);
    }
    // Emit only plain lowercase tokens.
    if (!/^[a-z]+$/u.test(word)) continue;
    const counts = { noun: packed & 15, verb: (packed >> 4) & 15, adjective: (packed >> 8) & 15, adverb: (packed >> 12) & 15 };

    if (counts.verb) {
      const lemmas = [word, ...lemmaCandidates(word, forms, 'verb')];
      if (lemmas.some(lemma => objectLemmas.has(lemma))) objectWords.add(word);
    }
    const nounClasses = new Set((senses[word] ?? []).filter(sense => sense.pos === 'noun').map(sense => sense.id.split(':')[1]));
    // Use event and phenomenon senses as evidence for temporal compounds with a verb homograph.
    if (counts.verb && (nounClasses.has('19') || nounClasses.has('11') && !nounClasses.has('28'))) temporalEvents.add(word);
    if (nounClasses.has('12')) feelings.add(word);
    // Time nouns include single-sense heads of temporal PPs such as "noon".
    if (!counts.verb && !counts.adjective && !nounClasses.has('28') && Math.max(...Object.values(counts)) < 2) {
      if (counts.noun && word.endsWith('s')) singleSensePlurals.push([word, packed]);
      continue;
    }
    packedWords.set(word, packed);
    // Use artifact senses for object relatives unless a propositional reading competes.
    if (nounClasses.has('06') && !['07', '09', '11', '12', '16', '26'].some(group => nounClasses.has(group))) objectNouns.add(word);
  }
}
// Preserve an attested noun when a plural spelling can also inherit a verb, as in "clothes".
for (const [word, packed] of singleSensePlurals) {
  if (lemmaCandidates(word, forms, 'verb').some(lemma => ((packedWords.get(lemma) ?? 0) >> 4 & 15) !== 0)) packedWords.set(word, packed);
}
const groups = new Map();
for (const [word, packed] of packedWords) {
  if (!groups.has(packed)) groups.set(packed, []);
  groups.get(packed).push(word);
}
const exceptions = {};
for (const [word, lemmas] of Object.entries(forms)) {
  const regular = lemmaCandidates(word);
  const missing = lemmas.filter(lemma => packedWords.has(lemma) && !regular.includes(lemma) && word !== lemma);
  if (/^[a-z]+$/u.test(word) && missing.length) exceptions[word] = missing;
}
const clauses = [...clauseWords].sort(), objectInfinitives = [...objectWords].sort();
assert([...clauseLemmas].every(lemma => clauseWords.has(lemma)), 'Missing source clause lemma');
function wordString(list) {
  const chunks = [];
  for (let i = 0; i < list.length; i += 16) chunks.push("'" + list.slice(i, i + 16).join(' ') + (i + 16 < list.length ? " '" : "'"));
  return chunks.join(' +\n    ');
}
const artifactNouns = [...objectNouns].sort();
const temporalEventNouns = [...temporalEvents].sort();
const feelingNouns = [...feelings].sort();
const particles = [...verbParticles].sort(([a], [b]) => a.localeCompare(b))
  .map(([particle, verbs]) => [particle, [...verbs].sort()]);
const entries = [...groups].sort(([a], [b]) => a - b).map(([packed, words]) => `  [${packed}, ${wordString(words.sort())}]`);
const fingerprint = createHash('sha256').update(JSON.stringify([entries, exceptions, artifactNouns, particles, clauses, objectInfinitives, temporalEventNouns, feelingNouns])).digest('hex').slice(0, 16);
const output = `// Generated by scripts/tree-lexicon.mjs from Open English WordNet 2025, CC BY 4.0.
// See public/dictionary/oewn-2025/README.md and content/tree-clause-frames.json.
// Fingerprint: ${fingerprint}
import { buildFallbackLexicon } from './tree-fallback-lexicon';

export const { fallbackNouns, fallbackVerbs, fallbackAdjectives, fallbackAdverbs, fallbackVerbReadings, fallbackPos, fallbackHeadword, fallbackLemmas } = buildFallbackLexicon([
${entries.join(',\n')}
], ${JSON.stringify(exceptions)});

export const particleVerbs = new Map([
${particles.map(([particle, verbs]) => `  ['${particle}', new Set((${wordString(verbs)}).split(' '))],`).join('\n')}
]);
export const artifactNouns = new Set((${wordString(artifactNouns)}).split(' '));
export const temporalEventNouns = new Set((${wordString(temporalEventNouns)}).split(' '));
export const feelingNouns = new Set((${wordString(feelingNouns)}).split(' '));
export const finiteClauseVerbs = new Set((${wordString(clauses)}).split(' '));
export const objectInfinitiveVerbs = new Set((${wordString(objectInfinitives)}).split(' '));
`;
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(target, 'utf8') === output, true, 'Stale tree lexicon: run npm run tree:lexicon');
} else {
  writeFileSync(target, output);
}
console.log(`tree-lexicon: ${packedWords.size} headwords, ${Object.keys(exceptions).length} irregular forms`);
