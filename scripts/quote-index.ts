import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

// Only returning readers need the full ID list to exclude their previous quotation.
export function quoteIndexModule(): Plugin {
  const pages = 'virtual:daily-quote-pages', ids = 'virtual:daily-quote-ids';
  return {
    name: 'daily-quote-index',
    resolveId(source) {
      if (source === pages || source === ids) return '\0' + source.slice('virtual:'.length);
    },
    async load(id) {
      if (id !== '\0daily-quote-pages' && id !== '\0daily-quote-ids') return;
      const path = resolve('content/daily-quote-index.json');
      this.addWatchFile(path);
      const index: typeof import('../content/daily-quote-index.json') = JSON.parse(await readFile(path, 'utf8'));
      const keys = index.map(item => item.id);
      if (id === '\0daily-quote-ids') return 'export default ' + JSON.stringify(keys.join(' ')) + '.split(" ");';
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
