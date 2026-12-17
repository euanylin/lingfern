import { contentText, messages } from '../locales';
import { useState } from 'react';
import type { Lesson, Locale } from '../shared/content';
import type { ResolvedSummary, CompletionSummary, SubmittedAnswer } from '../data/progress';
import { deleteLearningRecord } from '../data/deletion';
import { HistoryDownload, useHistoryPractice, useHistorySource } from './HistoryResources';
import { copy, progressCopy } from './i18n';
import { DeleteHistory } from './DeleteHistory';
import { DisclosurePanel } from './DisclosurePanel';

const summaryCopy = messages('progressRecords_summaryCopy');
type Props = { answers: Map<string, SubmittedAnswer>; locale: Locale; summaries: ResolvedSummary[]; unavailable: CompletionSummary[]; conflicts: number; profileId: string; onChange: () => Promise<void> };

export function ProgressRecords({ summaries, unavailable, answers, conflicts, ...props }: Props) {
  const rows: { event: CompletionSummary; lesson?: Lesson }[] = [...summaries, ...unavailable.map(event => ({ event }))];
  rows.sort((a, b) => b.event.occurredAt.localeCompare(a.event.occurredAt) || a.event.payload.recordId.localeCompare(b.event.payload.recordId));
  if (!rows.length && !conflicts) return null;
  return <section className="synced-summary-list" aria-label={summaryCopy[props.locale].summaries}>
    {conflicts > 0 && <p role="status">{summaryCopy[props.locale].conflict} ({conflicts})</p>}
    {/* A restored profile can reuse record IDs. Do not carry open confirmations across profiles. */}
    <div className="history-grid">{rows.map(row => <SummaryEntry related={unavailable} answer={answers.get(row.event.payload.recordId)} key={JSON.stringify([props.profileId, row.event.payload.recordId])} {...row} {...props}/>)}</div>
  </section>;
}

function SummaryEntry({ related, answer, event, lesson, locale, profileId, onChange }: Pick<Props, 'locale' | 'profileId' | 'onChange'> & { related: CompletionSummary[]; answer?: SubmittedAnswer; event: CompletionSummary; lesson?: Lesson }) {
  const [open, setOpen] = useState(false), t = progressCopy[locale], labels = summaryCopy[locale], value = event.payload;
  const lookup = useHistorySource();
  const source = lookup(value.skill, value.rootId, value.questionId);
  const title = lesson ? contentText(lesson.title, locale) : answer?.title || source?.title || value.rootId;
  const english = lesson ? title === lesson.title.en : !!(answer?.title || source);
  const prompt = answer?.prompt ?? lesson?.materials.find(material => material.rootId === value.rootId)?.questions.find(question => question.id === value.questionId)?.prompt;
  const response = answer?.selection ?? answer?.answer;
  const replay = useHistoryPractice(async () => lesson ??
    (await import('../data/historyPractice')).historyLesson(profileId, value, answer?.prompt, related), lesson ? undefined : source?.pack);
  const playable = value.mode !== 'check' && replay.available && (!!lesson || !!source?.pack && /^corpus-[a-f0-9]{16,64}-/.test(value.questionId));
  const toggle = () => setOpen(previous => !previous);
  const app = copy[locale];
  return <article className="history"><div className="history-entry-heading">
    <button type="button" className="history-entry-link history-summary-label" title={title} aria-expanded={playable ? undefined : open} aria-busy={replay.busy} disabled={replay.busy}
      onClick={playable ? replay.practice : toggle}><span dir="auto" lang={english ? 'en' : undefined}>{title}</span><time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}</time></button>
    <button type="button" className="history-records-toggle" aria-label={`${t.details}: ${title}`} aria-expanded={open} aria-controls={`summary-${value.recordId}`} onClick={toggle}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg></button><DeleteHistory locale={locale} title={title} onDelete={() => deleteLearningRecord(profileId, value.recordId, false)} onChange={onChange}/>
  </div>{!open && replay.error && <p role="alert" className="error">{replay.error}</p>}<DisclosurePanel className="history-records-panel" id={`summary-${value.recordId}`} open={open}>{() => <div className="history-entry-records">
    {prompt && <h3 lang="en">{prompt}</h3>}
    {answer && <p>{app.yourAnswer}: <span className="history-answer" dir="auto">{Array.isArray(response)
      ? response.map((part, index) => <span key={index}>{index > 0 && ' · '}<bdi>{part}</bdi></span>) : response}</span></p>}
    {!prompt && !answer && <p>{t[value.skill]}</p>}
    {playable && replay.action}
    {source?.pack && (lesson || !playable) && <HistoryDownload pack={source.pack} title={source.title} showTitle={source.title !== title}/>}
    {!lesson && !source && !answer && <><p>{labels.missing}</p><p className="muted">{labels.content}: <code>{value.contentHash}</code></p></>}
  </div>}</DisclosurePanel></article>;
}
