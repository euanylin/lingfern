import { SingleLineField } from './SingleLineField';
import { AnimatedDetails } from './AnimatedDetails';
import { contentLocale } from '../shared/locale';
import { authoredCommunityLesson, taskMinutes } from '../shared/practiceWorkspace';
import { contentText, instructionCopy, messages } from '../locales';
import { useEffect, useMemo, useState } from 'react';
import type { Attempt, Session } from '../data/db';
import { canResume } from '../data/practice';
import { practiceLocale, levelSchema, topicSchema, type Lesson, type Locale } from '../shared/content';
import type { PracticeSelection } from '../shared/practiceSelection';
import type { Preferences } from '../shared/preferences';
import { usePracticePreviews } from './PracticeCard';
import { CorpusPractice } from './CorpusPractice';
import { copy } from './i18n';
import { firstRunCopy } from './FirstRun';
import { SettingsPicker } from './SettingsPicker';
import { TaskDetail } from './TaskDetail';
import { GeneratedPractice, generatedPracticeLabels } from '../../tests/fixtures/GeneratedPractice';

const labels = messages('taskCatalogue');
const resumeKey = (lesson: Lesson) => `${lesson.mode ?? ''}:${lesson.id}`;

function lessonHistory(history: Session[]) {
  const completed = new Set<string>(), active = new Map<string, Lesson>();
  for (const session of history) {
    if (session.status === 'completed') completed.add(session.lesson.id);
    if (!canResume(session) || session.practiceGroupId) continue;
    // Sessions are newest first. Resume the original lesson for that mode.
    const key = resumeKey(session.lesson);
    if (!active.has(key)) active.set(key, session.lesson);
  }
  return { completed, active };
}

export function TaskCatalogue({ selections, onSelection, preferences, locale, lessons, history, records, historyRecords, online, installedGroups, localCorpus = false, localSpoken = false, busy, onStart, profileId, startError }: { selections: Record<'reading' | 'listening', PracticeSelection>; onSelection: (skill: 'reading' | 'listening', value: PracticeSelection) => Promise<void>; preferences?: Preferences; localCorpus?: boolean; localSpoken?: boolean; startError: string; profileId: string; locale: Locale; lessons: readonly Lesson[]; history: Session[]; records: Attempt[]; historyRecords: Attempt[]; online: boolean; installedGroups: ReadonlySet<string>; busy: boolean; onStart: (lesson: Lesson, source?: 'preview') => Promise<void> }) {
  const t = labels[locale], c = copy[locale];
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<Lesson>();
  const previews = usePracticePreviews();
  const empty = { skill: 'all', theme: 'all', downloaded: 'all' };
  const [applied, setApplied] = useState(empty), [draft, setDraft] = useState(empty);
  const [desktop, setDesktop] = useState(() => matchMedia('(min-width:1200px)').matches), [open, setOpen] = useState(desktop);
  useEffect(() => { const media = matchMedia('(min-width:1200px)'); const change = () => { setDesktop(media.matches); setOpen(media.matches); }; media.addEventListener('change', change); return () => media.removeEventListener('change', change); }, []);
  const { skill, theme } = applied;
  const controls = desktop ? applied : draft;
  function change(patch: Partial<typeof empty>) { const next = { ...controls, ...patch }; setDraft(next); if (desktop) setApplied(next); }
  const local = (lesson: Lesson) => lesson.skill === 'reading' || !!lesson.communityPackageId || installedGroups.has(`audio-${lesson.targetLevel.toLowerCase()}`);
  const { completed, active } = useMemo(() => lessonHistory(history), [history]);
  const resume = detail && active.get(resumeKey(detail));
  const preview = useMemo(() => resume ?? (detail?.communityPackageId ? authoredCommunityLesson(detail) : detail), [resume, detail]);
  const actionFor = (lesson: Lesson) => !online && !local(lesson) ? t.install : active.has(resumeKey(lesson)) ? c.resume : lesson.skill === 'reading' ? c.start : c.startListening;
  useEffect(() => {
    if (!detail || lessons.includes(detail)) return;
    const saved = JSON.stringify(detail);
    if (!lessons.some(item => item.id === detail.id && JSON.stringify(item) === saved)) setDetail(undefined);
  }, [detail, lessons]);
  const entries = useMemo(() => lessons.map(lesson => {
    const title = contentText(lesson.title, locale);
    const goal = instructionCopy(lesson.goal, practiceLocale(lesson, locale));
    const search = `${title} ${goal.text}`.toLocaleLowerCase(locale);
    return { lesson, title, titleLang: title === lesson.title.en ? 'en' : undefined, goal, search, minutes: taskMinutes(lesson) };
  }), [lessons, locale]);
  const words = query.trim().toLocaleLowerCase(locale).split(/\s+/);
  function matching(filters: typeof empty) {
    const { skill, theme, downloaded } = filters;
    return entries.filter(({ lesson, search }) => (skill === 'all' || lesson.skill === skill)
      && (theme === 'all' || lesson.themes?.includes(theme as typeof topicSchema.options[number]))
      && (downloaded === 'all' || local(lesson))
      && words.every(word => search.includes(word)));
  }
  const matches = matching(applied).sort(({ lesson: a }, { lesson: b }) =>
    (online ? 0 : Number(local(b)) - Number(local(a))) || levelSchema.options.indexOf(a.targetLevel) - levelSchema.options.indexOf(b.targetLevel));
  function clear() { setQuery(''); setApplied(empty); setDraft(empty); }
  return <section className="task-catalogue">
    <label className="task-search">{t.search}<SingleLineField enterKeyHint="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={160}/></label>
    <div className="task-catalogue-layout"><AnimatedDetails className="task-filters" open={open} onExpandedChange={expanded => { setOpen(expanded); if (!expanded) setDraft(applied); }}><summary>{t.filters}</summary>
      <SettingsPicker menuAlign="start" label={t.skill} value={controls.skill} options={[{ value: 'all', label: t.all }, { value: 'reading', label: t.reading }, { value: 'listening', label: t.listening }]} onChange={value => change({ skill: value })}/>
      <SettingsPicker menuAlign="start" label={t.theme} value={controls.theme} options={[{ value: 'all', label: t.all }, ...topicSchema.options.map((value, index) => ({ value, label: firstRunCopy[locale].themes[index] }))]} onChange={value => change({ theme: value })}/>
      <SettingsPicker menuAlign="start" label={t.downloaded} value={controls.downloaded} options={[{ value: 'all', label: t.all }, { value: 'local', label: t.local }]} onChange={value => change({ downloaded: value })}/>
      <button className="button" type="button" onClick={() => desktop ? clear() : setDraft(empty)}>{t.clear}</button>{!desktop && <div className="backup-actions"><button className="button" type="button" onClick={() => { setApplied(draft); setOpen(false); }}>{t.apply} ({draft === applied ? matches.length : matching(draft).length})</button><button className="button" type="button" onClick={() => { setDraft(applied); setOpen(false); }}>{t.cancel}</button></div>}
    </AnimatedDetails><div className="task-catalogue-list"><p role="status" aria-live="polite">{matches.length} {t.count}</p>
      {!matches.length && <><p>{t.empty}</p><div className="action-row">{!desktop && <button className="button" type="button" onClick={clear}>{t.clear}</button>}{!online && <a href="/library">{t.install}</a>}</div></>}
      {matches.map(({ lesson, title, titleLang, goal, minutes }) =>
        <section className={`task-row${lesson.communityPackageId ? ' community-task' : ''}`} key={lesson.id}>
          <p className="eyebrow">{t[lesson.skill]} · {t.learning}</p>
          <h2 lang={titleLang}>{title}</h2>
          <p lang={goal.lang}>{goal.text}</p>
          <p className="muted">{lesson.communityPackageId && <>{c.communityLessons} · </>}{minutes} {t.minutes} · {local(lesson) ? t.ready : t.missing} · {completed.has(lesson.id) ? t.done : t.fresh}
            {lesson.themes?.length ? ` · ${lesson.themes.map(value => firstRunCopy[locale].themes[topicSchema.options.indexOf(value)]).join(' / ')}` : ''}</p>
          <button type="button" className="primary" disabled={busy} onClick={() => { previews?.cancel(); setDetail(lesson); }}>{actionFor(lesson)}</button>
        </section>)}
    </div></div>
    {preview && <TaskDetail key={preview.id} lesson={preview} prepareCatalogue={!!preview.communityPackageId && !resume}
      action={actionFor(preview)} available={online || local(preview)} locale={locale} profileId={profileId} busy={busy} startError={startError}
      onStart={preview.communityPackageId ? lesson => onStart(lesson, 'preview') : onStart} onClose={() => setDetail(undefined)}/>}
    {skill !== 'listening' && (theme === 'all' || theme === 'culture') && (!query.trim() || /english|英语|英語|原文|liter|gutenberg|wiki|b2/i.test(query)) && (applied.downloaded !== 'local' || installedGroups.has('corpus') || installedGroups.has('corpus-open-reading') || localCorpus) && <CorpusPractice selection={selections.reading} onSelection={value => onSelection('reading', value)} preferences={preferences} key={profileId} locale={locale} profileId={profileId} history={history} records={records} historyRecords={historyRecords} online={online} busy={busy} onStart={onStart} startError={startError}/> }
    {localSpoken && skill !== 'reading' && (theme === 'all' || theme === 'culture') && (!query.trim() || /english|英语|英語|原声|原聲|听力|聽力|listen|wiki|b2/i.test(query)) && <CorpusPractice selection={selections.listening} onSelection={value => onSelection('listening', value)} preferences={preferences} key={`spoken:${profileId}`} skill="listening" locale={locale} profileId={profileId} history={history} records={records} historyRecords={historyRecords} online={online} busy={busy} onStart={onStart} startError={startError}/> }
    {import.meta.env.MODE === 'test-fixtures' && skill !== 'listening' && (theme === 'all' || theme === 'travel') && (!query.trim() || generatedPracticeLabels[contentLocale(locale)].title.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))) && <GeneratedPractice locale={locale} history={history} busy={busy} onStart={onStart}/>}
  </section>;
}
