import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import { lookupDictionary, lookupDictionarySense, normaliseTerm, suggestDictionary } from '../src/shared/dictionary';
import { lookupHistoryUrl, readLookupHistory, recordLookup } from '../src/data/lookupHistory';
import { exportBackup, importBackup, inspectBackup } from '../src/data/backup';
import { projectMemories, saveSense } from '../src/data/memory';
import { appendSyncEvent } from '../src/data/sync';
import symbolTerms from '../src/shared/dictionary-symbols.json';

const terms = [
  ['24/7', '24/7'], ['ＫＭ／Ｈ', 'km/h'], ['A/C', 'a/c'], ['TCP/IP', 'tcp/ip'],
  ['On/Off Switch', 'on/off switch'], ['LGBTQIA＋', 'lgbtqia+'], ['’hood', "'hood"], ['.22 caliber', '.22 caliber'],
];

it.each(['offline', 'invalid'])('keeps only course suggestions when the index is %s', async failure => {
  vi.resetModules();
  const { suggestDictionary } = await import('../src/shared/dictionary');
  vi.stubGlobal('fetch', async () => {
    if (failure === 'offline') throw new Error('OFFLINE');
    return new Response('null');
  });
  try {
    expect(await suggestDictionary('24/7')).toEqual([]);
    expect(await suggestDictionary('on/')).toEqual([]);
    expect((await suggestDictionary('provided'))[0]).toBe('provided');
  } finally { vi.unstubAllGlobals(); }
});

it('finds punctuated OEWN terms in suggestions, buckets and synced sense IDs', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    for (const [query, word] of [...terms, ...symbolTerms.map(term => [term, term])]) {
      expect((await suggestDictionary(query))[0], query).toBe(word);
      const entry = await lookupDictionary(query);
      expect(entry.matched).toBe(word);
      const [sense] = entry.senses;
      expect(await lookupDictionarySense(sense.id)).toEqual({ term: word, definition: sense.definition });
    }
  } finally { vi.unstubAllGlobals(); }
});

it('completes symbol prefixes without accepting partial terms or punctuation alone', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    for (const [prefix, word] of [['24/', '24/7'], ['TCP/I', 'tcp/ip'], ['’h', "'hood"], ['.2', '.22'], ['on/off', 'on/off switch']]) {
      expect(normaliseTerm(prefix)).toBe('');
      expect((await suggestDictionary(prefix))[0], prefix).toBe(word);
    }
    for (const invalid of ['.', '/', '+', '’', 'x/', 'a//']) expect(await suggestDictionary(invalid)).toEqual([]);
  } finally { vi.unstubAllGlobals(); }
});

it('preserves dictionary history links and bookmarks through a profile backup', async () => {
  vi.stubGlobal('fetch', async (url: string) => new Response(await readFile('public' + url, 'utf8')));
  try {
    const profile = crypto.randomUUID();
    for (const word of ['tcp/ip', 'lgbt+', "'hood", '.22']) {
      const [sense] = (await lookupDictionary(word)).senses;
      expect(sense, word).toBeDefined();
      await recordLookup(profile, 'dictionary', word);
      await saveSense(profile, sense.id, word, sense.definition);
    }
    const restored = await importBackup(await inspectBackup(await exportBackup(profile)));
    const history = await readLookupHistory(restored);
    expect(history.map(row => row.term)).toEqual(['.22', "'hood", 'lgbt+', 'tcp/ip']);
    for (const row of history) {
      const query = new URL(lookupHistoryUrl(row), 'https://example.test').searchParams.get('q');
      expect(query).toBe(row.term);
      expect((await lookupDictionary(query!)).senses.length).toBeGreaterThan(0);
    }
    expect((await projectMemories(restored)).items).toHaveLength(4);
    const other = crypto.randomUUID();
    await appendSyncEvent(other, { type: 'saved_item', payload: { memoryId: '24/7%1:28:00::', saved: true } });
    expect((await projectMemories(other)).items.map(row => row.term)).toEqual(['24/7']);
  } finally { vi.unstubAllGlobals(); }
});

it('keeps the length and punctuation limits on dictionary input', () => {
  expect(normaliseTerm('a'.repeat(80))).toHaveLength(80);
  for (const value of ['a'.repeat(81), 'x/y', 'x+', "'xyz", '.99', '.', '/', '+', '’', '...//++', ' / ', '+x', '.x', '/x', 'a/', 'a//b', 'a/../b', 'a+b', 'a++', 'a\u0000b']) {
    expect(normaliseTerm(value), value).toBe('');
  }
});
