import { z } from 'zod';
import { normalizeWithPhonetics } from './graphemes';
import { treeDiagramSchema } from './tree-diagram';

const termSchema = z.string().trim().min(1).max(80).regex(/^[^\p{C}]+$/u);
export const lookupBaseSchema = z.object({
  kind: z.enum(['dictionary', 'grammar', 'ipa', 'tree']),
  term: termSchema,
  lookedUpAt: z.iso.datetime(),
  // IndexedDB preserves undefined fields from native analyzers, including in pending trees.
  diagram: treeDiagramSchema.transform(tree => JSON.parse(JSON.stringify(tree)) as typeof tree).optional(),
}).strict();
export const lookupRecordSchema = lookupBaseSchema.superRefine((record, ctx) => {
  if (record.kind === 'tree' && !record.diagram) ctx.addIssue({ code: 'custom', message: 'Tree lookups require a diagram' });
  if (record.kind !== 'tree' && record.diagram) ctx.addIssue({ code: 'custom', message: 'Only tree lookups include a diagram' });
});
export const lookupHistoryLimit = 100;
export const lookupHistorySchema = z.array(lookupRecordSchema).max(lookupHistoryLimit);
export type LookupRecord = z.infer<typeof lookupRecordSchema>;

// Single-unit compatibility forms survive sync but cannot occur in normalized input.
// Prefer visible hyphens on older readers. Decode stored terms only.
const markers = ['\u2011\ufe63', '\ufe68\ufe61', '\ufe56\ufe55', '\ufe64\ufe65', '\uff5c\uff0f'];
const storedJoiner = new RegExp('(?<=[\\p{L}\\p{M}])[' + markers.join('') + '](?=\\p{L})', 'gu');
const foldedMarkers = new Set((markers.join('') + '\ufe6b').normalize('NFKC'));

export function mayAliasTreeTerm(term: string) {
  const folded = term.normalize('NFKC');
  // Full-length names have no room for a disambiguating prefix.
  return term.length === 80 || folded !== term || [...folded].some(char => foldedMarkers.has(char));
}

export function treeHistoryTerm(title: string, pair = markers[0]) {
  return normalizeWithPhonetics(title).trim().replace(/\s+/g, ' ')
    .replace(/(?<=[\p{L}\p{M}])[\u200c\u200d](?=\p{L})/gu, mark => pair[mark === '\u200c' ? 0 : 1]);
}
export function treeHistoryTitle(term: string) {
  return term.replace(/^\ufe6b+(?=[^\ufe6b])/u, '').replace(storedJoiner,
    mark => markers.some(pair => pair[0] === mark) ? '\u200c' : '\u200d');
}

// Older clients fold both punctuation and phonetic modifiers.
export function availableTreeTerm(title: string, existing: Pick<LookupRecord, 'kind' | 'term'>[]) {
  const wanted = lookupKey({ kind: 'tree', term: title });
  const legacy = (term: string) => lookupKey({ kind: 'tree', term: term.normalize('NFKC') });
  const occupied = new Set(existing.filter(row => row.kind === 'tree' && storedLookupKey(row) !== wanted)
    .map(row => legacy(row.term)));
  // Leave the plain spelling available if "ph" is saved after "pʰ".
  const plain = treeHistoryTerm(title);
  const reserve = plain.length < 80 && legacy(title) !== wanted;
  for (const pair of markers) {
    const term = treeHistoryTerm(title, pair);
    const candidate = reserve ? '\ufe6b' + term : term;
    if (!occupied.has(legacy(candidate))) return candidate;
  }
  // A literal punctuation mark can also arrive after an encoded title.
  for (let term = '\ufe6b' + plain; term.length <= 80; term = '\ufe6b' + term) {
    if (!occupied.has(legacy(term))) return term;
  }
  throw new Error('TREE_NAME_CONFLICT');
}

export function lookupKey(record: Pick<LookupRecord, 'kind' | 'term'>) {
  const normalized = record.kind === 'tree' ? normalizeWithPhonetics(record.term)
    : record.term.normalize(record.kind === 'ipa' ? 'NFC' : 'NFKC');
  const term = normalized.trim().replace(/\s+/g, ' ');
  return JSON.stringify([record.kind, record.kind === 'ipa' ? term : term.toLocaleLowerCase('en')]);
}

export function storedLookupKey(record: Pick<LookupRecord, 'kind' | 'term'>) {
  return lookupKey(record.kind === 'tree' ? { kind: 'tree', term: treeHistoryTitle(record.term) } : record);
}
