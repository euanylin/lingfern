// Local segmentation diagnostic. SIGMORPHON's English labels share sources
// with the lexicon. No claim of independent accuracy or gold *tree* structure.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

// This sweep needs only the committed data. A word may intentionally remain
// unresolved. Validate every returned diagram, including lower-ranked ones.
function checkIndex(analyzeWord) {
  const data = JSON.parse(readFileSync(new URL('../content/morphology-en.json',import.meta.url),'utf8'));
  const words = new Set();
  for (const [,affix,remove,add,bases] of data.derivations) {
    for (const base of bases.split(' ')) {
      words.add(affix.endsWith('-') ? add + base : base.slice(0,base.length-remove.length) + add);
    }
  }
  for (const group of [data.compounds,data.inferred]) {
    for (const pair of group.split(' ')) words.add(pair.replace('+',''));
  }
  for (const entry of data.hyphenated.split(' ')) words.add(entry.split(':')[0]);
  for (const row of data.irregular) for (const word of row.split(/[: ]/)) if (word) words.add(word);
  for (const row of data.plurals.split(' ')) words.add(row.split(':')[1]);
  let trees = 0, nodes = 0, single = 0;
  for (const word of words) {
    const choices = analyzeWord(word);
    assert(choices.length && choices.length <= 6,word);
    assert.equal(new Set(choices.map(t => t.analysis.reading)).size,choices.length,word);
    if (choices[0].nodes.length === 1) single++;
    for (const tree of choices) {
      trees++;
      nodes += tree.nodes.length;
      const byId = new Map(tree.nodes.map(node => [node.id,node]));
      assert.equal(byId.get(tree.root).label.toLowerCase(),word);
      for (const node of tree.nodes) {
        const parts = node.children.map(id => byId.get(id).morph);
        for (const part of parts) {
          for (const link of part.links ?? []) assert(node.children.includes(link.target),word);
        }
        if (!['derivation','inflection'].includes(node.morph.operation)) continue;
        assert.equal(parts.length,2,word);
        assert.equal(parts.map(part => part.surface ?? part.form).join(''),node.morph.form,word);
        const i = parts[0].roles === 'prefix' ? 0 : 1;
        assert.equal(parts[i].roles,i ? 'suffix' : 'prefix',word);
        assert.equal(parts[i].links[0].relation,'attaches',word);
        assert.equal(parts[i].links[0].target,node.children[1-i],word);
        assert(parts[1-i].roles.includes('base'),word);
      }
    }
  }
  return {words:words.size, single, trees, nodes};
}

export function compareSegmentations(analyzeWord, data) {
  const results = { all: {}, simplex: {}, complex: {} };
  for (const line of data.trimEnd().split('\n')) {
    const [word, gold] = line.split('\t');
    if (!/^[a-z]+$/.test(word)) continue;
    const analyses = analyzeWord(word);
    // The canonical labels preserve silent e, consonant doubling and
    // y/i alternation. Use the displayed prefix (im-, il- etc.) for this task.
    const segments = analyses.map(tree => tree.nodes.filter(n => !n.children.length)
      .map(n => n.label.replace(/^-|-$/g,'')).join(' @@'));
    for (const group of [results.all, gold.includes(' @@') ? results.complex : results.simplex]) {
      group.total = (group.total ?? 0) + 1;
      group.first = (group.first ?? 0) + Number(segments[0] === gold);
      group.any = (group.any ?? 0) + Number(segments.includes(gold));
    }
  }
  return results;
}

if (import.meta.main) {
  assert(process.argv.length === 3,'Usage: node scripts/morphology-benchmark.mjs --index | /path/to/eng.word.test.gold.tsv');
  const data = process.argv[2] === '--index' ? null : readFileSync(process.argv[2]);
  if (data) assert.equal(createHash('sha256').update(data).digest('hex'),'fe2e2ad0a9fddb3dc2ed4a2edb62641826fb80d8762f0db870f82f71ebb04c46');
  const server = await createServer({configFile:false, optimizeDeps:{noDiscovery:true},
    server:{middlewareMode:true, hmr:false, ws:false}, appType:'custom'});
  try {
    const {analyzeWord} = await server.ssrLoadModule('/src/shared/morphology.ts');
    if (data) {
      console.log('Exact segment sequences for lowercase a-z inputs. Shared sources. Attachment and POS are unscored.');
      console.table(compareSegmentations(analyzeWord,data.toString('utf8')));
    } else console.log('Index structure and local spelling checks passed',checkIndex(analyzeWord));
  } finally {
    await server.close();
  }
}
