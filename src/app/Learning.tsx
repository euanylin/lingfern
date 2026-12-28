import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { liveQuery } from 'dexie';
import { attempts, beginCheck, claimSession, markExposure, releaseSession as releaseOwnedSession, sessionLockName, sessions, type Attempt, type Session } from '../data/db';
import { contentLanguage, contentText, messages } from '../locales';
import { practiceLocale, type Locale } from '../shared/content';
import { copy } from './i18n';
import type { OnlineDictionaryId } from './onlineDictionaries';

import MaterialWorkspace, { loadFeedback } from './MaterialWorkspace';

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

export type LearningHandle = { release: () => Promise<void>; confirmLeave: (reason?: 'profile') => boolean };

export default function Learning({ ref, onEntryRead, onArchive, owner, id, profileId, locale, online, onlineDictionary, combinedSessions }: { ref?: Ref<LearningHandle>; onEntryRead?: () => void; onArchive?: () => void; owner: string; id: string; profileId: string; locale: Locale; online: boolean; onlineDictionary: OnlineDictionaryId; combinedSessions: Session[] }) {
  const t = copy[locale], [session, storeSession] = useState<Session>(), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const mounted = useRef(true), loading = useRef(false), lockRelease = useRef<(() => void) | undefined>(undefined), claimPending = useRef<Promise<Session> | undefined>(undefined);
  const pending = useRef(Promise.resolve()), audioCompletion = useRef(Promise.resolve()), confirmLeave = useRef<LearningHandle['confirmLeave']>(() => true);
  const releasing = useRef<Promise<void> | undefined>(undefined);
  const initialAttempts = useRef<Attempt[] | undefined>(undefined);
  const archived = useRef(false);
  function unlock() {
    lockRelease.current?.(); lockRelease.current = undefined;
  }
  function showArchive(current: Session) {
    if (!mounted.current || archived.current) return;
    archived.current = true;
    unlock();
    confirmLeave.current = () => true;
    storeSession(current);
    onArchive?.();
    onEntryRead?.();
  }
  function setSession(current: Session) {
    if (!mounted.current) return;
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
  useImperativeHandle(ref, () => ({ release, confirmLeave: reason => confirmLeave.current(reason) }));
  async function load() {
    if (loading.current || archived.current) return;
    loading.current = true;
    setError('');
    try {
      const saved = await sessions.get(id);
      if (!saved || saved.profileId !== profileId) throw new Error('NOT_FOUND');
      if (!mounted.current || archived.current) return;
      if (saved.recordsDeleted) { showArchive(saved); return; }
      if (saved.status !== 'active' && !saved.lesson.mode) void loadFeedback().catch(() => {});
      if (navigator.locks && !lockRelease.current) {
        const release = await acquireSessionLock(id);
        if (!mounted.current || archived.current) { release?.(); return; }
        lockRelease.current = release;
      }
      const claim = claimSession(id, owner, Date.now(), profileId, !!lockRelease.current);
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
    const observer = liveQuery(() => sessions.get(id)).subscribe({
      next: current => { if (current?.profileId === profileId && current.recordsDeleted) showArchive(current); },
      error: () => { /* The heartbeat rechecks storage when the observer cannot. */ },
    });
    const heartbeat = setInterval(() => {
      if (!mounted.current || archived.current || !initialAttempts.current || loading.current || claimPending.current || navigator.locks && !lockRelease.current) return;
      const claim = claimSession(id, owner, Date.now(), profileId);
      claimPending.current = claim;
      void claim.then(current => {
        if (!mounted.current || archived.current) return;
        if (current.recordsDeleted) { showArchive(current); return; }
        if (current.status === 'active') return;
        // Recheck progress after tab suspension.
        storeSession(previous => previous?.status === current.status && previous.recordsDeleted === current.recordsDeleted ? previous : current);
        setError(previous => previous === 'BUSY' ? '' : previous);
      }).catch(cause => {
        if (!mounted.current || archived.current) return;
        if (cause instanceof Error && cause.message === 'CHECK_DEVICE') void load();
        else setError(cause instanceof Error && ['BUSY', 'NOT_FOUND'].includes(cause.message) ? cause.message : 'READ');
      }).finally(() => { if (claimPending.current === claim) claimPending.current = undefined; });
    }, 5000);
    return () => {
      mounted.current = false; clearInterval(heartbeat); observer.unsubscribe();
      void release().catch(() => {});
    };
  }, [id]);
  const message = error === 'CHECK_EXPOSED' ? t.checkUnavailable : error === 'CHECK_DEVICE' ? t.checkOriginalDevice : error === 'BUSY' ? t.busy : error === 'NOT_FOUND' ? t.missing : error === 'CONFLICT' ? t.conflict : error === 'READ' ? t.readError : t.saveError;
  if (!session || !initialAttempts.current && !session.recordsDeleted && error !== 'CHECK_DEVICE') return <section>{error ? <><h1>{t.learning}</h1><div className="error" role="alert"><p>{message}</p><button className="button" onClick={() => void load()}>{t.retry}</button></div></> : <p className="sr-only" role="status">{t.loading}</p>}</section>;
  const instructionLocale = practiceLocale(session.lesson, locale), title = <h1 lang={contentLanguage(session.lesson.title, instructionLocale)}>{contentText(session.lesson.title, instructionLocale)}</h1>;
  if (session.recordsDeleted) return <>{title}<p>{messages('historyDeletion')[locale].archived}</p><a className="button" href="/progress">{t.progress}</a></>;
  const checkIntro = session.lesson.mode === 'check' && session.status === 'active' && !session.checkStartedAt;
  const retryAndLeave = <div className="error" role="alert"><p>{message}</p><div className="action-row"><button className="button" onClick={() => void load()}>{t.retry}</button><a className="button back-button" href="/today" aria-label={t.finish}><span dir="ltr" aria-hidden="true">←</span></a></div></div>;
  if (error && (checkIntro || error !== 'BUSY' && blockingErrors.includes(error))) return <section>{title}{retryAndLeave}</section>;
  if (checkIntro) return <section className="narrow check-intro">
    {title}<p lang={contentLanguage(session.lesson.goal, instructionLocale)}>{contentText(session.lesson.goal, instructionLocale)}</p><p>{t.checkUnseen}</p>
    <dl><div><dt>{t.checkExpectedDuration}</dt><dd>{session.lesson.expectedMinutes} {t.checkMinutes}</dd></div><div><dt>{t.dictionary}</dt><dd>{t.checkDictionaryRule}</dd></div><div><dt>{t.checkAudioLabel}</dt><dd>{session.lesson.skill === 'listening' ? t.checkAudioRule : t.checkNoAudio}</dd></div></dl>
    <button className="primary" disabled={busy} onClick={async () => { setBusy(true); try { setSession(await beginCheck(id, owner)); } catch (cause) { setError(cause instanceof Error ? cause.message : 'READ'); } finally { setBusy(false); } }}>{t.checkBegin}</button>
  </section>;
  // Preserve unsaved input after transient storage failures.
  return <>{error === 'BUSY' ? retryAndLeave : error && <div className="error" role="alert">{message} <button className="button" onClick={() => void load()}>{t.retry}</button></div>}<MaterialWorkspace session={session} initialAttempts={initialAttempts.current} owner={owner} locale={locale} profileId={profileId} online={online} onlineDictionary={onlineDictionary} onSession={setSession} combinedSessions={combinedSessions} pending={pending} audioCompletion={audioCompletion} confirmLeave={confirmLeave}/></>;
}
