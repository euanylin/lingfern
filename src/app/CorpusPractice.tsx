import { messages } from '../locales';
import { useLayoutEffect, useRef, useState } from 'react';
import { listeningPlan } from '../data/listeningPlan';
import { activeCorpusPractice } from '../data/practice';
import { loadRuntimeResources } from '../data/runtimeResources';
import { sameReadingFiles } from '../data/readingIndex';
import type { Attempt, Session } from '../data/db';
import { type Lesson, type Locale } from '../shared/content';
import type { Preferences } from '../shared/preferences';
import { PracticeCard } from './PracticeCard';
import { PracticeOptions } from './PracticeOptions';
import { practiceSelectionMatches, type PracticeSelection } from '../shared/practiceSelection';

export { PracticeOptions };

const loadDetail = () => import('./TaskDetail');
type Detail = { View: typeof import('./TaskDetail').TaskDetail; lesson: Lesson; reason?: 'reteach' | 'retry' | 'review' };

const labels = messages('corpusPractice');

type Preparation = Parameters<typeof import('./prepareCorpusPractice').prepareCorpusPractice>[0];

async function prepareReadingIndex(input: Preparation) {
  const [{ default: manifest }, catalogue, archive] = await Promise.all([
    import('virtual:reading-draw'), loadRuntimeResources(), import('../data/readingArchive'),
  ]);
  if (!manifest || !sameReadingFiles(catalogue, manifest.originals)) return;
  const point = input.preferences?.reading;
  if (point === 'A1' || point === 'A2') return;
  const ranked = !input.selection?.materials.length && (input.topic || input.selection?.topics.length || input.preferences?.interests.length);
  await Promise.all([archive.readingTable(manifest.table), ranked ? archive.readingRanking(manifest.ranking) : undefined]);
}

// A press can warm code. Only a completed click may read history, draw a lesson or install media.
export function warmPracticeCode(skill: Preparation['skill'] | 'combined', preferences?: Preferences) {
  const point = preferences?.listening;
  // Start the metadata dependencies first so the table can load alongside the generator.
  if (skill !== 'listening' && preferences?.reading !== 'A1' && import.meta.env.PROD) {
    void Promise.all([import('virtual:reading-draw'), import('../data/readingArchive')]).catch(() => {});
  }
  void import('./prepareCorpusPractice').catch(() => {});
  void loadDetail().catch(() => {});
  if (skill !== 'listening' || !point || !['A1', 'A2', 'B1'].includes(point)) void import('../core/practiceOrganization').catch(() => {});
  if (skill === 'combined') void import('../core/spokenLongAdmission').catch(() => {});
  if (skill !== 'reading') {
    if (point === 'A2' || point === 'B1') void import('../core/spokenShort').catch(() => {});
    else if (point !== 'A1') void Promise.all([import('../core/spokenCorpus'), import('../data/spokenCorpora')]).catch(() => {});
  }
}

export async function prepareCorpusPractice(input: Preparation) {
  const point = input.preferences?.listening;
  warmPracticeCode(input.skill, input.preferences);
  const selected = input.selection?.materials;
  const needsCatalogue = input.skill === 'reading' ? input.preferences?.reading !== 'A1'
    : !input.online || !point || !['A1', 'A2', 'B1'].includes(point);
  if (needsCatalogue) void loadRuntimeResources().catch(() => {});
  if (input.skill === 'reading' && input.preferences?.reading !== 'A1' && import.meta.env.PROD
    && !selected?.some(root => root.startsWith('community:'))) {
    void Promise.all([prepareReadingIndex(input), import('../data/readingDraw')]).catch(() => {});
  }
  const plan = () => listeningPlan(input.profileId, input.online && !input.selection?.kinds.length).catch(() => undefined);
  // Built-in short tasks don't use installed banks or the ZIP starter.
  const listening = import.meta.env.PROD && input.skill === 'listening' && point !== 'A1' && typeof caches !== 'undefined'
    && !input.selection?.materials.length
    ? point === 'A2' || point === 'B1' ? plan : plan() : undefined;
  return (await import('./prepareCorpusPractice')).prepareCorpusPractice(input, listening);
}

export function CorpusPractice({ locale, profileId, preferences, selection, onSelection, fallback, history, records, busy, online, onStart, onCheck, startError = '', skill = 'reading', recommended = false, onRestart }: { selection: PracticeSelection; onSelection: (value: PracticeSelection) => Promise<void>; fallback?: { lesson: Lesson; session?: Session }; recommended?: boolean; onRestart?: (session: Session) => Promise<void>; preferences?: Preferences; skill?: 'reading' | 'listening'; locale: Locale; profileId: string; history: Session[]; records: Attempt[]; busy: boolean; online: boolean; onStart: (lesson: Lesson) => Promise<void>; onCheck?: (lesson: Lesson) => Promise<void>; startError?: string }) {
  const listenLabels = messages('corpusPractice_listenLabels');
  const t = skill === 'listening' ? { ...labels[locale], ...listenLabels[locale] } : labels[locale];
  const [loading, setLoading] = useState(false), [error, setError] = useState('');
  const [detail, setDetail] = useState<Detail>();
  const invoker = useRef<HTMLElement | null>(null);
  const preview = useRef<string[]>([]);
  const previewRoots = useRef(new Set<string>());
  const preparation = useRef(0);
  const selectionKey = JSON.stringify(selection);
  const previousSelection = useRef(selectionKey);
  function resetPreview() {
    preview.current = []; previewRoots.current = new Set();
    setDetail(undefined); setError('');
  }
  useLayoutEffect(() => {
    if (previousSelection.current !== selectionKey) {
      previousSelection.current = selectionKey;
      setLoading(false); resetPreview();
    }
    return () => { preparation.current++; };
  }, [selectionKey]);
  const previous = activeCorpusPractice(history, profileId, skill, lesson => practiceSelectionMatches(lesson, selection));
  const configured = !!(selection.topics.length || selection.kinds.length || selection.materials.length);
  const active = previous ?? (!configured ? fallback?.session : undefined);
  async function choose(resume?: Lesson) {
    const request = ++preparation.current;
    setLoading(true); setError('');
    try {
      if (resume) {
        const { TaskDetail: View } = await loadDetail();
        if (request === preparation.current) setDetail({ View, lesson: resume });
        return;
      }
      if (fallback && !configured) {
        const [{ organizePractice }, { TaskDetail: View }] = await Promise.all([import('../core/practiceOrganization'), loadDetail()]);
        if (request === preparation.current) setDetail({ View, lesson: organizePractice(fallback.lesson) });
        return;
      }
      const [{ lesson: next, reason, downloadFailed }, { TaskDetail: View }] = await Promise.all([
        prepareCorpusPractice({ locale, profileId, preferences, history, records, online, skill, selection, previewIds: selection.materials.length ? [] : preview.current, previewRoots: selection.materials.length ? new Set() : previewRoots.current }),
        loadDetail(),
      ]);
      if (request !== preparation.current) return;
      if (next) {
        previewRoots.current = new Set(next.materials.map(material => material.rootId));
        preview.current = next.materials.map(material => material.id.slice('corpus-'.length));
        setDetail({ View, lesson: next, reason });
      } else setError(downloadFailed ? t.failed : selection.kinds.length || selection.materials.length ? messages('practiceOptions')[locale].unsuitable : selection.topics.length ? (messages('corpusPractice_no_suitable_materials_for_this')[locale]) : t.empty);
    } catch { if (request === preparation.current) setError(t.failed); }
    finally { if (request === preparation.current) setLoading(false); }
  }
  return <>
    <PracticeCard title={t.title} locale={locale} dataSkill={skill} sessions={active ? [active] : []} records={records} recommended={recommended} busy={busy || loading}
      onPrepare={active || fallback && !configured ? undefined : () => warmPracticeCode(skill, preferences)} onStart={() => {
      invoker.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (!active) { void choose(); return; }
      if (onCheck && !active.syncSessionId && active.lesson.mode !== 'test') void choose(active.lesson);
      else void onStart(active.lesson);
    }} onRestart={active && onRestart ? async () => {
      await onRestart(active);
      resetPreview();
    } : undefined}>
      <PracticeOptions history={history} records={records} locale={locale} profileId={profileId} skill={skill} preferences={preferences} value={selection} disabled={busy || loading} onChange={onSelection}/>
    </PracticeCard>
    {error && <p className="practice-status" role="status">{error} <a href="/library">{t.install}</a></p>}
    {detail && <detail.View key={detail.lesson.id} lesson={detail.lesson} locale={locale} profileId={profileId} action={t.confirm} practiceReason={detail.reason} available={true} busy={busy} onStart={onStart} onCheck={onCheck} onClose={() => { setDetail(undefined); requestAnimationFrame(() => { if (invoker.current?.isConnected && !invoker.current.matches(':disabled')) invoker.current.focus({ preventScroll: true }); }); }} startError={startError}/>}
  </>;
}
