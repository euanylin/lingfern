import { readFile } from 'node:fs/promises';
import { liveQuery } from 'dexie';
import { describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import type { CommunityPackageRecord } from '../src/data/db';
import { rankDictionarySuggestions, lookupDictionary, lookupDictionarySense, suggestDictionary } from '../src/shared/dictionary';

describe('dictionary suggestions', () => {
  it('puts an exact entry first, then closer spellings and prefixes, with a 64-item cap', () => {
    const words = ['application', 'apply', 'aple', 'apples', 'apple'];
    const matches = rankDictionarySuggestions('  APPLE  ', words);
    expect(matches[0]).toBe('apple');
    expect(matches[1]).toBe('apples');
    expect(rankDictionarySuggestions('apple', [...words, ...Array.from({ length: 80 }, (_, index) => `apple${index}`)])).toHaveLength(64);
    expect(rankDictionarySuggestions('', words)).toEqual([]);
  });

  it('keeps phrases and accented terms queryable', () => {
    expect(rankDictionarySuggestions('front desk', ['desk', 'front desk', 'front door'])[0]).toBe('front desk');
    expect(rankDictionarySuggestions('cafe', ['coffee', 'café'])).toContain('café');
    expect(rankDictionarySuggestions('driver’s license', ["driver's license"])).toEqual(["driver's license"]);
  });
});

for (const failure of ['offline', 'invalid']) it(`bundled course lookup survives ${failure} dictionary resources without inventing other entries`, async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { if (failure === 'offline') throw new Error('OFFLINE'); return new Response('null'); }));
  try {
    expect((await suggestDictionary('provided'))[0]).toBe('provided');
    const entry = await lookupDictionary('provided');
    expect(entry.course[0].definition).toContain('Only if a stated condition is met');
    expect(entry.senses).toEqual([]);
    const request = await lookupDictionary('call me');
    expect(request.course[0].definition).toContain('With a name after it');
    expect(request.course[0].definition).toContain('phone you');
    expect(request.course[0].senseId).toBeNull();
    expect(request.senses).toEqual([]);
    if (failure === 'offline') await expect(lookupDictionary('zebrawordnotincourse')).rejects.toThrow('OFFLINE');
  } finally { vi.unstubAllGlobals(); }
});


it('finds bundled course phrases beside an older installed index without duplicate suggestions', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(['call', 'calling', 'provided']))));
  try {
    expect((await suggestDictionary('call me'))[0]).toBe('call me');
    const provided = await suggestDictionary('provided');
    expect(provided.filter(term => term === 'provided')).toHaveLength(1);
    expect(provided).toHaveLength(new Set(provided).size);
  } finally { vi.unstubAllGlobals(); }
});

it('bounded suggestion distances preserve full-matrix rankings across varied words and accents', () => {
  const word = fc.array(fc.constantFrom(...'abcdefé -'), { minLength: 1, maxLength: 18 }).map(chars => chars.join(''));
  function distance(a: string, b: string) {
    const matrix = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i ? j ? 0 : i : j));
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]));
    return matrix[a.length][b.length];
  }
  fc.assert(fc.property(word.filter(value => /^[a-zé][a-zé -]*$/.test(value.trim())), fc.array(word, { maxLength: 90 }), (raw, headwords) => {
    const term = raw.trim().replace(/\s+/g, ' '), limit = Math.min(4, Math.max(2, Math.ceil(term.length / 3)));
    const expected = headwords.map(word => ({ word, prefix: word.startsWith(term), distance: word.startsWith(term) ? word.length - term.length : distance(term, word) }))
      .filter(match => match.prefix || match.distance <= limit)
      .sort((a, b) => a.distance - b.distance || Number(b.prefix) - Number(a.prefix) || a.word.localeCompare(b.word, 'en')).slice(0, 64).map(match => match.word);
    expect(rankDictionarySuggestions(raw, headwords)).toEqual(expected);
  }), { numRuns: 400, seed: 61020 });
});

it('prioritises inspected course senses without assigning swimming-pool equivalence', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(await readFile('public' + url, 'utf8'))));
  try {
    for (const [term, id] of [['book', 'book%1:06:00::'], ['record', 'record%2:32:01::'], ['work out', 'work_out%2:29:00::'], ['upstairs', 'upstairs%4:02:00::'], ['request', 'request%1:10:01::'], ['concession', 'concession%1:10:02::'], ['show', 'show%1:04:00::']]) {
      const result = await lookupDictionary(term);
      expect(result.senses[0].id).toBe(id);
      expect(result.course[0].senseId).toBe(id);
      expect(result.senses.length).toBeGreaterThan(1);
    }
    for (const term of ['pool', 'awesome', 'link', 'roommate']) expect((await lookupDictionary(term)).course[0].senseId).toBeNull();
    const cafe = await lookupDictionary(' CAFE\u0301 ');
    expect(cafe.term).toBe('café');
    expect(cafe.matched).toBe('cafe');
    expect(cafe.senses.map(sense => sense.id)).toEqual(['cafe%1:06:00::']);
    expect(await lookupDictionarySense(cafe.senses[0].id)).toEqual({ term: 'cafe', definition: cafe.senses[0].definition });
    expect((await lookupDictionary('résumé')).senses.some(sense => sense.id.startsWith('resume%'))).toBe(false);
    for (const [printed, headword] of [['driver’s license', "driver's license"], ['well‑being', 'well-being']]) {
      const result = await lookupDictionary(printed);
      expect(result.matched).toBe(headword);
      expect(result.senses.length).toBeGreaterThan(0);
    }
  } finally { vi.unstubAllGlobals(); }
});

it('keeps installed dictionary fallback profile-scoped when the built-in lookup fails', async () => {
  const { communityPacks } = await import('../src/data/db');
  const { lookupLocalDictionary } = await import('../src/data/communityInstall');
  const profileId = 'dictionary-fallback-latency', hash = 'a'.repeat(64);
  await communityPacks.put({ profileId, hash, id: 'synthetic-dictionary', lessons: [], sources: [], dictionary: [{ term: 'zsynthetic', definition: 'Synthetic installed meaning.', example: 'Synthetic example.', sourceId: 'synthetic' }], state: 'ready', installedAt: new Date().toISOString() });
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('OFFLINE'); }));
  try {
    const result = await lookupLocalDictionary(profileId, ' ZSYNTHETIC ');
    expect(result.term).toBe('zsynthetic');
    expect(result.senses).toEqual([]);
    expect(result.community.map(entry => entry.definition)).toEqual(['Synthetic installed meaning.']);
    await expect(lookupLocalDictionary('another-profile', 'zsynthetic')).rejects.toThrow('OFFLINE');
  } finally { vi.unstubAllGlobals(); await communityPacks.delete([profileId, hash]); }
});

it.each([true, false])('reads installed terms in package order with a source index available: %s', async indexed => {
  const { communityPacks } = await import('../src/data/db');
  const { communityDictionary, communityDictionaryTerms } = await import('../src/data/communityInstall');
  const profileId = 'local-terms', other = profileId + '-other', hash = (id: string) => id.repeat(64);
  const pack = (id: string, words: string[]): CommunityPackageRecord => ({
    profileId, hash: hash(id), id, state: 'ready', installedAt: '2026-01-01T00:00:00Z', lessons: [],
    sources: [{ id, title: 'Source ' + id, author: 'Author', license: 'Test', attribution: 'Test' }],
    dictionary: words.map(term => ({ term, definition: id, example: term, sourceId: id })),
  });
  await communityPacks.bulkPut([
    pack('e', ['FERN', 'leaf']), pack('b', []), pack('d', []),
    { ...pack('a', ['Tree', 'fern']), corpus: { version: 1, records: [], failures: [] } },
    { ...pack('c', ['Fern', 'branch']), state: 'staged' },
    { ...pack('a', ['other']), profileId: other },
  ]);
  const index = vi.fn(() => {
    if (!indexed) throw new Error('MISSING_CHUNK');
    return { default: { [hash('b')]: 'reading', [hash('d')]: 'listening' } };
  });
  vi.doMock('virtual:source-only-packs', index);
  const reads = vi.spyOn(communityPacks, 'bulkGet');
  const snapshots: string[][] = [];
  try {
    expect(await communityDictionaryTerms('empty-profile')).toEqual([]);
    expect(index).not.toHaveBeenCalled();
    expect((await communityDictionary(profileId, ' fern ')).map(entry => entry.source)).toEqual(['Source a', 'Source e']);
    expect(await communityDictionaryTerms(profileId)).toEqual(['tree', 'fern', 'leaf']);
    const expected = (indexed ? ['a', 'c', 'e'] : ['a', 'b', 'c', 'd', 'e']).map(id => [profileId, hash(id)]);
    expect(reads.mock.calls.map(([keys]) => keys)).toEqual([expected, expected]);
    const subscription = liveQuery(() => communityDictionaryTerms(profileId)).subscribe(terms => snapshots.push(terms));
    try {
      await vi.waitFor(() => expect(snapshots.at(-1)).toEqual(['tree', 'fern', 'leaf']));
      await communityPacks.update([profileId, hash('c')], { state: 'ready' });
      await vi.waitFor(() => expect(snapshots.at(-1)).toEqual(['tree', 'fern', 'branch', 'leaf']));
      await communityPacks.delete([profileId, hash('a')]);
      await vi.waitFor(() => expect(snapshots.at(-1)).toEqual(['fern', 'branch', 'leaf']));
      await communityPacks.add(pack('a', ['Root']));
      await vi.waitFor(() => expect(snapshots.at(-1)).toEqual(['root', 'fern', 'branch', 'leaf']));
    } finally { subscription.unsubscribe(); }
  } finally {
    reads.mockRestore();
    vi.doUnmock('virtual:source-only-packs');
    await communityPacks.where('profileId').anyOf([profileId, other]).delete();
  }
});
