import type catalogue from '../../content/daily-quotes-runtime.json';
import pages from 'virtual:daily-quote-pages';
import { resourceDigest } from '../data/resourceBytes';
import { selectDailyQuote } from './dailyQuoteSelection';

type Quote = typeof catalogue.quotes[number];
const chunks = import.meta.glob<{ default: Quote[] }>('../../content/daily-quote-chunks/*.json');
const index = pages.ranges.flatMap(([pageTitle, start, count]) =>
  Array.from({ length: count }, (_, offset) => ({ pageTitle, position: start + offset })));

export async function dailyQuoteOnDemand(date: Date, previous?: string, draw?: () => number) {
  const prior = previous && /^wikiquote-[a-f0-9]{64}$/.test(previous) ? previous.slice(-16) : undefined;
  const keys = prior || !globalThis.crypto?.subtle ? await import('virtual:daily-quote-ids') : undefined;
  const ids = keys?.default;
  const skip = prior && ids ? ids.indexOf(prior) : -1;
  const excluded = keys?.overlaps.find(group => group.includes(skip)) ?? [skip];
  const selected = selectDailyQuote(skip < 0 ? index : index.filter(quote => !excluded.includes(quote.position)), date, draw);
  if (!selected) return undefined;
  const { position, pageTitle } = selected.quote, chunk = Math.floor(position / pages.size);
  const records = (await chunks[`../../content/daily-quote-chunks/${String(chunk).padStart(3, '0')}.json`]()).default;
  const quote = records[position % pages.size];
  if (!quote || quote.pageTitle !== pageTitle) throw new Error('QUOTE_CHUNK_INTEGRITY');
  // With no ID list, verify the selected chunk's entire ordered sequence of keys.
  const valid = ids ? quote.id.slice(-16) === ids[position]
    : await resourceDigest(new TextEncoder().encode(records.map(item => item.id.slice(-16)).join(''))) === pages.digests[chunk];
  if (!valid) throw new Error('QUOTE_CHUNK_INTEGRITY');
  return { ...selected, quote };
}
