import { useLayoutEffect, useState } from 'react';
import type { Attempt, Session } from '../../data/db';
import { agentLabel } from '../../shared/apiSettings';
import { gradeScore, type SavedGrade } from '../../shared/aiGrading';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import { copy } from '../i18n';
import { modelLabel } from './agent';
import { FastMode } from './FastMode';
import { apiCopy } from './copy';
import { credentialName, useApiSettings } from './useApiSettings';
import { requestPracticeGrades } from './gradeRequest';
import { replyFailureText } from './provider';
import { useAssistantMcp } from './AssistantMcp';
import { useAssistantRequests } from './request';
import { SettingsPicker } from '../SettingsPicker';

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

export function usePracticeGrading({ session, owner, locale, online, attempts, onSaved, enabled }: {
  session: Session; owner: string; locale: Locale; online: boolean; attempts: Attempt[]; onSaved: (rows: Attempt[]) => void; enabled: boolean;
}) {
  const t = apiCopy[locale], w = messages('writing')[locale];
  const api = useApiSettings(session.profileId, session.lesson.skill, enabled && online);
  const [busy, setBusy] = useState(false);
  const selecting = api.switching;
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const requests = useAssistantRequests(session.profileId,api.active);
  const mcp = useAssistantMcp(locale,session.profileId,api,w,session.id + '/' + owner,() => requests.cancel());
  useLayoutEffect(() => {
    requests.cancel('scope');
    setError(''); setMessage('');
  }, [requests,session.id,owner]);
  const eligible = attempts.filter(attempt => attempt.correct === null && (typeof attempt.answer === 'string'
    ? !!attempt.answer.trim() : Array.isArray(attempt.answer) && attempt.answer.length > 0 && attempt.answer.every(item => !!item.trim())));
  const ungraded = eligible.filter(attempt => !attempt.aiGrade);
  const scores = eligible.flatMap(attempt => attempt.aiGrade ? [gradeScore(attempt.aiGrade)] : []);

  async function run(target: Attempt[]) {
    if (selecting || !online || !api.active || !enabled || !target.length) return;
    const operation = requests.begin(reason => {
      setBusy(false);
      if (reason !== 'scope') setMessage(t.cancelled);
    });
    if (!operation) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await requestPracticeGrades(session, owner, target, locale, api.active.item, api.active.credential, operation.signal, (rows, unable) => {
        if (!operation.current()) return;
        onSaved(rows);
        if (unable.length) setMessage(previous => [previous, ...unable].filter(Boolean).join(' · '));
      },mcp.keys,mcp.take(),api.fast);
    } catch (failure) {
      if (!operation.current()) return;
      setError(failure instanceof Error && failure.name === 'TimeoutError' ? t.timeout
        : failure instanceof Error && failure.message === 'AI_GRADE_INVALID' ? t.invalid
        : replyFailureText(failure, locale, t.failed));
    } finally {
      if (operation.finish()) setBusy(false);
    }
  }

  const controls = enabled && eligible.length > 0 && <section className="api-grade-controls" aria-label={t.grade} aria-busy={busy || (online && !api.ready)}>
    <h3>{t.grade}</h3>
    {scores.length > 0 && <p>{t.gradeScore} {scores.reduce((sum, score) => sum + score.points, 0)}/{scores.reduce((sum, score) => sum + score.total, 0)} · {scores.length}/{eligible.length} {t.graded}</p>}
    {!online ? <p>{t.offline}</p> : !api.ready ? <p role="status">{copy[locale].loading}</p> : api.available.length ? <>
      {api.active?<p>{t.sendsPractice}</p>:<p>{t.noModel}</p>}
      <div className="grade-model"><FastMode api={api} t={w} disabled={busy}/>
      <SettingsPicker variant="field" floating label={w.chooseModel} menuTitle={w.chooseModel} value={api.active?.id??''} display={api.active?undefined:w.chooseModel}
        disabled={busy || selecting} options={api.available.map(({ id, item, credential }) => ({ value: id, label: item.provider==='mcp' ? modelLabel(item,api.available) : item.model + ' · ' + credentialName(credential) }))}
        onChange={id => {
          setError('');
          void api.persistModel(id).catch(() => setError(t.failed));
        }}/></div>
      {busy ? <button type="button" className="button" onClick={() => requests.cancel()}>{w.cancel}</button>
        : <button type="button" className="button" disabled={!api.active || !ungraded.length || selecting} onClick={() => void run(ungraded)}>{t.gradeAll}</button>}
    </> : <p>{api.modelId?.startsWith('mcp/') ? w.agentConnection : api.error ? w.error : api.unavailable ? t.unavailableKeys : t.noModel} <a href="/settings/assistant">{w.assistant}</a></p>}
    {online && api.ready && <button type="button" className="button" disabled={busy || selecting} onClick={mcp.openDialog}>{w.mcp}</button>}
    {mcp.panel}
    {mcp.chip(busy)}
    {busy && <p role="status">{requests.label(w)??w.running}</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>;

  function review(attempt: Attempt) {
    if (!enabled || !eligible.includes(attempt)) return null;
    return <div className="api-grade-review">
      {attempt.aiGrade && <GradeDetails grade={attempt.aiGrade} locale={locale}/>}
      {online && api.active && <button type="button" className="button" disabled={busy || selecting}
        onClick={() => void run([attempt])}>{attempt.aiGrade ? t.regrade : t.gradeOne}</button>}
    </div>;
  }
  return { controls, review };
}
