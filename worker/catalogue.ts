import records from '../content/corpus/catalogue.json';
import type { TeachingSummary } from './mcp';

// Expose only public source titles.
export const publicTeachingCatalogue: readonly TeachingSummary[] = records.map(source => ({
  id: source.id, title: source.title, goal: 'Locate original wording and support a short interpretation using source evidence.',
  goalId: 'source-wording-and-summary', level: 'B2', skill: 'reading', reviewStatus: 'draft',
}));
