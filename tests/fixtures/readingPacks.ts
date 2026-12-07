import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import catalogue from '../../content/source-packs.json';
import { corpusSchema } from '../../src/core/corpus';
import { mergeReadingRecords } from '../../src/data/corpus';

export function loadReadingPacks() {
  return mergeReadingRecords(catalogue.packs.filter(pack => pack.skill === 'reading').flatMap(pack => {
    const bytes = readFileSync('public' + pack.path);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), pack.sha256, pack.path);
    const files = unzipSync(bytes, { filter: file => file.name === 'corpus.json' });
    return corpusSchema.parse(JSON.parse(new TextDecoder().decode(files['corpus.json']))).records;
  }));
}
