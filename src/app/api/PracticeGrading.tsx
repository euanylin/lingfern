import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { AiHandoff } from '../AiHandoff';
import type { Attempt, Session } from '../../data/db';
import { GradeDetails } from './GradeDetails';
import { gradeScore } from '../../shared/aiGrading';
import { questionSlots } from '../../shared/practiceWorkspace';
import type { Locale } from '../../shared/locale';
import { messages } from '../../locales';
import { copy } from '../i18n';
import { FastMode } from './FastMode';
import { apiCopy } from './copy';
import { useApiSettings } from './useApiSettings';
import { requestPracticeGrades } from './gradeRequest';
import { describeReplyFailure, formatReplyFailure, type ReplyFailure } from './provider';
import { useAssistantMcp } from './AssistantMcp';
import { useAssistantRequests } from './request';
import { SettingsPicker } from '../SettingsPicker';

export type ReviewProps = Parameters<typeof usePracticeGrading>[0] & {
  children: (grading?: ReturnType<typeof usePracticeGrading>, handoff?: typeof AiHandoff, pending?: boolean) => ReactNode;
};

export default function PracticeGrading({ children, ...props }: ReviewProps) {
  return children(usePracticeGrading(props), AiHandoff);
}

function skippedNumbers(session: Session, skipped: ReadonlySet<string>) {
  let start = 1;
  const labels: string[] = [];
  for (const material of session.lesson.materials) for (const question of material.questions) {
    const slots = questionSlots(question);
    if (skipped.has(question.id)) labels.push(slots === 1 ? String(start) : `${start}–${start + slots - 1}`);
    start += slots;
  }
  return labels.join(', ');
}

function usePracticeGrading({ session, owner, locale, online, attempts, onSaved, enabled }: {
  session: Session; owner: string; locale: Locale; online: boolean; attempts: Attempt[]; onSaved: (rows: Attempt[]) => void; enabled: boolean;
}) {
  const t = apiCopy[locale], w = messages('writing')[locale];
  const api = useApiSettings(session.profileId, session.lesson.skill, enabled && online);
  const [busy, setBusy] = useState(false);
  const selecting = api.switching;
  const [error, setError] = useState<'' | 'timeout' | 'invalid' | 'failed' | ReplyFailure>('');
  const [feedback, setFeedback] = useState<'cancelled' | string[]>([]);
  const message = feedback === 'cancelled' ? t.cancelled : feedback.join(' · ');
  const [tooLarge, setTooLarge] = useState<ReadonlySet<string>>();
  const requests = useAssistantRequests(session.profileId,api.active);
  const mcp = useAssistantMcp(locale,session.profileId,api,w,session.id + '/' + owner,() => requests.cancel());
  useLayoutEffect(() => {
    requests.cancel('scope');
    setError(''); setFeedback([]); setTooLarge(undefined);
  }, [requests,session.id,owner]);
  const { eligible, ungraded, scores } = useMemo(() => {
    const rows = enabled ? attempts.filter(attempt => attempt.correct === null && (typeof attempt.answer === 'string'
      ? !!attempt.answer.trim() : Array.isArray(attempt.answer) && attempt.answer.length > 0 && attempt.answer.every(item => !!item.trim()))) : [];
    return {
      eligible: new Set(rows),
      ungraded: rows.filter(attempt => !attempt.aiGrade),
      scores: rows.flatMap(attempt => attempt.aiGrade ? [gradeScore(attempt.aiGrade)] : []),
    };
  }, [attempts, enabled]);

  async function run(target: Attempt[]) {
    if (selecting || !online || !api.active || !enabled || !target.length) return;
    const operation = requests.begin(reason => {
      setBusy(false);
      if (reason !== 'scope') setFeedback('cancelled');
    });
    if (!operation) return;
    setBusy(true); setError(''); setFeedback([]); setTooLarge(undefined);
    try {
      await requestPracticeGrades(session, owner, target, locale, api.active.item, api.active.credential, operation.signal, (rows, unable) => {
        if (!operation.current()) return;
        onSaved(rows);
        if (unable.length) setFeedback(previous => previous === 'cancelled' ? previous : [...previous, ...unable]);
      }, mcp.keys, mcp.take(), api.fast, ids => {
        if (operation.current()) setTooLarge(ids);
      });
    } catch (failure) {
      if (!operation.current()) return;
      setError(failure instanceof Error && failure.name === 'TimeoutError' ? 'timeout'
        : failure instanceof Error && failure.message === 'AI_GRADE_INVALID' ? 'invalid'
        : describeReplyFailure(failure));
    } finally {
      if (operation.finish()) setBusy(false);
    }
  }

  const controls = enabled && eligible.size > 0 && <section className="api-grade-controls" aria-label={t.grade} aria-busy={busy || (online && !api.ready)}>
    <h3>{t.grade}</h3>
    {scores.length > 0 && <p>{t.gradeScore} {scores.reduce((sum, score) => sum + score.points, 0)}/{scores.reduce((sum, score) => sum + score.total, 0)} · {scores.length}/{eligible.size} {t.graded}</p>}
    {!online ? <p>{t.offline}</p> : !api.ready ? <p role="status">{copy[locale].loading}</p> : api.available.length ? <>
      {api.active?<p>{t.sendsPractice}</p>:<p>{t.noModel}</p>}
      <div className="grade-model"><FastMode api={api} t={w} disabled={busy}/>
      <SettingsPicker variant="field" floating menuAlign="end" label={w.chooseModel} menuTitle={w.chooseModel} value={api.active?.id??''} display={api.active?undefined:w.chooseModel}
        disabled={busy || selecting} options={api.available.map(choice => choice.option)}
        onChange={id => {
          setError('');
          void api.persistModel(id).catch(() => setError('failed'));
        }}/></div>
      {busy ? <button type="button" className="button" onClick={() => requests.cancel()}>{w.cancel}</button>
        : <button type="button" className="button" disabled={!api.active || !ungraded.length || selecting} onClick={() => void run(ungraded)}>{t.gradeAll}</button>}
    </> : <p>{api.modelId?.startsWith('mcp/') ? w.agentConnection : api.error ? w.error : api.unavailable ? t.unavailableKeys : t.noModel} <a href="/settings/assistant">{w.assistant}</a></p>}
    {online && api.ready && <button type="button" className="button" disabled={busy || selecting} onClick={mcp.openDialog}>{w.mcp}</button>}
    {mcp.panel}
    {mcp.chip(busy)}
    {busy && <p role="status">{requests.label(w)??w.running}</p>}
    {tooLarge && <p role="status">{t.gradeTooLarge} <bdi dir="ltr">{skippedNumbers(session, tooLarge)}</bdi></p>}
    {error && <p role="alert" className="error">{typeof error === 'string' ? t[error] : formatReplyFailure(error, locale, t.failed)}</p>}
    {message && <p role="status">{message}</p>}
  </section>;

  function review(attempt: Attempt) {
    if (!eligible.has(attempt)) return null;
    return <div className="api-grade-review">
      {attempt.aiGrade && <GradeDetails grade={attempt.aiGrade} locale={locale}/>}
      {tooLarge?.has(attempt.questionId) && <p>{t.gradeTooLarge}</p>}
      {online && api.active && <button type="button" className="button" disabled={busy || selecting}
        onClick={() => void run([attempt])}>{attempt.aiGrade ? t.regrade : t.gradeOne}</button>}
    </div>;
  }
  return { controls, review };
}
