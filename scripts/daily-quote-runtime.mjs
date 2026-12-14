import assert from 'node:assert/strict';
import { readFile, writeFile, rename, mkdir, readdir, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
assert(args.every(arg => arg === '--check'), 'Unsupported daily quote runtime option');
const check = args.includes('--check');
const sourceBytes = await readFile('content/daily-quotes.json');
const catalogue = JSON.parse(sourceBytes);
// Short bibliographic labels are keyed by the matching edition, never by the Wikiquote topic.
// Use individual records for speeches, quoted sources and exceptions within a volume.
const credits = JSON.parse(await readFile(new URL('./daily-quote-credits.json', import.meta.url), 'utf8'));
function quoteCredit(id, { workId, subwork }) {
  const individual = credits.quotes[id.slice(-16)];
  if (individual) return individual;
  const work = subwork && credits.works[workId + '/' + subwork.alias] || credits.works[workId];
  assert(work, `Missing short credit for ${id} (${workId})`);
  return subwork?.part ? `${work}, Part ${subwork.part}` : work;
}
assert.equal(catalogue.source.url, 'https://en.wikiquote.org/');
assert(catalogue.quotes.length > 1);
assert.equal(new Set(catalogue.quotes.map(quote => quote.id)).size, catalogue.quotes.length);
const full = JSON.stringify(catalogue) + '\n';
assert(Buffer.byteLength(full) < 4 * 1024 * 1024, 'Complete quote evidence exceeds unchanged SW precache limit');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const runtime = { version: catalogue.version, source: catalogue.source,
  fullCatalogue: { path: '/daily-quotes/catalogue.json', sha256: sha(full), sourceSha256: sha(sourceBytes) },
  quotes: catalogue.quotes.map(({ id, text, pageTitle, locator, url, rightsEvidence }) => {
    assert(id && text && pageTitle && locator && /^https:\/\/en\.wikiquote\.org\/w\/index\.php\?oldid=\d+(?:#.*)?$/.test(url));
    assert(rightsEvidence && typeof rightsEvidence === 'object');
    return { id, text, pageTitle, credit: quoteCredit(id, rightsEvidence), locator, url, rightsEvidence: {
      ...('kind' in rightsEvidence ? { kind: rightsEvidence.kind } : {}),
      ...('rightsUrl' in rightsEvidence ? { rightsUrl: rightsEvidence.rightsUrl } : {}),
    } };
  }),
};
const exclusions = JSON.parse(await readFile('content/daily-quote-exclusions.json', 'utf8'));
const rules = JSON.parse(await readFile('content/quote-language-rules.json', 'utf8'));
const archaic = new RegExp(`\\b(?:${rules.archaicForms.join('|')})\\b`, 'i');
const normalize = text => text.normalize('NFKC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('en');
assert.equal(new Set(runtime.quotes.map(quote => normalize(quote.text))).size, runtime.quotes.length, 'Indexed selection requires unique normalized quotation text');
const chunks = [];
const index = runtime.quotes.map((quote, position) => {
  const chunk = String(Math.floor(position / 64)).padStart(3, '0');
  (chunks[Number(chunk)] ??= []).push(quote);
  return { id: quote.id.slice(-16), pageTitle: quote.pageTitle, chunk, eligible: !archaic.test(quote.text) && !exclusions.some(exclusion => quote.id === exclusion.id || normalize(quote.text) === normalize(exclusion.text)) };
});
// Keep full IDs in quote chunks; verify compact selection keys are collision-free.
assert(catalogue.quotes.every(quote => /^wikiquote-[a-f0-9]{64}$/.test(quote.id)), 'Unexpected quote ID format');
assert.equal(new Set(index.map(quote => quote.id)).size, index.length, 'Quote selection key collision');
const chunkRoot = 'content/daily-quote-chunks';
if (!check) await mkdir(chunkRoot, { recursive: true });
const chunkNames = chunks.map((_, position) => `${String(position).padStart(3, '0')}.json`);
const expected = new Set(chunkNames);
const extras = [];
for (const entry of await readdir(chunkRoot, { withFileTypes: true })) {
  assert(entry.isFile(), `Unexpected quote chunk file: ${entry.name}`);
  if (expected.has(entry.name)) continue;
  assert(!check && /^(?:\d{3}|[1-9]\d{3,})\.json$/.test(entry.name), `Unexpected quote chunk file: ${entry.name}`);
  extras.push(entry.name);
}
const outputs = chunks.map((quotes, position) => [`${chunkRoot}/${chunkNames[position]}`, JSON.stringify(quotes) + '\n']);
outputs.push(['content/daily-quote-index.json', JSON.stringify(index) + '\n']);
// Keep complete evidence offline and load display chunks on demand.
for (const [path, content] of [...outputs, ['content/daily-quotes-runtime.json', JSON.stringify(runtime, null, 2) + '\n'], ['public/daily-quotes/catalogue.json', full]]) {
  if (check) assert(await readFile(path, 'utf8') === content, `${path} is stale; run npm run quotes:runtime`);
  else { await writeFile(path + '.tmp', content); await rename(path + '.tmp', path); }
}
// Retire old chunks after the new index is in place.
for (const name of extras) await unlink(`${chunkRoot}/${name}`);
console.log(`Verified ${runtime.quotes.length} display records and complete unchanged quote/source/rights evidence`);
