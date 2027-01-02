import type { TreeWork } from '../../data/treeDraft';
import { normalizeWithPhonetics } from '../../shared/graphemes';

export function savedTreeWork(works: readonly TreeWork[], id: string, term: string, diagram: TreeWork['diagram']) {
  const snapshot = JSON.stringify(diagram);
  const linked = works.filter(item => item.snapshotId === id && JSON.stringify(item.diagram) === snapshot);
  const exact = linked.find(item => item.title === term);
  if (exact) return exact;
  if (linked.length !== 1) return;
  const [work] = linked;
  const title = work.title?.normalize().trim().replace(/\s+/g, ' ');
  if (title === term) return work;
  // Older clients also folded phonetic modifier letters.
  if (title && normalizeWithPhonetics(title) === title && title.normalize('NFKC') === term
    && title.replace(/\p{Lm}/gu, letter => letter.normalize('NFKC')) === term) return work;
}
