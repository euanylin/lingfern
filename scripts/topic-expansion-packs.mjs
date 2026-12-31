import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, isAbsolute, relative } from 'node:path';
import { createServer, normalizePath } from 'vite';
import { unzipSync } from 'fflate';
import { corpusShards } from './corpus-shards.mjs';
import { portableRecording } from './portable-recording.mjs';
import { createTopicPacks, sha } from './topic-packs.mjs';
import { readingGenerationAvailable } from './reading-availability.mjs';

const args = process.argv.slice(2);
const [readingDirectory, readingReviewDirectory, listeningDirectory, creditDirectory] = args.filter(argument => !argument.startsWith('--'));
const check = args.includes('--check');
const bulkReading = args.includes('--bulk-reading');
const append = args.find(argument => argument.startsWith('--append-after='));
const listeningReviewOption = args.find(argument => argument.startsWith('--listening-review='));
const previousShards = append ? Number(append.slice('--append-after='.length)) : 0;
assert(args.every(argument => !argument.startsWith('--') || ['--check', '--bulk-reading', append, listeningReviewOption].includes(argument)), 'Unknown packager option');
assert(!append || Number.isSafeInteger(previousShards) && previousShards > 0, 'Provide the existing reading shard count');
assert(!listeningReviewOption || listeningDirectory, 'Provide the verified listening export');
assert(readingDirectory, 'Provide the verified reading export directory');
assert(readingReviewDirectory, 'Provide the verified editorial follow-up export directory');
const serialise = value => JSON.stringify(value, null, 2) + '\n';
const json = async path => JSON.parse(await readFile(path, 'utf8'));
const corpusManifest = 'content/source-packs.json';
const supplementManifest = 'content/corpus/topic-expansion-source-packs.json';
const registryPath = 'content/corpus/topic-expansion-sources.json';
const shortListeningPath = 'content/corpus/topic-expansion-short-listening.json';
const base = await json(corpusManifest);
const existingSupplement = await json(supplementManifest).catch(error => {
  if (error.code === 'ENOENT') return { version: 1, packs: [] };
  throw error;
});
const shardPath = index => `public/corpus/topic-expansion${index ? '-' + (index + 1) : ''}.json`;
const bulkShardPath = index => `public/corpus/topic-expansion-bulk${index ? '-' + (index + 1) : ''}.json`;
for (let index = 0; index < previousShards; index++) await readFile(shardPath(index));
const titles = Object.fromEntries(base.packs.map(pack => [pack.topic, Object.fromEntries(
  Object.entries(pack.title).map(([locale, title]) => [locale, title.split(' · ')[1]]))]));
const termsUrl = 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use';
const storedLicence = await readFile('public/daily-quotes/CC-BY-SA-4.0.txt');
assert.equal(sha(storedLicence), '28a9529c7d0bb4dc51f4bf5c116a3d16ef247a052f7591466768ddf563fd1cf5');

async function verifiedInput(directory, phase) {
  const root = resolve(directory);
  const owned = relative(resolve('private/corpus'), root);
  assert(owned && !owned.startsWith('..') && !isAbsolute(owned), 'Use the private verified corpus export');
  if (phase === 'reading-reviewed' || phase === 'listening-credits') {
    const receipt = await json(root + '/direct-verification.json');
    assert.equal(receipt.phase, phase);
    return {
      receipt,
      read: async name => {
        assert(/^[a-z-]+\.json$/.test(name) && Object.hasOwn(receipt.files, name));
        const data = await readFile(root + '/' + name);
        assert.equal(sha(data), receipt.files[name], name);
        return data;
      },
    };
  }
  const receipt = await json(root + '/local-verification.json');
  const manifestBytes = await readFile(root + '/manifest.json');
  const manifest = JSON.parse(manifestBytes);
  assert.equal(receipt.manifestSha256, sha(manifestBytes));
  assert.equal(receipt.archiveSha256, manifest.archive.sha256);
  assert.equal(receipt.membersVerified, manifest.members.length);
  assert.equal(receipt.phase, phase);
  assert.equal(manifest.phase, phase);
  assert.match(receipt.device, /A100/);
  const entries = new Map(manifest.members.map(row => [row.path, row]));
  assert.equal(entries.size, manifest.members.length);
  return {
    receipt,
    read: async name => {
      const member = entries.get(name);
      assert(member && /^(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name)
        && !name.split('/').some(part => part === '..' || part === '.'));
      const data = await readFile(root + '/members/' + name);
      assert.equal(data.length, member.bytes, name);
      assert.equal(sha(data), member.sha256, name);
      return data;
    },
  };
}

const reading = await verifiedInput(readingDirectory, 'reading-complete');
const readingReport = JSON.parse(await reading.read('reading-final-progress.json'));
const readingJson = await reading.read('reading-cloud-approved.json');
assert.equal(readingReport.status, 'completed');
assert.equal(readingReport.selectedSha256, sha(readingJson));
const sourceRows = JSON.parse(await reading.read('reading-sources.json'));
const sourceByKey = new Map(sourceRows.map(row => [row.sourceKey, row]));
const parents = new Map();
const reviewed = await verifiedInput(readingReviewDirectory, 'reading-reviewed');
const revisedReading = await reviewed.read('reading-reviewed-selection.json');
const reviewReport = JSON.parse(await reviewed.read('reading-reviewed-progress.json'));
const initialReading = JSON.parse(readingJson);
assert.equal(reviewReport.status, 'completed');
assert.equal(reviewReport.baseSha256, sha(readingJson));
assert.equal(reviewReport.selectedSha256, sha(revisedReading));
assert.equal(readingReport.eligibleContent, initialReading.length);
const initialIds = new Set(initialReading.map(row => row.textSha256));
const admittedReading = JSON.parse(revisedReading);
assert.equal(admittedReading.length, reviewReport.eligibleContent);
assert(admittedReading.every(row => initialIds.has(row.textSha256)));
const textIds = new Set();

function readingSource(row, capturedAt) {
  const family = row.family;
  assert(family === 'wikipedia' || family === 'wikivoyage');
  assert.equal(row.rootId, `${family}-article-${row.pageId}`);
  const page = new URL(row.originalUrl);
  assert.equal(page.origin, `https://en.${family}.org`);
  assert.equal(page.search, '?oldid=' + row.revision);
  assert(page.pathname.startsWith('/wiki/') && !page.hash);
  const name = family === 'wikipedia' ? 'English Wikipedia contributors' : 'English Wikivoyage contributors';
  return { id: family + '-' + row.pageId, rootId: row.rootId, title: row.title, authors: [name],
    originalUrl: page.href, downloadUrl: page.href, acquiredAt: capturedAt, language: 'en',
    licence: 'CC BY-SA 4.0', licenceUrl: termsUrl, attribution: `${row.title} · ${name} · ${page.href} · ${row.history}. Contiguous source prose with reference markers removed.`,
    sourceHash: row.rawSha256, reviewStatus: 'draft', editorialReview: 'pending',
    permissionReview: 'Fixed revision and publisher terms verified. Admitted source-authored prose retains CC BY-SA 4.0.',
    processing: 'Complete native paragraphs from the fixed revision. Colab A100 semantic review and near-duplicate checks. Source offsets and holds retained with the acquisition evidence.' };
}

const capturedAt = new Date(JSON.parse(await reading.read('device-and-endpoints.json')).checkedAt * 1000).toISOString();
const prepared = [];
for (const window of admittedReading) {
  const row = sourceByKey.get(window.sourceKey);
  assert(row && titles[window.topic] && row.rootId === window.rootId && row.rawSha256 === window.sourceSha256);
  assert(window.rights.decision === 'licensed-original-prose-only' && window.rights.terms === termsUrl);
  assert(window.review.id === window.textSha256 && window.review.topic === window.topic && window.review.decision === 'candidate-topic-and-context-pass');
  assert.equal(row.canonicalSha256, window.parentSha256);
  if (!parents.has(window.parentSha256)) {
    const original = await reading.read('canonical/' + window.parentSha256 + '.txt');
    assert.equal(sha(original), window.parentSha256);
    parents.set(window.parentSha256, original.toString('utf8'));
  }
  assert.equal(parents.get(window.parentSha256).slice(window.start, window.end), window.text);
  assert.equal(sha(window.text), window.textSha256);
  assert(!textIds.has(window.textSha256), window.textSha256);
  textIds.add(window.textSha256);
  prepared.push({ topic: window.topic, record: readingSource(row, capturedAt),
    passage: { id: window.textSha256, text: window.text, wordCount: window.words } });
}

const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
let valid;
try {
  const { corpusMaterial } = await server.ssrLoadModule('/src/core/corpus.ts');
  valid = prepared.filter(row => readingGenerationAvailable(row.record, row.passage, corpusMaterial));
} finally { await server.close(); }
assert(valid.length, 'No cloud passage supports the current teaching generator');

const byRoot = new Map();
const byTopic = new Map();
for (const { topic, record, passage } of valid) {
  const root = byRoot.get(record.rootId) ?? { ...record, passages: [] };
  root.passages.push(passage);
  byRoot.set(record.rootId, root);
  const key = topic + '/' + record.rootId;
  const scoped = byTopic.get(key) ?? { skill: 'reading', topic, record: { ...record, passages: [] },
    sources: [{ id: record.id, title: record.title, author: record.authors.join(', '), license: record.licence,
      attribution: record.attribution, sourceUrl: record.originalUrl }], media: {},
    notices: { 'wikimedia-reading-CC-BY-SA-4.0.txt': storedLicence } };
  scoped.record.passages.push(passage);
  byTopic.set(key, scoped);
}
const records = [...byRoot.values()].sort((a, b) => a.rootId.localeCompare(b.rootId, 'en'));
let bundledRecords = records;
if (bulkReading) {
  const offline = await json('content/offline-resources.json');
  const priorFiles = offline.groups.find(group => group.id === 'corpus-open-reading')?.files ?? [];
  const priorBytes = priorFiles.filter(file => /^\/corpus\/open-reading(?:-\d+)?\.json$/.test(file.path)).reduce((total, file) => total + file.bytes, 0);
  // Leave space for the ZIP manifest inside the existing 40 MiB expanded limit.
  const budget = 39 * 1024 * 1024 - priorBytes;
  assert(budget > 0, 'The existing reading resource exceeds the expanded package limit');
  const size = record => Buffer.byteLength(JSON.stringify(record));
  if (records.reduce((total, record) => total + size(record) + 1, 0) + 15_000 > budget) {
    const topics = new Map();
    for (const row of valid) {
      if (!topics.has(row.topic)) topics.set(row.topic, []);
      topics.get(row.topic).push(row);
    }
    const eligible = [...topics.values()];
    const selected = new Map();
    let bytesLeft = budget - 15_000;
    for (let index = 0; eligible.some(rows => index < rows.length); index++) for (const rows of eligible) {
      const row = rows[index];
      if (!row) continue;
      const previous = selected.get(row.record.rootId);
      const bytes = size(row.passage) + 1 + (previous ? 0 : size({ ...row.record, passages: [] }) + 1);
      if (bytes > bytesLeft) continue;
      const record = previous ?? { ...row.record, passages: [] };
      record.passages.push(row.passage);
      selected.set(record.rootId, record);
      bytesLeft -= bytes;
    }
    bundledRecords = [...selected.values()].sort((a, b) => a.rootId.localeCompare(b.rootId, 'en'));
  }
  assert(bundledRecords.length > 0 && corpusShards({ version: 1, records: bundledRecords, failures: [] })
    .reduce((total, shard) => total + Buffer.byteLength(shard), 0) <= budget);
}
const bundledReading = bundledRecords.reduce((total, record) => total + record.passages.length, 0);
const registered = records.filter(record => record.id.startsWith('wikivoyage-')).map(({ id, rootId, originalUrl, sourceHash, passages }) =>
  ({ id, rootId, originalUrl, sourceHash, passages: passages.map(passage => passage.id).sort() }));
const registryEntries = new Map(append ? (await json(registryPath)).records.map(row => [row.id, row]) : []);
for (const row of registered) {
  const previous = registryEntries.get(row.id);
  if (previous) assert.deepEqual(previous, row);
  else registryEntries.set(row.id, row);
}
const registry = serialise({ version: 1, records: [...registryEntries.values()] });
const registryModule = normalizePath(resolve(registryPath));
const shortListeningModule = normalizePath(resolve(shortListeningPath));
const shortListening = new Map((await json(shortListeningPath)).records.map(row => [row.id, row]));

const input = [...byTopic.values()];
let netListening = 0;
if (listeningDirectory) {
  const review = await json('content/corpus/topic-expansion-listening-review.json');
  const topicByWindow = new Map(review.records.map(row => [row.id, row]));
  const listening = await verifiedInput(listeningDirectory, 'listening-complete');
  const listeningProof = JSON.parse(await listening.read('listening-final-progress.json'));
  const verifiedWindows = await listening.read('listening-cloud-approved.json');
  assert.equal(listeningProof.status, 'completed');
  assert.equal(listeningProof.selectedSha256, sha(verifiedWindows));
  const windows = new Map(JSON.parse(verifiedWindows).map(row => [row.window, row]));
  let decisions = new Map();
  if (creditDirectory) {
    const credits = await verifiedInput(creditDirectory, 'listening-credits');
    const revised = await credits.read('listening-credit-approved.json');
    const proof = JSON.parse(await credits.read('listening-credit-progress.json'));
    assert.equal(proof.status, 'completed');
    assert.equal(proof.selectedSha256, sha(revised));
    for (const row of JSON.parse(revised)) {
      if (windows.has(row.window)) continue;
      assert(row.rights.namedSignoff && row.rights.voiceNames.length);
      windows.set(row.window, row);
    }
  }
  if (listeningReviewOption) {
    const path = resolve(listeningReviewOption.slice('--listening-review='.length));
    const owned = relative(resolve('private/corpus'), path);
    assert(owned && !owned.startsWith('..') && !isAbsolute(owned), 'Use a private corpus review ledger');
    const ledger = await json(path);
    assert(typeof ledger.reviewer === 'string' && ledger.reviewer.trim());
    assert.equal(ledger.cloudSelectionSha256, sha(verifiedWindows));
    decisions = new Map(ledger.records.map(row => [row.id, row]));
    assert.equal(decisions.size, windows.size);
    assert.equal(decisions.size, ledger.records.length);
    for (const row of windows.values()) {
      const decision = decisions.get(row.window);
      assert(decision && decision.rootId === row.rootId && decision.textSha256 === row.textSha256
        && decision.sourceSha256 === row.source.page.sha256 && decision.sourceUrl === row.source.url);
      assert(['retained', 'held'].includes(decision.decision) && decision.evidence);
      if (decision.decision === 'held') windows.delete(row.window);
    }
  }
  const listeningEntries = new Map();
  for (const row of windows.values()) {
    const source = row.source;
    const decision = decisions.get(row.window);
    const topicReview = topicByWindow.get(row.window);
    if (topicReview) assert.equal(topicReview.rootId + ':' + topicReview.textSha256, source.rootId + ':' + row.textSha256);
    const topic = decision?.topic ?? topicReview?.topic ?? row.topic;
    assert(source.family === 'voa' && titles[topic] && !row.qualityFlags.length && row.rights.decision === 'publisher-owned-text-and-recording');
    assert.match(source.rootId, /^voa-article-\d+$/);
    const officialPage = /^https:\/\/learningenglish\.voanews\.com\/a\/(?:[a-z0-9-]+\/)?(\d+)\.html$/;
    const matchesArticle = url => officialPage.exec(url)?.[1] === source.rootId.slice('voa-article-'.length);
    const sourceUrl = [source.url, source.page.final].find(matchesArticle);
    assert(sourceUrl, 'No verified canonical source URL for ' + source.rootId);
    const transcript = (await listening.read(source.transcriptPath)).toString('utf8');
    assert.equal(sha(transcript), row.sourceTranscriptSha256);
    assert.equal(transcript.slice(row.startUTF16, row.endUTF16), row.text);
    assert.equal(sha(row.text), row.textSha256);
    assert(!textIds.has(row.textSha256), row.textSha256);
    textIds.add(row.textSha256);
    const owner = 'VOA Learning English';
    const credit = row.rights.voiceNames.join(', ');
    const licence = 'Public domain, original VOA Learning English material with attribution';
    const id = source.rootId.replace('voa-article-', 'voa-');
    const attribution = `${source.title} · ${owner} (${sourceUrl}).`;
    const entryKey = topic + '/' + source.rootId;
    const entry = listeningEntries.get(entryKey) ?? { skill: 'listening', topic, media: {},
      record: { id, rootId: source.rootId, title: source.title, authors: [owner], originalUrl: sourceUrl, downloadUrl: sourceUrl,
        acquiredAt: new Date(source.page.acquiredAt).toISOString(), language: 'en', licence, licenceUrl: 'https://learningenglish.voanews.com/p/6861.html',
        attribution, sourceHash: source.page.sha256, reviewStatus: 'draft', editorialReview: 'pending',
        permissionReview: 'Original VOA-owned story and programme voices linked to the exact recording. Third-party contributions held.',
        processing: 'Continuous recording windows bound to the original transcript and independently checked on an A100.',
        clips: [] },
      sources: [{ id, title: source.title, author: owner, license: licence, attribution, sourceUrl }] };
    const original = await listening.read(row.path);
    assert.equal(sha(original), row.sha256);
    const media = portableRecording(original, row.sha256);
    const mediaName = 'media/' + row.window + '.mp3';
    const audioSourceId = 'voa-audio-' + row.window;
    const audioCredits = `${credit} · ${owner} · ${source.audio.url}`;
    entry.sources.push({ id: audioSourceId, title: source.title, author: credit, license: licence, attribution: audioCredits, sourceUrl: source.audio.url });
    entry.media[mediaName] = media;
    const clip = { id: row.window, text: row.text, wordCount: row.wordCount, reviewStatus: 'pending', qualityFlags: [],
      audioSourceId, audio: { src: mediaName, sha256: sha(media), duration: row.encodedSeconds, author: credit, sourceUrl: source.audio.url, license: licence, synthetic: false },
      credit: { attribution: `${attribution} Recording: ${audioCredits}`, license: licence, sourceUrl },
      segments: row.segments,
      processing: 'Exact continuous original sample span. Full decode and independent ASR recheck matched the selected official transcript.' };
    entry.record.clips.push(clip);
    if (clip.wordCount < 30) {
      assert(listeningReviewOption && clip.wordCount >= 18, 'Short listening requires the exact local review ledger');
      const { sha256, duration, author, sourceUrl: audioUrl, license } = clip.audio;
      const admission = { id: clip.id, rootId: source.rootId, sourceHash: source.page.sha256, sourceUrl,
        text: clip.text, audio: { sha256, duration, author, sourceUrl: audioUrl, license,
          ...(media !== original && { previousSha256: row.sha256 }) }, segments: clip.segments };
      const former = shortListening.get(clip.id);
      if (former) assert.deepEqual(former, admission);
      else shortListening.set(clip.id, admission);
    }
    listeningEntries.set(entryKey, entry);
    netListening++;
  }
  input.push(...listeningEntries.values());
}

const shortListeningRegistry = serialise({ version: 1, records: [...shortListening.values()] });
const validators = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true },
  plugins: [{ name: 'staged-corpus-source-registry', enforce: 'pre', load: id => id === registryModule ? registry : id === shortListeningModule ? shortListeningRegistry : null }],
  server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
try {
  const { corpusSchema, corpusLesson } = await validators.ssrLoadModule('/src/core/corpus.ts');
  const { spokenCorpusLesson } = await validators.ssrLoadModule('/src/core/spokenCorpus.ts');
  const { inspectCommunityPack } = await validators.ssrLoadModule('/src/data/communityPack.ts');
  const { gutenbergTerms } = await validators.ssrLoadModule('/src/shared/sourceLicence.ts');
  async function listeningPartner(entry) {
    const wanted = new Set(entry.record.clips.map(clip => 'corpus-' + clip.id));
    const neighbours = base.packs.filter(pack => pack.skill === 'listening' && pack.topic === entry.topic
      && !existingSupplement.packs.some(existing => existing.id === pack.id) && pack.minSeconds !== null);
    for (const pack of neighbours) {
      const archive = await readFile('public' + pack.path);
      assert.equal(sha(archive), pack.sha256);
      const members = unzipSync(archive);
      const records = JSON.parse(Buffer.from(members['spoken.json'])).records;
      const sources = JSON.parse(Buffer.from(members['sources.json']));
      for (const source of records) {
        if (source.rootId === entry.record.rootId) continue;
        for (const clip of source.clips) {
          if (clip.qualityFlags?.length || clip.wordCount > 180 || clip.audio.duration > 91) continue;
          const peer = { skill: 'listening', topic: entry.topic, record: { ...source, clips: [clip] },
            sources, media: { [clip.audio.src]: members[clip.audio.src] } };
          const [paired] = createTopicPacks([entry, peer], titles, gutenbergTerms);
          const { spoken } = await inspectCommunityPack(paired.bytes);
          for (let seed = 0; seed < 18; seed++) {
            const choice = spokenCorpusLesson(spoken, new Set(), seed, 91, 'B2');
            if (choice?.materials.some(material => wanted.has(material.id))) return peer;
          }
        }
      }
    }
  }
  const listening = input.filter(entry => entry.skill === 'listening');
  const paired = new Set();
  for (const entry of listening) {
    if (listening.some(other => other.topic === entry.topic && other.record.rootId !== entry.record.rootId)) continue;
    const partner = await listeningPartner(entry);
    if (partner) {
      paired.add(partner.record.clips[0].id);
      input.push(partner);
    }
  }
  const catalogue = new Map(append ? existingSupplement.packs.map(row => [row.id, row]) : []);
  const output = [];
  const setOutput = (path, data) => output.push({ path, data: Buffer.from(data) });
  for (const [index, shard] of corpusShards({ version: 1, records: bundledRecords, failures: [] }).entries()) {
    corpusSchema.parse(JSON.parse(shard));
    setOutput(bulkReading ? bulkShardPath(index) : shardPath(previousShards + index), shard);
  }
  for (const pack of createTopicPacks(input, titles, gutenbergTerms)) {
    const inspected = await inspectCommunityPack(pack.bytes);
    assert.equal(inspected.hash, pack.entry.sha256);
    assert.equal(inspected.lessons.length, 0);
    const readingPack = pack.entry.skill === 'reading';
    const bounds = readingPack ? [120, 160, 220, 300, 500, 700] : [8, 12, 20, 25, 35, 60, 75, 91];
    const min = bounds.find(bound => readingPack ? corpusLesson(inspected.corpus, new Set(), 0, bound, 'B2')
      : spokenCorpusLesson(inspected.spoken, new Set(), 0, bound, 'B2')) ?? null;
    const entry = { ...pack.entry, minWords: readingPack ? min : null, minSeconds: readingPack ? null : min };
    const previous = catalogue.get(entry.id);
    if (previous) assert.deepEqual(previous, entry);
    else catalogue.set(entry.id, entry);
    setOutput('public' + pack.entry.path, pack.bytes);
  }
  const oldIds = new Set(existingSupplement.packs.map(row => row.id));
  assert([...oldIds].every(id => catalogue.has(id)), 'The existing supplemental assets must remain available');
  const older = base.packs.filter(row => !oldIds.has(row.id));
  assert(!older.some(row => catalogue.has(row.id)));
  const pending = [];
  for (const item of output) {
    const old = await readFile(item.path).catch(error => { if (error.code === 'ENOENT') return undefined; throw error; });
    if (check || old) assert(old?.equals(item.data), 'Source asset differs at ' + item.path);
    else pending.push(item);
  }
  const supplemental = [...catalogue.values()];
  const manifest = serialise({ version: 1, packs: supplemental });
  const merged = serialise({ version: 1, packs: [...older, ...supplemental] });
  if (check) {
    assert.equal(await readFile(registryPath, 'utf8'), registry);
    assert.equal(await readFile(shortListeningPath, 'utf8'), shortListeningRegistry);
    assert.equal(await readFile(supplementManifest, 'utf8'), manifest);
    assert.equal(await readFile(corpusManifest, 'utf8'), merged);
  } else {
    for (const item of pending) await writeFile(item.path, item.data, { flag: 'wx' });
    await writeFile(registryPath, registry);
    await writeFile(shortListeningPath, shortListeningRegistry);
    await writeFile(supplementManifest, manifest);
    await writeFile(corpusManifest, merged);
  }
  console.log(JSON.stringify({ localReading: valid.length, bundledReading, unsupportedReading: prepared.length - valid.length, readingRoots: records.length,
    readingByTopic: Object.fromEntries(Object.keys(titles).map(topic => [topic, valid.filter(row => row.topic === topic).length]).filter(([, count]) => count)),
    localListening: netListening, boundShortListening: shortListening.size, reusedListeningPartners: paired.size,
    readingArchives: supplemental.filter(row => row.skill === 'reading').length, listeningArchives: supplemental.filter(row => row.skill === 'listening').length,
    olderArchives: older.length }));
} finally { await validators.close(); }
