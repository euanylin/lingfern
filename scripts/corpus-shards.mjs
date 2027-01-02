import { lstat, readFile, readdir, unlink } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { sha, writeAtomic } from './topic-packs.mjs';

export function corpusShards(corpus, maxBytes = 20 * 1024 * 1024) {
  const shards = [];
  let records = [];
  const encode = records => JSON.stringify({ ...corpus, records, failures: shards.length ? [] : corpus.failures ?? [] }) + '\n';
  let size = Buffer.byteLength(encode([]));
  for (const record of corpus.records) {
    // Count each record once, including the comma between adjacent records.
    const bytes = Buffer.byteLength(JSON.stringify([record])) - 2;
    if (records.length === 100 || size + bytes + (records.length ? 1 : 0) > maxBytes) {
      if (!records.length) throw Error('CORPUS_SOURCE_TOO_LARGE');
      shards.push(encode(records));
      records = [];
      size = Buffer.byteLength(encode([]));
      if (size + bytes > maxBytes) throw Error('CORPUS_SOURCE_TOO_LARGE');
    }
    size += bytes + (records.length ? 1 : 0);
    records.push(record);
  }
  if (!records.length && !shards.length) throw Error('MISSING_CORPUS');
  if (records.length) shards.push(encode(records));
  return shards;
}

// Check source identity independently of current passage and review fields. Older
// single-file banks can contain more than 100 records and still be ours.
const sourceIds = {
  gutenberg: /^gutenberg-\d+$/,
  voa: /^(?:voa-\d+|lingfern-dialogue-[a-z0-9-]+)$/,
  additional: /^(?:(?:nasa|noaa|usgs)-\d+|frontiers-10\.3389-frym\.\d{4}\.\d+|plos-10\.1371-journal\.pone\.\d+)$/,
  'open-reading': /^(?:openstax|bccampus)-[a-z0-9-]+$/,
};
function checkSources(family, corpus) {
  if (corpus?.version !== 1 || !Array.isArray(corpus.records)) throw Error('CORPUS_STALE_OUTPUT');
  const kind = family === 'gutenberg' || family === 'open-reading' ? '-book-' : '-article-';
  for (const record of corpus.records) {
    const id = record?.id;
    if (typeof id !== 'string' || !sourceIds[family].test(id)) throw Error('CORPUS_STALE_OUTPUT');
    const rootId = id.startsWith('lingfern-dialogue-') ? id : id.replace('-', kind);
    if (record.rootId !== rootId) throw Error('CORPUS_STALE_OUTPUT');
  }
}

// Check every destination before any preparation step updates a bank or its evidence.
export async function checkCorpusOutputs(directory = 'public/corpus', content = 'content/corpus') {
  for (const family of Object.keys(sourceIds)) {
    await existingShards(family, directory);
    await existingShards(family, content, { primaryOnly: true });
  }
}

export async function writeCorpusShards(family, corpus, directory = 'public/corpus') {
  if (typeof family !== 'string' || !Object.hasOwn(sourceIds, family)) throw Error('INVALID_CORPUS_FAMILY');
  checkSources(family, corpus);
  return publishShards(family, corpusShards(corpus), directory);
}

// Standalone dialogue and article preparation must retain all previous shards.
export async function updateVOA(prepare) {
  const directory = 'public/corpus';
  const prior = await existingShards('voa', directory, { allowSeed: true });
  const content = await existingShards('voa', 'content/corpus', { primaryOnly: true, allowSeed: true });
  const corpus = prior.get('voa.json')?.bank;
  if (!corpus) throw Error('MISSING_CORPUS');
  for (let i = 2; i <= prior.size; i++) {
    const part = prior.get('voa-' + i + '.json');
    if (!part) throw Error('CORPUS_STALE_OUTPUT');
    corpus.records.push(...part.bank.records);
  }
  const original = content.get('voa.json');
  if (original?.bank.records.length && !isDeepStrictEqual(original.bank, corpus)) throw Error('CORPUS_BANK_MISMATCH');
  const result = await prepare(corpus);
  checkSources('voa', corpus);
  if (original && sha(await inspect('content/corpus/voa.json')) !== original.digest) throw Error('CORPUS_SHARD_CHANGED');
  await publishShards('voa', corpusShards(corpus), directory, { prior });
  await writeAtomic('content/corpus/voa.json', JSON.stringify(corpus, null, 2) + '\n', !original);
  return result;
}

export async function writeWikiquoteShards(records, schema, directory = 'public/corpus') {
  if (!records.length) throw Error('MISSING_CORPUS');
  const validate = data => {
    const bank = schema.parse(data);
    if (bank.failures.length || bank.records.some(record => !record.id.startsWith('wikiquote-'))) throw Error('INVALID_QUOTATION_SHARD');
    return bank;
  };
  const shards = [];
  for (let i = 0; i < records.length; i += 100) {
    const bank = validate({ version: 1, records: records.slice(i, i + 100), failures: [] });
    shards.push(JSON.stringify(bank, null, 2) + '\n');
  }
  return publishShards('wikiquote', shards, directory, { validate });
}

async function inspect(path) {
  if (!(await lstat(path)).isFile()) throw Error('CORPUS_STALE_OUTPUT');
  return readFile(path);
}

async function existingShards(family, directory, { validate, primaryOnly, allowSeed } = {}) {
  const files = await readdir(directory).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return [];
  });
  const pattern = new RegExp(`^${family}(?:-[1-9]\\d*)?\\.json$`);
  const old = files.filter(name => primaryOnly ? name === family + '.json' : pattern.test(name));
  const prior = new Map();
  // Shard one uses the bare family name. Only the first shard carries failures.
  for (const name of old) {
    const bytes = await inspect(directory + '/' + name);
    const previous = JSON.parse(bytes);
    const seed = allowSeed && old.length === 1 && name === 'voa.json' && previous?.failures?.length === 0;
    if (name === family + '-1.json' || previous?.version !== 1 || !Array.isArray(previous.records)
        || (!seed && !previous.records.length) || !Array.isArray(previous.failures)
        || name !== family + '.json' && previous.failures.length) throw Error('CORPUS_STALE_OUTPUT');
    if (validate) validate(previous);
    else checkSources(family, previous);
    prior.set(name, { digest: sha(bytes), bank: allowSeed ? previous : undefined });
  }
  return prior;
}

async function publishShards(family, shards, directory, { validate, prior } = {}) {
  const outputs = shards.map((bytes, index) => ({ name: `${family}${index ? '-' + (index + 1) : ''}.json`, bytes }));
  prior ??= await existingShards(family, directory, { validate });
  const stale = [...prior.keys()].filter(name => !outputs.some(output => output.name === name));
  const unchanged = async name => {
    if (sha(await inspect(directory + '/' + name)) !== prior.get(name).digest) throw Error('CORPUS_SHARD_CHANGED');
  };
  for (const { name, bytes } of outputs) {
    if (prior.has(name)) {
      await unchanged(name);
      if (prior.get(name).digest === sha(bytes)) continue;
    }
    await writeAtomic(directory + '/' + name, bytes, !prior.has(name));
  }
  for (const name of stale) {
    await unchanged(name);
    await unlink(directory + '/' + name);
  }
  return outputs;
}
