import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import fs, { mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createTopicPacks, obsoleteTopicFiles, publishTopicPacks, replaceTeachingPacks, coverageKeys, excludeHeldAudio, excludeUnavailableAudio, inferSourceTopic, sha } from '../scripts/topic-packs.mjs';
import { runtimeResources } from '../scripts/runtime-resources.mjs';

test('rebuilding teaching packs preserves the complete public catalogue and the expansion suffix', () => {
  const original = readFileSync('content/source-packs.json', 'utf8');
  const teaching = JSON.parse(readFileSync('content/corpus/teaching-source-packs.json', 'utf8')).packs;
  const expansion = JSON.parse(readFileSync('content/corpus/topic-expansion-source-packs.json', 'utf8')).packs;
  const packs = replaceTeachingPacks(JSON.parse(original).packs, teaching, teaching, expansion);
  assert.equal(JSON.stringify({ version: 1, packs }, null, 2) + '\n', original);

  const base = { id: 'base' }, first = { id: 'first' }, next = { id: 'next' }, tail = { id: 'extra' };
  const current = [base, tail, first];
  assert.deepEqual(replaceTeachingPacks(current, [first], [next], [tail]), [base, next, tail]);
  assert.throws(() => replaceTeachingPacks(current, [first], [tail], [tail]), /DUPLICATE_TEACHING_PACK/);
  assert.throws(() => replaceTeachingPacks(current, [first], [next], [{ ...tail, bytes: 1 }]), /TEACHING_EXPANSION_MISMATCH/);
  assert.deepEqual(current, [base, tail, first]);
});

test('unusable public recordings are excluded without changing retained data or raw inputs',()=>{
 const clip=(id,qualityFlags=[])=>({id,qualityFlags,audio:{sha256:sha(id)}});
 const records=[{rootId:'gutenberg-book-1',sourceHash:sha('source'),clips:[clip('valid'),clip('flagged',['word disagreement']),clip('unsupported')]},{rootId:'gutenberg-book-2',sourceHash:sha('other'),clips:[clip('all-flagged',['boundary'])]}];
 const original=structuredClone(records),result=excludeUnavailableAudio(records,c=>c.id==='valid');
 assert.deepEqual(records,original);assert.equal(result.records.length,1);assert.deepEqual(result.records[0].clips,[records[0].clips[0]]);
 assert.deepEqual(result.excluded.map(x=>x.id),['flagged','unsupported','all-flagged']);assert(result.excluded.every(x=>x.audioSha256&&x.excerptSha256));
});
const titles = { science: { 'zh-Hans': '科学', 'zh-Hant': '科學', en: 'Science' } };
const make = (skill, rootId, values) => ({ skill, topic: 'science', record: { id: 'nasa-'+rootId, rootId:'nasa-article-'+rootId, sourceHash:sha(rootId), originalUrl:'https://www.nasa.gov/example/', ...(skill==='reading'?{passages:values}:{clips:values}) }, sources:[{id:'nasa-'+rootId,title:'Science',author:'NASA',license:'Public domain',attribution:'NASA',sourceUrl:'https://www.nasa.gov/example/'}],media:{} });
test('topic evidence ends on a complete character without changing the article', () => {
  const start = 'w'.repeat(239);
  for (const ending of ['🌱', 'e\u0301', '👩‍🌾']) {
    const originalText = start + ending + ' details';
    const record = { id: 'example', originalText };
    assert.equal(inferSourceTopic(record).evidence, start);
    assert.equal(record.originalText, originalText);
  }
});

test('the host locale cannot change topic IDs or archive bytes', t => {
  const entries = ['college-physics', 'chemistry'].map(name => make('reading', name, [{ id: sha(name), text: name }]));
  const compare = String.prototype.localeCompare;
  // Czech sorts the digraph ch after h. Exercise that ordering even on English hosts.
  const build = lang => {
    const mock = t.mock.method(String.prototype, 'localeCompare', function (other, locale = lang, options) {
      return compare.call(this, other, locale, options);
    });
    try { return createTopicPacks(entries, titles)[0]; }
    finally { mock.mock.restore(); }
  };
  const expected = build('en'), actual = build('cs');
  assert.equal(actual.entry.id, expected.entry.id);
  assert.deepEqual(actual.bytes, expected.bytes);
});

test('topic archive bytes match the original Shanghai build in every timezone', t => {
  const entry = make('reading', '1', [{ id: sha('time'), text: 'Exact source.' }]);
  const originalZone = process.env.TZ;
  t.after(() => {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  });
  for (const zone of ['Asia/Shanghai', 'UTC', 'America/New_York']) {
    process.env.TZ = zone;
    const [pack] = createTopicPacks([entry], titles);
    assert.equal(sha(pack.bytes), 'dd80e4cc498cc255cb4c8c4d53a5eb6b71d2956ed77912ac4d3a8b14a8276dbf', zone);
  }
});
test('retains exact companion notices and rejects conflicting, oversized or unsafe notice members', () => {
 const a=make('reading','1',[{id:sha('one'),text:'First source.'}]),b=make('reading','2',[{id:sha('two'),text:'Second source.'}]);
 const notice=Buffer.from('Recording credit, unchanged licence and precise holds.\n');
 a.notices={'scoped-NOTICE.md':notice};b.notices={'scoped-NOTICE.md':Buffer.from(notice)};
 const packed=createTopicPacks([a,b],titles)[0],files=unzipSync(packed.bytes);
 assert.deepEqual(Buffer.from(files['scoped-NOTICE.md']),notice);
 assert.deepEqual(coverageKeys(packed.inputs),coverageKeys([a,b]));
 b.notices={'scoped-NOTICE.md':Buffer.from('Different source terms')};assert.throws(()=>createTopicPacks([a,b],titles),/TOPIC_NOTICE_CONFLICT/);
 for(const notices of [{'../escape.txt':notice},{'sources.json':notice},{'large.txt':Buffer.alloc(64*1024+1)}]){
  a.notices=notices;assert.throws(()=>createTopicPacks([a],titles),/TOPIC_NOTICE/);
 }
});
test('keeps immutable quotation package notices independent of daily display documentation', () => {
 const notice=readFileSync('content/corpus/wikiquote-source-NOTICE.md');
 assert.equal(sha(notice),'efcc339291c6d2f0e9e486a0d94a467ace2a7ecac62ef7e1e19f16d69569ef78');
 assert.notEqual(sha(notice),sha(readFileSync('public/daily-quotes/README.md')));
 const entry=make('reading','1',[{id:sha('notice-only-fixture'),text:'Source notice packaging fixture.'}]);
 entry.record.id='wikiquote-1';entry.sources[0].id='wikiquote-1';
 const files=unzipSync(createTopicPacks([entry],titles)[0].bytes);
 assert.deepEqual(Buffer.from(files['wikiquote-README.md']),notice);
});
test('catalogue size and duration statistics equal complete ZIP members without changing their bytes', () => {
 const media=Buffer.from([0x49,0x44,0x33,1,2,3]),path='media/recorded.mp3';
 const clip={id:sha('duration'),text:'Recorded source',audioSourceId:'nasa-1',audio:{src:path,sha256:sha(media),duration:12.75}};
 const entry=make('listening','1',[clip]);entry.media[path]=media;
 const pack=createTopicPacks([entry],titles)[0],files=unzipSync(pack.bytes);
 assert.equal(pack.entry.expandedBytes,Object.values(files).reduce((total,data)=>total+data.length,0));
 assert.equal(pack.entry.mediaBytes,media.length);
 assert.equal(pack.entry.metadataBytes,pack.entry.expandedBytes-media.length);
 assert.equal(pack.entry.audioSeconds,12.75);assert.equal(pack.entry.bytes,pack.bytes.length);
 assert.equal(pack.entry.sha256,sha(pack.bytes));assert.deepEqual(Buffer.from(files[path]),media);
 const reading=createTopicPacks([make('reading','2',[{id:sha('text'),text:'Complete prose'}])],titles)[0];
 assert.equal(reading.entry.audioSeconds,0);assert.equal(reading.entry.mediaBytes,0);
});
test('topic repacking preserves every excerpt byte and deterministically splits one root at the 5MiB metadata boundary', () => {
 const values=Array.from({length:600},(_,index)=>({id:sha('passage-'+index),text:'Scientific report '+index+' '+ 'science '.repeat(1497),wordCount:1500}));
 const entries=[make('reading','1',values),make('reading','2',[values[0]])];
 const packs=createTopicPacks(entries,titles);
 assert(packs.length>1);
 assert.deepEqual(coverageKeys(entries),coverageKeys(packs.flatMap(pack=>pack.inputs)));
 assert.equal(new Set(packs.flatMap(pack=>pack.inputs).map(entry=>entry.record.rootId)).size,2);
 for(const pack of packs) {
  const files=unzipSync(pack.bytes),manifest=JSON.parse(new TextDecoder().decode(files['manifest.json']));
  assert(files['corpus.json'].length<=5*1024*1024);assert(pack.bytes.length<=25*1024*1024);
  assert.equal(pack.entry.topic,'science');assert(pack.entry.title.en.startsWith('Reading · Science · nasa-article-'));
  assert(!pack.entry.id.match(/-00\d$/));assert.deepEqual(pack.entry.sourceFamilies,['nasa']);
  for(const [name,info]of Object.entries(manifest.files)){assert.equal(info.bytes,files[name].length);assert.equal(info.sha256,sha(files[name]));}
 }
 assert.equal(new Set(packs.map(pack=>pack.entry.title.en)).size,packs.length);
 assert.deepEqual(createTopicPacks(entries,titles).map(pack=>pack.entry.sha256),packs.map(pack=>pack.entry.sha256));
});
test('keeps held audio flags and exact media hashes; rejects a changed recording', () => {
 const bytes=Buffer.from([0x49,0x44,0x33,1,2,3]),id=sha('clip');
 const clip={id,text:'recorded words',qualityFlags:['Codex/AI clip review hold'],audioSourceId:'recording-1',audio:{src:'media/'+id+'.mp3',sha256:sha(bytes)}};
 const entry=make('listening','1',[clip]);entry.sources.push({id:'recording-1',title:'Recording',author:'Author',license:'CC BY-SA 4.0',attribution:'Author'});entry.media[clip.audio.src]=bytes;
 const packs=createTopicPacks([entry],titles);assert.deepEqual(coverageKeys(packs[0].inputs),coverageKeys([entry]));
 const stored=JSON.parse(new TextDecoder().decode(unzipSync(packs[0].bytes)['spoken.json']));assert.deepEqual(stored.records[0].clips[0],clip);
 entry.media[clip.audio.src]=Buffer.from('changed');assert.throws(()=>createTopicPacks([entry],titles),/TOPIC_AUDIO_CHANGED/);
});
test('retains full companion terms for Gutenberg copies without rewriting source licences', () => {
 const entry=make('reading','1',[{id:sha('p'),text:'exact source'}]);entry.record.originalUrl='https://www.gutenberg.org/ebooks/1';entry.record.licence='Public domain in the USA; regional review pending';
 assert.throws(()=>createTopicPacks([entry],titles),/TOPIC_GUTENBERG_TERMS/);
 const terms='Retained complete licence fixture',pack=createTopicPacks([entry],titles,terms)[0],files=unzipSync(pack.bytes);
 assert.equal(new TextDecoder().decode(files['gutenberg-license.txt']),terms);assert.equal(pack.inputs[0].record.licence,entry.record.licence);
 entry.notices={'gutenberg-license.txt':Buffer.from('Exact collected edition companion terms')};
 const withCompanion=unzipSync(createTopicPacks([entry],titles,terms)[0].bytes);
 assert.equal(new TextDecoder().decode(withCompanion['gutenberg-license.txt']),'Exact collected edition companion terms');
 assert.equal(new TextDecoder().decode(withCompanion['gutenberg-terms.txt']),terms);
 assert.throws(()=>createTopicPacks([entry],titles,'x'.repeat(64*1024+1)),/TOPIC_GUTENBERG_TERMS/);
});

test('explicit held hashes and Codex holds are excluded individually while ordinary pending quality flags remain intact', () => {
 const keep={id:sha('keep'),text:'pending source',audio:{sha256:sha('allowed')},qualityFlags:['Automatic transcript pending']};
 const held={id:sha('held'),text:'held source',audio:{sha256:sha('held')},qualityFlags:[]};
 const noted={id:sha('noted'),text:'noted source',audio:{sha256:sha('noted')},qualityFlags:['Codex/AI clip review hold: exact mismatch']};
 const record={rootId:'root',sourceHash:sha('original'),clips:[keep,held,noted]};
 const result=excludeHeldAudio([record],new Set([held.audio.sha256]));
 assert.deepEqual(result.records[0].clips,[keep]);assert.deepEqual(result.excluded.map(clip=>clip.id),[held.id,noted.id]);
 assert.equal(record.clips.length,3);assert.equal(excludeHeldAudio([{...record,clips:[held]}],new Set([held.audio.sha256])).records.length,0);
});

test('subject labels follow the actual title and introduction rather than incidental full-article interests', () => {
  assert.equal(inferSourceTopic({id:'wikipedia-6',title:'I-35W Mississippi River bridge',originalText:'A steel truss bridge crossed the Mississippi River in Minneapolis.'}).topic,'technology');
  assert.equal(inferSourceTopic({id:'wikipedia-1',title:'Iapetus (moon)',originalText:'Iapetus is a natural satellite.\n\nIts orbit is unusual.\n\nHistory: a university later studied it.'}).topic,'science');
  assert.equal(inferSourceTopic({id:'wikipedia-2',title:'Storm Chasers (TV series)',originalText:'An American documentary television series follows weather researchers.'}).topic,'film');
  assert.equal(inferSourceTopic({id:'wikipedia-3',title:'Ayn Rand',originalText:'Ayn Rand was a Russian-American novelist and philosopher.\n\nShe is known for her fiction.\n\nHer university education appears in later sections.'}).topic,'literature');
  assert.equal(inferSourceTopic({id:'wikipedia-4',title:'Stretford',originalText:'Stretford is a town in England.\n\nIt is part of a metropolitan borough.\n\nSchools include a local grammar school.'}).topic,'society');
  assert.equal(inferSourceTopic({id:'wikipedia-5',title:'An untitled device',originalText:'A general device.'},'Spoken Wikipedia articles about technology|Audio versions from 2012').topic,'technology');
});

test('retirement preflights all base archives and preserves independently prepared supplements', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-base-packs-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'source-packs'));
  const bytes = Buffer.from('original pack');
  const pack = id => ({ id, path: '/source-packs/' + id + '.zip', bytes: bytes.length, sha256: sha(bytes) });
  const first = pack('reading-history-0123456789ab'), second = pack('listening-travel-123456789abc');
  const path = join(root, first.path);
  await writeFile(path, bytes);
  await assert.rejects(obsoleteTopicFiles(root, [first, second], [first]), /OBSOLETE_TOPIC_OWNERSHIP/);
  await writeFile(join(root, second.path), 'changed');
  await assert.rejects(obsoleteTopicFiles(root, [first, second], [first, second]), /OBSOLETE_TOPIC_INTEGRITY/);
  assert.deepEqual(await readFile(path), bytes);
  await rm(join(root, second.path));
  assert.deepEqual(await obsoleteTopicFiles(root, [first, second], [first, second]), [path]);
});

async function publication(t) {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-publish-packs-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const dir of ['public/source-packs', 'content/corpus', 'private/corpus']) await mkdir(join(root, dir), { recursive: true });
  const pack = (skill, text) => {
    const bytes = Buffer.from(text), digest = sha(bytes), id = skill + '-science-' + digest.slice(0, 12);
    return { bytes, entry: { id, skill, path: '/source-packs/' + id + '.zip', bytes: bytes.length, sha256: digest } };
  };
  const stale = pack('reading', 'old reading'), staleAudio = pack('listening', 'old listening');
  const same = pack('reading', 'unchanged'), supplement = pack('listening', 'independent'), added = pack('reading', 'new');
  const archive = ({ entry }) => join(root, 'public', entry.path);
  const oldPacks = [stale, staleAudio, same, supplement];
  const newPacks = [same, added, supplement].map(pack => pack.entry);
  const catalogue = join(root, 'content/source-packs.json');
  const journal = join(root, 'private/corpus/pending-topic-retirement.json');
  const retained = join(root, 'content/corpus/retained-listening-packs.json');
  for (const item of oldPacks) await writeFile(archive(item), item.bytes);
  await writeFile(catalogue, JSON.stringify({ version: 1, packs: oldPacks.map(pack => pack.entry) }, null, 2) + '\n');
  await writeFile(retained, JSON.stringify({ records: [] }, null, 2) + '\n');
  await writeFile(join(root, 'private/corpus/theme-pack-coverage.json'), JSON.stringify({ packs: [stale, staleAudio, same].map(pack => pack.entry) }));
  return { root, archive, catalogue, journal, retained, oldPacks, newPacks, stale, staleAudio, same, added, supplement,
    publish: (check = false) => publishTopicPacks(root, newPacks, [same, added], check) };
}

const packList = packs => JSON.stringify({ version: 1, packs }, null, 2) + '\n';

async function teachingPublication(t) {
  const f = await publication(t);
  const teaching = join(f.root, 'content/corpus/teaching-source-packs.json');
  const old = [f.stale.entry, f.staleAudio.entry];
  await writeFile(teaching, packList(old));
  await writeFile(join(f.root, 'content/corpus/topic-expansion-source-packs.json'), packList([f.supplement.entry]));
  await writeFile(join(f.root, 'private/corpus/theme-pack-coverage.json'), packList([f.same.entry]));
  const original = await readFile(f.catalogue, 'utf8');
  const history = join(f.root, 'private/corpus/teaching-pack-history', sha(original));
  const publish = (check = false, pack = f.added) => publishTopicPacks(f.root, [pack.entry], [pack], check, 'teaching');
  return { ...f, teaching, original, old, history, publish };
}

test('changing teaching IDs archives superseded bytes and keeps the public ZIP inventory complete', async t => {
  const f = await teachingPublication(t);
  await assert.rejects(f.publish(true));
  assert.equal(await readFile(f.catalogue, 'utf8'), f.original);
  await assert.rejects(stat(f.history), { code: 'ENOENT' });
  await f.publish();
  assert.equal(await readFile(f.catalogue, 'utf8'), packList(f.newPacks));
  assert.equal(await readFile(f.teaching, 'utf8'), packList([f.added.entry]));
  assert.equal(await readFile(join(f.history, 'source-packs.json'), 'utf8'), f.original);
  assert.equal(await readFile(join(f.history, 'teaching-source-packs.json'), 'utf8'), packList(f.old));
  for (const pack of [f.stale, f.staleAudio]) {
    assert.deepEqual(await readFile(join(f.history, pack.entry.id + '.zip')), pack.bytes);
    await assert.rejects(stat(f.archive(pack)), { code: 'ENOENT' });
  }
  assert.deepEqual(JSON.parse(await readFile(f.retained)).records, [{ id: f.staleAudio.entry.id, sha256: f.staleAudio.entry.sha256 }]);
  for (const pack of [f.same, f.added, f.supplement]) assert.deepEqual(await readFile(f.archive(pack)), pack.bytes);
  await f.publish(true);
  await publishTopicPacks(f.root, f.newPacks, [f.same], true);
});

test('the runtime catalogue accepts a first teaching install and an updated source without stale ZIPs', async t => {
  const root = await mkdtemp(join(tmpdir(), 'lingfern-teaching-catalogue-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const publicRoot = join(root, 'public'), catalogueRoot = join(root, 'content');
  await mkdir(join(catalogueRoot, 'corpus'), { recursive: true });
  for (const name of ['source-packs.json', 'resource-packs.json', 'corpus/topic-expansion-source-packs.json']) {
    await writeFile(join(catalogueRoot, name), packList([]));
  }
  await writeFile(join(catalogueRoot, 'offline-resources.json'), JSON.stringify({ version: 'v1', groups: [] }));
  await writeFile(join(catalogueRoot, 'corpus/retained-listening-packs.json'), JSON.stringify({ records: [] }, null, 2) + '\n');
  for (const text of ['Initial text.', 'Updated text.']) {
    const entry = make('reading', '1', [{ id: sha(text), text }]);
    entry.record.title = 'Synthetic source';
    const generated = createTopicPacks([entry], titles);
    const packs = generated.map(({ entry }) => ({ ...entry, minWords: null, minSeconds: null }));
    await publishTopicPacks(root, packs, generated, false, 'teaching');
    const { catalogue } = await runtimeResources({ publicRoot, catalogueRoot });
    assert.deepEqual(catalogue.sources.packs.map(row => row.id), [packs[0].id]);
    await publishTopicPacks(root, packs, generated, true, 'teaching');
    await runtimeResources({ publicRoot, catalogueRoot, check: true });
  }
});

test('a teaching switch refuses missing or altered evidence and unrelated ZIPs before changing the catalogue', async t => {
  for (const [name, error] of [
    ['missing', /TEACHING_HISTORY_MISSING/], ['stale', /OBSOLETE_TOPIC_INTEGRITY/],
    ['unlisted', /UNLISTED_SOURCE_ASSET/], ['foreign', /TEACHING_SOURCE_MISMATCH/],
    ['link', /UNSAFE_TOPIC_FILE/], ['directory', /UNSAFE_TOPIC_DIRECTORY/],
  ]) await t.test(name, async t => {
    const f = await teachingPublication(t);
    const file = f.archive(f.stale);
    if (name === 'missing') await rm(file);
    if (name === 'stale') await writeFile(file, 'changed');
    if (name === 'unlisted') await writeFile(join(f.root, 'public/source-packs/unlisted.zip'), 'draft');
    if (name === 'foreign') await writeFile(f.teaching, packList([{ ...f.stale.entry, bytes: 1 }, f.staleAudio.entry]));
    if (name === 'link') {
      await mkdir(f.history, { recursive: true });
      await fs.symlink(file, join(f.history, f.stale.entry.id + '.zip'));
    }
    if (name === 'directory') {
      await mkdir(join(f.history, '..'), { recursive: true });
      await fs.symlink(join(f.root, 'public/source-packs'), f.history, 'dir');
    }
    const before = await readFile(f.teaching);
    await assert.rejects(f.publish(), error);
    assert.equal(await readFile(f.catalogue, 'utf8'), f.original);
    assert.deepEqual(await readFile(f.teaching), before);
    assert.deepEqual(await readFile(f.archive(f.staleAudio)), f.staleAudio.bytes);
    await assert.rejects(stat(f.archive(f.added)), { code: 'ENOENT' });
    await assert.rejects(stat(join(f.root, 'public/source-packs/source-packs.json')), { code: 'ENOENT' });
  });
});

test('teaching updates resume the original switch after either manifest or a retirement is interrupted', async t => {
  for (const phase of ['catalogue', 'teaching', 'cleanup']) await t.test(phase, async t => {
    const f = await teachingPublication(t);
    const operation = phase === 'cleanup' ? 'unlink' : 'rename';
    const original = fs[operation];
    const failure = t.mock.method(fs, operation, async (...args) => {
      if (args.at(-1) === (phase === 'cleanup' ? f.archive(f.staleAudio) : f[phase])) throw Error('interrupted');
      return original(...args);
    });
    await assert.rejects(f.publish(), /interrupted/);
    failure.mock.restore();
    assert.ok((await stat(f.journal)).isFile());
    await assert.rejects(f.publish(true), /PENDING_TOPIC_RETIREMENT/);
    await assert.rejects(f.publish(false, f.stale), /TOPIC_RETIREMENT_CHANGED/);
    await assert.rejects(publishTopicPacks(f.root, f.newPacks, [f.same]), /PENDING_TOPIC_RETIREMENT/);
    await f.publish();
    await f.publish(true);
    await assert.rejects(stat(f.journal), { code: 'ENOENT' });
    assert.equal(await readFile(f.catalogue, 'utf8'), packList(f.newPacks));
    for (const pack of [f.stale, f.staleAudio]) assert.deepEqual(await readFile(join(f.history, pack.entry.id + '.zip')), pack.bytes);
  });
});

test('unlisted ZIPs block the catalogue switch before any archive is retired', async t => {
  const f = await publication(t), before = await readFile(f.catalogue);
  const folder = join(f.root, 'public/source-packs/staging');
  await mkdir(folder);
  await writeFile(join(folder, 'draft.ZIP'), 'draft');
  await assert.rejects(f.publish(), /UNLISTED_SOURCE_ASSET/);
  assert.deepEqual(await readFile(f.catalogue), before);
  for (const pack of f.oldPacks) assert.deepEqual(await readFile(f.archive(pack)), pack.bytes);
});

test('cleanup preserves changes made during the catalogue switch', async t => {
  for (const [target, error] of [
    ['archive', /OBSOLETE_TOPIC_INTEGRITY/],
    ['catalogue', /SOURCE_CATALOGUE_CHANGED/],
    ['journal', /TOPIC_RETIREMENT_CHANGED/],
    ['teaching', /TEACHING_SOURCE_CHANGED/],
    ['retained', /RETAINED_SITE_PACK_CHANGED/],
    ['history', /OBSOLETE_TOPIC_INTEGRITY/],
    ['manifest', /TEACHING_HISTORY_CHANGED/],
  ]) await t.test(target, async t => {
    const f = ['archive', 'catalogue', 'journal'].includes(target) ? await publication(t) : await teachingPublication(t);
    const paths = { ...f, archive: f.archive(f.stale) };
    if (f.history) {
      paths.manifest = join(f.history, 'source-packs.json');
      paths.history = join(f.history, f.stale.entry.id + '.zip');
    }
    const file = paths[target];
    const rename = fs.rename;
    t.mock.method(fs, 'rename', async (from, to) => {
      await rename(from, to);
      if (to === f.catalogue) await writeFile(file, 'independent edit');
    });
    await assert.rejects(f.publish(), error);
    assert.equal(await readFile(file, 'utf8'), 'independent edit');
    if (target !== 'archive') assert.deepEqual(await readFile(f.archive(f.stale)), f.stale.bytes);
    assert.deepEqual(await readFile(f.archive(f.staleAudio)), f.staleAudio.bytes);
    assert.ok((await stat(f.journal)).isFile());
  });
});

test('failed catalogue replacement preserves all published archives and retries without rewriting matching bytes', async t => {
  const f = await publication(t), before = await readFile(f.catalogue);
  for (const pack of [f.same, f.supplement]) await utimes(f.archive(pack), 1, 1);
  const rename = fs.rename;
  const failure = t.mock.method(fs, 'rename', async (from, to) => {
    if (to === f.catalogue) throw Error('catalogue write failed');
    return rename(from, to);
  });
  await assert.rejects(f.publish(), /catalogue write failed/);
  assert.deepEqual(await readFile(f.catalogue), before);
  for (const pack of f.oldPacks) assert.deepEqual(await readFile(f.archive(pack)), pack.bytes);
  failure.mock.restore();
  await f.publish();
  assert.deepEqual(JSON.parse(await readFile(f.catalogue)).packs, f.newPacks);
  assert.deepEqual(JSON.parse(await readFile(f.retained)).records, [{ id: f.staleAudio.entry.id, sha256: f.staleAudio.entry.sha256 }]);
  for (const pack of [f.stale, f.staleAudio]) await assert.rejects(stat(f.archive(pack)), { code: 'ENOENT' });
  for (const pack of [f.same, f.supplement]) assert.equal((await stat(f.archive(pack))).mtimeMs, 1000);
  await f.publish(true);
});

test('cleanup resumes from the ownership receipt after the catalogue switches', async t => {
  const f = await publication(t);
  const unlink = fs.unlink;
  const failure = t.mock.method(fs, 'unlink', async path => {
    if (path === f.archive(f.staleAudio)) throw Error('cleanup interrupted');
    return unlink(path);
  });
  await assert.rejects(f.publish(), /cleanup interrupted/);
  assert.deepEqual(JSON.parse(await readFile(f.catalogue)).packs, f.newPacks);
  await assert.rejects(stat(f.archive(f.stale)), { code: 'ENOENT' });
  assert.deepEqual(await readFile(f.archive(f.staleAudio)), f.staleAudio.bytes);
  failure.mock.restore();
  await assert.rejects(f.publish(true), /PENDING_TOPIC_RETIREMENT/);
  await writeFile(f.archive(f.staleAudio), 'changed file');
  await assert.rejects(f.publish(), /OBSOLETE_TOPIC_INTEGRITY/);
  await writeFile(f.archive(f.staleAudio), f.staleAudio.bytes);
  await f.publish();
  await assert.rejects(stat(f.journal), { code: 'ENOENT' });
  await assert.rejects(stat(f.archive(f.staleAudio)), { code: 'ENOENT' });
  for (const pack of [f.same, f.added, f.supplement]) assert.deepEqual(await readFile(f.archive(pack)), pack.bytes);
  await f.publish(true);
});

test('refuses a reused published path even if its old file is missing', async t => {
  const f = await publication(t), before = await readFile(f.catalogue);
  const changed = { ...f.same, entry: { ...f.same.entry, sha256: sha('different') } };
  await rm(f.archive(f.same));
  await assert.rejects(publishTopicPacks(f.root, [changed.entry], [changed]), /PUBLISHED_TOPIC_CHANGED/);
  assert.deepEqual(await readFile(f.catalogue), before);
  await assert.rejects(stat(f.archive(f.same)), { code: 'ENOENT' });
});
