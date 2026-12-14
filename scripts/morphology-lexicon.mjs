// Offline compiler. No data downloads, private inputs or test-set rows.
// See public/licenses/english-morphology/README.md for sources and reproduction.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { unzipSync } from 'fflate';

const [directory, option] = process.argv.slice(2);
assert(directory && (!option || option === '--check'), 'Usage: node scripts/morphology-lexicon.mjs <tsv-directory> [--check]');
const sources = {
  'eng.derivational.v1.tsv': '5920edacc1888b14464fc5cd96beea0a721221d56d1dc0e49de22f4c7c537c50',
  'eng.inflectional.v1.tsv': '6295cd9a0e72e260298d8d80dc1e512e5d37ea44617dd2df6fbeef02f50bcc3f',
  'eng.word.train.tsv': 'c8affc34852fd83dd8ab8f9ada076b6e66db9e294fc1970555515ced730d2cc1',
  'english-wordnet-2025-json.zip': '7d749f6e2c39e6970e4997839dcf6e42fd281f3c2fae0171d2192bae8cfa4b51',
};
function verified(name) {
  const bytes = readFileSync(join(directory, name));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), sources[name], name);
  return bytes;
}
function* rows(name, fields) {
  for (const line of verified(name).toString('utf8').trimEnd().split('\n')) {
    const row = line.split('\t');
    assert.equal(row.length, fields, name);
    yield row;
  }
}
const letters = 'abcdefghijklmnopqrstuvwxyz';
const dictionary = name => JSON.parse(readFileSync(new URL('../public/dictionary/oewn-2025/' + name + '.json', import.meta.url), 'utf8'));
const tags = new Map(), hyphens = new Map(), definitions = new Map(), senseCounts = new Map();
const extraNouns = new Set();
const extraAdverbs = new Set();
const plain = word => /^[a-z]{2,48}$/.test(word);
const list = words => [...words].sort().join(' ');
const has = (word, pos) => !!tags.get(word)?.includes(pos);
for (const initial of letters) {
  const senses = dictionary(initial);
  for (const [word, packed] of Object.entries(dictionary('pos-' + initial))) {
    if (/^[a-z]{2,}-[a-z]{2,}$/.test(word)) hyphens.set(word,packed);
    if (!plain(word)) continue;
    const counts = [0, 4, 8, 12].map(shift => packed >> shift & 15);
    tags.set(word, [...'NVJR'].filter((_, i) => counts[i]).join(''));
    definitions.set(word,senses[word].map(s => s.definition).join(' ').toLowerCase());
    senseCounts.set(word,senses[word].length);
    // The syntax lexicon intentionally omits most single-sense nouns and adverbs.
    if (!counts[1] && !counts[2] && Math.max(...counts) === 1) {
      if (counts[0]) extraNouns.add(word);
      if (counts[3]) extraAdverbs.add(word);
    }
  }
}

const gradable = new Set(), doubles = new Set(), plurals = new Set();
const verbs = new Map(), verbForms = new Map();
// Read only the lexical records. The lean in-app dictionary omits these
// sense-level relations and pools homographs' irregular forms across POS.
const related = new Map();
const files = unzipSync(verified('english-wordnet-2025-json.zip'), {
  filter: file => /^entries-.*\.json$/.test(file.name),
});
for (const bytes of Object.values(files)) {
  for (const [word, entries] of Object.entries(JSON.parse(new TextDecoder().decode(bytes)))) {
    if (!plain(word)) continue;
    for (const [tag, entry] of Object.entries(entries)) {
      const pos = { n:'N', v:'V', a:'J', s:'J', r:'R' }[tag[0]];
      for (const form of entry.form ?? []) {
        if (!plain(form) || form === word) continue;
        if (pos === 'N' && !/ing$/.test(form)) plurals.add(word + ':' + form);
        if (pos === 'V') {
          if (!verbForms.has(word)) verbForms.set(word,new Set());
          verbForms.get(word).add(form);
        }
        if (pos === 'J' && form.endsWith('er')) gradable.add(word);
        if (form === word + word.at(-1) + 'ing' || form === word + word.at(-1) + 'er') doubles.add(word);
      }
      for (const sense of entry.sense) {
        for (const id of [...sense.derivation ?? [],...sense.pertainym ?? [],...sense.antonym ?? []]) {
          const [base,type] = id.split('%');
          if (!plain(base) || base === word || word.length < base.length) continue;
          const pair = ' NVJRJ'[Number(type[0])] + pos;
          const key = base + ':' + word;
          if (!related.has(key)) related.set(key,new Set());
          related.get(key).add(pair);
        }
      }
    }
  }
}
const acceptsEd = new Set();
const morphyTags = new Map(), pluralBases = new Set(), verbBases = new Set();
for (const [base, form, tag] of rows('eng.inflectional.v1.tsv', 4)) {
  if (!plain(base) || !plain(form) || form === 'countable') continue;
  if (base === form && /^(?:ADJ|N;SG|V;NFIN;IMP\+SBJV)$/.test(tag)) {
    const pos = tag === 'ADJ' ? 'J' : tag[0];
    morphyTags.set(base,(morphyTags.get(base) ?? '') + pos);
  }
  // Preserve direct paradigm evidence for vocabulary outside WordNet.
  // These lemmas may license inflection only, never guessed derivations.
  if (!tags.has(base) && base.length >= 3) {
    if (tag === 'N|PL' && form.endsWith('s')) pluralBases.add(base);
    if (tag === 'V|V.PTCP;PRS' && form.endsWith('ing')) verbBases.add(base);
  }
  if (tag === 'ADJ|CMPR' && (!tags.has(base) || has(base,'J')) && form.endsWith('er')) gradable.add(base);
  if ((tag === 'V|V.PTCP;PRS' || tag === 'ADJ|CMPR') && form === base + base.at(-1) + (tag === 'ADJ|CMPR' ? 'er' : 'ing')) doubles.add(base);
  if (!has(base, 'V') || !/^V[;|](?:V\.PTCP;)?PST$/.test(tag)) continue;
  // Regular forms are generated in the browser. Keep irregular tense and
  // participle separate, including identical spellings such as put and built.
  if (form.endsWith('ed') && (form === base + 'ed' || form === base + 'd' || form === base.slice(0,-1) + 'ied'
    || form === base + base.at(-1) + 'ed' || form === base + 'ked')) {
    acceptsEd.add(base);
    continue;
  }
  if (base !== form && !verbForms.get(base)?.has(form) && !form.startsWith(base.slice(0,2))) continue;
  if (!verbs.has(base)) verbs.set(base, [new Set(), new Set()]);
  verbs.get(base)[Number(tag.includes('PTCP'))].add(form);
}
// A shared irregular past and participle may be missing from MorphyNet.
// Do not guess tense for a list of different WordNet forms.
for (const [base, forms] of verbForms) {
  if (verbs.has(base) || base === 'be') continue;
  const other = [...forms].filter(w => !/(?:ing|ed|s)$/.test(w));
  if (other.length === 1 && /[dt]$/.test(other[0])) verbs.set(base,[new Set(other),new Set(other)]);
}
for (const [base, past, part] of [
  ['run','ran','run'],['bear','bore','borne born'],['ring','rang','rung'],['forbid','forbade','forbidden'],
  ['lead','led','led'],['read','read','read'],['feed','fed','fed'],['get','got','got gotten'],
]) {
  verbs.set(base,[new Set([past]),new Set(part.split(' '))]);
}
const variants = [...acceptsEd].filter(base => verbs.has(base) && base !== 'bear');
const irregular = [...verbs].map(([base, [past, participle]]) =>
  [base, list(past), list(participle)].join(':')).sort();

// MorphyNet POS is noisy, especially for homographs (teach/N -> teacher/N).
// A rule licenses categories, never a free-standing string split. Where there
// are competing categories prefer the attested input and output together.
const selection = new Map();
function select(affixes, pairs) {
  for (const affix of affixes.split(' ')) selection.set(affix, pairs.split(' '));
}
select('ness ity ty cy', 'JN');
select('ment tion ion ation er or ee', 'VN');
select('able ible', 'VJ');
select('ive', 'VJ NJ');
select('less ous ic ical like some', 'NJ');
select('ish', 'JJ NJ');
select('ory ative', 'VJ NJ');
select('y', 'NJ JN');
select('ful', 'NJ VJ');
select('ly', 'JR NJ NR');
select('ally', 'JR');
select('ize ise ify', 'JV NV');
select('en ate', 'JV NV NJ');
select('al ial', 'NJ VN');
select('ing', 'VN VJ');
select('ed', 'VJ NJ');
select('ship hood dom ism ist ian arian', 'NN JN NJ JJ');
select('ance ence ancy ency', 'VN JN');
select('ant ent', 'VJ VN');
select('ization isation ability ibility ification', 'VN');
const prefixes = new Set('un re mis non pre post dis anti inter de over under in im il ir sub super trans co multi out hyper micro semi counter ex pro neo auto bi mid en em fore extra ultra mono tele mini self pseudo tri poly cyber photo bio cross intra up down after retro eco macro ab'.split(' '));
const suffixes = new Set('or age ese ary ery ry ling let ward wards wise esque th proof ics ar istic ology ette an ess'.split(' '));
function categories(base, word, from, to, marker, prefix) {
  let pairs;
  if (prefix) {
    if (!prefixes.has(marker)) return;
    if (marker === 'en' || marker === 'em') pairs = ['NV','JV','VV'];
    else if (marker === 'un') pairs = ['JJ','VV','NN','RR'];
    else if (/^(?:il|ir|im|in)$/.test(marker)) pairs = ['JJ','NN','RR'];
    else if (/^(?:re|mis|dis|de|pre|over|under|out)$/.test(marker)) pairs = ['VV','NN','JJ','RR'];
    else pairs = ['NN','JJ','VV','RR','NJ'];
  } else {
    if (marker === 'er' && to === 'J') return; // comparison belongs to the paradigm
    pairs = selection.get(marker) ?? (suffixes.has(marker) ? [from + to] : []);
  }
  const compatible = pairs.filter(([a,b]) => /^[NVJR]{2}$/.test(a+b)
    && (tags.has(base) ? has(base,a) : from === a || morphyTags.get(base)?.includes(a))
    && (tags.has(word) ? has(word,b) : to === b || morphyTags.get(word)?.includes(b)));
  const relations = related.get(base + ':' + word);
  const attested = compatible.find(pair => relations?.has(pair));
  if (attested) return attested;
  // Retrieving both spellings is weak evidence for short and homographic
  // bases (e.g. tide/tidy or heave/heavy). Prefer a supported lexical link.
  if (!prefix && marker === 'y' && word.length === base.length && tags.has(word)) return;
  if (prefix && marker === 're' && tags.has(word) && !tags.has(base)) return;
  if (prefix && marker === 're' && senseCounts.get(word) > 4
    && !/\b(?:anew|again|once more)\b/.test(definitions.get(word))) return;
  // Productive complex stems can be missing as a related sense (dehumidifier).
  if (!prefix && (marker === 'er' || marker === 'or') && has(word,'N')
    && !/(?:ify|ise|ize)$/.test(base)) return;
  if (!prefix && ['ful','ive','ly','en','ish'].includes(marker)) return compatible[0];
  if (!prefix && marker === 'arian' && !tags.has(word)) return 'NN';
  if (prefix && compatible.includes('JJ') && from === 'J') return 'JJ';
  return compatible.find(pair => pair === from + to)
    ?? compatible.find(pair => pair[1] === to) ?? compatible[0];
}

const edges = [], bases = new Set(), targets = new Set(), compounds = new Set();
function addEdge(base, word, marker, prefix, pair) {
  // Preserve the exact forward spelling rewrite, not an arbitrary edit
  // distance. E.g. -ity in possible -> possibility restores le for ility.
  let boundary = base.length;
  if (!prefix) {
    while (boundary && !word.startsWith(base.slice(0, boundary))) boundary--;
    if (boundary < 2 || base.length - boundary > 3 || word.length - boundary > marker.length + 3) return;
    if (/^(?:ness|less|ful|ly|ing|ed|er|ment|ship|hood)$/.test(marker)
      && !/^(?:e|y|ie|le)?$/.test(base.slice(boundary))) return;
  }
  const rule = [pair, prefix ? marker.replace(/-?$/, '-') : '-' + marker, base.slice(boundary), prefix ? marker : word.slice(boundary)];
  edges.push({base, word, rule});
  bases.add(base);
  targets.add(word);
}
for (const [base, word, from, to, marker, type] of rows('eng.derivational.v1.tsv', 6)) {
  const prefix = type === 'prefix';
  const hyphen = prefix && word === marker + '-' + base;
  if (!plain(base) || !plain(word) && !hyphen || word.length < base.length || base === word || !/^[a-z]+$/.test(marker)) continue;
  if (prefix ? !hyphen && word !== marker + base : !word.endsWith(marker)) continue;
  if (!prefix && (marker === 'man' || marker === 'woman') && word === base + marker
    && has(word,'N') && (has(base,'N') || has(base,'J'))) compounds.add(base + '+' + marker);
  const pair = categories(base,word,from,to,marker,prefix);
  if (pair) addEdge(base,word,hyphen ? marker + '-' : marker,prefix,pair);
}
// Recover missing transparent links. WordNet relations alone are symmetric:
// require a directed spelling transformation and a compatible category change.
for (const [key,pairs] of related) {
  const [base,word] = key.split(':');
  const prefix = word.slice(0,-base.length);
  for (const pair of pairs) {
    if (prefixes.has(prefix) && word === prefix + base && pair[0] === pair[1]) {
      addEdge(base,word,prefix,true,pair);
    }
    for (const [suffix,allowed] of selection) {
      if (!allowed.includes(pair) || !word.endsWith(suffix)) continue;
      const stem = word.slice(0,-suffix.length);
      if (stem !== base && stem + 'e' !== base && stem.replace(/i$/,'y') !== base
        && stem.replace(/bil$/,'ble') !== base && stem !== base + base.at(-1)) continue;
      addEdge(base,word,suffix,false,pair);
    }
    if (base.length < 4) continue;
    // Category and sense are linked, but the stem itself changes, e.g.
    // admit -> admiss-ion, extend -> extens-ion and grammar -> grammat-ical.
    for (const suffix of ['ation','ion','ity','cy','ance','ence','ical','ous','able','ible','ive','al','ic']) {
      if (!selection.get(suffix)?.includes(pair) || !word.endsWith(suffix)) continue;
      if (targets.has(word) && !(suffix === 'ion' && /(?:ssion|nsion)$/.test(word))) continue;
      const stem = word.slice(0,-suffix.length);
      let shared = 0;
      while (shared < base.length && base[shared] === stem[shared]) shared++;
      if (shared < 3 || base.length - shared > 2 || stem.length - shared > 2) continue;
      addEdge(base,word,suffix,false,pair);
      break;
    }
  }
}
// Some rows conflate two suffixes. If the corresponding verb is present,
// retain the lexical intermediate rather than treating -ification as atomic.
for (const word of targets) {
  if (!word.endsWith('ification')) continue;
  const base = word.slice(0,-7) + 'y';
  if (has(base,'V') || morphyTags.get(base)?.includes('V')) addEdge(base,word,'ation',false,'VN');
}
// Store each rewrite once, with only its licensed lemmas. Retain links through
// vocabulary gaps (e.g. disestablishmentarian) without shipping the raw TSVs.
const groups = new Map(), outgoing = new Map();
for (const {base, word, rule} of edges) {
  if (!tags.has(base) && !tags.has(word) && !bases.has(word) && !targets.has(base)
    && !morphyTags.get(base)?.includes(rule[0][0])) continue;
  const key = rule.join(':');
  if (!groups.has(key)) groups.set(key, new Set());
  groups.get(key).add(base);
  if (rule[0][1] === 'N') pluralBases.delete(word);
  if (rule[0][1] === 'V') verbBases.delete(word);
  if (!outgoing.has(base)) outgoing.set(base, new Set());
  outgoing.get(base).add(word);
}
const derivations = [...groups.keys()].sort().map(key => [...key.split(':'), list(groups.get(key))]);
const productive = [...outgoing].filter(([base, words]) => words.size >= (has(base,'V') ? 5 : 9)).map(([base]) => base);

// SIGMORPHON gives flat segments, not trees. Verify the constituents,
// including non-nominal heads such as working in hardworking. Never
// treat an inflection as a compound member.
for (const [form, segmentation, flags] of rows('eng.word.train.tsv', 3)) {
  if (!flags.endsWith('1') || !plain(form)) continue;
  const tokens = segmentation.split(' @@');
  let word = form;
  if (flags[0] === '1') {
    if (tokens.pop() !== 's') continue;
    if (!form.endsWith('s')) continue;
    word = form.endsWith('ies') ? form.slice(0,-3) + 'y' : form.replace(/(?:([sxz]|ch|sh)e)?s$/, '$1');
  }
  if (tokens.length < 2) continue;
  const first = tokens[0], last = tokens.at(-1);
  for (const left of new Set([first, word.slice(0, -last.length)])) {
    if (!word.startsWith(left) || !tags.has(left)) continue;
    const right = word.slice(left.length);
    const category = 'NJVR'.split('').find(pos => has(word,pos)) ?? 'N';
    if (left.length < 3 && left !== 'ox' || right.length < 3 || !has(right,category)
      || !has(left,'N') && !has(left,'J') && !has(left,'V')) continue;
    if (tokens.length === 2 && last !== right) continue;
    if (tokens.length > 2 && !tags.has(word) && !bases.has(right)) continue;
    compounds.add(left + '+' + right);
  }
}
// Extend the training split to attested closed compounds with independently
// recurring left and right constituents. Don't turn an affix into a noun
// just because the spelling is also a lexical item (ness, hood, ship).
const modifiers = new Map(), heads = new Map();
for (const pair of compounds) {
  const [left,right] = pair.split('+');
  modifiers.set(left,1 + (modifiers.get(left) ?? 0));
  heads.set(right,1 + (heads.get(right) ?? 0));
}
const joined = new Set([...compounds].map(pair => pair.replace('+','')));
const inferred = new Set();
for (const [word,pos] of tags) {
  if (!pos.includes('N') || joined.has(word) || targets.has(word)) continue;
  for (let i = 3; i <= word.length - 3; i++) {
    const left = word.slice(0,i), right = word.slice(i);
    if (prefixes.has(left) || selection.has(right) || suffixes.has(right)) continue;
    if (modifiers.get(left) >= 2 && heads.get(right) >= 2 && has(right,'N')) {
      const evidence = definitions.get(word).split(/[^a-z]+/);
      const transparent = [left,right].some(member => evidence.some(token =>
        token === member || token === member + 's' || token === member + 'es' || token === member + 'ing'));
      if (!transparent && !(word.length >= 8 && modifiers.get(left) >= 5 && heads.get(right) >= 5)) continue;
      inferred.add(left + '+' + right);
      break;
    }
  }
}
const hyphenated = [];
for (const [word,packed] of hyphens) {
  const [left,right] = word.split('-');
  if (!tags.has(left) || !tags.has(right) || !(packed & 0xf0f)) continue;
  const pos = packed & 0xf00 ? 'J' : 'N';
  hyphenated.push(word + ':' + pos);
}
const data = {
  attribution: 'MorphyNet v1 and SIGMORPHON 2022, CC BY-SA 3.0. Open English WordNet 2025, CC BY 4.0. Adapted by Lingfern. See public/licenses/english-morphology/README.md.',
  sources, derivations, productive: list(productive), compounds: list(compounds), inferred: list(inferred),
  hyphenated: list(hyphenated), irregular, variants: list(variants),
  pluralBases:list(pluralBases), verbBases:list(verbBases),
  gradable: list(gradable), doubles: list(doubles), plurals: list(plurals),
  nouns: list(extraNouns), adverbs: list(extraAdverbs),
};
const output = new URL('../content/morphology-en.json', import.meta.url);
const json = JSON.stringify(data, null, 2) + '\n';
if (option === '--check') assert(readFileSync(output, 'utf8') === json, 'Out of date morphology-en.json');
else writeFileSync(output, json);
console.log({ bytes: Buffer.byteLength(json), links: [...groups.values()].reduce((n,v) => n + v.size,0),
  rules: groups.size, compounds: compounds.size, inferred: inferred.size, hyphenated: hyphenated.length, irregular: irregular.length, gradable: gradable.size });
