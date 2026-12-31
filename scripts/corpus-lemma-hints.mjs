import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { createServer } from 'vite';

const mode = process.argv[2] ?? '--check';
assert(['--print', '--check'].includes(mode), 'Expected --check or --print');
const server = await createServer({ configFile: false, publicDir: false, logLevel: 'error',
  server: { middlewareMode: true, watch: null, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { inflections } = await server.ssrLoadModule('/src/shared/morphology-rules.ts');
  const { headword } = await server.ssrLoadModule('/src/shared/morphology-lexicon.ts');
  const { reviewedExcerpts } = await server.ssrLoadModule('/src/data/corpusReview.ts');
  const { restorationWords } = await server.ssrLoadModule('/src/core/corpusExercises.ts');
  const { admittedLongText } = await server.ssrLoadModule('/src/core/spokenLongAdmission.ts');
  const { resourceCatalogueSchema } = await server.ssrLoadModule('/src/shared/resourceCatalogue.ts');
  const catalogue = resourceCatalogueSchema.parse(JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8')));
  const categories = { NOUN: 'N', VERB: 'V', ADJ: 'Adj', ADV: 'Adv' };
  const seen = new Set(), groups = new Map();

  function consider(word, { lemma, pos }) {
    if (word === lemma || !/^[a-z]+$/.test(word)) return;
    const key = [word, lemma, pos].join(':');
    if (seen.has(key)) return;
    seen.add(key);

    // A homograph or a competing dictionary base cannot support a unique hint.
    const category = categories[pos];
    if (!category || headword(word, category)) return;
    const readings = inflections(word).filter(edge => headword(edge.base, edge.from));
    if (!readings.some(edge => edge.from === category && edge.base === lemma)
      || readings.some(edge => edge.base !== lemma)) return;

    // Group exact pairs by suffix. This never licenses an unobserved spelling.
    const suffix = word.startsWith(lemma) ? word.slice(lemma.length) : '';
    const group = suffix ? pos + ' ' + suffix : pos;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(suffix ? lemma : word + ':' + lemma);
  }

  for (const pack of catalogue.sources.packs) {
    assert(/^\/source-packs\/[a-z0-9-]+\.zip$/.test(pack.path));
    const zip = readFileSync('public' + pack.path);
    assert.equal(zip.length, pack.bytes);
    assert.equal(createHash('sha256').update(zip).digest('hex'), pack.sha256);
    const spoken = pack.skill === 'listening', name = spoken ? 'spoken.json' : 'corpus.json';
    const metadata = unzipSync(zip, { filter: entry => entry.name === name })[name];
    assert(metadata, pack.path);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(metadata);
    if (!text.includes('"tokens"')) continue;
    for (const record of JSON.parse(text).records) {
      const excerpts = (spoken ? record.clips : record.passages)
        .filter(item => item.language && !item.qualityFlags?.length && !item.task);
      if (!excerpts.length) continue;
      for (const excerpt of await reviewedExcerpts(record, excerpts)) {
        if (spoken && admittedLongText(excerpt.text)) continue;
        const tokens = new Map(excerpt.language.tokens.map(token => [token.start, token]));
        for (const { word, index } of restorationWords(excerpt.text, excerpt.language, false, record.rootId)) {
          consider(word, tokens.get(index));
        }
      }
    }
  }
  const table = Object.fromEntries([...groups.keys()].sort().map(key => [key, groups.get(key).sort().join(' ')]));
  const source = [
    '// Run scripts/corpus-lemma-hints.mjs to verify these pairs.',
    '// See public/licenses/english-morphology/README.md and public/dictionary/oewn-2025/README.md.',
    'const groups: Readonly<Record<string, string>> = ' + JSON.stringify(table, null, 2) + ';',
    'export default groups;',
    '',
  ].join('\n');
  if (mode === '--print') process.stdout.write(source);
  else assert(source === readFileSync('src/core/corpusLemmaGroups.ts', 'utf8'), 'Stale corpus lemma groups');
} finally {
  await server.close();
}
