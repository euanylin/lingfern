// Only public source identifiers, file checksums and selection metadata belong in this table.
export type ReadingFile = { path: string; sha256: string; bytes: number; expanded?: number; original?: number; ranges?: Record<string, [start: number, end: number]> };
export const readingSliceBytes = 1_500_000;
// The build rejects ambiguous locators. History still compares the complete ID.
export const readingIdPrefix = 8;
export const readingIdPageSize = 2048;
export type ReadingRow = [prefix: string, words: number, capabilities: number, file: number, limits?: number[]];
export type ReadingQuote = [root: string, id: string, normalizedPrefix: string, words: number, capabilities: number, file: number];
export type ReadingSource = [root: string, family: string, topic: string, passages: ReadingRow[]];
export type ReadingTable = {
  sources: ReadingSource[];
  capabilities: string[][];
  quotes: string[];
};
export type ReadingRanking = {
  rows: [hits: string, effort: number][];
  quotes: [root: string, hits: string][];
};
export type ReadingManifest = {
  originals: ReadingFile[];
  limits: number[];
  files: ReadingFile[];
  beginners: { A1: number[]; A2: number[] };
  quotes: number[];
  quotationIndex?: ReadingFile;
  table: ReadingFile;
  supplements?: ReadingFile;
  ids: ReadingFile[];
  ranking: ReadingFile;
};

// Public extensions omit passages already present in the bundled reading corpus.
export type SupplementRow = [prefix: string, words: number, pattern: number, hits: string, effort: number, limits?: number[]];
// A missing offline group can be replaced by individual books. Only partial
// copies need an explicit passage list. A negative file denotes an addition.
export type ReadingCopy = [root: string, file: number, subset?: string[], minimum?: number];
export type ReadingSupplement = {
  hash: string; id: string; digest: string;
  copies: ReadingCopy[];
  quotes: number[];
  records: [root: string, title: string, family: string, group: string, rows: SupplementRow[]][];
};
export type ReadingSupplements = { banks: ReadingSupplement[]; capabilities: string[][] };
