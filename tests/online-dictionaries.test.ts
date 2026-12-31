import { describe, expect, it } from 'vitest';
import { cambridgeGrammarUrl, defaultOnlineDictionary, lookupLabel, onlineDictionaries, onlineDictionaryUrl } from '../src/app/onlineDictionaries';

describe('external dictionary URLs', () => {
  it('keeps a fixed HTTPS host and the exact trimmed query for every provider', () => {
    const terms = ['apple', 'direct', 'take off', "don't", 'well-being', 'US', 'us', 'café', 'zzzxxyyqq', '  apple  ', 'a&b#c?d/e'];
    for (const dictionary of onlineDictionaries) for (const input of terms) {
      const url = new URL(onlineDictionaryUrl(input, dictionary.id)!);
      expect(url.protocol).toBe('https:');
      expect(url.hostname).toBe(dictionary.domain);
      expect(url.username).toBe('');
      expect(url.password).toBe('');
      const query = dictionary.id === 'merriam-webster' ? decodeURIComponent(url.pathname.slice('/dictionary/'.length)) : url.searchParams.get(dictionary.id === 'wiktionary' ? 'search' : 'q');
      expect(query).toBe(input.trim());
    }
    expect(onlineDictionaryUrl('')).toBeUndefined();
    expect(onlineDictionaryUrl(' \t ')).toBeUndefined();
  });

  it('preserves the literal query in both word orders', () => {
    const term = "Price $$, $&, $\x60, $' and {dictionary}";
    expect(lookupLabel('{query} in {dictionary}', 'Cambridge', term)).toBe(term + ' in Cambridge');
    expect(lookupLabel('{dictionary} · {query}', 'Oxford', term)).toBe('Oxford · ' + term);
  });

  it('keeps complete characters around a damaged UTF-16 unit', () => {
    const word = '冰\ud800😀\udfff';
    const expected = '冰\ufffd😀\ufffd';
    for (const dictionary of onlineDictionaries) {
      expect(onlineDictionaryUrl(word, dictionary.id)).toBe(onlineDictionaryUrl(expected, dictionary.id));
    }
    expect(new URL(cambridgeGrammarUrl(word)).searchParams.get('q')).toBe(expected);
  });

  it('falls back to Cambridge for missing and invalid defaults', () => {
    expect(defaultOnlineDictionary()).toBe('cambridge');
    expect(defaultOnlineDictionary('unexpected')).toBe('cambridge');
    expect(onlineDictionaryUrl('apple', 'unexpected')).toBe(onlineDictionaryUrl('apple', 'cambridge'));
  });
});
