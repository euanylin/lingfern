import { agentLabel } from '../../shared/apiSettings';
import { gradeScore, type SavedGrade } from '../../shared/aiGrading';
import type { Locale } from '../../shared/locale';
import { copy } from '../i18n';
import { apiCopy } from './copy';

export function GradeDetails({ grade, locale }: { grade: SavedGrade; locale: Locale }) {
  const t = apiCopy[locale], app = copy[locale], score = gradeScore(grade);
  const agent = agentLabel(grade.model);
  const verdict = score.points === score.total ? app.correct : score.points === 0 ? app.incorrect : t.partial;
  return <div className="api-grade-result">
    <p><strong>{t.gradeScore} {score.points}/{score.total} · {verdict}</strong> <bdi>{agent ? agent+(grade.model.startsWith('mcp/external/')?'':' · MCP') : grade.model}</bdi></p>
    <ol>{grade.criteria.map((criterion, index) => <li key={index}>({criterion.points}/1) {criterion.reason}</li>)}</ol>
    {grade.advice && <p>{grade.advice}</p>}
  </div>;
}
