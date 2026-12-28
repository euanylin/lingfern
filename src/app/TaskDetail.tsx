import { useBriefReferenceWait } from './useReferenceData';
import { useTaskDialog } from './useTaskDialog';
import { contentLanguage, contentText, messages } from '../locales';
import { GutenbergLicence } from './GutenbergLicence';
import { materialPackageId, practiceLocale } from '../shared/content';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Lesson, Locale } from '../shared/content';
import { communityPacks, type CommunityPackageRecord } from '../data/db';
import { communityCacheName } from '../data/communityInstall';
import { stagedRecording } from '../data/exerciseRecording';

const labels = messages('taskDetail');
export function TaskDetail({ lesson, locale, profileId, action, busy, onStart, onCheck, onClose, startError, available, practiceReason, additionalLesson, heading }: { additionalLesson?: Lesson; heading?: string; practiceReason?: 'reteach' | 'retry' | 'review'; available: boolean; startError: string; lesson: Lesson; locale: Locale; profileId: string; action: string; busy: boolean; onStart: (lesson: Lesson) => Promise<void>; onCheck?: (lesson: Lesson) => Promise<void>; onClose: () => void }) {
  const t = labels[locale];
  const [source, setSource] = useState<{ title: string; author: string; license: string }>();
  const [resourceState, setResourceState] = useState<'loading' | 'ready' | 'failed'>(() => {
    const previews = additionalLesson ? [lesson, additionalLesson] : [lesson];
    const needsResources = !lesson.generation || !!lesson.communityPackageId || previews.some(preview => preview.materials.some(material => material.audio?.src || material.illustration?.src));
    return needsResources ? 'loading' : 'ready';
  });
  const [retry, setRetry] = useState(0);
  const retryButton = useRef<HTMLButtonElement>(null), practiceButton = useRef<HTMLButtonElement>(null);
  const focusPractice = useRef(false);
  useLayoutEffect(() => {
    if (resourceState === 'ready' && focusPractice.current) {
      focusPractice.current = false;
      practiceButton.current?.focus();
    }
  }, [resourceState]);
  useLayoutEffect(() => {
    let disposed = false;
    const controller = new AbortController();
    const owners = new Map<string, Promise<CommunityPackageRecord | undefined>>();
    const stores = new Map<string, Promise<Cache>>();
    const readOwner = (hash: string) => {
      const pending = owners.get(hash) ?? communityPacks.get([profileId, hash]);
      owners.set(hash, pending);
      return pending;
    };
    void (async () => {
      const builtin = !lesson.communityPackageId && !lesson.generation ? (await import('../../content/sources.json')).default.find(item => item.id === lesson.sourceId) : undefined;
      const pack = lesson.communityPackageId ? await readOwner(lesson.communityPackageId) : undefined;
      const record = pack?.sources.find(item => `community:${pack.hash}:${item.id}` === lesson.sourceId) ?? ((pack?.spoken || pack?.preview) && (lesson.generation?.generator === 'corpus-v1' || lesson.generation?.generator === 'corpus-check-v1') ? { title: lesson.materials.map(material => material.title).join(' · '), author: [...new Set(lesson.materials.map(material => material.audio!.author))].join('; '), license: [...new Set(lesson.materials.map(material => material.credit!.license))].join('; ') } : undefined);
      if (lesson.communityPackageId && !record) throw new Error('MISSING_SOURCE');
      controller.signal.throwIfAborted();
      // Credits are independent of the potentially much slower media check.
      setSource(record ?? builtin);
      await Promise.all([lesson, ...(additionalLesson ? [additionalLesson] : [])].flatMap(preview => preview.materials.flatMap(material => [material.audio?.src, material.illustration?.src].filter((path): path is string => !!path).map(async path => {
        const hash = materialPackageId(preview, material);
        if (!hash) {
          const response = await fetch(path, { signal: controller.signal });
          if (!response.ok) { await response.body?.cancel().catch(() => {}); throw new Error('MISSING_MEDIA'); }
          await response.blob(); return;
        }
        const owner = await readOwner(hash);
        controller.signal.throwIfAborted();
        if (owner?.state === 'staged' && material.audio?.src === path) {
          await stagedRecording(owner, material.audio);
          return;
        }
        if (owner?.state !== 'ready') throw new Error('MISSING_MEDIA');
        const name = communityCacheName(hash);
        if (!stores.has(name)) stores.set(name, caches.has(name).then(present => {
          if (!present) throw new Error('MISSING_MEDIA');
          return caches.open(name);
        }));
        const response = await (await stores.get(name)!).match(path);
        if (!response) throw new Error('MISSING_MEDIA');
        await response.blob();
      }))));
      if (!disposed) {
        focusPractice.current = !!retryButton.current && document.activeElement === retryButton.current;
        setResourceState('ready');
      }
    })().catch(() => { controller.abort(); if (!disposed) setResourceState('failed'); });
    return () => { disposed = true; controller.abort(); };
  }, [lesson, additionalLesson, profileId, retry]);
  // Start media reads before the native dialog lays out its focus target.
  const { open, close, dialogProps, bodyProps } = useTaskDialog(lesson.id, onClose);
  const warmPlayer = !!lesson.communityPackageId && lesson.skill === 'listening' ||
    !!additionalLesson?.communityPackageId && additionalLesson.skill === 'listening';
  useEffect(() => {
    if (!warmPlayer || !available || !open || resourceState !== 'ready') return;
    // Leave the first frames to the preview. Starting practice still loads the player immediately.
    const panel = dialogProps.ref.current;
    const entrance = panel?.getAnimations().find(animation =>
      animation instanceof CSSTransition && animation.transitionProperty === 'opacity' &&
      animation.effect instanceof KeyframeEffect && !animation.effect.pseudoElement);
    let cancelled = false;
    const warm = () => {
      if (!cancelled && panel?.open && panel.dataset.open === 'true') void import('./Learning').catch(() => {});
    };
    if (entrance) void entrance.finished.then(warm, warm);
    else warm();
    return () => { cancelled = true; };
  }, [warmPlayer, available, open, resourceState, dialogProps.ref]);
  const contentLocale = practiceLocale(lesson, locale);
  const mediaReady = resourceState === 'ready';
  const preparing = useBriefReferenceWait(available && !retry && resourceState === 'loading');
  const focus = lesson.generation?.generator === 'corpus-v1' ? lesson.generation.focus : undefined;
  const chooseMode = !!onCheck && !lesson.mode;
  const skillLabels = messages('taskCatalogue')[locale];
  const recordings = lesson.materials.flatMap(material => material.audio ? [material.audio] : []);
  return createPortal(<dialog {...dialogProps} className="task-detail" aria-labelledby="task-detail-title">
    <div className="task-detail-body" {...bodyProps}><header><p className="eyebrow">{skillLabels[lesson.skill]}</p><button className="button" type="button" onClick={close}>{t.close}</button></header>
      <h2 id="task-detail-title" lang={!heading && contentText(lesson.title, locale) === lesson.title.en ? 'en' : undefined}>{heading ?? contentText(lesson.title, locale)}</h2>{heading && <h3 lang={contentText(lesson.title, locale) === lesson.title.en ? 'en' : undefined}>{contentText(lesson.title, locale)}</h3>}<p lang={contentLanguage(lesson.goal, contentLocale)}>{contentText(lesson.goal, contentLocale)}</p>{practiceReason && focus && <p className="muted">{t[practiceReason]}: {t.kinds[focus]}</p>}
      <dl><dt>{t.types}</dt><dd>{[...new Set(lesson.materials.flatMap(material => material.questions.map(question => t.kinds['gaps' in question ? 'completion' : 'kind' in question ? question.kind : 'choice'])))].join(' / ')}</dd>
        {recordings.length > 0 && <><dt>{t.audio}</dt><dd>{[...new Set(recordings.map(audio => audio.synthetic ? t.synthetic : t.human))].join(' / ')} · {Math.round(recordings.reduce((sum, audio) => sum + audio.duration, 0))} {t.seconds}{lesson.mode === 'check' && <p>{t.check}</p>}</dd></>}
      </dl>
      {additionalLesson && <section><p className="eyebrow">{skillLabels[additionalLesson.skill]}</p><h3 lang={contentText(additionalLesson.title, locale) === additionalLesson.title.en ? 'en' : undefined}>{contentText(additionalLesson.title, locale)}</h3>{additionalLesson.materials.some(material => material.audio) && <dl><dt>{t.audio}</dt><dd>{[...new Set(additionalLesson.materials.flatMap(material => material.audio ? [material.audio.synthetic ? t.synthetic : t.human] : []))].join(' / ')} · {Math.round(additionalLesson.materials.reduce((sum, material) => sum + (material.audio?.duration ?? 0), 0))} {t.seconds}</dd></dl>}</section>}
      {!mediaReady && <p role="status" className={resourceState === 'failed' ? 'error' : 'sr-only'}>{resourceState === 'loading' ? messages('practiceOptions')[locale].loading : available ? messages('corpusPractice')[locale].failed : t.unknown}</p>}
      {available && !mediaReady && (resourceState === 'failed' || retry > 0) && <button ref={retryButton} type="button" className="button" aria-disabled={resourceState === 'loading'} onClick={() => {
        if (resourceState !== 'failed') return;
        setResourceState('loading'); setRetry(previous => previous + 1);
      }}>{messages('app')[locale].retry}</button>}
      {startError && <p className="error" role="alert">{startError}</p>}
      <div data-awaiting-controls={preparing || undefined} className={`task-detail-actions${chooseMode ? ' practice-actions' : ''}`}>
        {available ? <button ref={practiceButton} type="button" className={chooseMode ? 'button' : 'primary'} data-mode="practice"
          aria-busy={resourceState === 'loading' || undefined} disabled={busy || !open || !mediaReady} onClick={() => void onStart(lesson)}>
          {chooseMode ? messages('taskDetail_practice')[locale] : action}
        </button> : <a className="button primary" href="/library">{action}</a>}
        {chooseMode && <button type="button" className="button" data-mode="test" disabled={!available || busy || !open || !mediaReady} onClick={() => void onCheck(lesson)}>{(messages('taskDetail_test')[locale])}</button>}
      </div>
      <dl className="task-detail-credits"><dt>{t.source}</dt><dd>{(lesson.generation?.generator === 'corpus-v1' || lesson.generation?.generator === 'corpus-check-v1') ? [...lesson.materials, ...(additionalLesson?.materials ?? [])].map(material => <div key={material.id} lang="en"><p>{material.title}</p><p>{material.credit?.attribution}</p><p>{material.credit?.license}</p><GutenbergLicence sourceUrl={material.credit?.sourceUrl} locale={locale}/>{!lesson.mode && material.credit && <a href={material.credit.sourceUrl} target="_blank" rel="noopener noreferrer">{lesson.goalId === 'heard-word-recognition' ? t.source : material.credit.sourceUrl}</a>}</div>) : source ? <><p lang="en">{source.title}</p><p lang="en">{source.author}</p><p lang="en">{source.license}</p></> : lesson.communityPackageId ? '…' : lesson.sourceId}</dd></dl>
    </div>
  </dialog>, document.body);
}
