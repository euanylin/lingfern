import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { extraGradable } from '../src/shared/english-spelling.ts';

const root = new URL('../', import.meta.url);
const dictionary = new URL('public/dictionary/oewn-2025/', root);
const letters = [...`abcdefghijklmnopqrstuvwxyz0`];
const bucketBytes = await Promise.all(letters.map(letter => readFile(new URL(`${letter}.json`, dictionary))));
const buckets = bucketBytes.map(bytes => JSON.parse(bytes.toString('utf8')));
const forms = JSON.parse(await readFile(new URL('forms.json', dictionary), 'utf8'));
const course = JSON.parse(await readFile(new URL('content/dictionary-course.json', root), 'utf8'));
const review = JSON.parse(await readFile(new URL('content/dictionary-sense-review.json', root), 'utf8'));
const sha = value => createHash('sha256').update(value).digest('hex');
if (review.version !== 1 || review.reviewer !== 'Codex/AI' || review.courseSha256 !== sha(await readFile(new URL('content/dictionary-course.json', root)))) throw new Error('Course sense review is stale');
if (new Set(review.records.map(record => record.term)).size !== review.records.length) throw new Error('Duplicate course sense review');
for (const record of review.records) {
  const entry = course.entries.find(entry => entry.term === record.term);
  if (!entry || record.entrySha256 !== sha(JSON.stringify(entry)) || record.senseId !== entry.senseId) throw new Error(`Course sense review changed: ${record.term}`);
  if (!entry.senseId) { if (record.decision !== 'withheld-mapping') throw new Error(`Invalid mapping decision: ${record.term}`); continue; }
  const lemma = /^([^%]{1,80})%[1-5]:[0-9]{2}:[0-9]{2}:[^:]*:[^:]*$/.exec(entry.senseId)?.[1].replaceAll('_', ' ');
  const index = letters.indexOf(lemma?.[0]);
  const sense = buckets[index]?.[lemma]?.find(sense => sense.id === entry.senseId);
  if (!sense || record.decision !== 'mapped' || record.senseSha256 !== sha(JSON.stringify(sense)) || record.bucketSha256 !== sha(bucketBytes[index])) throw new Error(`Dictionary sense changed: ${record.term}`);
}
if (course.entries.some(entry => entry.senseId && !review.records.some(record => record.term === entry.term && record.decision === 'mapped'))) throw new Error('Unreviewed course sense mapping');
const valid = term => term.length <= 80 && /^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(term);
// Keep installed indexes usable by bundling extra spellings with the app.
const headwords = buckets.flatMap(bucket => Object.keys(bucket));
const symbols = headwords.filter(term => !valid(term)).sort();
if (symbols.some(term => term.length > 80 || !/[\p{L}\p{N}]/u.test(term) || /[^\p{L}\p{N} .'/+-]/u.test(term))) throw Error('Unsupported OEWN spelling');
const supplement = new URL('src/shared/dictionary-symbols.json', root);
const symbolContent = JSON.stringify(symbols) + '\n';
const terms = new Set([...headwords, ...Object.keys(forms), ...course.entries.map(entry => entry.term.normalize('NFKC').toLocaleLowerCase('en-US').trim())].filter(valid));
const content = JSON.stringify([...terms].sort()) + '\n';
const output = new URL('headwords.json', dictionary);

// Keep the full morphology data out of dictionary lookups.
const morphology = JSON.parse(await readFile(new URL('content/morphology-en.json', root), 'utf8'));
const words = Object.assign(Object.create(null), ...buckets);
const extra = new Map();
const add = (form, base, pos) => {
  if (!form || !valid(form) || words[form] || Object.hasOwn(forms, form)
    || !words[base]?.some(entry => entry.pos === pos)) return;
  if (!extra.has(form)) extra.set(form, new Set());
  extra.get(form).add(base);
};
const weak = new Set(morphology.variants.split(' '));
const doubles = new Set(morphology.doubles.split(' '));
// Some verbs allow regular alternatives, sometimes for a particular sense (hanged, flied).
const regularPast = new Set([...weak,
  ...'abide awake belie broadcast chide cleave daydream dwell fly forecast greenlight hang input interweave'.split(' '),
  ...'kneel misspell outshine rebroadcast shine sling speed string strive sync tear telecast thrive undergird wake weave'.split(' '),
]);
const irregularPast = ['be'];
for (const row of morphology.irregular) {
  const [base, past, participle] = row.split(':');
  if (past && !regularPast.has(base)) irregularPast.push(base);
  for (const form of [...past.split(' '), ...participle.split(' ')]) add(form, base, 'verb');
  // A strong verb cannot supply the regular past of its silent-e neighbour.
  if (past && !weak.has(base) && !doubles.has(base) && !/[^aeiou]y$/.test(base)) add(base + 'ed', base + 'e', 'verb');
}
// Only change an irregular head at a recorded compound boundary.
const plurals = new Map([['man', 'men'], ['foot', 'feet'], ['tooth', 'teeth'], ['mouse', 'mice'], ['goose', 'geese']]);
function compound(prefix, head) {
  // These dictionary entries are a trademark and an apple cultivar.
  if (head === 'man' && (prefix === 'walk' || prefix === 'stay')) return;
  if (!plurals.has(head) || head === 'man' && words[prefix + 'woman']?.some(entry => entry.pos === 'noun')) return;
  add(prefix + plurals.get(head), prefix + head, 'noun');
}
for (const pair of [...morphology.compounds.split(' '), ...morphology.inferred.split(' ')]) compound(...pair.split('+'));
for (const row of morphology.hyphenated.split(' ')) {
  const [prefix, head] = row.split(':')[0].split('-');
  compound(prefix + '-', head);
}
// Inflect the final noun only when the whole phrase has a dictionary entry.
const heads = new Map([...plurals, ['titmouse', 'titmice'], ['ox', 'oxen']]);
for (const word of headwords) {
  if (word.endsWith('child')) add(word + 'ren', word, 'noun');
  const start = word.lastIndexOf(' ') + 1;
  if (!start || /^(?:flying dutchman|trench foot|immersion foot|sweet tooth)$/.test(word)) continue;
  const prefix = word.slice(0, start), head = word.slice(start);
  if (/\b(?:and|of|a|to|in|by|on|for) $|['’]s $/.test(prefix) || head === 'man' || head.endsWith('woman')) continue;
  if (heads.has(head)) add(prefix + heads.get(head), word, 'noun');
  else if (head.endsWith('man') && !words[word.slice(0, -3) + 'woman']
    && (words[head.slice(0, -3) + 'woman']?.some(entry => entry.pos === 'noun') || extra.get(head.slice(0, -3) + 'men')?.has(head))) {
    add(word.slice(0, -3) + 'men', word, 'noun');
  }
}
for (const base of (morphology.gradable + ' ' + extraGradable).split(' ')) {
  if (base === 'good' || base === 'bad') continue;
  const stem = /[^aeiou]y$/.test(base) ? base.slice(0, -1) + 'i'
    : base.endsWith('e') ? base.slice(0, -1) : doubles.has(base) ? base + base.at(-1) : base;
  if (stem.length > 2) for (const suffix of ['er', 'est']) add(stem + suffix, base, 'adjective');
}
const inflectionPath = new URL('src/shared/dictionary-inflections.json', root);
const uniqueForms = Object.fromEntries([...extra.keys()].sort().filter(key => extra.get(key).size === 1)
  .map(key => [key, [...extra.get(key)][0]]));
const inflectionContent = JSON.stringify({ attribution: morphology.attribution, forms: uniqueForms, irregularPast: irregularPast.sort() }) + '\n';

// Four-bit sense counts estimate POS frequency in noun, verb, adjective, adverb order.
const posBuckets = letters.map((letter, index) => {
  const entries = Object.entries(buckets[index]).map(([term, senses]) => {
    const counts = { noun: 0, verb: 0, adjective: 0, adverb: 0 };
    for (const sense of senses) if (sense.pos in counts) counts[sense.pos] += 1;
    const value = Math.min(15, counts.noun) | (Math.min(15, counts.verb) << 4) | (Math.min(15, counts.adjective) << 8) | (Math.min(15, counts.adverb) << 12);
    return [term, value];
  }).sort(([left], [right]) => left.localeCompare(right, 'en'));
  return JSON.stringify(Object.fromEntries(entries)) + '\n';
});
const posOutput = letters.map(letter => new URL(`pos-${letter}.json`, dictionary));
const check = process.argv.includes('--check');
if (check) {
  if (await readFile(inflectionPath, 'utf8').catch(() => '') !== inflectionContent) throw new Error('Dictionary inflection index is stale; run npm run dictionary:index');
  if (await readFile(supplement, 'utf8').catch(() => '') !== symbolContent) throw new Error('Dictionary symbol index is stale; run npm run dictionary:index');
  if (await readFile(output, 'utf8').catch(() => '') !== content) throw new Error('Dictionary suggestions are stale; run npm run dictionary:index');
  for (const [index, file] of posOutput.entries()) {
    if (await readFile(file, 'utf8').catch(() => '') !== posBuckets[index]) throw new Error(`Dictionary POS index is stale: ${letters[index]}; run npm run dictionary:index`);
  }
} else {
  await writeFile(inflectionPath, inflectionContent);
  await writeFile(supplement, symbolContent);
  await writeFile(output, content);
  for (const [index, file] of posOutput.entries()) await writeFile(file, posBuckets[index]);
}
console.log(`${check ? 'Verified' : 'Wrote'} ${terms.size} local dictionary suggestions, ${symbols.length} additional spellings, ${Object.keys(uniqueForms).length} inflections and ${letters.length} POS buckets`);
