import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { Corpus } from '../src/core/corpus.ts';
import { readingIdPageSize, readingIdPrefix, readingSliceBytes, type ReadingFile, type ReadingManifest, type ReadingQuote, type ReadingRanking, type ReadingRow, type ReadingTable } from '../src/shared/readingDraw.ts';
import type { Preferences } from '../src/shared/preferences.ts';

type Rules = typeof import('../src/core/corpus');
type Topic = { rootId: string; sourceHash: string; topic: string };
type Short = { rootId: string; words: number; parentId: string; sha256: string };
type Publish = (path: string, source: string) => void;

// Use the public catalogue files directly except for very large books. Their small slices
// retain source metadata and are checked against the same schema and editorial rules.
export function readingDrawBuilder(originals: ReadingFile[], labels: Map<string, Topic>, short: Short[], rules: Rules,
  practice: typeof import('../src/core/corpusPractice'), topics: Preferences['interests'], publish: Publish, binary?: (path: string, bytes: Uint8Array) => void) {
  const files: ReadingFile[] = [], quotes: number[] = [];
  const offline = originals.map(file => ({ ...file }));
  const quotations: ReadingQuote[] = [];
  const quotePositions = new Map<string, number>();
  let independentQuotes = true;
  const beginners = { A1: new Set<number>(), A2: new Set<number>() };
  const table: ReadingTable = { sources: [], capabilities: [], quotes: [] };
  const ranking: ReadingRanking = { rows: [], quotes: [] };
  const ids: string[] = [], prefixes = new Set<string>();
  // Each score is an integer from 0 to 15. Store counts only, never matched terms or source text.
  const hits = (title: string, text: string) => topics.map(topic => practice.interestHits(title, text, topic).toString(16)).join('');
  const patterns = new Map<string, number>();
  const parents = new Map(short.map(item => [item.sha256, item.parentId]));
  function pattern(passage: Corpus['records'][number]['passages'][number]) {
    const traits = rules.readingCapabilities(passage);
    const key = JSON.stringify(traits);
    if (!patterns.has(key)) patterns.set(key, table.capabilities.push(traits) - 1);
    return patterns.get(key)!;
  }

  function emit(name: string, value: unknown) {
    const text = JSON.stringify(value);
    if (binary && name !== 'reading-source' && name !== 'reading-ids') {
      const bytes = gzipSync(text, { level: 9 });
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      const path = '/assets/reading-meta-' + sha256 + '.bin';
      binary(path.slice(1), bytes);
      return { path, sha256, bytes: bytes.length, expanded: Buffer.byteLength(text) };
    }
    const sha256 = createHash('sha256').update(text).digest('hex');
    const path = '/assets/' + name + '-' + sha256 + '.json';
    publish(path.slice(1), text);
    return { path, sha256, bytes: Buffer.byteLength(text) };
  }

  function include(file: ReadingFile, records: Corpus['records'], reviewed: Corpus['records'], alternatives: Map<number, Corpus['records']>, bytes: Buffer, raw: Corpus) {
    const locations = new Map<string, number>();
    if (file.bytes <= readingSliceBytes) {
      const position = files.push(file) - 1;
      for (const record of reviewed) for (const passage of record.passages) locations.set(passage.id, position);
    } else {
      // Keep offsets in the authenticated original. Offline readers only need to
      // decode the requested books, without caching a second copy of every slice.
      const ranges: NonNullable<ReadingFile['ranges']> = {};
      let offset = 0;
      for (const record of raw.records) {
        const text = Buffer.from(JSON.stringify(record));
        const start = bytes.indexOf(text, offset);
        if (start === -1) break;
        offset = start + text.length;
        ranges[record.rootId] = [start, offset];
      }
      if (Object.keys(ranges).length === records.length) offline[originals.indexOf(file)].ranges = ranges;
      const accepted = new Map(reviewed.map(record => [record.rootId, new Set(record.passages.map(p => p.id))]));
      for (const record of records) {
        const passages = record.passages.filter(p => accepted.get(record.rootId)?.has(p.id));
        for (let offset = 0; offset < passages.length; offset += 96) {
          const part = passages.slice(offset, offset + 96);
          const bank = rules.corpusSchema.parse({ version: 1, records: [{ ...record, passages: part }], failures: [] });
          const position = files.push({ ...emit('reading-source', bank), original: originals.indexOf(file) }) - 1;
          for (const passage of part) locations.set(passage.id, position);
        }
      }
    }

    for (const source of reviewed) {
      const family = source.id.split('-')[0], label = labels.get(source.rootId);
      const topic = label?.sourceHash === source.sourceHash ? label.topic : family;
      const rows: ReadingRow[] = [];
      // Books with overlapping windows or additional exclusions require the complete quote resolver.
      if (source.passages.some(p => p.quoteProvenance) && (source.originalText ||
        source.passages.some(p => !p.quoteProvenance || p.wordCount > 700) ||
        rules.unseenCorpusPassages(source, new Set()).length !== source.passages.length)) independentQuotes = false;
      function append(passage: typeof source.passages[number], limits?: number[]) {
        const file = locations.get(passage.id) ?? locations.get(parents.get(passage.id)!);
        if (file === undefined) throw new Error('Unmapped reading source ' + source.id);
        if (passage.quoteProvenance) {
          const root = rules.corpusMaterialRoot(source, passage);
          table.quotes.push(root);
          ranking.quotes.push([root, hits(source.title, passage.text)]);
          const normalized = createHash('sha256').update(rules.readingQuoteText(passage.text)).digest('hex').slice(0, readingIdPrefix);
          quotePositions.set(passage.id, quotations.length);
          quotations.push([root, passage.id, normalized, passage.wordCount, pattern(passage), file]);
          if (!quotes.includes(file)) quotes.push(file);
          return;
        }
        if (passage.startingPoints) {
          for (const point of passage.startingPoints) beginners[point].add(file);
          return;
        }
        const prefix = passage.id.slice(0, readingIdPrefix);
        if (prefixes.has(prefix)) throw new Error('Ambiguous reading ID in ' + source.id);
        prefixes.add(prefix);
        ids.push(passage.id);
        ranking.rows.push([hits(source.title, passage.text), practice.corpusEffort(passage.text)]);
        const row: ReadingRow = [prefix, passage.wordCount, pattern(passage), file];
        if (limits) row.push(limits);
        rows.push(row);
      }
      for (const passage of source.passages) append(passage);
      const extra = new Map<string, { passage: typeof source.passages[number]; limits: number[] }>();
      for (const [limit, sources] of alternatives) {
        const record = sources.find(item => item.rootId === source.rootId);
        if (!record) continue;
        const known = new Set(source.passages.map(item => item.id));
        for (const passage of record.passages) if (!known.has(passage.id)) {
          const variant = extra.get(passage.id) ?? { passage, limits: [] };
          variant.limits.push(limit);
          extra.set(passage.id, variant);
        }
      }
      // A larger word limit can insert a passage before a shorter one in the same book.
      // Keep the review file's order, independent of which limit first exposed each variant.
      for (const scope of short) {
        const variant = extra.get(scope.sha256);
        if (variant) { append(variant.passage, variant.limits); extra.delete(scope.sha256); }
      }
      if (extra.size) throw new Error('Unknown reading variant in ' + source.id);
      if (rows.length) table.sources.push([source.rootId, family, topic, rows]);
    }
  }

  function finish(limits: number[]): ReadingManifest {
    table.quotes = [...new Set(table.quotes)];
    const pages: ReadingFile[] = [];
    for (let i = 0; i < ids.length; i += readingIdPageSize) {
      pages.push(emit('reading-ids', ids.slice(i, i + readingIdPageSize).map(id => id.slice(readingIdPrefix))));
    }
    return { originals: offline, limits, files, quotes, beginners: { A1: [...beginners.A1], A2: [...beginners.A2] },
      quotationIndex: independentQuotes && quotations.length ? emit('reading-quotes', quotations) : undefined,
      table: emit('reading-draw', table), ids: pages, ranking: emit('reading-ranking', ranking) };
  }
  return { include, finish, emit, quotePositions };
}
