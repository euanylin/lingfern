import retainedListening from '../../content/corpus/retained-listening-packs.json';

// Count each skill separately per profile, including both banks in mixed ZIPs.
export const maxInstalledCorpusBanks = 512;
export const customCorpusLimit = 100;
export type CorpusSkill = 'reading' | 'listening';
type Source = { skill: CorpusSkill; id: string; sha256: string };
type Owner = { id: string; hash: string; corpus?: unknown; spoken?: unknown; state?: 'staged' | 'ready' };

// Earlier recordings can still play in saved lessons when a new draw excludes them.
export function corpusBankKind(pack: Owner, skill: CorpusSkill, sources: readonly Source[]) {
  if (pack.state === 'staged' || !(skill === 'reading' ? pack.corpus : pack.spoken)) return;
  const source = sources.find(entry => entry.skill === skill && entry.id === pack.id);
  if (source?.sha256 === pack.hash) return 'site';
  if (skill === 'listening') {
    if (source) return;
    if (retainedListening.records.some(entry => entry.id === pack.id && entry.sha256 === pack.hash)) return 'site';
  }
  return 'custom';
}
