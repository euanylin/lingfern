import sources from 'virtual:history-sources';

type Source = { title: string; pack: string; excerpts: string[] };
const byRoot = new Map<string, Source[]>();
for (const [key, title, pack, excerpts] of sources.rows) {
  const matches = byRoot.get(key) ?? [];
  matches.push({ title, pack: sources.packages[pack], excerpts });
  byRoot.set(key, matches);
}

// A source label is display metadata, never evidence of a matching lesson snapshot.
export function historySource(skill: string, rootId: string, itemId: string, packageId?: string): { title: string; pack?: string } | undefined {
  const matches = byRoot.get(skill + ':' + rootId);
  if (!matches) return;
  if (packageId) return matches.find(source => source.pack === packageId);
  if (matches.length === 1) return matches[0];
  const prefix = /^corpus-([a-f0-9]{16})/.exec(itemId)?.[1];
  const exact = prefix ? matches.filter(source => source.excerpts.includes(prefix)) : [];
  if (exact.length === 1) return exact[0];
  if (matches.every(source => source.title === matches[0].title)) return { title: matches[0].title };
}
