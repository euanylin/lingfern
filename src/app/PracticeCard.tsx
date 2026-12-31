import { closeModal, isBackdropClick, showModal } from './modal';
import { messages } from '../locales';
import { createContext, useContext, useLayoutEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Attempt, Session } from '../data/db';
import { samePracticeSessions } from '../data/practice';
import { prepareSessionResponses } from '../data/deletion';
import { questions, type Locale } from '../shared/content';
import { questionSlots, slotAnswered } from '../shared/practiceWorkspace';

// Only the latest practice choice may open a preview.
export function createPracticePreviews() {
  let pending: (() => void) | undefined;
  function cancel() {
    const previous = pending;
    pending = undefined;
    previous?.();
  }
  function begin(onCancel: () => void) {
    cancel();
    pending = onCancel;
    return () => { if (pending === onCancel) pending = undefined; };
  }
  return { begin, cancel };
}

export const PracticePreviews = createContext<ReturnType<typeof createPracticePreviews> | null>(null);
export function usePracticePreviews() { return useContext(PracticePreviews); }

export function practiceCardProgress(sessions: readonly Session[], records: readonly Attempt[]) {
  let answered = 0, total = 0, lastActivityAt: string | undefined;
  const seen = new Set<string>();
  const latest = (at: string) => {
    if (Number.isFinite(Date.parse(at)) && (!lastActivityAt || Date.parse(at) > Date.parse(lastActivityAt))) lastActivityAt = at;
  };
  for (const session of sessions) {
    if (session.recordsDeleted || seen.has(session.id)) continue;
    seen.add(session.id);
    const previousCount = answered;
    const items = questions(session.lesson), roots = new Map(items.map(item => [item.question.id, item.material.rootId]));
    const saved = records.filter(record => record.sessionId === session.id && record.profileId === session.profileId && roots.get(record.questionId) === record.rootId), committed = new Set(saved.map(record => record.questionId));
    const skipped = new Set(session.workspace?.skipped);
    for (const { question } of items) {
      const slots = questionSlots(question); total += slots;
      const answer = session.workspace?.drafts[question.id] ?? (items[session.position]?.question.id === question.id ? session.draft : undefined);
      answered += committed.has(question.id) || skipped.has(question.id) ? slots : Array.from({ length: slots }, (_, index) => slotAnswered(question, answer, index)).filter(Boolean).length;
    }
    if (answered > previousCount) latest(session.draftSavedAt ?? session.startedAt);
    saved.forEach(record => latest(record.submittedAt));
  }
  return { answered, total, lastActivityAt };
}

type PracticeCardProps = {
  title: string; locale: Locale; sessions?: readonly Session[]; records: readonly Attempt[];
  recommended?: boolean; busy?: boolean; onStart: () => void; onPrepare?: () => void; onRestart?: (responses: string) => Promise<void>;
  children?: ReactNode; dataSkill?: 'reading' | 'listening' | 'combined';
};

export function PracticeCard({ title, locale, sessions = [], records, recommended = false, busy = false, onStart, onPrepare, onRestart, children, dataSkill }: PracticeCardProps) {
  const previews = usePracticePreviews();
  const { answered, total } = practiceCardProgress(sessions, records);
  const t = messages('practiceCard', { p0: answered, p1: total })[locale];
  const completed = total > 0 && answered === total && sessions.length > 0 && sessions.every(session => !session.recordsDeleted && session.status === 'completed');
  // A cross-tab update can replace the active exercise while the dialog is open.
  const target = answered > 0 && !completed && onRestart ? sessions : undefined;
  const [confirmation, setConfirmation] = useState<{ sessions: readonly Session[]; responses: () => Promise<string> }>();
  const [phase, setPhase] = useState<'pending' | 'failed' | 'done'>();
  const restarting = phase === 'pending' || phase === 'done';
  const confirming = !!confirmation && (!!target && samePracticeSessions(confirmation.sessions, target) || phase === 'done' && !sessions.length);
  const dialog = useRef<HTMLDialogElement>(null), cancel = useRef<HTMLButtonElement>(null), trigger = useRef<HTMLButtonElement>(null), action = useRef<HTMLButtonElement>(null);
  const focusAction = useRef<readonly Session[] | undefined>(undefined);
  const headingId = useId(), confirmId = useId();
  useLayoutEffect(() => {
    if (confirming) {
      if (!dialog.current?.open) { showModal(dialog.current); cancel.current?.focus(); }
    }
    else if (confirmation) { setConfirmation(undefined); setPhase(undefined); }
    else if (focusAction.current) {
      if (!sessions.length || target && samePracticeSessions(focusAction.current, target)) action.current?.focus();
      focusAction.current = undefined;
    }
  }, [confirming, confirmation, sessions.length, target]);
  function close() { if (!restarting) dismiss(); }
  function dismiss() { closeModal(dialog.current, () => { setConfirmation(undefined); setPhase(undefined); trigger.current?.focus(); }); }
  async function restart() {
    const panel = dialog.current;
    if (!confirming || !confirmation || !panel || !onRestart || restarting) return;
    setPhase('pending');
    try {
      const responses = await confirmation.responses();
      if (panel !== dialog.current) return;
      await onRestart(responses);
      if (panel !== dialog.current) return;
      setPhase('done');
      closeModal(panel, () => { focusAction.current = confirmation.sessions; setConfirmation(undefined); setPhase(undefined); });
    } catch (error) {
      if (panel !== dialog.current) return;
      if (error instanceof Error && error.message === 'CONFLICT') { setPhase(undefined); dismiss(); }
      else setPhase('failed');
    }
  }
  return <section className={`practice-card${dataSkill && dataSkill !== 'combined' ? ' corpus-practice' : ''}`} data-skill={dataSkill} data-state={completed ? 'completed' : answered > 0 ? 'active' : 'empty'} aria-labelledby={headingId}>
    <header className="practice-card-heading"><h2 id={headingId}>{title}</h2>
      {target && <button type="button" ref={trigger} className="practice-card-restart" aria-label={`${title} ${t.restart}`} disabled={busy || restarting} onClick={() => {
        previews?.cancel();
        setConfirmation({ sessions: target, responses: prepareSessionResponses(target[0].profileId, target) });
      }}>{t.restart}</button>}
    </header>
    {(answered > 0 || completed) && total > 0 && <div className="practice-card-progress" role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered}><span className="practice-card-progress-fill" style={{ transform: `scaleX(${answered / total})` }}/></div>}
    <div className="practice-card-actions">
      <div className="practice-card-topics">{children}</div>
      <button type="button" ref={action} className={`${recommended && answered > 0 && !completed ? 'primary' : 'button'} practice-card-action`} disabled={busy || restarting}
        onPointerDown={event => { if (event.isPrimary && event.button === 0) onPrepare?.(); }}
        onKeyDown={event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) onPrepare?.(); }}
        onClick={onStart}>{completed ? t.again : answered > 0 ? t.resume : t.start}</button>
    </div>
    {confirming && createPortal(<dialog ref={dialog} className="practice-restart-dialog" aria-labelledby={confirmId}
      aria-describedby={confirmId+'-details'} onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (isBackdropClick(event)) close(); }}>
      <h2 id={confirmId}>{t.confirm}</h2>
      <p id={confirmId+'-details'}>{t.clear}{confirmation.sessions.length > 1 && ' '+t.clearCombined}</p>
      {phase === 'failed' && <p className="error" role="alert">{t.failed}</p>}
      <div className="practice-restart-actions">
        <button className="button" type="button" ref={cancel} disabled={restarting} onClick={close}>{t.cancel}</button>
        <button type="button" className="primary" disabled={restarting || busy} onClick={() => void restart()}>{t.restart}</button>
      </div>
    </dialog>, document.body)}
  </section>;
}
