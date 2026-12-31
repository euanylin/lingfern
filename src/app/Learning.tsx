import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { liveQuery } from 'dexie';
import { attempts, beginCheck, claimSession, markExposure, releaseSession as releaseOwnedSession, renewSession, restoredDraftHeld, sessionLockName, sessions, syncedDraftWasRemoved, readWorkspaceDeletion, type Attempt, type Session } from '../data/db';
import { instructionCopy, messages } from '../locales';
import { practiceLocale, type Answer, type Locale } from '../shared/content';
import { copy } from './i18n';
import type { OnlineDictionaryId } from './onlineDictionaries';

import MaterialWorkspace, { downloadWorkspaceDraft, loadFeedback, type WorkspaceEdit } from './MaterialWorkspace';

const blockingErrors = ['CHECK_EXPOSED', 'CHECK_DEVICE', 'BUSY', 'NOT_FOUND', 'CONFLICT'];

function acquireSessionLock(id: string): Promise<(() => void) | undefined> {
  if (!navigator.locks) return Promise.resolve(undefined);
  return new Promise((resolve, reject) => {
    void navigator.locks.request(sessionLockName(id), { ifAvailable: true }, lock => {
      if (!lock) throw new Error('BUSY');
      return new Promise<void>(release => resolve(release));
    }).catch(reject);
  });
}

export type LearningHandle = { release: () => Promise<void>; pendingAnswers: () => Promise<void>; confirmLeave: () => boolean };

type LearningProps = { ref?: Ref<LearningHandle>; onEntryRead?: () => void; onArchive?: () => void; owner: string; id: string; profileId: string; locale: Locale; online: boolean; onlineDictionary: OnlineDictionaryId; combinedSessions: Session[] };

export default function Learning(props: LearningProps) {
  const [owner, setOwner] = useState(props.owner);
  return <LearningView {...props} key={owner} owner={owner} reopen={() => setOwner(crypto.randomUUID())}/>;
}

function LearningView({ ref, onEntryRead, onArchive, owner, id, profileId, locale, online, onlineDictionary, combinedSessions, reopen }: LearningProps & { reopen: () => void }) {
  const t = copy[locale], [session, storeSession] = useState<Session>(), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const mounted = useRef(true), loading = useRef(false), lockRelease = useRef<(() => void) | undefined>(undefined), claimPending = useRef<Promise<Session> | undefined>(undefined);
  const pending = useRef(Promise.resolve()), audioCompletion = useRef(Promise.resolve()), confirmLeave = useRef<LearningHandle['confirmLeave']>(() => true);
  const releasing = useRef<Promise<void> | undefined>(undefined);
  const initialAttempts = useRef<Attempt[] | undefined>(undefined);
  const lastSaved = useRef<Session | undefined>(undefined);
  const annotationDirty = useRef<string | undefined>(undefined);
  function leaseSnapshot() {
    const saved = lastSaved.current;
    return saved && annotationDirty.current ? { ...saved, pendingNoteFor: annotationDirty.current } : saved;
  }
  function rememberSavedDraft(workspace: Session['workspace']) {
    if (lastSaved.current) lastSaved.current = { ...lastSaved.current, workspace };
  }
  const archived = useRef(false);
  const [removed, setRemoved] = useState(false);
  const [recoverable, setRecoverable] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [held, setHeld] = useState(false);
  const [{ blocked, erasedAnswers }, setDeletion] = useState(() => ({
    blocked: new Set(combinedSessions.filter(row => row.submissionBlocked).map(row => row.id)),
    erasedAnswers: new Set<string>(),
  }));
  const peer = session?.practiceGroupId ? combinedSessions.find(row => row.practiceGroupId === session.practiceGroupId && row.id !== id) : undefined;
  // Watch deletions separately. Draft writes and lease renewals do not change immutable question IDs.
  useEffect(() => {
    if (!session || session.lesson.mode === 'check' || session.status !== 'active' && peer?.status !== 'active') return;
    const original = initialAttempts.current ?? [];
    const observer = liveQuery(() => readWorkspaceDeletion(session, peer, original)).subscribe({
      next: setDeletion,
      error: () => { /* Submission still checks deletions in its own transaction. */ },
    });
    return () => observer.unsubscribe();
  }, [profileId, session?.id, session?.status, peer?.id, peer?.status]);
  const edits = useRef<{ syncId: string; answers: Map<string, Answer>; skipped: Set<string> } | undefined>(undefined);
  function rememberEdit({ questionId, answer, skipped }: WorkspaceEdit) {
    if (archived.current || session?.status !== 'active' || session.lesson.mode === 'check') return;
    const draft = edits.current ??= { syncId: session.syncSessionId ?? id, answers: new Map(), skipped: new Set() };
    if (answer !== undefined) draft.answers.set(questionId, answer);
    else if (skipped) draft.skipped.add(questionId);
    else draft.skipped.delete(questionId);
  }
  function unlock() {
    lockRelease.current?.(); lockRelease.current = undefined;
  }
  function showArchive(current?: Session) {
    if (!mounted.current || archived.current) return;
    archived.current = true;
    unlock();
    confirmLeave.current = () => true;
    initialAttempts.current = undefined;
    if (current) edits.current = undefined;
    else setRemoved(true);
    storeSession(current);
    onArchive?.();
    onEntryRead?.();
  }
  function setSession(current: Session) {
    if (!mounted.current) return;
    if (current.owner === owner && lastSaved.current) {
      lastSaved.current = { ...lastSaved.current, readingAnnotations: current.readingAnnotations };
    }
    if (current.status !== 'active') edits.current = undefined;
    if (current.recordsDeleted) showArchive(current);
    else if (!archived.current) storeSession(current);
  }
  async function releaseSession(sessionId: string, leaseOwner: string) {
    if (!archived.current) await releaseOwnedSession(sessionId, leaseOwner);
  }
  function release() {
    mounted.current = false;
    // Drain writes and claims before releasing the lease once.
    return releasing.current ??= Promise.allSettled([claimPending.current, pending.current, audioCompletion.current]).then(async () => {
      try { await releaseSession(id, owner); }
      catch { /* The lease expires if storage is unavailable. */ }
      finally { unlock(); }
    });
  }
  useImperativeHandle(ref, () => ({ release, pendingAnswers: () => pending.current, confirmLeave: () => confirmLeave.current() }));
  async function load() {
    if (loading.current || archived.current) return;
    loading.current = true;
    setError('');
    try {
      const saved = await sessions.get(id);
      if (!saved && initialAttempts.current) { showArchive(); return; }
      if (!saved || saved.profileId !== profileId) throw new Error('NOT_FOUND');
      if (!mounted.current || archived.current) return;
      if (saved.recordsDeleted) { showArchive(saved); return; }
      if (saved.status !== 'active' && !saved.lesson.mode) void loadFeedback().catch(() => {});
      if (navigator.locks && !lockRelease.current) {
        const release = await acquireSessionLock(id);
        if (!mounted.current || archived.current) { release?.(); return; }
        lockRelease.current = release;
      }
      const claim = initialAttempts.current ? renewSession(id, owner, profileId, leaseSnapshot(), { holdsWebLock: !!lockRelease.current })
        : claimSession(id, owner, Date.now(), profileId, !!lockRelease.current);
      claimPending.current = claim;
      const current = await claim.finally(() => { if (claimPending.current === claim) claimPending.current = undefined; });
      if (!mounted.current || archived.current) return;
      if (current.recordsDeleted) { showArchive(current); return; }
      if (!initialAttempts.current) {
        const records = await attempts.where('sessionId').equals(id).toArray().catch(async () => {
          await releaseOwnedSession(id, owner).catch(() => {});
          throw new Error('READ');
        });
        if (!mounted.current || archived.current) return;
        initialAttempts.current = records;
        lastSaved.current = current;
      }
      if ((current.lesson.skill === 'reading' || current.assistance.audioCompleted) && (current.lesson.mode !== 'check' || current.checkStartedAt) && current.status === 'active') await markExposure(current);
      if (mounted.current && !archived.current) { setSession(current); onEntryRead?.(); }
    } catch (cause) {
      if (archived.current) return;
      const reason = cause instanceof Error ? cause.message : 'READ';
      if (!initialAttempts.current || blockingErrors.includes(reason)) unlock();
      if (reason === 'CHECK_DEVICE') {
        const saved = await sessions.get(id).catch(() => undefined);
        if (saved?.profileId === profileId && saved.lesson.mode === 'check') setSession(saved);
      }
      if (mounted.current) { setError(reason); onEntryRead?.(); }
    } finally { loading.current = false; }
  }
  useEffect(() => {
    mounted.current = true; releasing.current = undefined; void load();
    // A sync deletion can archive this lesson while the route remains open.
    const observer = liveQuery(async () => {
      const current = await sessions.get(id);
      const held = current?.profileId === profileId && current.status === 'active' && !!current.syncSessionId
        && await restoredDraftHeld(profileId, current.syncSessionId);
      return { current, held };
    }).subscribe({
      next: ({ current, held }) => {
        setHeld(held);
        if (!current && initialAttempts.current) showArchive();
        else if (current?.profileId === profileId && current.recordsDeleted) showArchive(current);
      },
      error: () => { /* The heartbeat rechecks storage when the observer cannot. */ },
    });
    const heartbeat = setInterval(() => {
      if (!mounted.current || archived.current || !initialAttempts.current || loading.current || claimPending.current || navigator.locks && !lockRelease.current) return;
      const claim = renewSession(id, owner, profileId, leaseSnapshot());
      claimPending.current = claim;
      void claim.then(current => {
        if (!mounted.current || archived.current) return;
        if (current.recordsDeleted) { showArchive(current); return; }
        if (current.status === 'active') return;
        edits.current = undefined;
        // Recheck progress after tab suspension.
        storeSession(previous => previous?.status === current.status && previous.recordsDeleted === current.recordsDeleted ? previous : current);
        setError(previous => previous === 'BUSY' || previous === 'DRAFT_CHANGED' ? '' : previous);
      }).catch(cause => {
        if (!mounted.current || archived.current) return;
        if (cause instanceof Error && cause.message === 'NOT_FOUND') showArchive();
        else if (cause instanceof Error && cause.message === 'CHECK_DEVICE') void load();
        else setError(cause instanceof Error && ['BUSY', 'DRAFT_CHANGED'].includes(cause.message) ? cause.message : 'READ');
      }).finally(() => { if (claimPending.current === claim) claimPending.current = undefined; });
    }, 5000);
    return () => {
      mounted.current = false; clearInterval(heartbeat); observer.unsubscribe();
      void release().catch(() => {});
    };
  }, [id]);
  useEffect(() => {
    const draft = edits.current;
    if (!removed || !draft) return;
    // Only this tab's edits can outlive a synchronized deletion, and only in memory.
    const ids = [...new Set([...draft.answers.keys(), ...draft.skipped])];
    const observer = liveQuery(() => syncedDraftWasRemoved(profileId, draft.syncId, ids)).subscribe({
      next: setRecoverable,
      error: () => setRecoverable(false),
    });
    return () => observer.unsubscribe();
  }, [removed, profileId]);
  const warnOnLeave = removed && recoverable && !downloaded;
  useEffect(() => {
    if (!warnOnLeave) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [warnOnLeave]);
  if (removed) {
    const notice = messages('historyDeletion')[locale];
    confirmLeave.current = () => !warnOnLeave || confirm(notice.leaveDraft);
    return <section>
      <h1>{t.learning}</h1>
      <p role="alert">{notice.removed}</p>
      {recoverable && <><p>{notice.localDraft}</p><button className="button" type="button" onClick={() => {
        const draft = edits.current;
        if (!draft) return;
        downloadWorkspaceDraft(id, Object.fromEntries(draft.answers), draft.skipped);
        setDownloaded(true);
      }}>{t.export}</button></>}
      <a className="button" href="/progress">{t.progress}</a>
    </section>;
  }
  function retry() {
    if (error !== 'DRAFT_CHANGED') { void load(); return; }
    if (confirmLeave.current()) { unlock(); reopen(); }
  }
  const message = error === 'CHECK_EXPOSED' ? t.checkUnavailable : error === 'CHECK_DEVICE' ? t.checkOriginalDevice : error === 'BUSY' ? t.busy : error === 'NOT_FOUND' ? t.missing : error === 'CONFLICT' || error === 'DRAFT_CHANGED' ? t.conflict : error === 'READ' ? t.readError : t.saveError;
  if (!session || !initialAttempts.current && !session.recordsDeleted && error !== 'CHECK_DEVICE') return <section>{error ? <><h1>{t.learning}</h1><div className="error" role="alert"><p>{message}</p><button className="button" onClick={() => void load()}>{t.retry}</button></div></> : <p className="sr-only" role="status">{t.loading}</p>}</section>;
  const instructionLocale = practiceLocale(session.lesson, locale);
  const heading = instructionCopy(session.lesson.title, instructionLocale);
  const title = <h1 lang={heading.lang}>{heading.text}</h1>;
  if (session.recordsDeleted) return <>{title}<p>{messages('historyDeletion')[locale].archived}</p><a className="button" href="/progress">{t.progress}</a></>;
  const checkIntro = session.lesson.mode === 'check' && session.status === 'active' && !session.checkStartedAt;
  const retryAndLeave = <div className="error" role="alert"><p>{message}</p><div className="action-row"><button className="button" onClick={retry}>{t.retry}</button><a className="button back-button" href="/today" aria-label={t.finish}><span dir="ltr" aria-hidden="true">←</span></a></div></div>;
  if (error && (checkIntro || error !== 'BUSY' && blockingErrors.includes(error))) return <section>{title}{retryAndLeave}</section>;
  if (checkIntro) {
    const goal = instructionCopy(session.lesson.goal, instructionLocale);
    return <section className="narrow check-intro">
      {title}<p lang={goal.lang}>{goal.text}</p><p>{t.checkUnseen}</p>
      <dl><div><dt>{t.checkExpectedDuration}</dt><dd>{session.lesson.expectedMinutes} {t.checkMinutes}</dd></div><div><dt>{t.dictionary}</dt><dd>{t.checkDictionaryRule}</dd></div><div><dt>{t.checkAudioLabel}</dt><dd>{session.lesson.skill === 'listening' ? t.checkAudioRule : t.checkNoAudio}</dd></div></dl>
      <button className="primary" disabled={busy} onClick={async () => { setBusy(true); try { setSession(await beginCheck(id, owner)); } catch (cause) { setError(cause instanceof Error ? cause.message : 'READ'); } finally { setBusy(false); } }}>{t.checkBegin}</button>
    </section>;
  }
  // Preserve unsaved input after transient storage failures.
  return <>{error === 'BUSY' || error === 'DRAFT_CHANGED' ? retryAndLeave : error && <div className="error" role="alert">{message} <button className="button" onClick={() => void load()}>{t.retry}</button></div>}
    {held && !blocked.has(id) && session.status === 'active' && <p className="muted" role="status">{messages('syncControls')[locale].draftLocal}</p>}
    <MaterialWorkspace session={session} initialAttempts={initialAttempts.current} owner={owner} locale={locale} profileId={profileId}
      online={online} onlineDictionary={onlineDictionary} onSession={setSession} onEdit={rememberEdit} onDraftSaved={rememberSavedDraft} submissionBlocked={blocked.has(id)} erasedAnswers={erasedAnswers} combinedSessions={combinedSessions.filter(row => !blocked.has(row.id) && !row.recordsDeleted && !row.submissionBlocked)}
      pending={pending} audioCompletion={audioCompletion} confirmLeave={confirmLeave} annotationDirty={annotationDirty}/>
  </>;
}
