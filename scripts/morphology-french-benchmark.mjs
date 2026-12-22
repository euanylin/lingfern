// French morphology diagnostics. Run separately so the regression cases and
// SIGMORPHON labels are never inputs to the lexicon compiler.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { checkTree, describe, sweep, tags, vocabulary } from './morphology-checks.mjs';

const text = path => readFileSync(new URL('../' + path,import.meta.url),'utf8');

async function examples(analyze,wordLanguage,verbose,evaluation,check) {
  const regression = text('tests/fixtures/french-morphology.txt');
  const data = evaluation ? text('tests/fixtures/french-morphology-evaluation.txt') : regression;
  if (evaluation) assert.deepEqual([...vocabulary(data).intersection(vocabulary(regression))],[]);
  const seen = new Set(), stats = {};
  let section;
  for (const line of data.trim().split('\n')) {
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('[')) {
      section = line.slice(1,-1);
      stats[section] = {count:0,first:0,any:0,autoFrench:0,unresolved:0,uncertain:0};
      continue;
    }
    const negative = section === 'simple' || section === 'unknown';
    const derivation = section === 'derivation', ambiguous = section === 'ambiguous';
    for (const item of negative ? line.split(' ') : [line]) {
      const parts = item.split(' ');
      const at = parts.findLastIndex(part=>part.includes('/'));
      const word = derivation ? parts.at(-1).split('/')[0] : parts[at+1];
      const chain = parts.slice(0,at+1).join(' ');
      const features = parts.slice(at+2);
      assert(!seen.has(word),word);
      seen.add(word);
      const field = stats[section];
      field.count++;
      const choices = analyze(word);
      for (const tree of choices) checkTree(word,tree);
      if (!choices[0].analysis?.reading) field.unresolved++;
      if (choices[0].analysis?.uncertain) field.uncertain++;
      const descriptions = choices.map(describe);
      const hasPersons = ambiguous && features.every(person=>descriptions.some(d=>
        d.chain === chain && d.features.includes('Person=' + person)));
      const matches = descriptions.map((d,i)=>{
        if (negative) return choices[i].nodes.length === 1;
        if (d.chain !== chain) return false;
        if (derivation) return d.features.length === 0;
        if (ambiguous) return hasPersons && features.some(person=>d.features.includes('Person=' + person));
        return tags[d.pos] === chain.at(-1) && features.every(f=>d.features.includes(f));
      });
      field.first += Number(matches[0]);
      field.any += Number(matches.includes(true));
      if ((await wordLanguage('auto',word,'standard')).language === 'fr') field.autoFrench++;
      if (verbose && !matches[0]) console.log(section,word,descriptions[0].chain,...descriptions[0].features);
    }
  }
  assert.deepEqual(Object.values(stats).map(s=>s.count),[80,60,40,20,50,50]);
  console.table(stats);
  const total = key=>Object.values(stats).slice(0,4).reduce((n,s)=>n+s[key],0);
  for (const key of ['first','any','autoFrench','unresolved','uncertain']) console.log(key,'complex',total(key),'/ 200');
  const splits = 100-stats.simple.first-stats.unknown.first;
  console.log('False splits',splits,'/ 100');
  if (check) {
    assert(total('first')>=170,'Fewer than 170/200 matching first choices');
    assert(splits<=3,'More than 3/100 false splits');
  }
}

function segmentations(analyze,file) {
  const bytes = readFileSync(file);
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert(['01cdba4b29ae2bbcf4c145a6c432db1be80204ee6c257712f47b745734e62e7a',
    '4db5cb53f54862dc30de6721abfd08ef191ca2ca5d2cf6ea536b7786f0fb6da2'].includes(hash));
  const stats = {total:0,first:0,any:0};
  for (const row of bytes.toString().trimEnd().split('\n')) {
    const [word,gold] = row.split('\t');
    if (!/^[a-zàâäçéèêëîïôöùûüÿœæ]+$/u.test(word)) continue;
    const results = analyze(word).map(tree=>tree.nodes.filter(n=>!n.children.length)
      .map(n=>n.label.replace(/^-|-$/g,'')).join(' @@'));
    stats.total++;
    stats.first += Number(results[0] === gold);
    stats.any += Number(results.includes(gold));
  }
  console.log('Exact leaf sequences only, sources overlap. No attachment or POS labels.',stats);
}

const server = await createServer({configFile:false,optimizeDeps:{noDiscovery:true},
  server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
try {
  const {analyzeFrenchWord} = await server.ssrLoadModule('/src/shared/morphology-fr.ts');
  const option = process.argv[2];
  if (option === '--index') sweep(analyzeFrenchWord,JSON.parse(text('content/morphology-fr.json')));
  else if (option && !option.startsWith('--')) segmentations(analyzeFrenchWord,option);
  else {
    assert(process.argv.slice(2).every(flag=>['--verbose','--evaluation','--check'].includes(flag)));
    const {wordLanguage} = await server.ssrLoadModule('/src/data/treeAnalyzers.ts');
    await examples(analyzeFrenchWord,wordLanguage,process.argv.includes('--verbose'),process.argv.includes('--evaluation'),process.argv.includes('--check'));
  }
} finally {
  await server.close();
}
