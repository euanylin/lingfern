import type { CompletionSummary, ResolvedSummary, SubmittedAnswer } from '../data/progress';
import { HistoryHeading, useHistoryDisclosure } from './HistoryHeading';
import { SummaryEntry } from './ProgressRecords';
import { SessionDownloads, useHistoryPractice } from './HistoryResources';
import { GradeDetails } from './api/GradeDetails';
import { memo, useMemo, useState } from 'react';
import { MeasuredList } from './MeasuredList';
import { contentText, messages, instructionLanguage, translateInstruction } from '../locales';
import { answerText, explanationText, practiceLocale, questions, teachingSupport, type Answer, type Locale } from '../shared/content';
import type { Attempt, Session } from '../data/db';
import { isGutenbergSource } from '../shared/sourceLicence';
import { questionSlots } from '../shared/practiceQuantity';
import { copy } from './i18n';
import { GutenbergLicence } from './GutenbergLicence';
import { DeleteHistory } from './DeleteHistory';
import { DisclosurePanel } from './DisclosurePanel';
import { deleteLearningSession } from '../data/deletion';

const noAnswers: Attempt[] = [];

function hasDraftContent(answer: Answer | undefined) {
  return typeof answer === 'number' || (Array.isArray(answer) ? answer.some(part => part.trim()) : !!answer?.trim());
}

type EntryProps = { locale: Locale; profileId: string; onChange: () => Promise<void> };
type Props = EntryProps & {
  history: Session[]; records: Attempt[]; answers: Map<string, SubmittedAnswer>;
  summaries: ResolvedSummary[]; unavailable: CompletionSummary[]; conflicts: number;
};

export const SessionHistory = memo(function SessionHistory({ history, records, summaries, unavailable, answers, conflicts, ...props }: Props) {
  const [expanded] = useState(() => new Set<string>());
  const bySession = useMemo(() => {
    const grouped = new Map<string, Attempt[]>();
    for (const record of records) {
      const rows = grouped.get(record.sessionId);
      if (rows) rows.push(record); else grouped.set(record.sessionId, [record]);
    }
    return grouped;
  }, [records]);
  const rows = useMemo(() => [
    ...history.map(session => ({ timestamp: session.startedAt, id: session.id, session })),
    ...summaries.map(({ event, lesson }) => ({ timestamp: event.occurredAt, id: event.payload.recordId, event, lesson })),
    ...unavailable.map(event => ({ timestamp: event.occurredAt, id: event.payload.recordId, event, lesson: undefined })),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp) || a.id.localeCompare(b.id)), [history, summaries, unavailable]);
  return <>
    {conflicts > 0 && <p role="status">{messages('progressRecords_summaryCopy')[props.locale].conflict} ({conflicts})</p>}
    {rows.length > 0 && <MeasuredList className="history-sections" groupClassName="history-grid" flatWhenShort>{rows.map(row => 'session' in row
      ? <HistoryEntry key={`session:${row.id}`} session={row.session} records={bySession.get(row.id) ?? noAnswers} expanded={expanded} {...props}/>
      : <SummaryEntry key={`summary:${row.id}`} event={row.event} lesson={row.lesson} related={unavailable} answer={answers.get(row.id)} expanded={expanded} {...props}/>
    )}</MeasuredList>}
  </>;
});

function PracticeAgain({ lesson }: Pick<Session, 'lesson'>) {
  return useHistoryPractice(async () => lesson).action();
}

const HistoryEntry = memo(function HistoryEntry({ session: s, records, locale, profileId, onChange, expanded }: EntryProps & { session: Session; records: Attempt[]; expanded: Set<string> }) {
  const t = copy[locale];
  const items = useMemo(() => new Map(questions(s.lesson).map(item => [item.question.id, item])), [s.lesson]);
  const title = contentText(s.lesson.title, locale);
  const panelId = `history-records-${s.id}`;
  const { open, toggle } = useHistoryDisclosure(expanded, panelId);
  const count = records.reduce((sum, record) => { const item = items.get(record.questionId); return sum + (item ? questionSlots(item.question) : 0); }, 0);
  const skipped = s.workspace?.skipped?.length ? [...items.values()].filter(item => s.workspace?.skipped?.includes(item.question.id)) : [];
  const resume = s.syncSessionId && s.status === 'active' && !s.recordsDeleted && s.lesson.mode !== 'check';
  const hasResponses = count > 0 || skipped.length > 0 || hasDraftContent(s.draft) || Object.values(s.workspace?.drafts ?? {}).some(hasDraftContent);
  return <article className="history">
    <HistoryHeading title={title} english={title === s.lesson.title.en} timestamp={s.startedAt} locale={locale} href={`/learn/${s.id}`}
      label={`${t.count}: ${count}`} panelId={panelId} open={open} toggle={toggle}>
      <DeleteHistory locale={locale} title={s.lesson.title.en} linked={!!(s.practiceGroupId || s.checkGroupId)} onDelete={() => deleteLearningSession(profileId, s.id)} onChange={onChange}/>
    </HistoryHeading>
    <DisclosurePanel className="history-records-panel" id={panelId} open={open}>{() => <div className="history-entry-records">
      {(s.lesson.mode === 'check' || s.lesson.mode === 'test') && s.status === 'active' ? !resume && <p>{hasResponses ? t.checkResponseSaved : t.historyEmpty}</p> : <>
      {!resume && !count && !skipped.length && <p>{t.historyEmpty}</p>}
      {records.map(r => {
        const item = items.get(r.questionId);
        return item && <section key={r.id}><h3 lang="en">{item.question.prompt}</h3><p>{t.yourAnswer}: <span className="history-answer" lang="en">{answerText(item.question, r.answer)}</span> · <span className="result-status" data-result={r.correct === null ? undefined : r.correct ? 'correct' : 'incorrect'}>{r.correct === null ? t.unscored : r.correct ? `✓ ${t.correct}` : `× ${t.incorrect}`}</span></p><p lang={instructionLanguage(explanationText(item.question, r.answer, practiceLocale(s.lesson, locale)), practiceLocale(s.lesson, locale))}>{translateInstruction(explanationText(item.question, r.answer, practiceLocale(s.lesson, locale)), practiceLocale(s.lesson, locale))}</p>{r.aiGrade && <GradeDetails grade={r.aiGrade} locale={locale}/>}<p>{t.conditions}: {r.assistance.hintLevel}/3{teachingSupport(s.lesson, r.rootId, r.assistance.teachingProvided) ? ` · ${t.teachingProvided}` : ''}{r.assistance.dictionaryUsed ? ` · ${t.dictionaryUsed}` : ''}</p>{s.lesson.skill === 'listening' && <p>{t.playbackRequests}: {r.assistance.playbackRequests ?? 0}</p>}<time>{new Date(r.submittedAt).toLocaleString(locale)}</time></section>;
      })}
      {skipped.map(item => <section key={item.question.id}><h3 lang="en">{item.question.prompt}</h3><p>{messages('workspace')[locale].skipped}</p></section>)}
      </>}
      <GutenbergLicence sourceUrl={s.lesson.materials.find(material => isGutenbergSource(material.credit?.sourceUrl))?.credit?.sourceUrl} locale={locale}/>
      {resume && <div className="history-download"><a className="button" href={`/learn/${s.id}`}>{messages('workspace')[locale].resumeAnswer}</a></div>}
      {s.status === 'completed' && !s.recordsDeleted && s.lesson.mode !== 'check' && <PracticeAgain lesson={s.lesson}/>}
      <SessionDownloads lesson={s.lesson}/>
    </div>}</DisclosurePanel>
  </article>;
});
