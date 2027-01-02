import { createHash } from 'node:crypto';
import fs, { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { zipPackage } from './package-zip.mjs';
import { writeAtomic } from './atomic-file.mjs';
import { graphemePrefix } from '../src/shared/graphemes.ts';
export const sha = value => createHash('sha256').update(value).digest('hex');
const metadataLimit = 5 * 1024 * 1024, assetLimit = 20 * 1024 * 1024;
const json = value => Buffer.from(JSON.stringify(value));
const stableRecord = (entry, excerpts) => ({ ...entry.record, [entry.skill === 'reading' ? 'passages' : 'clips']: excerpts });
const excerpts = entry => entry.record[entry.skill === 'reading' ? 'passages' : 'clips'];
export function coverageKeys(entries) {
  return entries.flatMap(entry => excerpts(entry).map(excerpt => `${entry.skill}\0${entry.record.rootId}\0${entry.record.sourceHash}\0${excerpt.id}\0${sha(JSON.stringify(excerpt))}`)).sort();
}
const topicId = /^(reading|listening)-[a-z-]+-[a-f0-9]{12}$/;
const optionalStat = path => fs.lstat(path).catch(error => { if (error.code !== 'ENOENT') throw error; });
async function optionalFile(path) {
  const info = await optionalStat(path);
  if (!info) return;
  if (!info.isFile()) throw Error('UNSAFE_TOPIC_FILE: ' + path);
  return readFile(path);
}

async function topicDirectory(root, ...parts) {
  let path = root;
  for (const dir of parts) {
    path = join(path, dir);
    const info = await optionalStat(path);
    if (info && !info.isDirectory()) throw Error('UNSAFE_TOPIC_DIRECTORY: ' + path);
  }
  return path;
}

export { writeAtomic };

async function verifiedObsoleteTopic(path, entry) {
  const bytes = await optionalFile(path);
  if (bytes && (bytes.length !== entry.bytes || sha(bytes) !== entry.sha256)) throw Error('OBSOLETE_TOPIC_INTEGRITY: ' + entry.id);
  return bytes;
}

// Only retire archives recorded by the same packager.
export async function obsoleteTopicFiles(publicRoot, obsolete, previousPacks) {
  const owned = new Map(previousPacks.map(pack => [pack.id, pack]));
  const files = [];
  for (const entry of obsolete) {
    const previous = owned.get(entry.id);
    if (!previous || previous.path !== entry.path || previous.sha256 !== entry.sha256
        || !topicId.test(entry.id) || entry.path !== '/source-packs/' + entry.id + '.zip') {
      throw Error('OBSOLETE_TOPIC_OWNERSHIP: ' + entry.id);
    }
    const path = join(publicRoot, entry.path.slice(1));
    if (await verifiedObsoleteTopic(path, entry)) files.push(path);
  }
  return files;
}

// Keep the same base, teaching and expansion order as source-packs.mjs.
export function replaceTeachingPacks(current, previous, teaching, expansion) {
  const old = new Set(previous.map(pack => pack.id));
  if (old.size !== previous.length || JSON.stringify(current.filter(pack => old.has(pack.id))) !== JSON.stringify(previous)) {
    throw Error('TEACHING_SOURCE_MISMATCH');
  }
  const tail = new Set(expansion.map(pack => pack.id));
  const retained = current.filter(pack => tail.has(pack.id));
  if (retained.some(pack => old.has(pack.id)) || JSON.stringify(retained) !== JSON.stringify(expansion)) {
    throw Error('TEACHING_EXPANSION_MISMATCH');
  }
  const base = current.filter(pack => !old.has(pack.id) && !tail.has(pack.id));
  const merged = [...base, ...teaching, ...retained];
  if (new Set(merged.map(pack => pack.id)).size !== merged.length) throw Error('DUPLICATE_TEACHING_PACK');
  return merged;
}

const catalogueText = packs => JSON.stringify({ version: 1, packs }, null, 2) + '\n';
const teachingText = async path => (await optionalFile(path))?.toString('utf8') ?? null;

// A retry can see either side of each manifest switch. Rebuild the exact plan from the archived inputs.
async function teachingUpdate(root, previous, packs, pending) {
  const path = join(root, 'content/corpus/teaching-source-packs.json');
  const active = await teachingText(path);
  const digest = pending ? pending.before : sha(previous);
  if (!/^[a-f0-9]{64}$/.test(digest)) throw Error('TOPIC_RETIREMENT_CHANGED');
  const history = await topicDirectory(root, 'private', 'corpus', 'teaching-pack-history', digest);
  const source = pending ? await teachingText(join(history, 'source-packs.json')) : previous;
  if (source === null) throw Error('TEACHING_HISTORY_MISSING');
  const prior = pending ? await teachingText(join(history, 'teaching-source-packs.json')) : active;
  const parse = text => {
    const value = JSON.parse(text);
    if (value.version !== 1 || !Array.isArray(value.packs)) throw Error('TEACHING_SOURCE_MISMATCH');
    return value.packs;
  };
  const expansion = parse(await readFile(join(root, 'content/corpus/topic-expansion-source-packs.json'), 'utf8'));
  const original = parse(source), owned = prior === null ? [] : parse(prior);
  const merged = replaceTeachingPacks(original, owned, packs, expansion);
  const target = catalogueText(packs), manifest = catalogueText(merged);
  const plan = { scope: 'teaching', before: sha(source), prior: prior === null ? null : sha(prior), after: sha(manifest), target: sha(target) };
  if (pending && JSON.stringify(pending) !== JSON.stringify(plan)) throw Error('TOPIC_RETIREMENT_CHANGED');
  if (![source, manifest].includes(previous) || ![prior, target].includes(active)) throw Error('TEACHING_SOURCE_CHANGED');
  const receipt = source !== manifest || prior !== target ? json(plan) : undefined;
  return { path, active, target, history, source, prior, original, owned, merged, receipt };
}

async function archiveTeachingPacks(update, publicRoot, retired) {
  const { history, source, prior } = update;
  await fs.mkdir(history, { recursive: true });
  const keep = async (name, bytes) => {
    const path = join(history, name);
    const saved = await optionalFile(path);
    if (!saved) await writeAtomic(path, bytes, true);
    else if (!saved.equals(typeof bytes === 'string' ? Buffer.from(bytes) : bytes)) throw Error('TEACHING_HISTORY_CHANGED: ' + name);
  };
  await keep('source-packs.json', source);
  if (prior !== null) await keep('teaching-source-packs.json', prior);
  for (const entry of retired) {
    const file = entry.id + '.zip';
    const bytes = await verifiedObsoleteTopic(join(publicRoot, entry.path), entry);
    if (bytes) await keep(file, bytes);
    if (!await verifiedObsoleteTopic(join(history, file), entry)) throw Error('TEACHING_HISTORY_MISSING: ' + entry.id);
  }
}

export async function publishTopicPacks(root, packs, generated, check = false, scope = 'base') {
  const publicRoot = join(root, 'public');
  const cataloguePath = join(root, 'content/source-packs.json');
  const retainedPath = join(root, 'content/corpus/retained-listening-packs.json');
  const pendingPath = join(root, 'private/corpus/pending-topic-retirement.json');
  const previous = await readFile(cataloguePath, 'utf8');
  const pending = await optionalFile(pendingPath);
  if (check && pending) throw Error('PENDING_TOPIC_RETIREMENT');
  const journal = pending && JSON.parse(pending);
  if (pending && (scope === 'teaching' ? journal?.scope !== 'teaching' : !Array.isArray(journal))) throw Error('PENDING_TOPIC_RETIREMENT');
  const update = scope === 'teaching' ? await teachingUpdate(root, previous, packs, journal) : undefined;
  if (update) packs = update.merged;
  const sourceRoot = await topicDirectory(root, 'public', 'source-packs');
  if (update && !check) await fs.mkdir(sourceRoot, { recursive: true });
  const current = new Map(packs.map(entry => [entry.path, entry]));
  const obsolete = new Map();
  for (const entry of update?.original ?? [...(journal ?? []), ...JSON.parse(previous).packs]) {
    const existing = current.get(entry.path) ?? obsolete.get(entry.path);
    if (existing && (existing.sha256 !== entry.sha256 || existing.bytes !== entry.bytes)) throw Error('PUBLISHED_TOPIC_CHANGED: ' + entry.path);
    if (!existing && topicId.test(entry.id)) obsolete.set(entry.path, entry);
  }
  const retired = [...obsolete.values()];
  const obsoleteFiles = retired.length && !check
    ? await obsoleteTopicFiles(publicRoot, retired, update?.owned ?? JSON.parse(await readFile(join(root, 'private/corpus/theme-pack-coverage.json'), 'utf8')).packs)
    : [];
  const expected = new Set([...packs.map(entry => join(publicRoot, entry.path)), ...obsoleteFiles]);
  for (const name of await fs.readdir(sourceRoot, { recursive: true })) {
    if (/\.zip$/i.test(name) && !expected.has(join(sourceRoot, name))) throw Error('UNLISTED_SOURCE_ASSET: ' + name);
  }

  const retainedText = await readFile(retainedPath, 'utf8');
  const retained = JSON.parse(retainedText);
  for (const entry of retired.filter(entry => entry.skill === 'listening')) {
    const known = retained.records.find(record => record.id === entry.id);
    if (known && known.sha256 !== entry.sha256) throw Error('RETAINED_SITE_PACK_CHANGED');
    if (!known) retained.records.push({ id: entry.id, sha256: entry.sha256 });
  }
  const retainedBytes = JSON.stringify(retained, null, 2) + '\n';
  const manifest = catalogueText(packs);
  if (update?.receipt && !check) await archiveTeachingPacks(update, publicRoot, retired);
  for (const { entry, bytes } of generated) {
    const file = join(publicRoot, entry.path);
    const existing = await optionalFile(file);
    if (existing?.equals(bytes)) continue;
    if (existing || check) throw Error('SOURCE_ASSET: ' + entry.id);
    await writeAtomic(file, bytes, true);
  }
  if (check) {
    if (update && update.active !== update.target) throw Error('TEACHING_SOURCE_MISMATCH');
    if (retainedText !== retainedBytes) throw Error('RETAINED_SITE_PACKS');
    if (previous !== manifest) throw Error('SOURCE_CATALOGUE');
    return packs;
  }
  if (retainedText !== retainedBytes) {
    if (await readFile(retainedPath, 'utf8') !== retainedText) throw Error('RETAINED_SITE_PACK_CHANGED');
    await writeAtomic(retainedPath, retainedBytes);
  }
  // Keep retirement evidence through the catalogue switch and every unlink.
  const receipt = update ? update.receipt : retired.length ? json(retired) : pending;
  if (pending && !(await readFile(pendingPath)).equals(pending)) throw Error('TOPIC_RETIREMENT_CHANGED');
  if (receipt && !pending?.equals(receipt)) await writeAtomic(pendingPath, receipt, !pending);
  if (previous !== manifest) {
    if (await readFile(cataloguePath, 'utf8') !== previous) throw Error('SOURCE_CATALOGUE_CHANGED');
    await writeAtomic(cataloguePath, manifest);
  }
  if (receipt) {
    const verifySwitch = async (expected = update?.target) => {
      if (await readFile(cataloguePath, 'utf8') !== manifest) throw Error('SOURCE_CATALOGUE_CHANGED');
      if (await readFile(retainedPath, 'utf8') !== retainedBytes) throw Error('RETAINED_SITE_PACK_CHANGED');
      if (!(await readFile(pendingPath)).equals(receipt)) throw Error('TOPIC_RETIREMENT_CHANGED');
      if (update && await teachingText(update.path) !== expected) throw Error('TEACHING_SOURCE_CHANGED');
      if (update && (await teachingText(join(update.history, 'source-packs.json')) !== update.source
          || await teachingText(join(update.history, 'teaching-source-packs.json')) !== update.prior)) throw Error('TEACHING_HISTORY_CHANGED');
    };
    if (update && update.active !== update.target) {
      await verifySwitch(update.active);
      await writeAtomic(update.path, update.target, update.active === null);
    }
    const retiring = new Map(retired.map(entry => [join(publicRoot, entry.path), entry]));
    for (const file of obsoleteFiles) {
      await verifySwitch();
      const entry = retiring.get(file);
      if (update && !await verifiedObsoleteTopic(join(update.history, entry.id + '.zip'), entry)) throw Error('TEACHING_HISTORY_MISSING: ' + entry.id);
      if (await verifiedObsoleteTopic(file, entry)) await fs.unlink(file);
    }
    await verifySwitch();
    await fs.unlink(pendingPath);
  }
  return packs;
}

function filesFor(entries, terms) {
  const skill = entries[0].skill, ids = new Set(entries.flatMap(entry => [entry.record.id, ...((entry.record.clips ?? []).map(clip => clip.audioSourceId))]));
  const sources = new Map();
  for (const entry of entries) for (const source of entry.sources) if (ids.has(source.id)) {
    const previous = sources.get(source.id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(source)) throw Error('TOPIC_SOURCE_CONFLICT: ' + source.id);
    sources.set(source.id, source);
  }
  const files = { 'lessons.json': Buffer.from('[]'), 'sources.json': json([...sources.values()]), [skill === 'reading' ? 'corpus.json' : 'spoken.json']: json({ version: 1, records: entries.map(entry => entry.record), ...(skill === 'reading' ? { failures: [] } : {}) }) };
  for (const entry of entries) for (const clip of entry.record.clips ?? []) {
    const bytes = entry.media[clip.audio.src];
    if (!bytes || sha(bytes) !== clip.audio.sha256) throw Error('TOPIC_AUDIO_CHANGED: ' + clip.id);
    if (files[clip.audio.src] && !Buffer.from(files[clip.audio.src]).equals(bytes)) throw Error('TOPIC_MEDIA_CONFLICT');
    files[clip.audio.src] = bytes;
  }
  if (entries.some(entry => /^https:\/\/www\.gutenberg\.org\/ebooks\/\d+$/.test(entry.record.originalUrl))) {
    if (!terms || Buffer.byteLength(terms) > 64 * 1024) throw Error('TOPIC_GUTENBERG_TERMS');
    files[entries.some(entry => entry.notices?.['gutenberg-license.txt']) ? 'gutenberg-terms.txt' : 'gutenberg-license.txt'] = Buffer.from(terms);
  }
  if (entries.some(entry => entry.record.id.startsWith('wikiquote-'))) {
    files['wikiquote-CC-BY-SA-4.0.txt'] = readFileSync('public/daily-quotes/CC-BY-SA-4.0.txt');
    // Keep source notices stable across daily-display documentation changes.
    files['wikiquote-README.md'] = readFileSync('content/corpus/wikiquote-source-NOTICE.md');
  }
  if (entries.some(entry => entry.record.licenceUrl === 'https://creativecommons.org/licenses/by/4.0/')) {
    files['open-reading-CC-BY-4.0.txt'] = readFileSync('public/corpus/open-reading-CC-BY-4.0.txt');
    const articles = [...new Map(entries.filter(entry => /^(?:frontiers|plos)-/.test(entry.record.id)).map(entry => [entry.record.id, entry.record.attribution + '\n' + entry.record.licence])).values()];
    files['open-reading-NOTICE.md'] = Buffer.from(readFileSync('public/corpus/open-reading-NOTICE.md', 'utf8') + articles.join('\n\n') + (articles.length ? '\n' : ''));
  }
  if (entries.some(entry => entry.record.clips?.some(clip => clip.audioSourceId.startsWith('librispeech-')))) {
    files['librispeech-CC-BY-4.0.txt'] = readFileSync('public/corpus/open-reading-CC-BY-4.0.txt');
    files['librispeech-NOTICE.md'] = readFileSync('public/corpus/librispeech-NOTICE.md');
  }
  if (entries.some(entry => entry.record.id.startsWith('fleurs-'))) {
    files['fleurs-CC-BY-4.0.txt'] = readFileSync('public/corpus/open-reading-CC-BY-4.0.txt');
    files['fleurs-CC-BY-SA-4.0.txt'] = readFileSync('public/daily-quotes/CC-BY-SA-4.0.txt');
    files['fleurs-NOTICE.md'] = Buffer.from('FLEURS English recordings: CC BY 4.0; https://huggingface.co/datasets/google/fleurs . English transcripts and source mapping derive from FLORES-200: CC BY-SA 4.0; https://github.com/facebookresearch/flores . Original article prose retains each stated Wikimedia licence and contributor attribution in sources.json. Quoted third-party text is excluded. Whole original recordings were independently transcoded to MP3; source words were not rewritten. No ability calibration claim.\n');
  }
  // Require original companion notices and credits for exact window admissions.
  for (const entry of entries) for (const [name, bytes] of Object.entries(entry.notices ?? {})) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:txt|md)$/.test(name) || bytes.length > 64 * 1024) throw Error('TOPIC_NOTICE');
    if (files[name] && !Buffer.from(files[name]).equals(bytes)) throw Error('TOPIC_NOTICE_CONFLICT: ' + name);
    files[name] = bytes;
  }
  return { files, sourceCount: sources.size };
}
function fits(entries, terms) {
  if (new Set(entries.map(entry => entry.record.rootId)).size !== entries.length || entries.length > (entries[0].skill === 'listening' ? 40 : 100)) return false;
  const { files, sourceCount } = filesFor(entries, terms);
  return sourceCount <= 100 && Object.keys(files).length <= 350 && Object.entries(files).every(([name, bytes]) => !name.endsWith('-NOTICE.md') || bytes.length <= 64 * 1024)
    && files[entries[0].skill === 'reading' ? 'corpus.json' : 'spoken.json'].length <= metadataLimit
    && Object.values(files).reduce((total, bytes) => total + bytes.length, 0) <= assetLimit - 64 * 1024;
}
/** Repartition inert data without changing excerpts, rights, or audio flags. */
export function createTopicPacks(entries, titles, terms) {
  const groups = new Map();
  for (const entry of entries) {
    const key = entry.skill + ':' + entry.topic;
    if (!titles[entry.topic]) throw Error('UNKNOWN_TOPIC: ' + entry.topic);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  const output = [];
  for (const [key, group] of [...groups].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const [skill, topic] = key.split(':');
    let batch = [];
    const flush = () => {
      if (!batch.length) return;
      const { files } = filesFor(batch, terms), fingerprint = sha(JSON.stringify(Object.entries(files).map(([name, bytes]) => [name, sha(bytes)])));
      const id = `${skill}-${topic}-${fingerprint.slice(0, 12)}`;
      const manifest = { format: 'lingfern-community-content', version: 1, id, language: 'en', levels: ['B2'], materialCount: 0,
        files: Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, { bytes: bytes.length, sha256: sha(bytes) }])) };
      const manifestBytes = json(manifest);
      if (manifestBytes.length > 64 * 1024) throw Error('TOPIC_MANIFEST_LIMIT');
      const bytes = zipPackage({ ...files, 'manifest.json': manifestBytes });
      if (bytes.length > assetLimit) throw Error('TOPIC_STATIC_ASSET_LIMIT');
      const mediaBytes = Object.entries(files).filter(([name]) => name.startsWith('media/')).reduce((total, [, data]) => total + data.length, 0);
      const expandedBytes = manifestBytes.length + Object.values(files).reduce((total, data) => total + data.length, 0);
      const audioSeconds = batch.reduce((total, entry) => total + (entry.record.clips ?? []).reduce((seconds, clip) => seconds + (clip.audio.duration ?? 0), 0), 0);
      output.push({ entry: { id, topic, title: Object.fromEntries(Object.entries(titles[topic]).map(([locale,title])=>[locale,(skill==='reading'?(locale==='en'?'Reading':locale==='zh-Hant'?'閱讀':'阅读'):(locale==='en'?'Listening':locale==='zh-Hant'?'聽力':'听力'))+' · '+title])), skill, bytes: bytes.length, sha256: sha(bytes), roots: batch.length,
        expandedBytes, mediaBytes, metadataBytes: expandedBytes - mediaBytes, audioSeconds,
        [skill === 'reading' ? 'passages' : 'clips']: batch.reduce((total, entry) => total + excerpts(entry).length, 0), sourceFamilies: [...new Set(batch.map(entry => entry.record.id.split('-')[0]))].sort(), path: '/source-packs/' + id + '.zip' }, bytes, inputs: batch });
      batch = [];
    };
    for (const entry of group.sort((a, b) => a.record.rootId.localeCompare(b.record.rootId, 'en'))) {
      let offset = 0;
      const values = excerpts(entry);
      do {
        let end = values.length;
        if (!fits([{ ...entry, record: stableRecord(entry, values.slice(offset, end)) }], terms)) {
          let low = offset, high = values.length;
          while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (fits([{ ...entry, record: stableRecord(entry, values.slice(offset, middle)) }], terms)) low = middle;
            else high = middle - 1;
          }
          end = low;
          if (end === offset) throw Error('TOPIC_SINGLE_EXCERPT_LIMIT: ' + entry.record.rootId);
        }
        const part = { ...entry, record: stableRecord(entry, values.slice(offset, end)) };
        if (batch.length && !fits([...batch, part], terms)) flush();
        batch.push(part);
        offset = end;
      } while (offset < values.length);
    }
    flush();
  }
  const counts=new Map();
  for(const pack of output)counts.set(pack.entry.skill+':'+pack.entry.topic,(counts.get(pack.entry.skill+':'+pack.entry.topic)??0)+1);
  for(const pack of output)if(counts.get(pack.entry.skill+':'+pack.entry.topic)>1){
    const names=[...new Set(pack.inputs.map(entry=>entry.record.title??entry.record.rootId))];
    const lead=names.length===1?excerpts(pack.inputs[0])[0]?.text.trim().split(/\s+/).slice(0,10).join(' '):undefined;
    const anchor=lead && graphemePrefix(lead,72);
    const title=graphemePrefix(names.slice(0,2).join(' / '),100);
    const summary=anchor?graphemePrefix(title+' — '+anchor,170):title;
    pack.entry.title=Object.fromEntries(Object.entries(pack.entry.title).map(([locale,title])=>[locale,title+' · '+summary]));
  }
  const before = coverageKeys(entries), after = coverageKeys(output.flatMap(pack => pack.inputs));
  if (JSON.stringify(before) !== JSON.stringify(after)) throw Error('TOPIC_EXCERPT_COVERAGE');
  const rootsBefore = [...new Set(entries.map(entry => entry.skill + ':' + entry.record.rootId))].sort();
  const rootsAfter = [...new Set(output.flatMap(pack => pack.inputs).map(entry => entry.skill + ':' + entry.record.rootId))].sort();
  if (JSON.stringify(rootsBefore) !== JSON.stringify(rootsAfter)) throw Error('TOPIC_ROOT_COVERAGE');
  return output;
}

/** Exclude hash-bound recording holds from new packages without promoting them. */
export function excludeHeldAudio(records, heldHashes) {
  const excluded=[];
  const kept=records.flatMap(record=>{
    const clips=record.clips.filter(clip=>{
      const held=heldHashes.has(clip.audio.sha256)||clip.qualityFlags.some(flag=>flag.startsWith('Codex/AI clip review hold:'));
      if(held)excluded.push({rootId:record.rootId,sourceHash:record.sourceHash,id:clip.id,audioSha256:clip.audio.sha256,excerptSha256:sha(JSON.stringify(clip)),reason:'Explicit Codex/AI recording hold'});
      return !held;
    });
    return clips.length?[{...record,clips}]:[];
  });
  return {records:kept,excluded};
}

/** Retain exclusion evidence when removing unusable public recordings. */
export function excludeUnavailableAudio(records, supports) {
  const excluded=[];
  const kept=records.flatMap(record=>{
    const clips=record.clips.filter(clip=>{
      const reason=clip.qualityFlags.length?'Quality flags prevent practice':supports(clip)?undefined:'No supported automatic question';
      if(reason)excluded.push({rootId:record.rootId,sourceHash:record.sourceHash,id:clip.id,audioSha256:clip.audio.sha256,excerptSha256:sha(JSON.stringify(clip)),reason,qualityFlags:clip.qualityFlags});
      return !reason;
    });
    return clips.length?[{...record,clips}]:[];
  });
  return {records:kept,excluded};
}

const subjectPatterns = {
  science: /\b(?:science|scientific|scientists?|physics|chemistry|astronomy|moons?|planets?|satellites?|stars?|asteroids?|galax(?:y|ies)|elements?|isotopes?|particles?|earthquakes?|geology|mathematics|mathematicians?)\b/gi,
  nature: /\b(?:animals?|wildlife|birds?|forests?|plants?|species|habitats?|ecology|mammals?|reptiles?|insects?|fossils?|rivers?|mountains?)\b/gi,
  environment: /\b(?:environment|climate|pollution|conservation|renewable|carbon|hurricanes?|floods?|droughts?|sustainability)\b/gi,
  technology: /\b(?:technology|software|computers?|internet|computing|robots?|programming|digital|video games?|engineering|engines?|railways?|aircraft|aviation|spacecraft)\b/gi,
  language: /\b(?:languages?|linguistics|grammar|dialects?|phonetics|translation|vocabulary|alphabets?)\b/gi,
  food: /\b(?:food|cooking|cuisine|recipes?|restaurants?|meals?|coffee|tea|bread)\b/gi,
  health: /\b(?:health|medical|medicine|diseases?|nutrition|hospitals?|doctors?|syndrome|disorders?)\b/gi,
  sport: /\b(?:sports?|football|soccer|basketball|tennis|athletes?|racing|grand prix|olympic|championships?|cricket|baseball|rugby)\b/gi,
  music: /\b(?:music|musical|songs?|singers?|composers?|orchestra|concerts?|albums?|bands?|symphony|opera)\b/gi,
  film: /\b(?:films?|cinema|movies?|television|tv series|theatre|theater|actors?|actresses?|screenplay|directors?|comedian|comedy|animation)\b/gi,
  literature: /\b(?:literature|novels?|novelists?|poems?|poets?|poetry|fiction|authors?|writers?|plays?|playwrights?)\b/gi,
  travel: /\b(?:travel|travelling|traveling|tourists?|airports?|passports?|hotels?|journey|tourism)\b/gi,
  history: /\b(?:history|historical|ancient|medieval|empires?|archaeology|revolution|wars?|battles?|military|dynasty)\b/gi,
  business: /\b(?:business|workplace|office|compan(?:y|ies)|economy|economic|finance|markets?|trade|currency|banknotes?|corporation)\b/gi,
  campus: /\b(?:campus|universit(?:y|ies)|colleges?|students?|classroom|lectures?|education|schools?|professors?)\b/gi,
  culture: /\b(?:culture|cultural|arts?|artists?|painting|sculpture|museums?|festivals?|religion|religious|mythology|philosophy|philosophers?)\b/gi,
  society: /\b(?:society|social|communit(?:y|ies)|politics|political|government|rights|justice|democracy|presidents?|politicians?|cities|city|towns?|countries|country)\b/gi,
  'daily-life': /\b(?:apartments?|roommates?|kitchen|bedroom|bathroom|supermarket|breakfast|dinner|shopping|housing|household)\b/gi,
};
/** Derive navigation labels from titles, explicit categories, and introductions only. */
export function inferSourceTopic(record, categories = '') {
  const title = record.title ?? '';
  const genre = /\(([^)]+)\)/.exec(title)?.[1] ?? '';
  const genres = [['film', /(?:TV series|television|film|actor|actress)/i], ['technology', /video game/i], ['music', /album|song|band/i], ['literature', /novel|poem|play/i]];
  for (const [topic, pattern] of genres) if (pattern.test(genre)) return { topic, method: 'automatic explicit title subject', evidence: genre };
  if (/\b(?:bridge|railway|aircraft|spacecraft|computer|software)(?:\s*\([^)]*\))?$/i.test(title)) return { topic: 'technology', method: 'automatic explicit structural title subject', evidence: title };
  const declared = [...categories.matchAll(/(?:spoken wikipedia articles|audio files) about ([^|]+)/gi)].map(match => match[1]);
  if (declared.length) for (const [topic, pattern] of Object.entries(subjectPatterns)) if (declared.some(value => new RegExp(pattern.source, 'i').test(value))) return { topic, method: 'automatic explicit source category', evidence: declared.join('; ') };
  const text = record.originalText ?? record.passages?.[0]?.text ?? record.clips?.[0]?.text ?? '';
  const lead = graphemePrefix(text.trim().split(/\n\s*\n/).slice(0, 2).join('\n\n'), 1200);
  const hits = (value, pattern) => new Set([...value.matchAll(pattern)].map(match => match[0].toLowerCase())).size;
  const ranked = Object.entries(subjectPatterns).map(([topic, pattern]) => ({ topic, score: Math.min(3, hits(title, pattern)) * 100 + Math.min(3, hits(lead, pattern)) })).sort((a, b) => b.score - a.score);
  return { topic: ranked[0].score ? ranked[0].topic : record.id.startsWith('gutenberg-') ? 'literature' : 'society', method: 'automatic title and bounded introductory subject signals', evidence: graphemePrefix(lead, 240) };
}
