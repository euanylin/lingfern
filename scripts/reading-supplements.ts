import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import type { Corpus } from '../src/core/corpus.ts';
import type { ResourceCatalogue } from '../src/shared/resourceCatalogue.ts';
import { readingIdPrefix, type ReadingSupplements, type ReadingSupplement, type SupplementRow } from '../src/shared/readingDraw.ts';

type Source = Corpus['records'][number];
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const header = (source: Source) => digest({ ...source, passages: undefined });

// Derive only the difference from the public corpus. A new edition, quote bank or
// overlapping supplement stays on the ordinary merge path until it is supported.
export function readingSupplements(rules: typeof import('../src/core/corpus'), practice: typeof import('../src/core/corpusPractice'),
  review: typeof import('../src/data/corpus').reviewedReading, topics: Parameters<typeof practice.interestHits>[2][],
  labels: Map<string, { sourceHash: string; topic: string }>, short: { sha256: string; rootId: string }[], quotePositions: Map<string, number>) {
  // Projected IDs are prefixes. Reject collisions across bundles, windows and installed additions.
  const prefixes = new Map<string, string>();
  function registerId(id: string) {
    const prefix = id.slice(0, readingIdPrefix);
    if (prefixes.has(prefix) && prefixes.get(prefix) !== id) throw Error('Ambiguous reading ID: ' + prefix);
    prefixes.set(prefix, id);
  }
  for (const scope of short) registerId(scope.sha256);
  const shortOrder = new Map(short.map((scope, index) => [scope.sha256, index]));
  const bundled = new Map<string, { file: number; header: string; passages: Map<string, string> }>();
  function register(source: Source, file: number) {
    for (const passage of source.passages) registerId(passage.id);
    bundled.set(source.rootId, { file, header: header(source), passages: new Map(source.passages.map(p => [p.id, digest(p)])) });
  }
  async function compile(root: string, catalogue: ResourceCatalogue, limits: number[]) {
    const index: ReadingSupplements = { banks: [], capabilities: [] };
    const patterns = new Map<string, number>(), roots = new Set<string>();
    for (const entry of catalogue.sources.packs) {
      if (entry.skill !== 'reading') continue;
      const zip = await readFile(join(root, entry.path));
      if (zip.byteLength !== entry.bytes || createHash('sha256').update(zip).digest('hex') !== entry.sha256) throw Error('Reading archive changed: ' + entry.id);
      const files = unzipSync(zip, { filter: file => file.name === 'corpus.json' && file.originalSize <= entry.metadataBytes });
      if (!files['corpus.json']) continue;
      const corpus = rules.corpusSchema.parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(files['corpus.json'])));
      const bank: ReadingSupplement = { hash: entry.sha256, id: entry.id, digest: digest(corpus), records: [], copies: [], quotes: [] };
      const extra: Source[] = [], partial: Source[] = [];
      let supported = true;
      for (const source of corpus.records) {
        const prior = bundled.get(source.rootId);
        if (prior && (prior.header !== header(source) || source.passages.some(p => prior.passages.has(p.id) && prior.passages.get(p.id) !== digest(p)))) {
          supported = false; break;
        }
        const passages = source.passages.filter(p => !prior?.passages.has(p.id));
        if (prior && !passages.length) {
          const sameOrder = source.passages.length === prior.passages.size && [...prior.passages.keys()].every((id, i) => source.passages[i].id === id);
          if (!sameOrder) partial.push(source);
          bank.copies.push([source.rootId, prior.file]);
          for (const passage of source.passages) {
            const position = quotePositions.get(passage.id);
            if (position !== undefined) bank.quotes.push(position);
          }
          continue;
        }
        bank.copies.push([source.rootId, -1]);
        if (roots.has(source.rootId) || prior && (source.originalText || passages.length !== source.passages.length)
          || passages.some(p => p.quoteProvenance || p.startingPoints)) { supported = false; break; }
        extra.push({ ...source, passages });
      }
      if (!supported) continue;
      // Project subsets in package order. A partial book cannot expose the rest of its source offline.
      if (partial.length) {
        const copies = new Map(bank.copies.map(item => [item[0], item]));
        const valid = new Map((await review(partial, 700)).map(source => [source.rootId, source.passages]));
        for (const source of partial) {
          const copy = copies.get(source.rootId)!, passages = valid.get(source.rootId) ?? [];
          if (passages.some(p => p.startingPoints || p.quoteProvenance) || short.some(scope => scope.rootId === source.rootId)) {
            supported = false; break;
          }
          copy[2] = passages.map(p => p.id.slice(0, readingIdPrefix));
          copy[3] = passages.length ? Math.min(...passages.map(p => p.wordCount)) : 0;
        }
      }
      const variants = new Map<string, Map<string, { passage: Source['passages'][number]; limits: number[] }>>();
      const orders = new Map<string, Map<number, string[]>>();
      for (const limit of limits) {
        if (!extra.length) break;
        for (const record of await review(extra, limit)) {
          const order = orders.get(record.rootId) ?? new Map();
          orders.set(record.rootId, order);
          order.set(limit, record.passages.map(p => p.id));
          const rows = variants.get(record.rootId) ?? new Map();
          variants.set(record.rootId, rows);
          for (const passage of record.passages) {
            const item = rows.get(passage.id) ?? { passage, limits: [] };
            item.limits.push(limit);
            rows.set(passage.id, item);
          }
        }
      }
      for (const source of extra) {
        const rows: SupplementRow[] = [];
        // A larger limit can insert a short paragraph or extend a window before an existing one.
        const positions = new Map(source.passages.map((p, i) => [p.id, i]));
        const position = (p: Source['passages'][number]) => positions.get(p.id) ?? (source.passages.length +
          (shortOrder.get(p.id) ?? short.length + (source.originalText?.indexOf(p.text) ?? 0)));
        const ordered = [...variants.get(source.rootId)?.values() ?? []].sort((a, b) => position(a.passage) - position(b.passage));
        for (const [limit, expected] of orders.get(source.rootId) ?? []) {
          const actual = ordered.filter(item => item.limits.includes(limit)).map(item => item.passage.id);
          if (actual.length !== expected.length || actual.some((id, i) => id !== expected[i])
            || new Set(actual.map(id => id.slice(0, readingIdPrefix))).size !== actual.length) supported = false;
        }
        for (const { passage, limits: valid } of ordered) {
          if (passage.startingPoints || passage.quoteProvenance) { supported = false; break; }
          registerId(passage.id);
          const traits = rules.readingCapabilities(passage), key = JSON.stringify(traits);
          if (!patterns.has(key)) patterns.set(key, index.capabilities.push(traits) - 1);
          const hits = topics.map(topic => practice.interestHits(source.title, passage.text, topic).toString(16)).join('');
          const row: SupplementRow = [passage.id.slice(0, readingIdPrefix), passage.wordCount, patterns.get(key)!, hits, practice.corpusEffort(passage.text)];
          if (valid.length !== limits.length) row.push(valid);
          rows.push(row);
        }
        if (!rows.length) continue;
        const label = labels.get(source.rootId);
        bank.records.push([source.rootId, source.title, source.id.split('-')[0], label?.sourceHash === source.sourceHash ? label.topic : 'general', rows]);
      }
      if (supported) {
        for (const [root] of bank.records) roots.add(root);
        index.banks.push(bank);
      }
    }
    return index;
  }
  return { register, compile };
}
