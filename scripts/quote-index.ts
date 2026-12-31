import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

type Quote = { id: string; text: string; rightsEvidence: {
  workId: string; sourceHash: string; matchedStart: number; matchedEnd: number;
} };

// Compare the same span of the same edition. Leave questions, exclamations
// and internal punctuation intact. Display records retain all source marks.
export function overlappingQuotes(quotes: Quote[]) {
  const groups = new Map<string, number[]>();
  for (const [position, { text, rightsEvidence: source }] of quotes.entries()) {
    const opening = text.match(/^["“]/)?.[0].length ?? 0;
    const closing = text.match(/[.;]?["”]$|[.;]$/)?.[0].length ?? 0;
    const wording = text.slice(opening,text.length - closing).normalize('NFKC')
      .replaceAll('’', "'").replace(/\s+/g,' ').trim().toLowerCase();
    const key = JSON.stringify([source.workId,source.sourceHash,
      source.matchedStart + opening,source.matchedEnd - closing,wording]);
    const group = groups.get(key);
    if (group) group.push(position); else groups.set(key,[position]);
  }
  return [...groups.values()].filter(group => group.length > 1);
}

// Only returning readers need the full ID list to exclude their previous quotation.
export function quoteIndexModule(): Plugin {
  const pages = 'virtual:daily-quote-pages', ids = 'virtual:daily-quote-ids';
  const reading = 'virtual:reading-quote-overlaps';
  return {
    name: 'daily-quote-index',
    resolveId(source) {
      if (source === pages || source === ids || source === reading) return '\0' + source.slice('virtual:'.length);
    },
    async load(id) {
      if (id !== '\0daily-quote-pages' && id !== '\0daily-quote-ids' && id !== '\0reading-quote-overlaps') return;
      const path = resolve('content/daily-quote-index.json');
      this.addWatchFile(path);
      const index: typeof import('../content/daily-quote-index.json') = JSON.parse(await readFile(path, 'utf8'));
      const keys = index.map(item => item.id);
      if (id !== '\0daily-quote-pages') {
        const catalogue = resolve('content/daily-quotes.json');
        this.addWatchFile(catalogue);
        const { quotes }: { quotes: Quote[] } = JSON.parse(await readFile(catalogue, 'utf8'));
        if (quotes.length !== keys.length || quotes.some((q,i) => q.id.slice(-16) !== keys[i])) throw Error('QUOTE_INDEX_ORDER');
        const groups = overlappingQuotes(quotes);
        if (id === '\0reading-quote-overlaps') {
          const hashes = groups.map(group => group.map(i => createHash('sha256').update(quotes[i].text).digest('hex')));
          return 'export default ' + JSON.stringify(hashes) + ';';
        }
        return 'export const overlaps = ' + JSON.stringify(groups) + '; export default ' + JSON.stringify(keys.join(' ')) + '.split(" ");';
      }
      const ranges: [string, number, number][] = [];
      const size = 64, digests: string[] = [];
      for (const [position, item] of index.entries()) {
        if (item.chunk !== String(Math.floor(position / size)).padStart(3, '0')) throw Error('QUOTE_CHUNK_ORDER');
        if (position % size === 0) {
          const sequence = keys.slice(position, position + size).join('');
          digests.push(createHash('sha256').update(sequence).digest('hex'));
        }
        if (!item.eligible) continue;
        const last = ranges.at(-1);
        if (last && last[0] === item.pageTitle && last[1] + last[2] === position) last[2]++;
        else ranges.push([item.pageTitle, position, 1]);
      }
      return 'export default ' + JSON.stringify({ ranges, size, digests }) + ';';
    },
  };
}
