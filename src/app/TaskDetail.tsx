import { useBriefReferenceWait } from './useReferenceData';
import { useTaskDialog } from './useTaskDialog';
import { contentText, instructionCopy, messages } from '../locales';
import { audioAttribution } from './teachingCopy';
import { GutenbergLicence } from './GutenbergLicence';
import { materialPackageId, practiceLocale } from '../shared/content';
import { withDeadline } from '../shared/deadline';
import { forPackageFiles } from '../data/packageFiles';
import { additionalCredits, previewFiles } from './taskPreview';
import { workspaceMaterialOrder } from '../shared/practiceWorkspace';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Lesson, Locale } from '../shared/content';
import { communityCacheName, communityOwnerReader, pairedRecording, recordingPair } from '../data/communityInstall';
import { checkPreviewMedia, stagedRecording } from '../data/exerciseRecording';

const labels = messages('taskDetail');
const materialCredits = (lesson: Lesson) => lesson.generation?.generator === 'corpus-v1' || lesson.generation?.generator === 'corpus-check-v1';
type Source = { title: string; author: string; license: string; additional?: ReturnType<typeof additionalCredits> };

export function TaskDetail({ lesson, locale, profileId, action, busy, onStart, onCheck, onClose, startError, available, practiceReason, additionalLesson, heading, prepareCatalogue }: { prepareCatalogue?: boolean; additionalLesson?: Lesson; heading?: string; practiceReason?: 'reteach' | 'retry' | 'review'; available: boolean; startError: string; lesson: Lesson; locale: Locale; profileId: string; action: string; busy: boolean; onStart: (lesson: Lesson) => Promise<void>; onCheck?: (lesson: Lesson) => Promise<void>; onClose: () => void }) {
  const t = labels[locale];
  const previews = useMemo(() => additionalLesson ? [lesson, additionalLesson] : [lesson], [lesson, additionalLesson]);
  const [prepared, setPrepared] = useState<{ source: Lesson; lesson: Lesson }>();
  const practice = !prepareCatalogue ? lesson : prepared?.source === lesson ? prepared.lesson : undefined;
  const [sources, setSources] = useState<(Source | undefined)[]>([]);
  const [resourceState, setResourceState] = useState<'loading' | 'ready' | 'failed'>(() => {
    const needsResources = previews.some(preview => !preview.generation || !!preview.communityPackageId
      || preview.materials.some(material => material.audio?.src || material.illustration?.src));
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
    // The active session can disappear while this catalogue dialog is open.
    if (prepareCatalogue) setResourceState('loading');
    const readOwner = communityOwnerReader(profileId);
    const stores = new Map<string, Promise<Cache>>();
    void (async () => {
      const credits = await Promise.all(previews.map(async preview => {
        if (!preview.communityPackageId) {
          if (preview.generation) return;
          const { default: catalogue } = await import('../../content/sources.json');
          return catalogue.find(item => item.id === preview.sourceId);
        }
        const pack = await readOwner(preview.communityPackageId);
        const source = pack?.sources.find(item => `community:${pack.hash}:${item.id}` === preview.sourceId);
        // The original credits stay on the lesson. Check the replacement audio below.
        const reissued = !pack && preview.skill === 'listening' && recordingPair(preview.communityPackageId)
          && preview.materials.some(material => material.audio && materialPackageId(preview, material) === preview.communityPackageId);
        if (!source && !((pack?.spoken || pack?.preview || reissued) && materialCredits(preview))) throw new Error('MISSING_SOURCE');
        return source && pack && !materialCredits(preview)
          ? { ...source, additional: additionalCredits(preview, source, pack.sources) } : source;
      }));
      controller.signal.throwIfAborted();
      setSources(credits);
      // A new community task can gain or lose question types during assembly.
      // Keep the original catalogue entry for credits and reuse the exact preview when starting.
      if (prepareCatalogue) {
        const { organizePractice } = await import('../core/practiceOrganization');
        controller.signal.throwIfAborted();
        setPrepared({ source: lesson, lesson: organizePractice(lesson) });
      }
      await forPackageFiles(previewFiles(previews), async ({ hash, file, material }) => {
        try {
          const kind = 'author' in file ? 'audio/' : 'image/';
          if (!hash) return await checkPreviewMedia(controller.signal, kind, signal => fetch(file.src, { signal }));
          const owner = await readOwner(hash);
          controller.signal.throwIfAborted();
          if ('author' in file) {
            if (owner?.state === 'staged') {
              await stagedRecording(owner, file);
              return;
            }
            const paired = pairedRecording(profileId, hash, material, readOwner);
            if (paired) {
              if (!await withDeadline(controller.signal, 30_000, () => paired, 'MISSING_MEDIA')) throw new Error('MISSING_MEDIA');
              return;
            }
          }
          if (owner?.state !== 'ready') throw new Error('MISSING_MEDIA');
          const name = communityCacheName(hash);
          if (!stores.has(name)) stores.set(name, caches.has(name).then(present => {
            if (!present) throw new Error('MISSING_MEDIA');
            return caches.open(name);
          }));
          return await checkPreviewMedia(controller.signal, kind, () => stores.get(name)!.then(cache => cache.match(file.src)));
        } catch (error) {
          controller.abort();
          throw error;
        }
      }, controller.signal);
      if (!disposed) {
        focusPractice.current = !!retryButton.current && document.activeElement === retryButton.current;
        setResourceState('ready');
      }
    })().catch(() => { controller.abort(); if (!disposed) setResourceState('failed'); });
    return () => { disposed = true; controller.abort(); };
  }, [previews, profileId, retry, prepareCatalogue, lesson]);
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
  const title = contentText(lesson.title, locale);
  const titleLang = title === lesson.title.en ? 'en' : undefined;
  const goal = instructionCopy(lesson.goal, contentLocale);
  const additionalTitle = additionalLesson && contentText(additionalLesson.title, locale);
  const mediaReady = resourceState === 'ready' && !!practice;
  const preparing = useBriefReferenceWait(available && !retry && resourceState === 'loading');
  const focus = lesson.generation?.generator === 'corpus-v1' ? lesson.generation.focus : undefined;
  const chooseMode = !!onCheck && !lesson.mode;
  const skillLabels = messages('taskCatalogue')[locale];
  function details(preview: Lesson) {
    const kinds = preview.materials.flatMap(material => material.questions.map(question =>
      t.kinds['gaps' in question ? 'completion' : 'kind' in question ? question.kind : 'choice']));
    const recordings = workspaceMaterialOrder(preview).flatMap(material => material.audio ? [material.audio] : []);
    const voices = [...new Set(recordings.map(audio => audio.synthetic ? t.synthetic : t.human))].join(' / ');
    const seconds = Math.round(recordings.reduce((sum, audio) => sum + audio.duration, 0));
    return <dl><dt>{t.types}</dt><dd>{[...new Set(kinds)].join(' / ')}</dd>
      {!!recordings.length && <><dt>{t.audio}</dt><dd>{voices} · {seconds} {t.seconds}{preview.mode === 'check' && <p>{t.check}</p>}</dd></>}
    </dl>;
  }
  function credits(preview: Lesson, index: number) {
    const source = sources[index];
    if (!materialCredits(preview)) return <Fragment key={index}>
      <div>{source ? <><p lang="en">{source.title}</p><p lang="en">{source.author}</p><p lang="en">{source.license}</p></>
        : preview.communityPackageId ? '…' : preview.sourceId}</div>
      {source?.additional?.map(({ title, author, attribution, license, materials }, i) => <div key={i}>
        <p>{title ? <bdi lang="en">{title}</bdi> : t.audio}{!!materials.size && <> · <bdi lang="en">{[...materials].join(' · ')}</bdi></>}</p>
        <p lang="en">{author}{attribution && attribution !== author && ' · ' + attribution}</p>
        <p lang="en">{license}</p>
      </div>)}
    </Fragment>;
    return preview.materials.map(material => <div key={index + ':' + material.id}>
      <p lang="en">{material.title}</p><p lang="en">{audioAttribution(material.credit?.attribution)}</p>
      <p lang="en">{material.credit?.license}</p><GutenbergLicence sourceUrl={material.credit?.sourceUrl} locale={locale}/>
      {!preview.mode && material.credit && <a href={material.credit.sourceUrl} target="_blank" rel="noopener noreferrer">
        {preview.goalId === 'heard-word-recognition' ? t.source : material.credit.sourceUrl}
      </a>}
    </div>);
  }
  return createPortal(<dialog {...dialogProps} className="task-detail" aria-labelledby="task-detail-title">
    <div className="task-detail-body" {...bodyProps}><header><p className="eyebrow">{skillLabels[lesson.skill]}</p><button className="button" type="button" onClick={close}>{t.close}</button></header>
      <h2 id="task-detail-title" lang={heading ? undefined : titleLang}>{heading ?? title}</h2>
      {heading && <h3 lang={titleLang}>{title}</h3>}
      <p lang={goal.lang}>{goal.text}</p>
      {practiceReason && focus && <p className="muted">{t[practiceReason]}: {t.kinds[focus]}</p>}
      {practice && details(practice)}
      {additionalLesson && <section><p className="eyebrow">{skillLabels[additionalLesson.skill]}</p><h3 lang={additionalTitle === additionalLesson.title.en ? 'en' : undefined}>{additionalTitle}</h3>{details(additionalLesson)}</section>}
      {!mediaReady && <p role="status" className={resourceState === 'failed' ? 'error' : 'sr-only'}>{resourceState === 'loading' ? messages('practiceOptions')[locale].loading : available ? messages('corpusPractice')[locale].failed : t.unknown}</p>}
      {available && !mediaReady && (resourceState === 'failed' || retry > 0) && <button ref={retryButton} type="button" className="button" aria-disabled={resourceState === 'loading'} onClick={() => {
        if (resourceState !== 'failed') return;
        setResourceState('loading'); setRetry(previous => previous + 1);
      }}>{messages('app')[locale].retry}</button>}
      {startError && <p className="error" role="alert">{startError}</p>}
      <div data-awaiting-controls={preparing || undefined} className={`task-detail-actions${chooseMode ? ' practice-actions' : ''}`}>
        {available ? <button ref={practiceButton} type="button" className={chooseMode ? 'button' : 'primary'} data-mode="practice"
          aria-busy={resourceState === 'loading' || undefined} disabled={busy || !open || !mediaReady} onClick={() => { if (practice) void onStart(practice); }}>
          {chooseMode ? messages('taskDetail_practice')[locale] : action}
        </button> : <a className="button primary" href="/library">{action}</a>}
        {chooseMode && <button type="button" className="button" data-mode="test" disabled={!available || busy || !open || !mediaReady} onClick={() => void onCheck(lesson)}>{(messages('taskDetail_test')[locale])}</button>}
      </div>
      <dl className="task-detail-credits"><dt>{t.source}</dt><dd>{previews.map(credits)}</dd></dl>
    </div>
  </dialog>, document.body);
}
