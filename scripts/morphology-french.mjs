// Rebuild only from pinned public files outside the repository. No evaluation
// split, network access, user vocabulary or runtime dictionary is required.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [directory,option] = process.argv.slice(2);
assert(directory && (!option || option === '--check'), 'Usage: node scripts/morphology-french.mjs <directory> [--check]');
const digests = {
  'fra.derivational.v1.tsv':'eaf40688e3175f21d05ee89fe3669d6f3b224e6a99b43260e24e0e1744563447',
  'fra.inflectional.v1.tsv':'191f644875cd64cb0de7d5bf020dc1e4fa6fb7d4fb820c9c06bb8a24810b99b8',
  'fra.word.train.tsv':'2b08ae6602c5125daae6a71344a007312a9c5f2686ab9f39c2fc622f3da33812',
  fra:'4760fc36435a9ffba9b4de6f0787d8eca5b15022e6b141e3b242b129f0d88dcb',
};
function* rows(file, columns) {
  const data = readFileSync(join(directory,file));
  assert.equal(createHash('sha256').update(data).digest('hex'),digests[file],file);
  for (const line of data.toString('utf8').trim().normalize('NFC').split('\n')) {
    const cells = line.split('\t');
    assert.equal(cells.length,columns,file);
    yield cells;
  }
}
const plain = word => /^[a-zàâäçéèêëîïôöùûüÿœæ]{2,48}$/u.test(word);
const list = set => [...set].sort().join(' ');
const words = {N:new Set(),V:new Set(),J:new Set(),R:new Set()};
const known = (base,pos) => words[pos]?.has(base);
const simplex = new Set(), compounds = new Map(), feminine = new Map(), agents = new Set();
const verbStems = new Map();
const rejected = { orthography:0, category:0, opaque:0, spelling:0 };
for (const [word,segments,type] of rows('fra.word.train.tsv',3)) {
  if (type === '000' && plain(word)) simplex.add(word);
  const [left,right,extra] = segments.split(' @@');
  if (type === '110' && (right === 'er' || right === 'ir')) {
    const key = left + ' ' + right;
    verbStems.set(key,(verbStems.get(key) ?? 0) + 1);
  }
  if (type !== '001') continue;
  if (!extra && plain(left) && plain(right) && [left + right,left + '-' + right,left.slice(0,-1) + '-' + right,left.slice(0,-1) + right].includes(word)) {
    compounds.set(word,[left,right]);
  }
}

// Store an inverse spelling rule once per family of matching lemmas. A form
// must match both the rewrite and the membership list, even for regular -er.
const groups = new Map();
function record(pair, base, word, affix, features = '') {
  const prefix = affix.endsWith('-');
  let at = 0;
  while (at < base.length && base[at] === word[at]) at++;
  const drop = prefix ? '' : base.slice(at), add = prefix ? affix.slice(0,-1) : word.slice(at);
  assert.equal(prefix ? add + base : base.slice(0,at) + add,word);
  const key = [pair,drop,add,affix,features].join('\t');
  if (!groups.has(key)) groups.set(key,new Set());
  groups.get(key).add(base);
}

const plurals = new Set(), cells = new Set(), participles = new Map();
function nominal(base,word,pos,gender,plural) {
  if (pos === 'N' && gender === 'Masc' && !plural) return;
  if (plural) plurals.add(pos + base);
  if (base === word && !plural) return;
  const suffix = plural && word !== base && /[sx]$/.test(word) ? word.slice(-1) : '';
  const singular = suffix ? word.slice(0,-1) : word;
  const fem = gender === 'Fem' && singular !== base && singular.endsWith('e');
  const features = [gender && 'Gender=' + gender,plural ? 'Number=Plur' : 'Number=Sing'].filter(Boolean).join(' ');
  if (pos === 'J' && fem && !plural) feminine.set(word,base);
  if (pos === 'N' && fem && /euse$/.test(singular)) agents.add(base);
  // Keep -al/-aux, -ail/-aux and other non-concatenative alternations intact.
  const exponent = (fem ? 'e' : '') + suffix;
  const overt = (singular === base || fem) && exponent;
  record(pos + pos,base,word,overt ? '-' + exponent : '',features);
}

const moods = {IND:'Ind',COND:'Cnd',SBJV:'Sub',IMP:'Imp'};
function verbFeatures(tag) {
  const keys = tag.split(/[;|]/);
  if (keys.includes('V.PTCP')) {
    if (keys.includes('PRS')) return 'VerbForm=Part Tense=Pres';
    if (!keys.includes('PST')) return;
    return 'VerbForm=Part Tense=Past Gender=' + (keys.includes('FEM') ? 'Fem' : 'Masc') +
      ' Number=' + (keys.includes('PL') ? 'Plur' : 'Sing');
  }
  const mood = moods[keys.includes('IMP') ? 'IMP' : keys[1]], person = keys.find(key=>/^[123]$/.test(key));
  if (!mood || !person) return;
  const tense = keys.includes('FUT') ? 'Fut' : keys.includes('IPFV') || mood === 'Sub' && keys.includes('PST') ? 'Imp' : keys.includes('PST') ? 'Past' : 'Pres';
  return 'Mood=' + mood + ' Tense=' + tense + ' Person=' + person + ' Number=' + (keys.includes('PL') ? 'Plur' : 'Sing');
}
function verb(base,word,tag,ending = '') {
  const features = verbFeatures(tag);
  if (!features || !plain(word) && !(word === 'a' && base === 'avoir')) return;
  // MorphyNet places part of faire's paradigm under bienvenir as well.
  // Only known suppletive verbs may change their initial here.
  if (base[0] !== word[0] && !['être','aller','avoir'].includes(base)) return;
  const key = base + ' ' + features;
  if (cells.has(key)) return;
  cells.add(key);
  // An entire irregular word is not an affix. Preserve it as a word change.
  const suffix = ending && ending.length < word.length && word.endsWith(ending) &&
    base[0] === word[0] && !/^(être|avoir|aller)$/.test(base) ? '-' + ending : '';
  record('VV',base,word,suffix,features);
  if (features === 'VerbForm=Part Tense=Pres' && suffix === '-ant') participles.set(base,word);
}

for (const [base,word,tag,segments] of rows('fra.inflectional.v1.tsv',4)) {
  if (!plain(base) || !plain(word)) continue;
  if (tag.startsWith('V')) {
    if (!/(er|ir|ïr|re)$/.test(base) || /^(estre|avoyr|avoirr|duire)$/.test(base)) continue;
    words.V.add(base);
    verb(base,word,tag,segments.split('|').slice(1).join(''));
  } else if (/^(N|ADJ)/.test(tag)) {
    const pos = tag[0] === 'N' ? 'N' : 'J';
    words[pos].add(base);
    const gender = tag.includes('+') ? '' : tag.includes('FEM') ? 'Fem' : tag.includes('MASC') ? 'Masc' : '';
    nominal(base,word,pos,gender,tag.endsWith('PL'));
  }
}
// Only take missing cells of known verbs. UniMorph also contains historic
// spellings and unrelated lemmas. Bound the supplements to existing paradigms.
let supplemented = 0;
for (const [base,word,tag] of rows('fra',3)) {
  if (!known(base,'V') || !tag.startsWith('V') || /CVB|NFIN/.test(tag)) continue;
  const before = cells.size;
  verb(base,word,tag);
  supplemented += cells.size - before;
}
// Short forms frequently disappear from both segmentation sources.
for (const [base,forms] of Object.entries({
  être:'suis es est sommes êtes sont', avoir:'ai as a avons avez ont',
  aller:'vais vas va allons allez vont', faire:'fais fais fait faisons faites font',
  dire:'dis dis dit disons dites disent', pouvoir:'peux peux peut pouvons pouvez peuvent',
  vouloir:'veux veux veut voulons voulez veulent',
})) {
  forms.split(' ').forEach((word,i)=>verb(base,word,'V;IND;PRS;' + (i%3 + 1) + (i<3 ? ';SG' : ';PL')));
}
for (const base of words.V) {
  for (const [family,third] of [['venir','vient'],['tenir','tient'],['mettre','met'],['faire','fait'],['ouvrir','ouvre'],['offrir','offre']]) {
    if (base.endsWith(family)) verb(base,base.slice(0,-family.length) + third,'V;IND;PRS;3;SG');
  }
}
for (const [base,form] of [['ouvrir','ouvert'],['offrir','offert'],['faire','fait'],['dire','dit'],['écrire','écrit'],['prendre','pris'],['mettre','mis']]) {
  for (const [tail,gender,number] of [['','MASC','SG'],['e','FEM','SG'],['s','MASC','PL'],['es','FEM','PL']]) {
    verb(base,form+tail,'V.PTCP;PST;' + gender + ';' + number,tail);
  }
}
nominal('œil','yeux','N','Masc',true);

// Keep a synchronic stopping point for lexicalised or spurious relations.
// E.g. heur is not a useful automatic intermediate inside heureux.
const opaque = new Set((
  'heureux malheur bonheur université soleil professeur livre animal travail chocolat printemps ville maison ' +
  'comprendre engager partir regarder arriver chercher marcher parler finir porter chanter voler ' +
  'avion organiser enseigner développer garder recevoir écrire avancer jouer demander ' +
  'visible adroit remarquer conduire agréable chance vision déménager vieux réparer dériver ' +
  'acteur couleur douleur curieux terrible diable clinique interne ' +
  'constituer compter habiter espace réel humain écouter trouver ' +
  'sécurité image histoire poisson garçon femme homme enfant main matin champ présent culture membre ' +
  'fille petit beau rapide libre certain simple possible difficile facile fort bon léger ancien propre ' +
  'important nouveau différent impression réponse argent plaisir personne attention identité semaine'
).split(' '));
const extras = [
  ['lire','lisible','VJ','-ible'], ['lire','lecture','VN','-ure'], ['lire','lecteur','VN','-eur'],
  ['oublier','oubliable','VJ','-able'], ['oubliable','inoubliable','JJ','in-'],
  ['prévoir','prévisible','VJ','-ible'], ['humain','humanité','JN','-ité'],
  ['utiliser','réutiliser','VV','ré-'], ['comprendre','compréhensible','VJ','-ible'],
  ['comprendre','compréhension','VN','-ion'], ['écrire','écrivain','VN','-ain'],
];
// Class checks use the inflection lexicon as it stood before adding any
// derivations. A dubious edge must not license another one later in the TSV.
const lexemes = Object.fromEntries(Object.entries(words).map(([tag,set])=>[tag,new Set(set)]));
const derivations = new Map(), inferred = new Set();
function derive(base,word,pair,affix,guess=false) {
  const key = [word,base,pair].join(' ');
  if (guess && (opaque.has(word) || derivations.has(key))) return;
  if (guess) inferred.add(key);
  words[pair[0]].add(base);
  words[pair[1]].add(word);
  derivations.set(key,affix);
}
for (let [base,word,from,to,affix,type] of rows('fra.derivational.v1.tsv',6)) {
  if (![base,word].every(plain) || !/^[a-zàâçéèêëîïôùûüœ]+$/u.test(affix) || base === word) {
    rejected.orthography++;
    continue;
  }
  if (!words[from] || !words[to]) { rejected.category++; continue; }
  if (opaque.has(word) || compounds.has(word) ||
      simplex.has(word) && type === 'suffix' && !/^(ment|ation|able|ible|ique|ité|ieux|eux|iser)$/.test(affix)) {
    rejected.opaque++;
    continue;
  }
  if (type === 'prefix') {
    if (affix === 'in' && /^[bpmrl]/.test(base)) affix = 'i' + (/^[bpm]/.test(base) ? 'm' : base[0]);
    if (affix + base !== word || affix.length === 1 && !lexemes[from].has(base)) { rejected.spelling++; continue; }
    // A prefixed infinitive needs a verbal base (e.g. lire → relire).
    if (to === 'V' && lexemes.V.has(base)) from = 'V';
    if (to === 'J' && lexemes.J.has(base)) from = 'J';
    if (from !== to || from === 'V' && (!/(er|ir|ïr|re)$/.test(base) || /^(com|con|par|a)$/.test(affix) ||
        !lexemes.V.has(base) && base.length <= 5)) {
      rejected.category++;
      continue;
    }
    derive(base,word,from+to,affix + '-');
  } else {
    if (to === 'R' && affix === 'ment') {
      base = feminine.get(base) ?? base;
      if (lexemes.J.has(base)) from = 'J';
      if (from !== 'J') { rejected.category++; continue; }
    }
    if (/^(able|ible|eur|euse|ateur|ation|age|ment)$/.test(affix) && to !== 'R' && lexemes.V.has(base)) from = 'V';
    if (/^(ance|ence|ure|ion)$/.test(affix) && from === 'N' && lexemes.V.has(base) && !lexemes.N.has(base)) from = 'V';
    if (affix === 'al' && to === 'J' && from === 'J') {
      // Both the adjective and a homographic noun can occur in the source.
      // Look up the nominal base, including a possible unstressed final e.
      const noun = [base,base+'e'].find(n=>lexemes.N.has(n));
      if (noun) { base = noun; from = 'N'; }
    }
    if (/^(able|ible)$/.test(affix) && from === 'V') to = 'J';
    if (/^(ité|té|esse|itude)$/.test(affix) && lexemes.J.has(base)) from = 'J';
    if (/^(iste|isme|eux)$/.test(affix) && lexemes.N.has(base)) from = 'N';
    if (affix === 'eux' && /[iu]eux$/.test(word) && !base.replace(/e$/,'').endsWith(word.at(-4))) affix = word.slice(-4);
    // Some -ieux adjectives are annotated against a related verb. Check
    // for the corresponding noun, including diacritic alternations.
    if (from === 'V' && to === 'J' && affix === 'ieux' && base.endsWith('ier')) {
      const stem = base.slice(0,-3);
      const noun = [stem+'e',stem.replace('a','â')+'e'].find(n=>lexemes.N.has(n));
      if (noun) { base = noun; from = 'N'; }
    }
    // An infinitive marker alone cannot establish derivational direction.
    // Require recurring, independently segmented forms in the training split.
    const conversion = to === 'V' && ['er','ir'].includes(affix);
    if (conversion && (verbStems.get(base + ' ' + affix) ?? 0) < 2 ||
        from === 'N' && affix === 'eur' && /(?:ure|ion)$/.test(base) ||
        from === 'N' && affix === 'able' && base.endsWith('ation') && lexemes.V.has(base.slice(0,-5)+'er') ||
        affix === 'on' && word !== base + 'on' ||
        from === 'V' && /^(ité|ail|et|eau)$/.test(affix) ||
        affix === 'o' || affix === 'ance' && from === 'V' && !word.startsWith(base.slice(0,-2))) {
      rejected.opaque++;
      continue;
    }
    if (to === 'V' && (!/(er|ir|ïr|re)$/.test(word) || base.endsWith('é') && word === base.slice(0,-1) + 'er') ||
        from === 'V' && !/(er|ir|ïr|re)$/.test(base) ||
        ['e','s','es'].includes(affix) || affix === 'ment' && to === 'N' && from !== 'V') { rejected.category++; continue; }
    const stem = word.slice(0,-affix.length);
    let overlap = 0;
    while (overlap < stem.length && stem[overlap] === base[overlap]) overlap++;
    if (!word.endsWith(affix) || overlap < 2 || overlap * 2 < stem.length || base.length - overlap > 5 ||
        base.length > word.length + 1) { rejected.spelling++; continue; }
    const key = [word,base,from+to].join(' ');
    if (affix === 'ement' && derivations.get(key) === '-ment' ||
        affix === 'ie' && derivations.get(key) === '-erie') continue;
    derive(base,word,from+to,'-' + affix,conversion);
  }
}
for (const row of extras) derive(...row);

// Reconnect gaps between *attested* members of a family. In particular the
// source may have the negative adjective and its noun, but only an edge
// between the positive and negative nouns. Preserve both readings.
for (const word of [...words.J]) {
  for (const prefix of ['in','ir','il','im','mal','dés','non','a']) {
    if (!word.startsWith(prefix)) continue;
    const base = word.slice(prefix.length);
    if (base.length < 4 || !(lexemes.J.has(base) || /[ai]ble$/.test(base) && known(base,'J')) || prefix === 'im' && !/^[bmp]/.test(base)
        || prefix === 'in' && /^[bpmrl]/.test(base) || /(?:ant|é)$/.test(base) && !lexemes.J.has(word)
        || prefix === 'il' && !base.startsWith('l') || prefix === 'ir' && !base.startsWith('r')
        || prefix === 'a' && !/^(normal|moral|social|politique|typique|symétrique|sexuel)$/.test(base)) continue;
    derive(base,word,'JJ',prefix + '-',true);
  }
  const stem = word.slice(0,-4);
  if (stem.length >= 4 && word.endsWith('able') && lexemes.V.has(stem + 'er')) derive(stem+'er',word,'VJ','-able',true);
}
// A participle can independently give a lexical adjective, including
// inside a larger derivation. Keep the finite/non-finite verb paradigm
// separate. A spelling ending in -ant alone does not imply either use.
for (const [base,word] of participles) {
  if (lexemes.J.has(word) && !simplex.has(word)) derive(base,word,'VJ','-ant',true);
}
for (const base of lexemes.J) {
  const stem = base.replace(/e$/,'');
  for (const [suffix,surface] of [
    ['ité',stem.replace(/([ia])bl$/,'$1bil').replace(/if$/,'iv') + 'ité'],
    ['té',stem + 'té'], ['esse',stem + 'esse'], ['esse',stem.replace(/i$/,'it') + 'esse'],
    ['itude',stem.replace(/ain$/,'') + 'itude'],
    ['ence',base.replace(/ent$/,'') + 'ence'], ['ance',base.replace(/ant$/,'') + 'ance'],
  ]) {
    if (base !== surface && lexemes.N.has(surface)) derive(base,surface,'JN','-' + suffix,true);
  }
  const verb = base.replace(/ique$/,'').replace(/e$/,'').replace(/el$/,'al') + 'iser';
  if (known(verb,'V') && !simplex.has(verb)) derive(base,verb,'JV','-iser',true);
}
for (const base of lexemes.N) {
  const stem = base.replace(/e$/,'');
  for (const [suffix,surface] of [
    ['ifique',base.replace(/ce$/,'t') + 'ifique'], ['ieux',base.replace(/oire$/,'or') + 'ieux'],
    ['eux',stem + 'eux'], ['ueux',stem + 'ueux'], ['iel',stem + 'iel'],
  ]) {
    if (stem.length > 3 && !simplex.has(surface) && lexemes.J.has(surface)) derive(base,surface,'NJ','-' + suffix,true);
  }
  if (base.length >= 5) {
    const forms = [['el',base.replace(/de$/,'')+'el']];
    if (base.endsWith('eur')) forms.push(['able',base.slice(0,-3)+'orable']);
    for (const [suffix,form] of forms) {
      if (lexemes.J.has(form)) derive(base,form,'NJ','-'+suffix,true);
    }
  }
  if (base.endsWith('aire') && lexemes.N.has(stem + 'ie')) derive(base,stem + 'ie','NN','-ie',true);
}
for (const base of lexemes.V) {
  const stem = base.slice(0,-2);
  // Require a corresponding agent noun paradigm. Shared letters alone
  // would incorrectly turn couleur into an agent of couler.
  if (base.endsWith('er') && agents.has(stem+'eur')) derive(base,stem+'eur','VN','-eur',true);
  if (base.endsWith('uire')) {
    const nominal = base.slice(0,-3) + 'ction';
    if (lexemes.N.has(nominal)) derive(base,nominal,'VN','-tion',true);
    const adjective = base.slice(0,-3) + 'ctible';
    if (lexemes.J.has(adjective)) derive(base,adjective,'VJ','-ible',true);
  }
  const prefix = /^(re|ré|dé|pré)/.exec(base)?.[0];
  if (prefix && stem.length >= prefix.length+3 && lexemes.V.has(base.slice(prefix.length))) {
    const parallel = [stem+'ment',stem+'ement',stem+'ation',stem.replace(/ui$/,'uc')+'tion']
      .some(noun=>lexemes.N.has(noun) && lexemes.N.has(noun.slice(prefix.length)));
    if (parallel) derive(base.slice(prefix.length),base,'VV',prefix+'-',true);
  }
}
for (const [key,affix] of derivations) {
  const [word,base,pair] = key.split(' ');
  // A word such as trompeur has both nominal and adjectival uses. The
  // agent noun may be attested as the base of another derivation only.
  if (pair === 'VJ' && affix === '-eur' && known(word,'N')) derive(base,word,'VN',affix,true);
  record(pair + (inferred.has(key) ? '?' : ''),base,word,affix);
}

// Compounds require evidence of a boundary, including the spelling of
// verb-initial forms. Never infer a compound just from a written hyphen.
for (const [left,right] of [['porter','monnaie'],['porter','feuille'],['gratter','ciel'],['grand','mère'],['chou','fleur'],['café','théâtre']]) {
  const surface = left.endsWith('er') ? left.slice(0,-1) : left;
  compounds.set(surface + (right === 'feuille' ? '' : '-') + right,[left,right]);
}
const pairs = [];
for (const [word,[left,right]] of compounds) {
  if (opaque.has(word)) continue;
  const verb = left.endsWith('er') && word.startsWith(left.slice(0,-1)) && !word.startsWith(left);
  const modifier = verb ? 'V' : known(left,'J') && (!known(left,'N') || /^(grand|petit|haut|bas|beau)$/.test(left)) ? 'J' : 'N';
  if (!known(left,modifier) || !known(right,'N')) continue;
  words.N.add(word);
  pairs.push([word,left,right,modifier].join(' '));
}

// Supplement missing regular plurals only for licensed lemmas.
for (const pos of ['N','J']) for (const base of words[pos]) {
  if (!plurals.has(pos + base) && !/[-sxz]$|(?:al|ail|eau|au|eu)$/.test(base)) nominal(base,base + 's',pos,'',true);
}

// Invert shared rules into paradigms. For instance, thousands of regular
// verbs can point to one list of rule numbers instead of repeating each
// lemma for every tense. The browser never expands the full list of forms.
const lexicon = new Map(), rules = [];
for (const [pos,entries] of Object.entries(words)) {
  for (const word of entries) lexicon.set(word,(lexicon.get(word) ?? '') + pos);
}
for (const word of simplex) lexicon.set(word,(lexicon.get(word) ?? '') + '*');
let edges = 0;
for (const [rule,bases] of groups) {
  const id = rules.length;
  rules.push(rule);
  for (const base of bases) {
    assert(lexicon.has(base),base);
    lexicon.set(base,lexicon.get(base) + ' ' + id);
  }
  edges += bases.size;
}
const byPattern = new Map();
for (const [word,key] of lexicon) {
  if (!byPattern.has(key)) byPattern.set(key,[]);
  byPattern.get(key).push(word);
}
const patterns = [...byPattern].map(([key,lemmas]) => key + '\t' + list(lemmas));
const index = {
  attribution:'MorphyNet v1, SIGMORPHON 2022 and UniMorph French, CC BY-SA 3.0. Adapted by Lingfern. See public/licenses/french-morphology/README.md.',
  sources:digests, compounds:pairs.sort(), patterns, rules,
};
const json = JSON.stringify(index) + '\n';
const target = new URL('../content/morphology-fr.json',import.meta.url);
if (option) assert(readFileSync(target,'utf8') === json,'French morphology index differs from the pinned inputs');
else writeFileSync(target,json);
console.log({bytes:Buffer.byteLength(json),derivations:derivations.size,compounds:pairs.length,verbs:words.V.size,
  verbCells:cells.size,supplemented,edges,rules:rules.length,rejected});
