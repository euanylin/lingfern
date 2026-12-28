import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import inflectionPos from '../content/tree-inflection-pos.json' with { type: 'json' };
import { lemmaCandidates, posLookup } from '../src/shared/wordnet-pos.ts';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const dictionary = new URL('public/dictionary/oewn-2025/', root);
const target = new URL('src/shared/tree-lexicon.ts', root);
const commonTarget = new URL('src/shared/tree-common-words.ts', root);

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
assert.equal(frames.gerundFrame, 'via-ger');
const gerundSelectors = Object.keys(frames.gerunds).sort();
const finiteActivitySelectors = [];
assert.deepEqual(frames.bareActivityFrames, ['via', 'vibody']);
for (const [word, sense] of Object.entries(frames.bareActivities)) {
  assert(/^[a-z]+$/u.test(word) && sense.startsWith(word + '%2:'));
}
for (const [word, senses] of Object.entries(frames.gerunds)) {
  assert(/^[a-z]+$/u.test(word) && senses.length > 0 && senses.every(sense => sense.startsWith(`${word}%2:`)));
}
const objectWords = new Set(objectLemmas);
const direct = new Set(frames.directObjects.alternating);
const noBare = new Set(frames.directObjects.noBareFrame);
assert([...direct, ...noBare].every(word => /^[a-z]+$/u.test(word) && !(direct.has(word) && noBare.has(word))));
const forms = JSON.parse(readFileSync(new URL('forms.json', dictionary), 'utf8'));
const packedWords = new Map();
const singleSensePlurals = [];
const objectNouns = new Set();
const people = new Set();
const mentions = new Map();
const nominalCompounds = [];
const nominalPairs = [];
const bareActivityHomographs = [];
const pluralModifierCounts = new Map();
const verbObjectPairs = new Set();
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
const index = new Map();

for (const name of buckets) {
  const data = JSON.parse(readFileSync(new URL(name, dictionary), 'utf8'));
  index.set(name[4], data);
  const senses = JSON.parse(readFileSync(new URL(name.slice(4), dictionary), 'utf8'));
  // A cognitive or emotional verb can select both a finite complement
  // and a gerund. Use the first relevant OEWN sense to break that tie.
  for (const word of gerundSelectors) {
    if (!clauseLemmas.has(word) || !Object.hasOwn(senses, word)) continue;
    const gerunds = frames.gerunds[word];
    const first = senses[word].find(({ id }) => gerunds.includes(id) || frames.verbs[word].some(s => s.id === id));
    if (first && !gerunds.includes(first.id) && /%2:(?:31|37):/u.test(first.id)) finiteActivitySelectors.push(word);
  }
  // An inflected verb followed by an article and a noun gives independent
  // evidence for a verbal reading of a compound ("plays a card").
  for (const group of Object.values(senses)) for (const { definition, example } of group) {
    const text = (definition + '. ' + (example ?? '')).toLowerCase();
    for (const token of text.match(/[a-z]+/gu) ?? []) mentions.set(token, (mentions.get(token) ?? 0) + 1);
    for (const [, verb, noun] of text.matchAll(/\b([a-z]+(?:ed|s)) (?:an?|the) ([a-z]+)\b/gu)) {
      for (const lemma of lemmaCandidates(verb, forms, 'verb')) {
        if (direct.has(lemma) || noBare.has(lemma)) verbObjectPairs.add(lemma + '_' + noun);
      }
    }
  }
  for (const [word, packed] of Object.entries(data)) {
    // Repeated plural premodifiers can precede a noun/verb homograph.
    // Verify the singular in the same bucket before counting the pair.
    const plural = /^([a-z]+s) [a-z]+$/u.exec(word)?.[1];
    if (plural && (packed & 15) && lemmaCandidates(plural, forms, 'noun').some(lemma => data[lemma] & 15)) {
      pluralModifierCounts.set(plural, (pluralModifierCounts.get(plural) ?? 0) + 1);
    }
    const phrasal = /^([a-z]+) (along|apart|away|back|down|off|out|up)$/u.exec(word);
    if (phrasal && (packed >> 4 & 15)) {
      const [, verb, particle] = phrasal;
      if (!verbParticles.has(particle)) verbParticles.set(particle, new Set());
      verbParticles.get(particle).add(verb);
    }
    // Names of objects and places (noun.artifact and noun.location)
    // such as "running shoe" and "parking space" can resemble VPs.
    const pair = /^([a-z]+) ([a-z]+)$/u.exec(word);
    if (pair && (senses[word] ?? []).some(sense =>
      sense.pos === 'noun' && ['06', '15'].includes(sense.id.split(':')[1]))) {
      if (pair[1].endsWith('ing')) nominalCompounds.push(word);
      if (data[pair[1]] & 15) nominalPairs.push(pair[1] + '_' + pair[2]);
    }
    // Emit only plain lowercase tokens.
    if (!/^[a-z]+$/u.test(word)) continue;
    const counts = { noun: packed & 15, verb: (packed >> 4) & 15, adjective: (packed >> 8) & 15, adverb: (packed >> 12) & 15 };

    if (counts.verb) {
      const lemmas = [word, ...lemmaCandidates(word, forms, 'verb')];
      if (lemmas.some(lemma => objectLemmas.has(lemma))) objectWords.add(word);
    }
    const nounClasses = new Set((senses[word] ?? []).filter(sense => sense.pos === 'noun').map(sense => sense.id.split(':')[1]));
    if ([...nounClasses][0] === '18') people.add(word);
    // Only ambiguous forms need extra evidence. Keep competing names
    // for physical objects, body parts, food and places conservative.
    if (counts.verb && (counts.noun || counts.adjective) && Object.hasOwn(frames.bareActivities, word)
      && !['06', '08', '13', '15'].includes([...nounClasses][0])) bareActivityHomographs.push(word);
    // Use event and phenomenon senses as evidence for temporal compounds with a verb homograph.
    if (counts.verb && (nounClasses.has('19') || nounClasses.has('11') && !nounClasses.has('28'))) temporalEvents.add(word);
    if (nounClasses.has('12')) feelings.add(word);
    // Semantic classes also apply to unambiguous nouns that do not
    // need an entry in the fallback POS table.
    if (nounClasses.has('06') && !['07', '09', '11', '12', '16', '26'].some(group => nounClasses.has(group))) objectNouns.add(word);
    // Time nouns include single-sense heads of temporal PPs such as "noon".
    if (!counts.verb && !counts.adjective && !nounClasses.has('28') && Math.max(...Object.values(counts)) < 2) {
      if (counts.noun && word.endsWith('s')) singleSensePlurals.push([word, packed]);
      continue;
    }
    packedWords.set(word, packed);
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
// Reuse an offline reading only when every part of speech and sense count
// matches the full index, with no irregular lemma in another bucket.
const initialBuckets = new Map();
for (const [word, packed] of packedWords) {
  if (!initialBuckets.has(word[0])) initialBuckets.set(word[0], Object.create(null));
  initialBuckets.get(word[0])[word] = packed;
}
const known = posLookup(initialBuckets, exceptions);
const complete = posLookup(index, forms);
const frequent = [...mentions].filter(([word, count]) => (count >= 100 || word.length === 1) && known(word)
  && JSON.stringify(known(word)) === JSON.stringify(complete(word))
  && lemmaCandidates(word, forms).every(lemma => lemma[0] === word[0]))
  .map(([word]) => word).sort();
const crossLetter = new Set(Object.entries(forms).flatMap(([word, lemmas]) => lemmas.filter(lemma => lemma[0] !== word[0])));
const irregulars = [...crossLetter].sort().map(lemma => [lemma, index.get(lemma[0])[lemma]]);
assert(irregulars.every(([, code]) => Number.isInteger(code)));
const commonOutput = `// Generated by scripts/tree-lexicon.mjs from Open English WordNet 2025, CC BY 4.0.
// See public/dictionary/oewn-2025/README.md.
export const commonTreeWords = new Set((${wordString(frequent)}).split(' '));
export const crossLetterPos: ReadonlyMap<string, number> = new Map(${JSON.stringify(irregulars)});
`;
const artifactNouns = [...objectNouns].sort();
// Positive evidence for two possible antecedents of "who". Only keep
// common primary noun.person senses to bound the offline lexicon.
const personNouns = [...people].filter(word => mentions.get(word) >= 8).sort();
bareActivityHomographs.sort();
finiteActivitySelectors.sort();
const activities = new Set(bareActivityHomographs);
const perceptionCompounds = nominalPairs.filter(pair => {
  const head = pair.split('_')[1];
  return activities.has(head) || head.endsWith('ing');
}).sort();
const pluralModifiers = [...pluralModifierCounts].filter(([, count]) => count > 1).map(([word]) => word).sort();
const gerundCompounds = nominalCompounds.filter(word => lemmaCandidates(word.split(' ')[0], forms, 'verb')
  .some(lemma => (packedWords.get(lemma) ?? 0) >> 4 & 15)).map(word => word.replace(' ', '_')).sort();
const alternatingCompounds = gerundCompounds.filter(word => {
  const [modifier, head] = word.split('_');
  return lemmaCandidates(modifier, forms, 'verb').some(lemma => verbObjectPairs.has(lemma + '_' + head));
});
const temporalEventNouns = [...temporalEvents].sort();
const feelingNouns = [...feelings].sort();
const particles = [...verbParticles].sort(([a], [b]) => a.localeCompare(b))
  .map(([particle, verbs]) => [particle, [...verbs].sort()]);
// The same order as the generated headwords keeps one digit per verb
// instead of shipping a second copy of thousands of lemma strings.
const ordered = [...groups].sort(([a], [b]) => a - b);
const entries = ordered.map(([packed, words]) => `  [${packed}, ${wordString(words.sort())}]`);
const objectCodes = ordered.flatMap(([packed, words]) => packed >> 4 & 15
  ? words.map(word => noBare.has(word) ? 2 : direct.has(word) ? 1 : 0) : []).join('');
assert.equal(objectCodes.replaceAll('0', '').length, direct.size + noBare.size);
const fingerprint = createHash('sha256').update(JSON.stringify([
  entries, exceptions, artifactNouns, personNouns, particles, clauses, objectInfinitives, temporalEventNouns,
  feelingNouns, objectCodes, gerundCompounds, alternatingCompounds, gerundSelectors, finiteActivitySelectors, pluralModifiers, bareActivityHomographs, perceptionCompounds,
])).digest('hex').slice(0, 16);
const output = `// Generated by scripts/tree-lexicon.mjs from Open English WordNet 2025, CC BY 4.0.
// See public/dictionary/oewn-2025/README.md and content/tree-clause-frames.json.
// Fingerprint: ${fingerprint}
import { buildFallbackLexicon } from './tree-fallback-lexicon';

export const { fallbackNouns, fallbackVerbs, fallbackAdjectives, fallbackAdverbs, fallbackVerbReadings, fallbackPos, fallbackHeadword, fallbackLemmas, directObjectFrames } = buildFallbackLexicon([
${entries.join(',\n')}
], ${JSON.stringify(exceptions)}, '${objectCodes}');

export const particleVerbs = new Map([
${particles.map(([particle, verbs]) => `  ['${particle}', new Set((${wordString(verbs)}).split(' '))],`).join('\n')}
]);
export const artifactNouns = new Set((${wordString(artifactNouns)}).split(' '));
export const personNouns = new Set((${wordString(personNouns)}).split(' '));
export const gerundCompounds = new Set((${wordString(gerundCompounds)}).split(' '));
export const alternatingCompounds = new Set((${wordString(alternatingCompounds)}).split(' '));
export const gerundSelectors = new Set((${wordString(gerundSelectors)}).split(' '));
export const finiteActivitySelectors = new Set((${wordString(finiteActivitySelectors)}).split(' '));
export const pluralModifiers = new Set((${wordString(pluralModifiers)}).split(' '));
export const bareActivityHomographs = new Set((${wordString(bareActivityHomographs)}).split(' '));
export const perceptionCompounds = new Set((${wordString(perceptionCompounds)}).split(' '));
export const temporalEventNouns = new Set((${wordString(temporalEventNouns)}).split(' '));
export const feelingNouns = new Set((${wordString(feelingNouns)}).split(' '));
export const finiteClauseVerbs = new Set((${wordString(clauses)}).split(' '));
export const objectInfinitiveVerbs = new Set((${wordString(objectInfinitives)}).split(' '));
`;
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(target, 'utf8') === output, true, 'Stale tree lexicon: run npm run tree:lexicon');
  assert.equal(readFileSync(commonTarget, 'utf8') === commonOutput, true, 'Stale tree words: run npm run tree:lexicon');
} else {
  writeFileSync(target, output);
  writeFileSync(commonTarget, commonOutput);
}
console.log(`tree-lexicon: ${packedWords.size} headwords, ${Object.keys(exceptions).length} irregular forms`);
