import { lstat, readFile, readdir, unlink } from 'node:fs/promises';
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
export async function writeCorpusShards(family, corpus, directory = 'public/corpus') {
  if (!['gutenberg', 'voa', 'additional', 'open-reading'].includes(family)) throw Error('INVALID_CORPUS_FAMILY');
  const outputs = corpusShards(corpus).map((bytes, index) => ({ name: `${family}${index ? '-' + (index + 1) : ''}.json`, bytes }));
  const old = (await readdir(directory)).filter(name => new RegExp(`^${family}(?:-[1-9]\\d*)?\\.json$`).test(name));
  const stale = old.filter(name => !outputs.some(output => output.name === name));
  const prior = new Map();
  const inspect = async name => {
    const path = directory + '/' + name;
    if (!(await lstat(path)).isFile()) throw Error('CORPUS_STALE_OUTPUT');
    return readFile(path);
  };
  // Shard one uses the bare family name. Only the first shard carries failures.
  for (const name of old) {
    const bytes = await inspect(name);
    const previous = JSON.parse(bytes);
    if (name === family + '-1.json' || previous?.version !== 1 || !Array.isArray(previous.records)
        || !previous.records.length || !Array.isArray(previous.failures)
        || name !== family + '.json' && previous.failures.length) throw Error('CORPUS_STALE_OUTPUT');
    prior.set(name, sha(bytes));
  }
  const unchanged = async name => {
    if (sha(await inspect(name)) !== prior.get(name)) throw Error('CORPUS_SHARD_CHANGED');
  };
  for (const { name, bytes } of outputs) {
    if (prior.has(name)) {
      await unchanged(name);
      if (prior.get(name) === sha(bytes)) continue;
    }
    await writeAtomic(directory + '/' + name, bytes, !prior.has(name));
  }
  for (const name of stale) {
    await unchanged(name);
    await unlink(directory + '/' + name);
  }
  return outputs;
}
