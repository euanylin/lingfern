import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import catalogue from '../../content/source-packs.json';
import type { Corpus } from '../../src/core/corpus';

const records = new Map<string, Corpus['records'][number]>();
const packs = catalogue.packs.filter(pack => pack.skill === 'reading');

export function readingSource(rootId: string) {
  // The last pack wins when several topics include the same source.
  while (!records.has(rootId) && packs.length) {
    const bytes = new Uint8Array(readFileSync('public' + packs.pop()!.path));
    const files = unzipSync(bytes, { filter: file => file.name === 'corpus.json' });
    const corpus: Corpus = JSON.parse(new TextDecoder().decode(files['corpus.json']));
    for (const record of corpus.records) {
      if (!records.has(record.rootId)) records.set(record.rootId, record);
    }
  }
  const record = records.get(rootId);
  if (!record) throw new Error(`Missing reading source ${rootId}`);
  return record;
}
