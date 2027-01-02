import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFile, readFile, mkdir, mkdtemp, readdir, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { beginnerOffsets, paragraphOffsets, sha } from '../scripts/open-reading-corpus.mjs';
import { recoveredWordSegments } from '../scripts/recovered-listening.mjs';
import { writeAtomic } from '../scripts/atomic-file.mjs';

test('the Colab candidate helper loads without local publishing scripts', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'lingfern-colab-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const helper = join(dir, 'spoken-listening-clips.mjs');
  await copyFile('scripts/spoken-listening-clips.mjs', helper);
  const { listeningRuns } = await import(pathToFileURL(helper).href);
  assert.equal(typeof listeningRuns, 'function');
});

test('concurrent writers preserve independent drafts and respect create-only targets', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'lingfern-atomic-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'one # 资料.json');
  const url = pathToFileURL(path);
  await writeFile(path + '.tmp', 'draft');
  const results = await Promise.allSettled([writeAtomic(url, 'first', true), writeAtomic(path, 'second', true)]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.find(result => result.status === 'rejected').reason.code, 'EEXIST');
  assert.equal(await readFile(path, 'utf8'), results[0].status === 'fulfilled' ? 'first' : 'second');
  await writeAtomic(url, Buffer.from('complete'));
  assert.equal(await readFile(path, 'utf8'), 'complete');
  assert.equal(await readFile(path + '.tmp', 'utf8'), 'draft');
  assert.equal((await readdir(dir)).length, 2);
});

test('changed source review fails its hard pin before opening raw sources', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lingfern-pg-review-'));
  try {
    await mkdir(join(directory, 'content/corpus'), { recursive: true });
    const bytes = await readFile('content/corpus/gutenberg-expansion-source-review.json');
    await writeFile(join(directory, 'content/corpus/gutenberg-expansion-source-review.json'), Buffer.concat([bytes, Buffer.from(' ')]));
    const moduleUrl = new URL('../scripts/gutenberg-expansion.mjs', import.meta.url).href;
    const code = `const {prepareGutenbergExpansion}=await import(${JSON.stringify(moduleUrl)});try{await prepareGutenbergExpansion({version:1,records:[],failures:[]});process.exit(1)}catch(e){if(e.message!=='GUTENBERG_EXPANSION_REVIEW')throw e}`;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: directory, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('word alignment keeps source typography and actual per-word bounds, rejects incomplete raw text and words',()=>{
 const text='“We went home!”\r\nThen we slept.';
 const raw={language:'en',text:'We went home. Then we slept.',segments:[{text:'We went home.',words:[{word:'We',start:.1,end:.4},{word:'went',start:.4,end:.8},{word:'home',start:.8,end:1.1}]},{text:'Then we slept.',words:[{word:'Then',start:1.3,end:1.6},{word:'we',start:1.6,end:1.8},{word:'slept',start:1.8,end:2.2}]}]};
 const segments=recoveredWordSegments(text,raw,2.5);assert.equal(segments.length,6);assert.equal(segments.map(row=>row.text).join(''),text);assert.equal(segments[3].audioStart,1.3);
 for(const mutate of [r=>r.text+=' again',r=>r.segments[1].words.pop(),r=>r.segments[1].words[0].start=.5,r=>r.segments[1].words[2].end=3,r=>r.segments[0].words[0].start=NaN,r=>r.segments[0].words[0].word='We again',r=>r.language='fr',r=>r.segments[0].text='We got home.']) {const value=structuredClone(raw);mutate(value);assert.throws(()=>recoveredWordSegments(text,value,2.5));}
});

test('a changed expansion source review cannot reach raw sources or publication', async () => {
 const { mkdtemp, mkdir, writeFile, readFile, rm } = await import('node:fs/promises');
 const { tmpdir } = await import('node:os');
 const { join } = await import('node:path');
 const { spawnSync } = await import('node:child_process');
 const directory = await mkdtemp(join(tmpdir(), 'lingfern-expansion-negative-'));
 try {
  await mkdir(join(directory, 'content/corpus'), { recursive: true });
  await mkdir(join(directory, 'public/corpus'), { recursive: true });
  await writeFile(join(directory, 'content/corpus/reading-expansion-source-review.json'), JSON.stringify({ version: 1, reviewer: 'Codex/AI', sources: [] }));
  await writeFile(join(directory, 'public/corpus/additional.json'), 'unchanged');
  const script = `import {prepareReadingExpansion} from ${JSON.stringify(new URL('../scripts/reading-expansion.mjs', import.meta.url).href)};await prepareReadingExpansion({},{});`;
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', script], { cwd: directory, encoding: 'utf8' });
  assert.notEqual(child.status, 0); assert.match(child.stderr, /READING_EXPANSION_REVIEW/);
  assert.equal(await readFile(join(directory, 'public/corpus/additional.json'), 'utf8'), 'unchanged');
 } finally { await rm(directory, { recursive: true, force: true }); }
});

test('converts codepoint offsets without splitting or joining complete paragraphs', () => {
 const text = 'This scientific paragraph has several sentences. '.repeat(22).trim();
 const first = 'An astral symbol 😀 precedes this paragraph.';
 const canonical = first + '\n\n' + text;
 const start = Array.from(first + '\n\n').length;
 const row = { start, end:start+Array.from(text).length, paragraphIndex:1,text,textSha256:sha(text),wordCount:text.split(/\s+/).length };
 assert.deepEqual(paragraphOffsets(canonical,row),{sourceStart:first.length+2,sourceEnd:canonical.length});
 for(const bad of [{start:start+1},{end:row.end-1},{paragraphIndex:0},{paragraphIndex:'1'},{textSha256:sha('wrong')},{wordCount:119}]) {
  assert.throws(()=>paragraphOffsets(canonical,{...row,...bad}),/OPEN_READING_PARAGRAPH/);
 }
 const joined=first+'\n\n'+text;
 assert.throws(()=>paragraphOffsets(canonical,{...row,start:0,end:Array.from(canonical).length,text:joined,textSha256:sha(joined),wordCount:joined.split(/\s+/).length}));
});

test('beginner excerpts use integer offsets at complete paragraph boundaries', () => {
 const prefix = 'Title 😀\n\n', text = 'Read this.\n\nRead that 😀.', canonical = prefix + text + '\n\nAnother sentence.';
 const source = { paragraphIndex: 1, sourceStart: prefix.length, sourceEnd: prefix.length + text.length,
  codePointStart: Array.from(prefix).length, codePointEnd: Array.from(prefix + text).length, textSha256: sha(text) };
 const excerpt = changes => beginnerOffsets(canonical, { startingPoints: ['A1'], wordCount: 5, sourceProvenance: { ...source, ...changes } });
 assert.equal(excerpt({}), text);
 for (const sourceEnd of [source.sourceEnd + .5, String(source.sourceEnd), source.sourceEnd - 1]) {
  assert.throws(() => excerpt({ sourceEnd }), /OPEN_READING_BEGINNER_SCOPE/);
 }
});

test('changed beginner source-review bytes cannot reach source loading or publication', async () => {
 const { mkdtemp,mkdir,writeFile,readFile,rm }=await import('node:fs/promises');
 const { tmpdir }=await import('node:os');
 const { join }=await import('node:path');
 const { spawnSync }=await import('node:child_process');
 const directory=await mkdtemp(join(tmpdir(),'lingfern-beginner-review-negative-'));
 try {
  await mkdir(join(directory,'content/corpus'),{recursive:true});
  await mkdir(join(directory,'public/corpus'),{recursive:true});
  await writeFile(join(directory,'public/corpus/open-reading.json'),'unchanged');
  const original=JSON.parse(await readFile('content/corpus/open-reading-beginner-source-review.json','utf8'));
  const script=`import {prepareOpenReadingBeginner} from ${JSON.stringify(new URL('../scripts/open-reading-corpus.mjs', import.meta.url).href)};await prepareOpenReadingBeginner({});`;
  for(const field of ['manifestSha256','reviewer','sourceHash','scopes']) {
   const bad=structuredClone(original);bad[field]=field==='scopes'?[]:'altered';
   await writeFile(join(directory,'content/corpus/open-reading-beginner-source-review.json'),JSON.stringify(bad));
   const child=spawnSync(process.execPath,['--input-type=module','--eval',script],{cwd:directory,encoding:'utf8'});
   assert.notEqual(child.status,0);assert.match(child.stderr,/OPEN_READING_BEGINNER_REVIEW/);
   assert.equal(await readFile(join(directory,'public/corpus/open-reading.json'),'utf8'),'unchanged');
  }
 }finally{await rm(directory,{recursive:true,force:true});}
});

test('tampered preparation and approval cannot write public files', async () => {
 const { mkdtemp, mkdir, writeFile, readFile, copyFile, rm } = await import('node:fs/promises');
 const { tmpdir } = await import('node:os');
 const { join } = await import('node:path');
 const { spawnSync } = await import('node:child_process');
 const directory=await mkdtemp(join(tmpdir(),'lingfern-open-reading-#%2F-'));
 try {
  for (const script of ['open-reading-corpus.mjs', 'reading-source.mjs', 'bccampus-reading-corpus.mjs']) {
   await copyFile(new URL('../scripts/' + script, import.meta.url), join(directory, script));
  }
  await mkdir(join(directory,'content/corpus'),{recursive:true});
  await mkdir(join(directory,'public/corpus'),{recursive:true});
  await writeFile(join(directory,'public/corpus/open-reading.json'),'existing exact corpus');
  for(const mutation of ['changed-prepared-and-manifest','unknown-book','modern-commit','changed-license','wrong-boundary','dirty-source-id']) {
   await writeFile(join(directory,'content/corpus/open-reading-source-manifest.json'),JSON.stringify({version:1,sourceReview:'Codex/AI',unjoinedParagraphs:true,mutation}));
   const child=spawnSync(process.execPath,['open-reading-corpus.mjs'],{cwd:directory,encoding:'utf8'});
   assert.notEqual(child.status,0);assert.match(child.stderr,/OPEN_READING_UNFROZEN/);
   assert.equal(await readFile(join(directory,'public/corpus/open-reading.json'),'utf8'),'existing exact corpus');
  }
 } finally { await rm(directory,{recursive:true,force:true}); }
});

test('source bytes and rewritten manifest remain bound to the frozen manifest digest', async () => {
 const { readFrozenSources } = await import('../scripts/open-reading-corpus.mjs');
 const { mkdtemp, writeFile, rm } = await import('node:fs/promises');
 const { tmpdir } = await import('node:os');
 const { join } = await import('node:path');
 const base=await mkdtemp(join(tmpdir(),'lingfern-reading-source-hash-'));
 try {
  const original=Buffer.from('[]'), manifest=JSON.stringify({'prepared.json':{bytes:original.length,sha256:sha(original)}});
  await writeFile(join(base,'prepared.json'),original);await writeFile(join(base,'manifest.json'),manifest);
  expectMap(await readFrozenSources(base,sha(manifest)),original);
  const altered=Buffer.from('[{"foreign":"source"}]');await writeFile(join(base,'prepared.json'),altered);
  await assert.rejects(readFrozenSources(base,sha(manifest)),/OPEN_READING_SOURCE_HASH/);
  await writeFile(join(base,'manifest.json'),JSON.stringify({'prepared.json':{bytes:altered.length,sha256:sha(altered)}}));
  await assert.rejects(readFrozenSources(base,sha(manifest)),/OPEN_READING_SOURCE_MANIFEST/);
 } finally { await rm(base,{recursive:true,force:true}); }
 function expectMap(map,bytes) { assert.deepEqual(map.get('prepared.json'),bytes); }
});

test('source checks refuse optimized Python before processing data', t => {
  for (const script of ['listening-colab-check.py', 'wikiquote-colab-run.py']) {
    const result = spawnSync('python3', ['-I', '-B', '-O', join('scripts', script), '--self-test'], { encoding: 'utf8' });
    if (result.error?.code === 'ENOENT') return t.skip('Python unavailable');
    assert.equal(result.status, 1, script);
    assert.match(result.stderr, /requires? Python assertions/, script);
    assert.equal(result.stdout, '');
  }
});

test('Wikiquote replay verifies the frozen ZIP before touching an expanded reading corpus', async t => {
  const { zipSync } = await import('fflate');
  const root = await mkdtemp(join(tmpdir(), 'lingfern-quote-replay-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const scripts = join(root, 'scripts'), output = join(root, 'private/wikiquote/colab');
  await mkdir(scripts);
  await mkdir(join(root, 'content/corpus'), { recursive: true });
  const corpus = join(root, 'content/corpus/gutenberg.json');
  const current = JSON.stringify({ records: Array(38).fill({}) });
  await writeFile(corpus, current);
  const builder = 'wikiquote-colab-bundle.py', runner = 'wikiquote-colab-run.py';
  await writeFile(join(scripts, builder), await readFile(join('scripts', builder)));
  const files = Array.from({ length: 83 }, (_, i) => ({ path: i + '.txt', bytes: 1, sha256: sha('x') }));
  const manifest = Buffer.from(JSON.stringify({ version: 1, files }));
  const zip = zipSync({ 'manifest.json': manifest, ...Object.fromEntries(files.map(f => [f.path, Buffer.from('x')])) });
  const driver = (await readFile(join('scripts', runner), 'utf8'))
    .replace(/^BUNDLE_SHA256 = .+$/m, `BUNDLE_SHA256 = '${sha(zip)}'`)
    .replace(/^MANIFEST_SHA256 = .+$/m, `MANIFEST_SHA256 = '${sha(manifest)}'`);
  await writeFile(join(scripts, runner), driver);
  const run = (...args) => spawnSync('python3', ['-I', '-B', join(scripts, builder), ...args], { cwd: root, encoding: 'utf8' });
  const missing = run();
  if (missing.error?.code === 'ENOENT') return t.skip('Python unavailable');
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /--inputs.*35-book/);
  await assert.rejects(readdir(output), { code: 'ENOENT' });
  await mkdir(output, { recursive: true });
  const path = join(output, 'public-corpus-bundle.zip');
  await writeFile(path, zip);
  const verified = run();
  assert.equal(verified.status, 0, verified.stderr);
  assert.equal(JSON.parse(verified.stdout).sha256, sha(zip));
  assert.deepEqual(await readFile(join(output, 'public-corpus-bundle-manifest.json')), manifest);
  await writeFile(path, 'changed');
  assert.match(run().stderr, /bundle-sha256-mismatch/);
  assert.equal(await readFile(path, 'utf8'), 'changed');
  assert.equal(await readFile(corpus, 'utf8'), current);
});

test('compact quote keys reject collisions and invalid IDs before writing outputs', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lingfern-quote-keys-'));
  try {
    await mkdir(join(directory, 'content'), { recursive: true });
    for (const name of ['daily-quote-exclusions.json', 'quote-language-rules.json']) {
      await writeFile(join(directory, 'content', name), await readFile('content/' + name));
    }
    const original = JSON.parse(await readFile('content/daily-quotes.json', 'utf8'));
    for (const mode of ['collision', 'invalid']) {
      const changed = structuredClone(original);
      changed.quotes[1].id = mode === 'collision'
        ? 'wikiquote-' + 'f'.repeat(48) + original.quotes[0].id.slice(-16)
        : 'invalid-quote-id';
      await writeFile(join(directory, 'content/daily-quotes.json'), JSON.stringify(changed));
      const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/daily-quote-runtime.mjs', import.meta.url))], { cwd: directory, encoding: 'utf8' });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, mode === 'collision' ? /Quote selection key collision/ : /Unexpected quote ID format/);
      await assert.rejects(readFile(join(directory, 'content/daily-quote-index.json')), { code: 'ENOENT' });
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('regenerating a smaller quote catalogue removes only obsolete numbered chunks', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-shrinking-quotes-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const content = join(root, 'content');
  await mkdir(content);
  await mkdir(join(root, 'public/daily-quotes'), { recursive: true });
  for (const name of ['daily-quote-exclusions.json', 'quote-language-rules.json']) {
    await writeFile(join(content, name), await readFile(join('content', name)));
  }
  const catalogue = JSON.parse(await readFile('content/daily-quotes.json', 'utf8'));
  const setCount = count => writeFile(join(content, 'daily-quotes.json'), JSON.stringify({ ...catalogue, quotes: catalogue.quotes.slice(0, count) }));
  const script = fileURLToPath(new URL('../scripts/daily-quote-runtime.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' });
  const chunkRoot = join(content, 'daily-quote-chunks');
  await setCount(65);
  assert.equal(run().status, 0);
  assert.deepEqual((await readdir(chunkRoot)).sort(), ['000.json', '001.json']);
  await setCount(2);
  const oldChunk = await readFile(join(chunkRoot, '001.json'));
  assert.notEqual(run('--check').status, 0);
  assert.deepEqual(await readFile(join(chunkRoot, '001.json')), oldChunk);
  assert.equal(run().status, 0);
  assert.deepEqual(await readdir(chunkRoot), ['000.json']);
  assert.equal(run('--check').status, 0);

  // A valid orphan can remain after an interrupted cleanup.
  await writeFile(join(chunkRoot, '001.json'), oldChunk);
  assert.match(run('--check').stderr, /Unexpected quote chunk file: 001.json/);
  assert.deepEqual(await readFile(join(chunkRoot, '001.json')), oldChunk);
  assert.equal(run().status, 0);
  assert.equal(run('--check').status, 0);

  const previousIndex = await readFile(join(content, 'daily-quote-index.json'));
  const output = join(chunkRoot, '000.json');
  const current = await readFile(output);
  const pending = join(content, 'daily-quote-index.json.tmp');
  await writeFile(pending, 'Independent draft');
  assert.equal(run().status, 0);
  assert.equal(await readFile(pending, 'utf8'), 'Independent draft');
  await setCount(65);
  for (const [name, contents] of [['notes.json', 'Unrelated file'], ['099.json', '[]'], ['999.json', '[{"id":"draft"}]']]) {
    const unrelated = join(chunkRoot, name);
    await writeFile(unrelated, contents);
    assert(run().stderr.includes('Unexpected quote chunk file: ' + name));
    assert.equal(await readFile(unrelated, 'utf8'), contents);
    assert.deepEqual(await readFile(output), current);
    assert.deepEqual(await readFile(join(content, 'daily-quote-index.json')), previousIndex);
    assert.deepEqual((await readdir(chunkRoot)).sort(), ['000.json', name]);
    await rm(unrelated);
  }
});

test('base packaging requires the expansion manifest before touching existing outputs', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-missing-supplement-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'content/corpus'), { recursive: true });
  await writeFile(join(root, 'content/corpus/teaching-source-packs.json'), JSON.stringify({ version: 1, packs: [] }));
  const existing = join(root, 'content/source-packs.json');
  await writeFile(existing, 'previous catalogue');
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/source-packs.mjs', import.meta.url))], { cwd: root, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ENOENT.*topic-expansion-source-packs/);
  assert.equal(await readFile(existing, 'utf8'), 'previous catalogue');
});

test('dictionary generation checks both licences before writes and accepts the bundled copies', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-dictionary-licences-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const name of ['LICENSE.md', 'WNDB_License.txt']) {
    await writeFile(join(root, name), await readFile(join('public/dictionary/oewn-2025', name)));
  }
  const script = fileURLToPath(new URL('../scripts/build-dictionary.py', import.meta.url));
  const code = `
import runpy, sys
from pathlib import Path
main = runpy.run_path(sys.argv[1])['main']
main.__globals__.update(OUTPUT=Path.cwd(), read_source=lambda _: ({}, {}))
main('fixture.zip', 'LICENSE.md', sys.argv[2])
`;
  const build = name => spawnSync('python3', ['-I', '-B', '-c', code, script, name], { cwd: root, encoding: 'utf8' });
  const bucket = join(root, 'a.json');
  await writeFile(bucket, 'unchanged');
  const failed = build('a.json');
  if (failed.error?.code === 'ENOENT') return t.skip('Python unavailable');
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /Licence checksum mismatch/);
  assert.equal(await readFile(bucket, 'utf8'), 'unchanged');
  await assert.rejects(readFile(join(root, 'manifest.json')), { code: 'ENOENT' });
  const built = build('WNDB_License.txt');
  assert.equal(built.status, 0, built.stderr);
  assert.deepEqual(JSON.parse(await readFile(bucket, 'utf8')), {});
});

test('teaching checks use verified reading families in runtime order', async () => {
  const { teachingReadingBanks } = await import('../scripts/teaching-coverage.mjs');
  const { cataloguePath, readingFamilies } = await import('../src/shared/resourceCatalogue.ts');
  const data = new Map();
  const group = (id, names) => {
    const files = names.map(name => {
      const path = '/corpus/' + name + '.json';
      const bytes = Buffer.from(JSON.stringify({ records: [{ rootId: name }] }));
      data.set('public' + path, bytes);
      return { path, bytes: bytes.length, sha256: sha(bytes) };
    });
    return { id, version: 'fixture', files, bytes: files.reduce((sum, file) => sum + file.bytes, 0) };
  };
  const groups = [
    group('corpus-open-reading', ['open-reading']),
    group('corpus', ['gutenberg-10', 'gutenberg-2', ...readingFamilies.filter(name => name !== 'open-reading').reverse()]),
  ];
  const packs = { version: 1, packs: [] };
  data.set('public' + cataloguePath, JSON.stringify({ version: 1, offline: { version: 'fixture', groups }, sources: packs, downloads: packs }));
  const load = () => teachingReadingBanks({ parse: value => value }, path => data.get(path));
  const { families, bundledHashes } = await load();
  assert.deepEqual([...families.keys()], readingFamilies);
  assert.deepEqual(families.get('gutenberg').records.map(record => record.rootId), ['gutenberg', 'gutenberg-2', 'gutenberg-10']);
  assert.equal(bundledHashes.length, readingFamilies.length + 2);
  const path = 'public/corpus/topic-expansion-bulk.json';
  assert.deepEqual(bundledHashes.find(row => row.path === path), { path, sha256: sha(data.get(path)) });
  data.get(path)[0] ^= 1;
  await assert.rejects(load(), /Reading source changed/);
});
