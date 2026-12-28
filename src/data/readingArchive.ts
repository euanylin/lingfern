import type { Corpus } from '../core/corpusSchema';
import { readingIdPageSize, readingIdPrefix, type ReadingFile, type ReadingQuote, type ReadingSupplement, type ReadingRanking, type ReadingTable } from '../shared/readingDraw';
import shortReading from '../../content/corpus/short-reading-scopes.json';
import { readResourceBytes, verifiedResourceBytes } from './resourceBytes';
import { forPackageFiles } from './packageFiles';

type Source = Corpus['records'][number];
type Passage = Source['passages'][number];
export type Candidate = {
  root: string; family: string; topic: string; prefix: string; words: number; index: number;
  file: number; capabilities?: string[]; limits?: number[];
  local?: { source: Source; passage: Passage };
  supplement?: { bank: ReadingSupplement; rank?: [string, number] };
};

const specialRoots = new Set(shortReading.records.map(record => record.rootId));
export async function verifiedReadingBytes(file: ReadingFile, signal?: AbortSignal) {
  const response = await fetch(file.path, { credentials: 'omit', signal });
  if (!response.ok || !response.body) { await response.body?.cancel().catch(() => {}); throw new Error('MISSING_CORPUS'); }
  return verifiedResourceBytes(response.body, file, 'CORPUS_INTEGRITY');
}

export async function verifiedReadingJson(file: ReadingFile, signal?: AbortSignal): Promise<unknown> {
  let bytes = await verifiedReadingBytes(file, signal);
  if (file.expanded) {
    // Authenticate the compressed body before expanding the build-time metadata.
    if (typeof DecompressionStream !== 'undefined') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes = await readResourceBytes(stream, file.expanded, 'CORPUS_INTEGRITY');
    } else {
      bytes = (await import('fflate')).gunzipSync(bytes, { out: new Uint8Array(file.expanded) });
      if (bytes.length !== file.expanded) throw new Error('CORPUS_INTEGRITY');
    }
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

async function loadTable(file: ReadingFile) {
  const { capabilities, sources, quotes } = await verifiedReadingJson(file) as ReadingTable;
  const books = new Map<string, Candidate[]>(), ranged = new Set(specialRoots), candidates: Candidate[] = [];
  for (const [root, family, topic, passages] of sources) {
    const book: Candidate[] = [];
    books.set(root, book);
    for (const [prefix, words, pattern, file, limits] of passages) {
      if (words > 700) ranged.add(root);
      const item = { root, family, topic, prefix, words, file, index: candidates.length, limits, capabilities: capabilities[pattern] };
      book.push(item);
      candidates.push(item);
    }
  }
  return { candidates, books, quotes, ranged, capabilities, pages: new Map<string, Promise<string[]>>() };
}
function memoizeFile<T>(read: (file: ReadingFile) => Promise<T>) {
  let cached: { hash: string; request: Promise<T> } | undefined;
  return (file: ReadingFile) => {
    if (cached?.hash === file.sha256) return cached.request;
    const request = read(file).catch(error => { if (cached?.request === request) cached = undefined; throw error; });
    cached = { hash: file.sha256, request };
    return request;
  };
}

export const readingTable = memoizeFile(loadTable);
export const readingSupplements = memoizeFile(file => verifiedReadingJson(file) as Promise<import('../shared/readingDraw').ReadingSupplements>);
export const readingQuotes = memoizeFile(file => verifiedReadingJson(file) as Promise<ReadingQuote[]>);
export const readingRanking = memoizeFile(file => verifiedReadingJson(file) as Promise<ReadingRanking>);

// Read only ID pages touched by this profile. Exclusion always requires a full ID match.
export async function seenReadings(index: Awaited<ReturnType<typeof readingTable>>, files: ReadingFile[], seen: ReadonlySet<string>, excluded: ReadonlySet<string>) {
  const matches = new Set<number>();
  if (!seen.size) return matches;
  const prefixes = new Set([...seen].map(id => id.slice(0, readingIdPrefix)));
  const needed = new Map<number, Candidate[]>();
  for (const item of index.candidates) if (prefixes.has(item.prefix) && !excluded.has(item.root)) {
    const page = Math.floor(item.index / readingIdPageSize);
    if (!needed.has(page)) needed.set(page, []);
    needed.get(page)!.push(item);
  }
  await forPackageFiles([...needed], async ([page, items]) => {
    const file = files[page];
    if (!index.pages.has(file.sha256)) {
      const request = verifiedReadingJson(file).catch(error => { index.pages.delete(file.sha256); throw error; });
      index.pages.set(file.sha256, request as Promise<string[]>);
    }
    const suffixes = await index.pages.get(file.sha256)!;
    for (const item of items) if (seen.has(item.prefix + suffixes[item.index % readingIdPageSize])) matches.add(item.index);
  });
  return matches;
}
