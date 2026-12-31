import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import pages from 'virtual:daily-quote-pages';
import ids, { overlaps } from 'virtual:daily-quote-ids';
import readingOverlaps from 'virtual:reading-quote-overlaps';
import { overlappingQuotes } from '../scripts/quote-index';
import catalogue from '../content/daily-quotes-runtime.json';
import index from '../content/daily-quote-index.json';
import calendar from '../content/quote-calendar.json';
import { dailyQuote } from './fixtures/dailyQuoteReference';
import { dailyQuoteOnDemand } from '../src/core/dailyQuoteOnDemand';
import { readableQuotation } from '../src/shared/quoteLanguage';
import exclusions from '../content/daily-quote-exclusions.json';

it('retains every full display record exactly once and derives the same eligibility and order', () => {
  const chunks = readdirSync('content/daily-quote-chunks').sort().flatMap(name => JSON.parse(readFileSync('content/daily-quote-chunks/' + name, 'utf8')));
  expect(chunks).toEqual(catalogue.quotes);
  const normalize = (text: string) => text.normalize('NFKC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('en');
  expect(new Set(catalogue.quotes.map(quote => normalize(quote.text))).size).toBe(catalogue.quotes.length);
  expect(new Set(index.map(quote => quote.id)).size).toBe(index.length);
  expect(index.every(quote => /^[a-f0-9]{16}$/.test(quote.id))).toBe(true);
  expect(index).toEqual(catalogue.quotes.map((quote, position) => ({ id: quote.id.slice(-16), pageTitle: quote.pageTitle, chunk: String(Math.floor(position / 64)).padStart(3, '0'), eligible: readableQuotation(quote.text) && !exclusions.some(exclusion => quote.id === exclusion.id || normalize(quote.text) === normalize(exclusion.text)) })));
});

it('keeps every eligible position, previous ID and chunk in the compact index', () => {
  expect(ids).toEqual(index.map(item => item.id));
  const available = pages.ranges.flatMap(([pageTitle, start, count]) =>
    Array.from({ length: count }, (_, offset) => [pageTitle, start + offset]));
  expect(available).toEqual(index.flatMap((item, position) => item.eligible ? [[item.pageTitle, position]] : []));
  const chunks = readdirSync('content/daily-quote-chunks').sort();
  expect(pages.digests).toHaveLength(chunks.length);
  for (const [i, name] of chunks.entries()) {
    const entries: { id: string }[] = JSON.parse(readFileSync('content/daily-quote-chunks/' + name, 'utf8'));
    const sequence = entries.map(entry => entry.id.slice(-16)).join('');
    expect(createHash('sha256').update(sequence).digest('hex')).toBe(pages.digests[i]);
  }
});

it('checks exact IDs when the browser does not expose SubtleCrypto', async () => {
  const date = new Date(2026, 2, 1, 12);
  vi.stubGlobal('crypto', {});
  try {
    expect(await dailyQuoteOnDemand(date, undefined, () => .63)).toEqual(dailyQuote(date, undefined, () => .63));
  } finally { vi.unstubAllGlobals(); }
});

describe('on-demand selection preserves current calendar, random draws, previous exclusion and complete credits', () => {
  it('uses the same ordered random draws for ordinary and exact-calendar selections', async () => {
    for (const date of [new Date(2026, 0, 1, 12), new Date(2026, 2, 1, 12), new Date(2026, 9, 30, 12)]) {
      const previous = dailyQuote(date, undefined, () => .37)?.quote.id;
      for (const prior of [undefined, previous]) {
        const values = [0, .73, .19, .99];
        let directIndex = 0, demandIndex = 0;
        const directDraw = vi.fn(() => values[directIndex++]), demandDraw = vi.fn(() => values[demandIndex++]);
        const expected = dailyQuote(date, prior, directDraw);
        expect(await dailyQuoteOnDemand(date, prior, demandDraw)).toEqual(expected);
        expect(demandDraw).toHaveBeenCalledTimes(directDraw.mock.calls.length);
        expect(demandIndex).toBeGreaterThanOrEqual(2);
      }
    }
  });
  for (let month = 0; month < 12; month++) it(`month ${month + 1} has identical selections`, async () => {
    const dates = new Set([`${String(month + 1).padStart(2, '0')}-01`, ...calendar.filter(event => Number(event.date.slice(0, 2)) === month + 1).map(event => event.date)]);
    for (const date of dates) for (const draw of [0, .37, .999999]) {
      const now = new Date(2026, month, Number(date.slice(3)), 12);
      const previous = dailyQuote(now, undefined, () => draw)?.quote.id;
      for (const prior of [undefined, previous, 'unknown-old-quote', previous?.slice(-16), previous?.replace('wikiquote-', 'unknown-')]) expect(await dailyQuoteOnDemand(now, prior, () => draw)).toEqual(dailyQuote(now, prior, () => draw));
    }
  }, 30000);
});

it('groups outer punctuation at the same source span only', () => {
  const source = { workId: 'work-1', sourceHash: 'edition-1', matchedStart: 10, matchedEnd: 28 };
  const row = (text: string, override: Partial<typeof source> = {}) =>
    ({ id: text, text, rightsEvidence: { ...source, ...override } });
  const records = [
    row("I can't stay here."), row('“I can’t stay here”', { matchedStart: 9 }), row("I can't stay here;"),
    row("I can't stay here?"), row("I can't stay here!"), row("I can't stay here.", { workId: 'work-2' }),
    row("I can't stay here.", { sourceHash: 'edition-2' }), row("I can't stay here.", { matchedStart: 12, matchedEnd: 30 }),
    row("I can't, stay here."), row('I cant stay here.'),
  ];
  expect(overlappingQuotes(records)).toEqual([[0,1,2]]);
});

it('excludes either spelling of the previous quote without changing the passage hashes', async () => {
  const { quotes } = catalogue;
  const wording = (text: string) => text.replace(/\s+/g,' ').trim().replaceAll('’', "'")
    .replace(/^["“]|["”]$/g,'').replace(/[.;]$/,'');
  const expected = new Map<string, number[]>();
  quotes.forEach(({ text }, index) => {
    const key = wording(text);
    expected.set(key,[...expected.get(key) ?? [],index]);
  });
  expect(overlaps).toEqual([...expected.values()].filter(group => group.length > 1));
  expect(overlaps.length).toBeGreaterThan(0);
  expect(readingOverlaps).toEqual(overlaps.map(group => group.map(i =>
    createHash('sha256').update(quotes[i].text).digest('hex'))));
  for (const group of overlaps) for (const first of group) for (const other of group) {
    if (first === other) continue;
    const remaining = quotes.filter((_, i) => i !== first && index[i].eligible);
    const pages = [...new Set(remaining.map(q => q.pageTitle))];
    const title = quotes[other].pageTitle, page = remaining.filter(q => q.pageTitle === title);
    const draws = [(pages.indexOf(title) + .5) / pages.length, (page.indexOf(quotes[other]) + .5) / page.length];
    const next = await dailyQuoteOnDemand(new Date(2026,6,2,12), quotes[first].id, () => draws.shift()!);
    expect(next).toBeDefined();
    expect(wording(next!.quote.text)).not.toBe(wording(quotes[first].text));
  }
});
