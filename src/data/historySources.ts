import sentenceSources from '../../public/audio/a1-sentences/SENTENCES.json';
import sources from 'virtual:history-sources';
import retainedListening from '../../content/corpus/retained-listening-packs.json';

type Source = { title: string; pack: string; excerpts: string[] };
const byRoot = new Map<string, Source[]>();
for (const [key, title, pack, excerpts] of sources.rows) {
  const matches = byRoot.get(key) ?? [];
  matches.push({ title, pack: sources.packages[pack], excerpts });
  byRoot.set(key, matches);
}

// A source label is display metadata, never evidence of a matching lesson snapshot.
export function historySource(skill: string, rootId: string, itemId: string, packageId?: string,
  installed?: (pack: string) => boolean): { title: string; pack?: string; builtIn?: true } | undefined {
  // A full session carries the material ID, a summary the question ID.
  const sentence = skill === 'reading' && !packageId && /^corpus-([a-f0-9]{64})(?:-rpol)?$/.exec(itemId);
  if (sentence) {
    const source = sentenceSources.find(row => row.rootId === rootId && row.audio.sha256 === sentence[1]);
    if (source) return { title: source.title, builtIn: true };
  }
  if (itemId.endsWith('-rpol')) return;
  const matches = byRoot.get(skill + ':' + rootId);
  if (!matches) return;
  if (packageId) {
    const exact = matches.find(source => source.pack === packageId);
    if (exact || skill !== 'listening') return exact;
    const replacement = retainedListening.records.find(row => row.sha256 === packageId)?.replacementSha256;
    const clip = /^corpus-([a-f0-9]{64})$/.exec(itemId)?.[1];
    if (!replacement || !clip) return;
    return matches.find(source => source.pack === replacement && source.excerpts.includes(clip));
  }
  if (matches.length === 1) return matches[0];
  const id = /^corpus-([a-f0-9]{16,64})/.exec(itemId)?.[1];
  const exact = id ? matches.filter(source => source.excerpts.includes(id.slice(0, 16))) : [];
  if (id && (skill === 'reading' || !exact.length)) {
    // Shared prefixes are indexed with full IDs, even for a shortened question ID.
    const full = new Set(matches.flatMap(source => source.excerpts.filter(key => key.length === 64 && key.startsWith(id))));
    if (full.size > 1) return;
    const copies = matches.filter(source => source.excerpts.some(key => full.has(key)));
    if (copies.length) return copies.find(source => installed?.(source.pack)) ?? copies[0];
  }
  if (exact.length === 1) return exact[0];
  if (matches.every(source => source.title === matches[0].title)) return { title: matches[0].title };
}
