import { SettingsPicker } from './SettingsPicker';
import { AnimatedDetails } from './AnimatedDetails';
import { AudioStartupTimeout, startAudio } from './audioPlayback';
import { closeModal, isBackdropClick, showModal } from './modal';
import './MaterialWorkspace.css';
import { localeDirection } from '../shared/locale';
import { useQuestionSheetLayout } from './useQuestionSheetLayout';
import { QuestionSheetResize } from './QuestionSheetResize';
import { answerExplanation, audioAttribution, teachingCopy } from './teachingCopy';
import { isImeKey, preventRepeatedEnter } from './ime';
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { liveQuery } from 'dexie';
import { contentText, instructionCopy, messages } from '../locales';
import { answerText, correctAnswerText, gapAnswerText, practiceLocale, questions, scoreParts, materialPackageId, type Answer, type Lesson, type Locale } from '../shared/content';
import { afterListeningQuestion, quantityBudget } from '../shared/practiceQuantity';
import { draftsOf, questionSlots, replaceDraftSlots, sameAudio, slotAnswered, workspaceMaterialOrder, workspacePageSlots } from '../shared/practiceWorkspace';
import { attempts, draftChoiceKey, endCheck, markExposure, recordDictionaryUse, recordPlayback, revealHint, shownHintLevel, saveWorkspaceDraft, skipWorkspaceQuestion, selectWorkspaceQuestion, sessions, settings, submitWorkspace, type Attempt, type Session } from '../data/db';
import type { DraftAlternative } from '../data/practiceSync';
import { ReadingMaterial, readingAnnotationCopy } from './ReadingMaterial';
import { copy } from './i18n';
import { PlaybackIcon } from './PlaybackIcon';
import QuestionInputs from './QuestionInputs';
import { SelfAssessment } from './SelfAssessment';
import type { ReviewProps } from './api/PracticeGrading';
import { exerciseRecording } from '../data/exerciseRecording';
import { installSourcePack, listeningSourcePack } from '../data/sourcePacks';
import { loadCachedRuntimeResources, loadRuntimeResources } from '../data/runtimeResources';
import type { OnlineDictionaryId } from './onlineDictionaries';
import { downloadTextFile } from './downloadTextFile';

// Warm the optional feedback code after the workspace paints. Tests and checks never need it.
let feedback: typeof import('./api/PracticeGrading').default | undefined;
export async function loadFeedback() {
  return feedback ??= (await import('./api/PracticeGrading')).default;
}
function Review(props: ReviewProps) {
  const [Tools, setTools] = useState<typeof feedback | null>(() => feedback);
  useEffect(() => {
    if (Tools !== undefined || props.session.lesson.mode) return;
    let live = true;
    void loadFeedback().then(view => { if (live) setTools(() => view); }, () => { if (live) setTools(null); });
    return () => { live = false; };
  }, [Tools, props.session.lesson.mode]);
  // Show answers immediately. Mount the editable assessment only once, even on a slow or failed import.
  if (props.session.lesson.mode || !Tools) return props.children(undefined, undefined, Tools === undefined);
  return <Tools {...props}/>;
}

function playbackTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function AudioRepair({ hash, online, busy, label, repair }: { hash: string; online: boolean; busy: boolean; label: string; repair: () => void }) {
  const [available, setAvailable] = useState(() => !!listeningSourcePack(hash));
  useEffect(() => {
    if (available) return;
    // Direct session links can bypass the catalogue.
    let current = true;
    const catalogue = online ? loadRuntimeResources(true) : loadCachedRuntimeResources();
    void catalogue.then(() => { if (current) setAvailable(!!listeningSourcePack(hash)); }, () => {});
    return () => { current = false; };
  }, [available, hash, online]);
  return available && <button className="button" type="button" disabled={!online || busy} onClick={repair}>{label}</button>;
}

export type WorkspaceEdit = { questionId: string; answer?: Answer; skipped?: boolean };

export function downloadWorkspaceDraft(sessionId: string, answers: Record<string, Answer>, skipped: Set<string>) {
  downloadTextFile('lingfern-answer-drafts.json', JSON.stringify({ sessionId, answers, skipped: [...skipped], status: 'draft' }), 'application/json');
}

function workspaceAnswers(session: Session, records: Attempt[] = []): Record<string, Answer> {
  return { ...draftsOf(session.lesson, session), ...Object.fromEntries(records.map(record => [record.questionId, record.answer])) };
}

function visibleAnswers(answers: Record<string, Answer>, erased?: ReadonlySet<string>) {
  return erased?.size ? Object.fromEntries(Object.entries(answers).filter(([id]) => !erased.has(id))) : answers;
}

type NumberedQuestion = ReturnType<typeof questions>[number] & { start: number; slots: number; page: number };

function questionIndex(lesson: Lesson) {
  const all: NumberedQuestion[] = [], pages: NumberedQuestion[][] = [[]];
  const byId = new Map<string, NumberedQuestion>();
  let total = 0, blanks = 0;
  for (const { material, question } of questions(lesson)) {
    const slots = questionSlots(question);
    let page = pages[pages.length - 1];
    // A multi-part question always belongs to a single range.
    if (page.length && total + slots - page[0].start + 1 > workspacePageSlots) {
      page = [];
      pages.push(page);
    }
    const item = { material, question, start: total + 1, slots, page: pages.length - 1 };
    all.push(item);
    byId.set(question.id, item);
    page.push(item);
    total += slots;
    if ('gaps' in question || 'rows' in question || 'kind' in question && question.kind === 'completion') blanks += slots;
  }
  const ranges = pages.map((items, index) => {
    const start = items[0].start, end = (pages[index + 1]?.[0].start ?? total + 1) - 1;
    return { value: String(index), label: start === end ? String(start) : `${start}–${end}` };
  });
  return { all, byId, pages, ranges, total, blanks };
}

function ReviewPages({ pages, ranges, label, children }: Pick<ReturnType<typeof questionIndex>, 'pages' | 'ranges'> & {
  label: string; children: (item: NumberedQuestion) => ReactNode;
}) {
  const [page, setPage] = useState(0);
  const [visited, setVisited] = useState([0]);
  if (pages.length === 1) return pages[0].map(children);
  // Keep unsent feedback and assessments mounted when the reader changes ranges.
  return <>
    <SettingsPicker floating variant="field" label={label} options={ranges} value={String(page)} onChange={value => {
      const next = Number(value);
      setPage(next);
      setVisited(previous => previous.includes(next) ? previous : [...previous, next]);
    }}/>
    {visited.map(index => <div key={index} hidden={index !== page}>{pages[index].map(children)}</div>)}
  </>;
}

function useDraftAlternatives(profileId: string, session: Session, enabled: boolean) {
  const [loaded, setLoaded] = useState<{ key: string; values: Map<string, DraftAlternative[]> }>();
  const key = draftChoiceKey(profileId, session.syncSessionId ?? session.id);
  useEffect(() => {
    if (!enabled) return;
    let generation = 0;
    const observer = liveQuery(() => settings.bulkGet(['activeProfile', key])).subscribe({
      async next([active, marker]) {
        const request = ++generation;
        if (active?.value !== profileId || !marker?.archived && (!marker?.value || marker.value === '[]')) return setLoaded(undefined);
        try {
          const { draftAlternatives } = await import('../data/practiceSync');
          const values = await draftAlternatives(profileId, session.id);
          if (request === generation) setLoaded({ key, values });
        } catch { if (request === generation) setLoaded(undefined); }
      },
      error() { generation++; setLoaded(undefined); },
    });
    return () => { generation++; observer.unsubscribe(); };
  }, [enabled, key, profileId, session.id]);
  return enabled && loaded?.key === key ? loaded.values : undefined;
}

export default function MaterialWorkspace({ session, initialAttempts, owner, locale, profileId, online, onlineDictionary, onSession, onEdit, onDraftSaved, submissionBlocked, erasedAnswers, combinedSessions, pending, audioCompletion, confirmLeave, annotationDirty }: {
  session: Session; initialAttempts?: Attempt[]; owner: string; locale: Locale; profileId: string;
  online: boolean; onlineDictionary: OnlineDictionaryId; onSession: (session: Session) => void;
  onEdit: (change: WorkspaceEdit) => void; combinedSessions: Session[]; pending: RefObject<Promise<void>>;
  submissionBlocked?: boolean; erasedAnswers?: ReadonlySet<string>;
  onDraftSaved?: (workspace: Session['workspace']) => void;
  audioCompletion: RefObject<Promise<void>>; confirmLeave: RefObject<() => boolean>; annotationDirty: RefObject<string | undefined>;
}) {
  const t = copy[locale], w = messages('workspace')[locale], lesson = session.lesson, instructionLocale = practiceLocale(lesson, locale);
  const { all, byId, pages, ranges, total, blanks } = useMemo(() => questionIndex(lesson), [lesson]);
  const listening = lesson.skill === 'listening', finished = session.status !== 'active';
  // A peer may have submitted from a different passage. Keep this reader's
  // last successful navigation without changing the shared resume position.
  const [readingPosition, setReadingPosition] = useState(session.position);
  const reviewingReading = finished && !listening;
  const current = all[reviewingReading ? readingPosition : session.position], material = current.material;
  const canPlay = listening && session.status !== 'ended';
  const restoredResult = useRef(finished && !!initialAttempts).current;
  const canExportDraft = lesson.mode !== 'check' || finished;
  const recordingUrl = material.credit?.sourceUrl ?? material.audio?.sourceUrl;
  const hideWord = !finished && lesson.goalId === 'heard-word-recognition';
  const saveErrorMessage = canExportDraft ? t.saveError : readingAnnotationCopy[locale].error;
  const [draftAnswers, setAnswers] = useState(() => workspaceAnswers(session, initialAttempts));
  const [draftSkipped, setSkipped] = useState(() => new Set(session.workspace?.skipped));
  const [selected, setSelected] = useState(session.workspace?.selected ?? all[session.position].question.id);
  const [pane, setPane] = useState<'material' | 'question'>(finished ? 'question' : 'material');
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [visibleNumber, setVisibleNumber] = useState<{ material: string; number: number }>();
  const [mobile, setMobile] = useState(() => matchMedia('(max-width:1199px)').matches);
  useEffect(() => { const query = matchMedia('(max-width:1199px)'); const resize = () => setMobile(query.matches); query.addEventListener('change', resize); return () => query.removeEventListener('change', resize); }, []);
  const sheet = useQuestionSheetLayout(`${material.id}:${locale}`, true, mobile && !listening, pane === 'question');
  const [submitted, setSaved] = useState<Attempt[]>(initialAttempts ?? []), [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);
  const [failure, setError] = useState<'' | 'invalidAnswer' | 'readError' | 'saveError' | { unheardQuestion: string }>('');
  const [changingReading, setChangingReading] = useState(false);
  useLayoutEffect(() => { setChangingReading(false); }, [material.id]);
  const [rejected, setRecordDeleted] = useState(false);
  const recordDeleted = !finished && (rejected || submissionBlocked);
  const alternatives = useDraftAlternatives(profileId, session, !recordDeleted && !finished && lesson.mode !== 'check' && !erasedAnswers?.size && !submitted.length);
  // Another tab can submit while this one is suspended. Skipped questions have
  // no attempt. Read the finished workspace and keep this tab's edits for export.
  const skipped = useMemo(() => finished ? new Set(session.workspace?.skipped) : draftSkipped, [finished, session.workspace?.skipped, draftSkipped]);
  const answers = useMemo(() => visibleAnswers(finished ? workspaceAnswers(session, submitted) : draftAnswers, erasedAnswers),
    [finished, session, submitted, draftAnswers, erasedAnswers]);
  const saved = useMemo(() => erasedAnswers?.size ? submitted.filter(row => !erasedAnswers.has(row.questionId)) : submitted, [submitted, erasedAnswers]);
  const deletionNotice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!recordDeleted) return;
    focusRequest.current = undefined;
    setError(current => current === 'readError' || current === 'saveError' && unsaved.current.size ? current : '');
    setPane('question');
    const frame = requestAnimationFrame(() => deletionNotice.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [recordDeleted]);
  useEffect(() => {
    if (lesson.mode || finished || feedback) return;
    const frame = requestAnimationFrame(() => { void loadFeedback().catch(() => {}); });
    return () => cancelAnimationFrame(frame);
  }, [lesson.mode, finished]);
  const submitting = useRef(false), retrySubmission = useRef(false);
  const pendingVersions = useRef(new Map<string, number>());
  const unsaved = useRef(new Map<string, WorkspaceEdit>()), version = useRef(0);
  const audio = useRef<HTMLAudioElement>(null), playback = useRef<Promise<void>>(Promise.resolve()), audioStart = useRef<AbortController | undefined>(undefined), live = useRef(session);
  const audioPlayButton = useRef<HTMLButtonElement>(null);
  const warning = useRef<HTMLDivElement>(null);
  live.current = session;
  const [audioStarting, setAudioStarting] = useState(false), [playing, setPlaying] = useState(false), [elapsed, setElapsed] = useState(0), [duration, setDuration] = useState(0), [audioError, setAudioError] = useState<'failed' | 'timeout' | 'repair'>();
  function readDuration() {
    const seconds = audio.current?.duration ?? 0;
    setDuration(Number.isFinite(seconds) && seconds > 0 ? seconds : 0);
  }
  const materialOrder = useMemo(() => workspaceMaterialOrder(lesson), [lesson]);
  const playbackMaterial = listening ? materialOrder.find(item => sameAudio(item, material))! : material;
  const briefRecording = listening && quantityBudget('listening', playbackMaterial.audio?.duration).baseline <= 1;
  const { src: path, sha256 } = playbackMaterial.audio ?? {}, recordingPack = materialPackageId(lesson, playbackMaterial);
  const [recordingRevision, setRecordingRevision] = useState(0);
  const [resolved, setResolved] = useState<{ profile: string; path: string; src: string }>();
  const recordingSource = !recordingPack ? path : resolved?.profile === profileId && resolved.path === path ? resolved.src : undefined;
  const readRecording = useEffectEvent((pack: string) => exerciseRecording(profileId, pack, playbackMaterial));
  useEffect(() => {
    if (!canPlay || !recordingPack || !path || !sha256) return;
    let live = true, url: string | undefined;
    const ready = (blob?: Blob) => {
      if (!live) return;
      if (blob) url = URL.createObjectURL(blob);
      setResolved({ profile: profileId, path, src: url ?? path });
    };
    void readRecording(recordingPack).then(ready).catch(() => ready());
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [canPlay, profileId, recordingPack, path, sha256, recordingRevision]);
  const previousMaterial = useRef(playbackMaterial.id);
  const positions = useRef(new Map<string, number>());
  const questionCard = useRef<HTMLDetailsElement>(null), questionContent = useRef<HTMLDivElement>(null), validationDialog = useRef<HTMLDialogElement>(null);
  const validationClose = useRef<HTMLButtonElement>(null), validationInvoker = useRef<HTMLElement | null>(null);
  const [jumpHidden, setJumpHidden] = useState(false);
  const selection = useRef({ version: 0, questionId: selected }), refreshRevision = useRef(0);
  useEffect(() => () => { selection.current.version++; refreshRevision.current++; }, []);
  const focusRequest = useRef<{ questionId: string; slot: number; focused?: HTMLElement } | undefined>(undefined);
  const active = byId.get(selected) ?? current;
  const persisted = reviewingReading ? active : session.workspace?.selected ? byId.get(session.workspace.selected) ?? current : current;
  const { page, visible, continuation } = useMemo(() => {
    const inMaterial = (item: NumberedQuestion) => listening ? sameAudio(item.material, material) : item.material.id === material.id;
    const page = inMaterial(active) ? active.page : inMaterial(persisted) ? persisted.page : current.page;
    const continuation = page + 1 < pages.length ? all.find(item => item.page > page && inMaterial(item)) : undefined;
    return { page, visible: pages[page].filter(inMaterial), continuation };
  }, [active, all, current, listening, material, pages, persisted]);
  const invalidAnswer = !recordDeleted && failure === 'invalidAnswer';
  const errors = { '': '', invalidAnswer: t.invalidAnswer, readError: t.readError, saveError: saveErrorMessage };
  const error = typeof failure === 'string' ? errors[failure] :
    !finished && !session.assistance.audioCompleted && !skipped.has(failure.unheardQuestion) && visible.some(item => item.question.id === failure.unheardQuestion) ? t.listenFirst : '';
  const currentNumber = active.start + Math.min(selectedSlot, active.slots - 1);
  const numberWidth = total >= 1000 ? `max(44px, ${String(total).length + 2}ch)` : undefined;
  const savingPage = pages.length > 1 && selected !== persisted.question.id && !error;
  const displayedNumber = !listening && visibleNumber?.material === material.id ? visibleNumber.number : currentNumber;
  const nextQuestion = continuation?.question ?? materialOrder[materialOrder.indexOf(playbackMaterial) + 1]?.questions[0];
  useEffect(() => {
    const nav = questionCard.current?.querySelector('nav');
    if (!nav) return;
    const observer = new IntersectionObserver(([entry]) => setJumpHidden(!entry.isIntersecting), { root: listening ? null : questionContent.current });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [material.id, listening, mobile]);
  useEffect(() => {
    const dialog = validationDialog.current!;
    if (invalidAnswer && !dialog.open) { validationInvoker.current?.focus({ preventScroll: true }); showModal(dialog); validationClose.current?.focus(); }
    else if (!invalidAnswer && dialog.open) { dialog.close(); validationInvoker.current?.focus({ preventScroll: true }); }
  }, [invalidAnswer]);
  function openQuestionCard() {
    questionCard.current!.open = true;
    if (listening) questionCard.current!.scrollIntoView({ block: 'center' });
    else questionContent.current!.scrollTop = 0;
    questionCard.current!.querySelector('summary')!.focus({ preventScroll: true });
  }
  function followVisibleQuestion(panel: HTMLElement) {
    const bounds = panel.getBoundingClientRect();
    const selectedAnswer = document.getElementById(`answer-${selected}-${selectedSlot}`) ?? document.getElementById(`prompt-${selected}`)?.closest('.workspace-question')?.querySelectorAll<HTMLElement>('.setting')[selectedSlot];
    const selectedBounds = selectedAnswer?.getBoundingClientRect();
    // A bottom-clamped jump can leave earlier slots visible.
    if (document.activeElement?.id === `prompt-${selected}` && selectedBounds && selectedBounds.top >= bounds.top && selectedBounds.bottom <= bounds.bottom) { setVisibleNumber(undefined); return; }
    let fallback: number | undefined;
    for (const item of visible) {
      const heading = document.getElementById(`prompt-${item.question.id}`), section = heading?.closest('.workspace-question');
      if (!section) continue;
      const box = section.getBoundingClientRect();
      if (box.bottom <= bounds.top || box.top >= bounds.bottom) continue;
      fallback ??= item.start;
      const controls = [...section.querySelectorAll<HTMLElement>('h2,[id^="answer-"],.setting')];
      const target = controls.find(element => { const box = element.getBoundingClientRect(); return box.height > 0 && box.bottom >= bounds.top + Math.min(16, box.height / 2) && box.top < bounds.bottom - 8; });
      if (!target) continue;
      const slot = target.id.startsWith('answer-') ? Number(target.id.split('-').at(-1)) : target.matches('.setting') ? controls.filter(element => element.matches('.setting')).indexOf(target) : 0;
      const number = item.start + Math.min(Number.isFinite(slot) ? slot : 0, item.slots - 1);
      setVisibleNumber(current => current?.material === material.id && current.number === number ? current : { material: material.id, number });
      return;
    }
    if (fallback !== undefined) setVisibleNumber(current => current?.material === material.id && current.number === fallback ? current : { material: material.id, number: fallback });
  }
  useLayoutEffect(() => {
    if (!finished) return;
    // Playback follows the submitted session's recording. Align the card once
    // on entering review, then leave navigation to the listener.
    if (listening && selected !== persisted.question.id) {
      selection.current.questionId = persisted.question.id;
      setSelected(persisted.question.id);
      setSelectedSlot(0);
    }
    document.getElementById('workspace-result')?.focus();
    const panel = questionContent.current, nav = questionCard.current?.querySelector('nav');
    if (listening || !panel || !nav) return;
    // Focusing the result scrolls the sheet before its scroll and intersection events arrive.
    const bounds = panel.getBoundingClientRect(), card = nav.getBoundingClientRect();
    setJumpHidden(card.bottom < bounds.top || card.top > bounds.bottom);
    followVisibleQuestion(panel);
  }, [finished, listening]);
  useEffect(() => {
    if (initialAttempts && (!finished || restoredResult)) return;
    let current = true;
    void attempts.where('sessionId').equals(session.id).toArray().then(records => {
      if (!current) return;
      setSaved(records);
      if (!finished) setAnswers(previous => ({ ...previous, ...Object.fromEntries(records.map(record => [record.questionId, record.answer])) }));
    }).catch(() => { if (current) setError('readError'); });
    return () => { current = false; };
  }, [finished, initialAttempts, restoredResult, session.id]);
  confirmLeave.current = () => {
    const atRisk = unsaved.current.size > 0;
    return !(atRisk || annotationDirty.current) || confirm(atRisk ? saveErrorMessage : readingAnnotationCopy[locale].leave);
  };
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (unsaved.current.size || annotationDirty.current) { event.preventDefault(); event.returnValue = ''; } };
    addEventListener('beforeunload', warn);
    return () => { removeEventListener('beforeunload', warn); };
  }, []);
  useEffect(() => {
    const materialChanged = previousMaterial.current !== playbackMaterial.id; previousMaterial.current = playbackMaterial.id;
    const player = audio.current;
    // Preserve duration when metadata is already loaded.
    setAudioStarting(false); setPlaying(false); setElapsed(0); readDuration(); setAudioError(undefined);
    const frame = requestAnimationFrame(() => {
      if (materialChanged && !listening) scrollTo(0, positions.current.get(material.id) ?? 0);
    });
    return () => { cancelAnimationFrame(frame); const start = audioStart.current; audioStart.current = undefined; start?.abort(); player?.pause(); };
  }, [canPlay, playbackMaterial.id, recordingRevision]);
  useLayoutEffect(() => {
    if (typeof failure === 'string') return;
    if (!error) { setError(''); return; }
    if (busy || !recordingSource) return;
    warning.current?.scrollIntoView({ block: 'center' });
    audioPlayButton.current?.focus({ preventScroll: true });
  }, [failure, error, busy, recordingSource]);
  useEffect(() => {
    const request = focusRequest.current;
    if (!request) return;
    let frame = 0;
    // Session updates may commit after the first navigation frame.
    const focusQuestion = () => {
      if (focusRequest.current !== request) return;
      if (request.focused && document.activeElement !== request.focused) { focusRequest.current = undefined; return; }
      const answer = document.getElementById(`answer-${request.questionId}-${request.slot}`);
      const element = document.getElementById(`prompt-${request.questionId}`);
      const anchor = request.slot > 0 ? answer?.closest<HTMLElement>('label') ?? element?.closest('.workspace-question')?.querySelectorAll<HTMLElement>('.setting')[request.slot] ?? element : element;
      if (!element) return;
      const panel = element.closest<HTMLElement>('.question-sheet-content');
      if (element.closest('[inert]') || !element.getClientRects().length || getComputedStyle(element).visibility !== 'visible') {
        if (panel?.closest<HTMLElement>('.question-panel')?.dataset.open === 'true') frame = requestAnimationFrame(focusQuestion);
        return;
      }
      if (!request.focused) { request.focused = element; element.focus({ preventScroll: true }); }
      if (!listening && panel && getComputedStyle(panel).overflowY !== 'visible') {
        panel.scrollTop += anchor!.getBoundingClientRect().top - panel.getBoundingClientRect().top - 16;
      } else {
        const header = document.querySelector('.session-header')?.getBoundingClientRect().bottom ?? 0;
        const bar = listening ? document.querySelector('.workspace-questions .question-progress') : null;
        const player = bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().height : 0;
        scrollTo(0, scrollY + anchor!.getBoundingClientRect().top - header - player - 16);
      }
      // The whole sheet moves together, so the anchor stays fixed in its scrollport.
      focusRequest.current = undefined;
    };
    frame = requestAnimationFrame(focusQuestion);
    return () => cancelAnimationFrame(frame);
  }, [session, selected, selectedSlot, pane, mobile, listening]);
  function switchPane(next: 'material' | 'question') {
    focusRequest.current = next === 'question' ? { questionId: selected, slot: selectedSlot } : undefined;
    setPane(next);
    if (next === 'material') requestAnimationFrame(() => document.querySelector<HTMLElement>('.workspace-questions .question-sheet-toggle')?.focus({ preventScroll: true }));
  }
  useEffect(() => {
    if (!mobile || listening || pane !== 'question') return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isImeKey(event) && !event.defaultPrevented && !validationDialog.current?.open) switchPane('material');
    };
    document.addEventListener('keydown', close); return () => document.removeEventListener('keydown', close);
  }, [mobile, listening, pane]);
  function publishSession(current: Session) { live.current = current; onSession(current); }
  async function refresh() {
    const previous = live.current, selectedVersion = selection.current.version, request = ++refreshRevision.current;
    const current = await sessions.get(session.id);
    // Discard reads superseded by edits or submissions.
    if (current && request === refreshRevision.current && previous === live.current && selectedVersion === selection.current.version) publishSession(current);
  }
  function persist(change: WorkspaceEdit) {
    const { questionId } = change, key = `${questionId}:${change.skipped === undefined ? 'answer' : 'skip'}`;
    if (!finished && canExportDraft) onEdit(change);
    if (change.answer !== undefined) setAnswers(previous => ({ ...previous, [questionId]: change.answer! }));
    else setSkipped(previous => { const next = new Set(previous); if (change.skipped) next.add(questionId); else next.delete(questionId); return next; });
    unsaved.current.set(key, change); setSaving(true);
    const revision = ++version.current; pendingVersions.current.set(key, revision);
    pending.current = pending.current.then(async () => {
      if (pendingVersions.current.get(key) !== revision) return;
      try {
        if (change.skipped !== undefined) await skipWorkspaceQuestion(session.id, owner, questionId, change.skipped, onDraftSaved);
        else await saveWorkspaceDraft(session.id, owner, questionId, change.answer!, onDraftSaved);
        if (pendingVersions.current.get(key) === revision) {
          pendingVersions.current.delete(key);
          unsaved.current.delete(key);
        }
        if (!unsaved.current.size) setError(current => typeof current === 'string' ? '' : current);
      } catch { setError('saveError'); }
      finally { if (revision === version.current) setSaving(false); }
    });
  }
  async function navigate(questionId: string, slot = 0, focus: 'question' | 'player' = 'question') {
    if (focus === 'question' && (busy || submitting.current)) return;
    const target = byId.get(questionId)!;
    const changing = !listening && target.material.id !== material.id;
    if (changing && annotationDirty.current && !confirm(readingAnnotationCopy[locale].leave)) return;
    // Only the confirmed note may be discarded while selection and exposure settle.
    setChangingReading(changing);
    const revision = ++selection.current.version;
    const request = { questionId, slot };
    const select = () => {
      selection.current.questionId = questionId;
      setVisibleNumber(undefined); setSelected(questionId); setSelectedSlot(slot); setPane('question');
    };
    try {
      // A playback correction runs inside the pending submission itself.
      if (focus === 'question') {
        focusRequest.current = request;
        select();
        await pending.current;
      }
      if (revision !== selection.current.version) return;
      const updated = await selectWorkspaceQuestion(session.id, owner, questionId, changing);
      if (revision !== selection.current.version) return;
      if (focus === 'player') { select(); setError({ unheardQuestion: questionId }); }
      if (changing) {
        positions.current.set(material.id, scrollY);
        setReadingPosition(updated.position);
        if (!unsaved.current.size && !retrySubmission.current) setError(current => current === 'saveError' ? '' : current);
      }
      publishSession(updated);
    } catch {
      if (revision !== selection.current.version) return;
      if (focusRequest.current === request) focusRequest.current = undefined;
      if (focus === 'player') retrySubmission.current = true;
      if (changing) {
        setChangingReading(false);
        selection.current.questionId = persisted.question.id;
        setSelected(persisted.question.id); setSelectedSlot(0);
      }
      setError('saveError');
    }
  }
  function activateQuestion(item: NumberedQuestion, target: HTMLElement) {
    if (submitting.current || live.current.status !== 'active') return;
    setVisibleNumber(undefined);
    if (focusRequest.current && focusRequest.current.focused !== target) { focusRequest.current = undefined; selection.current.version++; }
    if (target.id.startsWith(`answer-${item.question.id}-`)) setSelectedSlot(Number(target.id.split('-').at(-1)));
    else if ('pairs' in item.question) {
      const index = Array.from(target.closest('.workspace-question')!.querySelectorAll('.setting')).indexOf(target.closest('.setting')!);
      if (index >= 0) setSelectedSlot(index);
    } else if (item.slots === 1) setSelectedSlot(0);
    if (selection.current.questionId === item.question.id) return;
    setChangingReading(false);
    selection.current.questionId = item.question.id; setSelected(item.question.id);
    const revision = ++selection.current.version;
    void selectWorkspaceQuestion(session.id, owner, item.question.id).then(updated => { if (revision === selection.current.version) publishSession(updated); }).catch(() => { if (revision === selection.current.version) setError('saveError'); });
  }
  async function lookup() { await recordDictionaryUse(session.id, owner, all[live.current.position].question.id); await refresh(); }
  async function repairAudio() {
    const player = audio.current;
    if (!player || !recordingPack || busy || !online) return;
    setBusy(true);
    try {
      const available = listeningSourcePack(recordingPack);
      if (!available) throw new Error('UNKNOWN_PACKAGE');
      await installSourcePack(available, profileId);
      if (audio.current !== player) return;
      // Re-resolve the installed recording. An uncontrolled page needs a new local Blob URL.
      setResolved(undefined);
      setRecordingRevision(revision => revision + 1);
      setAudioError(undefined);
    } catch {
      if (audio.current === player) setAudioError('repair');
    } finally { setBusy(false); }
  }
  async function play() {
    const player = audio.current;
    if (!player) return;
    if (audioStart.current) {
      audioStart.current.abort(); audioStart.current = undefined;
      player.pause(); setPlaying(false); setAudioStarting(false); return;
    }
    if (!player.paused) { player.pause(); setPlaying(false); return; }
    const start = new AbortController(); audioStart.current = start;
    setAudioStarting(true); setAudioError(undefined);
    try {
      // Keep the cancellable lead-in for single-point listening drills only.
      if (briefRecording) {
        await new Promise<void>(resolve => {
          const timer = window.setTimeout(resolve, 1500);
          start.signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
        });
        if (start.signal.aborted || audio.current !== player) return;
      }
      await recordPlayback(session.id, owner, all[live.current.position].question.id, false);
      if (start.signal.aborted || audio.current !== player) return;
      if (audioError) player.load();
      if (player.ended || audioError) player.currentTime = 0;
      await startAudio(player, start.signal);
      if (start.signal.aborted || audio.current !== player) return;
      if (!briefRecording) setAudioStarting(false);
      const exposure = markExposure(live.current); playback.current = exposure; await exposure;
      if (start.signal.aborted || audio.current !== player) return;
      // Native media events own the play state: a short recording may already have ended during the save.
      await refresh();
    } catch (error) {
      // A cancelled start may reject after the next click has resumed the same element.
      if (start.signal.aborted || audio.current !== player) return;
      player.pause();
      setAudioError(error instanceof AudioStartupTimeout ? 'timeout' : 'failed');
    }
    finally { if (audioStart.current === start) { audioStart.current = undefined; setAudioStarting(false); } }
  }
  function ended() {
    const player = audio.current;
    setPlaying(false);
    if (!player || live.current.status === 'ended' || !Number.isFinite(player.duration) || player.duration <= 0) return;
    const tolerance = Math.min(.15, player.duration * .01); let covered = 0;
    for (let index = 0; index < player.played.length; index++) { if (player.played.start(index) > covered + tolerance) return; covered = player.played.end(index); }
    if (covered < player.duration - tolerance) return;
    const current = all[live.current.position];
    if (!sameAudio(current.material, material)) return;
    // Submission and lease release wait for this recording-specific completion.
    const completion = playback.current.then(async () => {
      // Coverage belongs to the completed recording even if the player unmounts.
      await recordPlayback(session.id, owner, current.question.id, true);
      if (audio.current === player) await refresh();
    }).catch(() => { if (audio.current === player) setError('saveError'); });
    // Track lease-bound playback separately so an exposure delay cannot block draft edits.
    audioCompletion.current = Promise.all([audioCompletion.current, completion]).then(() => {});
  }
  async function finishCheck() {
    setBusy(true);
    try {
      await pending.current;
      if (unsaved.current.size) throw new Error('SAVE');
      audioStart.current?.abort();
      audio.current?.pause();
      await audioCompletion.current;
      publishSession(await endCheck(session.id, owner));
    } catch { setError('saveError'); }
    finally { setBusy(false); }
  }
  function retryDrafts() {
    for (const change of unsaved.current.values()) persist(change);
  }
  function submitAll(invoker: EventTarget | null = document.activeElement) {
    if (recordDeleted || busy || changingReading || saving || submitting.current || live.current.status !== 'active') return;
    submitting.current = true;
    retrySubmission.current = false;
    focusRequest.current = undefined;
    selection.current.version++;
    validationInvoker.current = invoker instanceof HTMLElement ? invoker : null;
    setBusy(true); setError('');
    retryDrafts();
    // Hold the session lease through submission.
    pending.current = pending.current.then(async () => {
      try {
        if (unsaved.current.size) throw new Error('SAVE');
        if (listening) await audioCompletion.current;
        const result = await submitWorkspace(session.id, owner);
        setSaved(result.attempts); setPane('question'); publishSession(result.session);
      } catch (cause) {
        const reason = cause instanceof Error ? cause.message : '';
        if (reason === 'NO_AUDIO' && cause instanceof Error && 'questionId' in cause && typeof cause.questionId === 'string') await navigate(cause.questionId, 0, 'player');
        else if (reason === 'RECORD_DELETED') setRecordDeleted(true);
        else if (reason === 'UNSAVED' || reason === 'INVALID_ANSWER') setError('invalidAnswer');
        else { retrySubmission.current = true; setError('saveError'); }
      } finally {
        submitting.current = false;
        setBusy(false);
      }
    });
  }
  const draftExportButton = canExportDraft && <button className="button" type="button" onClick={() => {
    if (unsaved.current.size) downloadWorkspaceDraft(session.id, visibleAnswers(draftAnswers, erasedAnswers), draftSkipped);
    else downloadWorkspaceDraft(session.id, answers, skipped);
  }}>{t.export}</button>;
  const next = (session.practiceGroupId || session.checkGroupId) && combinedSessions.find(item => (session.practiceGroupId ? item.practiceGroupId === session.practiceGroupId : item.checkGroupId === session.checkGroupId) && item.id !== session.id && item.status === 'active');
  const records = useMemo(() => new Map(saved.map(record => [record.questionId, record])), [saved]);
  const { scored, correct, unscored } = useMemo(() => {
    let scored = 0, correct = 0, unscored = 0;
    for (const record of saved) {
      const item = byId.get(record.questionId);
      if (!item) continue;
      for (const point of scoreParts(item.question, record.answer, record, item.material)) {
        if (point.correct === null) unscored++;
        else { scored++; if (point.correct) correct++; }
      }
    }
    return { scored, correct, unscored };
  }, [byId, saved]);
  const title = listening && instructionCopy(lesson.title, instructionLocale);
  const goal = instructionCopy(lesson.goal, instructionLocale);
  const nextStep = finished && lesson.nextStep && instructionCopy(lesson.nextStep, instructionLocale);
  const teaching = !lesson.mode && teachingCopy(lesson.teaching, instructionLocale);
  const example = teaching && teachingCopy(lesson.workedExample, instructionLocale);
  const totalSeconds = duration || material.audio?.duration || 0;
  const played = Number.isFinite(elapsed) ? Math.max(0, Math.min(elapsed, totalSeconds)) : 0;
  const currentTime = playbackTime(played), totalTime = playbackTime(totalSeconds);
  return <section className="material-workspace" data-pane={pane} data-listening={listening}>
    {title && <h1 className="session-title sr-only" lang={title.lang}>{title.text}</h1>}
    {mobile && !listening && <button className="question-sheet-scrim" type="button" aria-label={t.material} aria-hidden={pane !== 'question'} tabIndex={pane === 'question' ? 0 : -1} data-open={pane === 'question'} data-blur={sheet.blurBackground} onClick={() => switchPane('material')}/>}
    <div className={`learning-grid workspace-grid${listening ? ' listening-layout' : ''}`}>

      <article className="workspace-material">
        <p className="eyebrow" lang={instructionLocale}>{copy[instructionLocale].goal}</p><p className="lead" lang={goal.lang}>{goal.text}</p>
        {teaching && <AnimatedDetails className="teaching" lang={teaching.lang}>
          <summary lang={instructionLocale} dir={localeDirection(instructionLocale)}>{copy[instructionLocale].teaching}</summary>
          <p>{teaching.text}</p>{example && <p lang={example.lang} dir={localeDirection(example.lang)}>{example.text}</p>}
        </AnimatedDetails>}
        {listening && material.audio ? <section className="material workspace-player">
          {material.illustration && <img className="material-illustration" src={material.illustration.src} alt={contentText(material.illustration.alt, locale)}/>}

          {canPlay && <p className="sr-only" role="status">{audioStarting ? t.audioPreparing : session.assistance.audioCompleted ? t.audioDone : t.listenFirst}</p>}
          {canPlay && audioError && <div className="error" role="alert">
            <p>{audioError === 'timeout' ? messages('audioStartupTimeout')[locale] : audioError === 'repair' ? t.audioRepairFailed : t.audioError}</p>
            <button className="button" type="button" disabled={busy} onClick={() => { audioPlayButton.current?.focus({ preventScroll: true }); void play(); }}>{t.retry}</button>
            {audioError !== 'timeout' && recordingPack && recordingSource && <AudioRepair key={path} hash={recordingPack} online={online} busy={busy} label={t.audioRepair} repair={repairAudio}/>}
            <a href="/library">{t.material}</a>
          </div>}
          <AnimatedDetails className="source">
            <summary>{messages('taskDetail')[locale].source}</summary><h2>{material.title}</h2>
            <p>{audioAttribution(material.credit?.attribution) ?? material.audio.author}</p>
            <p>{material.credit?.license ?? material.audio.license}</p>
            {recordingUrl?.startsWith('https://') && (!hideWord || !lesson.mode) &&
              <a href={recordingUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                {hideWord ? messages('taskDetail')[locale].source : recordingUrl}
              </a>}
          </AnimatedDetails>
          {material.audio.synthetic && <p>{t.syntheticCredit}</p>}
        </section> : <ReadingMaterial key={material.id} locked={changingReading || busy} material={material} locale={locale} label={t.material} sessionId={session.id} owner={owner} annotation={session.readingAnnotations?.find(item => item.materialId === material.id)} checking={!!lesson.mode} profileId={profileId} online={online} defaultId={onlineDictionary} onLookup={lookup} onDirty={value => { annotationDirty.current = value ? material.id : undefined; }} onSaved={readingAnnotations => publishSession({ ...live.current, readingAnnotations })}/>}
      </article>
      <section className="question-panel workspace-questions" onKeyDownCapture={preventRepeatedEnter} aria-label={t.question} aria-busy={busy} data-open={listening || pane === 'question'}>
        {mobile && !listening && <QuestionSheetResize locale={locale} controls="workspace-sheet-content" open={pane === 'question'} resize={sheet.resize}/>}
        <button className="question-sheet-toggle" type="button" inert={pane === 'question'} aria-controls="workspace-sheet-content" aria-expanded={pane === 'question'} onClick={() => switchPane('question')}><span className="question-sheet-label"><span>{t.question} <bdi dir="ltr">{currentNumber}/{total}</bdi></span><span className="question-sheet-preview" lang="en" dir="ltr">{active.question.prompt}</span></span></button>
        <div className="question-progress" inert={mobile && !listening && pane !== 'question'}>{!listening && <div className="question-number">{jumpHidden && <button type="button" className="question-jump" aria-label={w.card} title={w.card} aria-controls="workspace-question-nav" onClick={openQuestionCard}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 4h4v4H3zM10 4h4v4h-4zM17 4h4v4h-4zM3 11h4v4H3zM10 11h4v4h-4zM17 11h4v4h-4zM3 18h4v3H3zM10 18h4v3h-4zM17 18h4v3h-4z"/></svg></button>}<span>{t.question} <bdi dir="ltr">{displayedNumber}/{total}</bdi></span>{mobile && !listening && <button type="button" className="question-close" onClick={() => switchPane('material')}>{t.material}</button>}</div>}
      {canPlay && material.audio && <div className="workspace-player-bar">
          <audio key={`${playbackMaterial.id}:${recordingRevision}`} ref={audio} src={recordingSource}
            preload={recordingPack && !briefRecording ? 'auto' : 'metadata'}
            onLoadedMetadata={readDuration} onDurationChange={readDuration}
            onTimeUpdate={event => setElapsed(event.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => void ended()}
            onError={() => { setAudioError(current => current ?? 'failed'); setPlaying(false); }}/>
          <div className="audio-player" dir="ltr">
            <button ref={audioPlayButton} type="button" className="audio-play"
              aria-label={audioStarting ? t.cancelPlayback : playing ? t.pause : t.play} disabled={busy || !recordingSource}
              onClick={event => { event.currentTarget.dataset.operated = ''; void play(); }}>
              <PlaybackIcon state={audioStarting ? 'stop' : playing ? 'pause' : 'play'}/>
            </button>
            <div className="audio-timeline" dir="ltr">
              {lesson.mode === 'check'
                ? <progress aria-label={t.playbackProgress} max={totalSeconds} value={played}/>
                : <input type="range" aria-label={t.playbackProgress} min={0} max={totalSeconds} step="0.1" value={played}
                    aria-valuetext={`${currentTime} / ${totalTime}`} disabled={!duration || busy || !!audioError}
                    style={{ backgroundImage: `linear-gradient(to right, var(--accent) ${played / totalSeconds * 100}%, var(--progress-rail) 0%)` }}
                    onChange={event => {
                      if (!audio.current) return;
                      const seconds = Number(event.target.value);
                      audio.current.currentTime = seconds;
                      setElapsed(seconds);
                    }}/>}
              <div className="audio-times"><span>{currentTime}</span><span>{totalTime}</span></div>
            </div>
          </div>
      </div>}
        </div>
        <div ref={questionContent} id="workspace-sheet-content" className="question-sheet-content" inert={mobile && !listening && pane !== 'question'} onScroll={!listening ? event => followVisibleQuestion(event.currentTarget) : undefined}>
        {pages.length > 1 && <SettingsPicker floating variant="field" label={t.question} options={ranges} value={String(page)}
          disabled={busy} onChange={value => void navigate(pages[Number(value)][0].question.id)}/>}
        <AnimatedDetails ref={questionCard} className="workspace-card" open onFocus={() => { focusRequest.current = undefined; }}>
          <summary><span>{w.card}</span></summary>
          <nav id="workspace-question-nav" dir="ltr" aria-label={w.card}
            style={!listening && numberWidth ? { gridTemplateColumns: `repeat(auto-fill, ${numberWidth})` } : undefined}>
            {pages[page].flatMap(item => Array.from({ length: item.slots }, (_, slot) => {
              const { id } = item.question, number = item.start + slot, skip = skipped.has(id);
              const answered = skip || slotAnswered(item.question, answers[id], slot);
              const other = alternatives?.get(id)?.some(option => option.slot === slot);
              return <button type="button" key={`${id}:${slot}`} aria-label={`${number}. ${skip ? w.skipped : answered ? w.answered : w.unanswered}${other ? ' · ' + w.otherDrafts : ''}`}
                data-alternative={other || undefined} title={other ? w.otherDrafts : undefined}
                style={listening && numberWidth ? { width: numberWidth } : undefined}
                aria-current={displayedNumber === number ? 'step' : undefined} data-skipped={skip} data-answered={answered}
                onClick={() => void navigate(id, slot)}>{number}</button>;
            }))}
          </nav>
        </AnimatedDetails>

        <p className="saved workspace-save-status sr-only" role="status">{saving || savingPage ? t.saving : unsaved.current.size ? saveErrorMessage : t.saved}</p>
        {(recordDeleted || error && !invalidAnswer) && <div className="error" role="alert" ref={warning}>
          {recordDeleted && <p ref={deletionNotice} tabIndex={-1}>{w.recordDeleted}</p>}
          {error && <p>{error}</p>}
          {!finished && error && (retrySubmission.current && !recordDeleted || unsaved.current.size > 0) && <button className="button" type="button" disabled={busy || saving} onClick={event => retrySubmission.current && !recordDeleted ? submitAll(event.currentTarget) : retryDrafts()}>{t.retry}</button>}
          {draftExportButton}
        </div>}
        <form autoComplete="off" onSubmit={event => { event.preventDefault(); if (!nextQuestion) submitAll((event.nativeEvent as SubmitEvent).submitter ?? event.currentTarget.querySelector('button[type=submit]')); }}>
          {visible.map(item => {
            const split = 'kind' in item.question && item.question.kind === 'completion' ? item.question.prompt.indexOf('\n') : -1;
            const record = records.get(item.question.id);
            const canSkip = 'criteria' in item.question && !finished && !record;
            const hints = !lesson.mode && !finished ? item.question.hints : undefined;
            const hintLevel = shownHintLevel(session, item.material.id, item.question.id);
            const options = alternatives?.get(item.question.id);
            return <section className="workspace-question" data-selected={selected === item.question.id} key={item.question.id} onFocus={event => activateQuestion(item, event.target as HTMLElement)} onPointerDown={event => {
            const target = event.target as HTMLElement;
            if (target.closest('label,input,textarea,button,.setting')) activateQuestion(item, target);
          }} onChangeCapture={event => activateQuestion(item, event.target as HTMLElement)}>

            {listening && afterListeningQuestion(item.question) && <p lang="en" dir="ltr">After listening</p>}
            <h2 id={`prompt-${item.question.id}`} tabIndex={-1} lang="en" dir="ltr">{item.start}{item.slots > 1 ? `–${item.start + item.slots - 1}` : ''}. {split > 0 ? item.question.prompt.slice(0, split) : item.question.prompt}</h2>
            {split > 0 && <p className="question-sentence" lang="en" dir="ltr">{item.question.prompt.slice(split + 1)}</p>}
            <QuestionInputs question={item.question} answer={answers[item.question.id]} start={item.start} locale={locale} instructionLocale={instructionLocale} listening={listening} reviewCorrect={finished ? record?.correct : undefined} disabled={recordDeleted || busy || finished || skipped.has(item.question.id) || !!record} onChange={answer => persist({ questionId: item.question.id, answer })}/>
            {options && <AnimatedDetails className="workspace-draft-options">
              <summary>{w.otherDrafts}</summary>
              {options.map(({ slot, answer }, index) => {
                const text = item.slots > 1 && Array.isArray(answer) ? answer[slot] : answerText(item.question, answer);
                const label = `draft-option-${item.start}-${index}`;
                return <div key={label}>
                  <p id={label}><bdi>{item.start + slot}.</bdi> <bdi>{text || w.unanswered}</bdi></p>
                  <button type="button" className="button" aria-describedby={label} disabled={busy || saving || skipped.has(item.question.id)} onClick={event => {
                    const questionId = item.question.id;
                    persist({ questionId, answer: replaceDraftSlots(item.slots, 1 << slot, answers[questionId], answer)! });
                    event.currentTarget.closest('.workspace-question')?.querySelector('h2')?.focus({ preventScroll: true });
                  }}>{w.useDraft}</button>
                </div>;
              })}
            </AnimatedDetails>}
            {(canSkip || hints) && <div className="workspace-question-actions">
              {canSkip && <button className="button" type="button" disabled={recordDeleted || busy} onClick={() => persist({ questionId: item.question.id, skipped: !skipped.has(item.question.id) })}>{skipped.has(item.question.id) ? w.resumeAnswer : w.skip}</button>}
              {hints && <button className="button hint" type="button" disabled={recordDeleted || busy || hintLevel >= hints.length} onClick={async () => {
                try {
                  await revealHint(session.id, owner, { questionId: item.question.id, level: hintLevel + 1 });
                  await refresh();
                } catch { setError('saveError'); }
              }}>{w.hint}{hintLevel > 0 ? ` ${hintLevel}/${hints.length}` : ''}</button>}
            </div>}
            {canSkip && skipped.has(item.question.id) && <p className="workspace-skip-status muted" role="status">{w.skipped}</p>}
            {hints && <div className="workspace-hints">{hints.slice(0, hintLevel).map((hint, index) => {
              const { lang, text } = instructionCopy(hint, instructionLocale);
              return <p className="hint-text" key={index} lang={lang} dir={localeDirection(lang)}>{text}</p>;
            })}</div>}
          </section>; })}
          {!finished && (nextQuestion ? <button className="button" type="button" onClick={() => void navigate(nextQuestion.id)} disabled={busy || saving}>{t.next}</button> : <button className="primary" disabled={recordDeleted || busy || changingReading || saving} type="submit">{busy ? t.saving : w.submitAll}</button>)}
        </form>
        {lesson.mode === 'check' && !finished && <button className="button" type="button" disabled={busy || changingReading || saving} onClick={() => void finishCheck()}>{t.endCheck}</button>}
        {finished && <section className="feedback" data-restored={restoredResult || undefined}>
          <h2 id="workspace-result" tabIndex={-1}>{session.status === 'ended' ? t.checkEnded : t.completed}</h2>
          <p className="muted">{w.groups}: {all.length} · {w.blank}: {blanks} · {w.slots}: {total}</p>
          {session.status === 'completed' && scored + unscored > 0 && <p>{scored > 0 && <>{w.score}: {correct}/{scored} · </>}{unscored} {t.unscored}</p>}
        <Review session={session} owner={owner} locale={locale} online={online} attempts={saved}
          enabled={session.status === 'completed' && !lesson.mode && saved.some(attempt => attempt.correct === null)}
          onSaved={rows => {
            const grades = new Map(rows.map(row => [row.id, row.aiGrade]));
            setSaved(previous => previous.map(attempt => grades.has(attempt.id) ? { ...attempt, aiGrade: grades.get(attempt.id) } : attempt));
          }}>
          {(grading, AiHandoff, pending) => <>{grading?.controls}<ReviewPages pages={pages} ranges={ranges} label={w.card}>{item => {
          const record = records.get(item.question.id);
          if (!record && skipped.has(item.question.id)) return <article className="workspace-review" key={item.question.id}><h3 lang="en">{item.start}. {item.question.prompt}</h3><p>{w.skipped}</p></article>;
          if (!record) return null;
          const explanation = answerExplanation(item.question, record.answer, instructionLocale);
          return <article className="workspace-review" key={record.id}><h3 lang="en">{item.start}. {item.question.prompt}</h3><p>{t.yourAnswer}: <span lang="en" dir="ltr">{answerText(item.question, record.answer)}</span></p>{(!('criteria' in item.question) || item.question.modelAnswer) && !('gaps' in item.question) && <p>{'criteria' in item.question ? t.possibleResponse : t.answer}: <span lang="en" dir="ltr">{correctAnswerText(item.question)}</span></p>}<ul>{scoreParts(item.question, record.answer, record, item.material).map((part, index) => <li key={part.id}><span className="slot-result result-status" data-result={part.correct === null ? undefined : part.correct ? 'correct' : 'incorrect'}>{item.start + index}: {part.correct === null ? t.unscored : part.correct ? `✓ ${t.correct}` : `× ${t.incorrect}`}</span>{'gaps' in item.question && <><p>{t.yourAnswer}: <span lang="en" dir="ltr">{Array.isArray(record.answer) ? record.answer[index] : ''}</span></p><p>{t.answer}: <span lang="en" dir="ltr">{gapAnswerText(item.question.gaps[index])}</span></p><blockquote className="slot-evidence" lang="en" dir="ltr">{item.material.blocks.find(block => block.id === item.question.blockId)?.text.slice(item.question.gaps[index].evidence.start, item.question.gaps[index].evidence.end)}{item.material.audio && <cite>{item.question.gaps[index].evidence.audioTiming ? '≈ ' : ''}{item.question.gaps[index].evidence.audioStart}–{item.question.gaps[index].evidence.audioEnd} s</cite>}</blockquote></>}</li>)}</ul>{[{ blockId: item.question.blockId, ...item.question.evidence }, ...(item.question.additionalEvidence ?? [])].map((span, index) => <blockquote lang="en" dir="ltr" key={index}><cite className="evidence-source">{item.material.blocks.find(block => block.id === span.blockId)?.title ?? item.material.title}</cite>{item.material.blocks.find(block => block.id === span.blockId)?.text.slice(span.start, span.end)}{item.material.audio && <cite>{span.audioTiming ? '≈ ' : ''}{span.audioStart}–{span.audioEnd} s</cite>}</blockquote>)}<p lang={explanation.lang}>{explanation.text}</p>{!lesson.mode && <>{grading?.review(record)}{!pending && 'criteria' in item.question && <SelfAssessment locale={instructionLocale} question={item.question} attempt={record} owner={owner} onSaved={updated => setSaved(previous => previous.map(record => record.id === updated.id ? { ...record, selfAssessment: updated.selfAssessment } : record))}/>}{AiHandoff && <AiHandoff locale={locale} lesson={lesson} material={item.material} question={item.question} attempt={record}/>}</>}</article>;
          }}</ReviewPages></>}
        </Review>
        {nextStep && <p lang={nextStep.lang}>{nextStep.text}</p>}
        {next ? <a className="button primary" href={`/learn/${next.id}`}>{next.lesson.skill === 'reading' ? t.start : t.startListening}</a>
          : <a className="button primary back-button" href="/today" aria-label={t.finish}><span dir="ltr" aria-hidden="true">←</span></a>}
      </section>}
        </div>
      </section>
    </div>
    <dialog ref={validationDialog} className="update-confirm-dialog" aria-label={w.submitAll} aria-describedby="workspace-validation-message" onCancel={event => { event.preventDefault(); closeModal(validationDialog.current, () => setError('')); }} onClose={() => { if (invalidAnswer) setError(''); }} onClick={event => { if (isBackdropClick(event)) closeModal(validationDialog.current, () => setError('')); }}>
      <p id="workspace-validation-message" role={invalidAnswer ? 'alert' : undefined}>{invalidAnswer ? error : ''}</p>
      <div className="update-confirm-actions">{draftExportButton}<button className="button" ref={validationClose} type="button" onClick={() => closeModal(validationDialog.current, () => setError(''))}>{messages('taskDetail')[locale].close}</button></div>
    </dialog>
  </section>;
}
