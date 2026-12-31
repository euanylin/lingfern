import { HistoryHeading, useHistoryDisclosure } from './HistoryHeading';
import { contentText, messages } from '../locales';
import type { Lesson, Locale } from '../shared/content';
import type { CompletionSummary, SubmittedAnswer } from '../data/progress';
import { deleteLearningRecord } from '../data/deletion';
import { HistoryDownload, useHistoryPractice, useHistorySource } from './HistoryResources';
import { copy, progressCopy } from './i18n';
import { DeleteHistory } from './DeleteHistory';
import { DisclosurePanel } from './DisclosurePanel';

const summaryCopy = messages('progressRecords_summaryCopy');
type Props = {
  expanded: Set<string>;
  locale: Locale; profileId: string; onChange: () => Promise<void>;
  related: CompletionSummary[]; answers: ReadonlyMap<string, SubmittedAnswer>; event: CompletionSummary; lesson?: Lesson;
};

export function SummaryEntry({ related, answers, event, lesson, locale, profileId, onChange, expanded }: Props) {
  const t = progressCopy[locale], labels = summaryCopy[locale], value = event.payload;
  const answer = answers.get(value.recordId);
  const lookup = useHistorySource();
  const source = lookup(value.skill, value.rootId, value.questionId);
  const title = lesson ? contentText(lesson.title, locale) : answer?.title || source?.title || value.rootId;
  const english = lesson ? title === lesson.title.en : !!(answer?.title || source);
  const replay = useHistoryPractice(async () => lesson ??
    (await import('../data/historyPractice')).historyLesson(profileId, value, answer?.prompt, related, answers), lesson ? undefined : source?.pack);
  const builtIn = source?.builtIn && value.level === 'A1' && value.goalId === 'stated-polarity-verification';
  const playable = value.mode !== 'check' && replay.available && (!!lesson || builtIn || !!source?.pack && /^corpus-[a-f0-9]{16,64}-/.test(value.questionId));
  const app = copy[locale];
  const { open, toggle, panelId } = useHistoryDisclosure(expanded, `summary-${value.recordId}`);
  return <article className="history history-summary">
    <HistoryHeading title={title} english={english} timestamp={event.occurredAt} locale={locale} busy={replay.busy} practice={playable ? replay.practice : undefined}
      label={`${t.details}: ${title}`} panelId={panelId} open={open} toggle={toggle}>
      <DeleteHistory locale={locale} title={title} titleLang={english ? 'en' : undefined} onDelete={() => deleteLearningRecord(profileId, value.recordId)} onChange={onChange}/>
    </HistoryHeading>
    {!open && replay.error && <p role="alert" className="error">{replay.error}</p>}
    <DisclosurePanel className="history-records-panel" id={panelId} open={open}>{() => {
      const prompt = answer?.prompt ?? lesson?.materials.find(material => material.rootId === value.rootId)?.questions.find(question => question.id === value.questionId)?.prompt;
      const response = answer?.selection ?? answer?.answer;
      return <div className="history-entry-records">
        {prompt && <h3 lang="en">{prompt}</h3>}
        {answer && <p>{app.yourAnswer}: <span className="history-answer" dir="auto">{Array.isArray(response)
          ? response.map((part, index) => <span key={index}>{index > 0 && ' · '}<bdi>{part}</bdi></span>) : response}</span></p>}
        {!prompt && !answer && <p>{t[value.skill]}</p>}
        {playable && replay.action()}
        {source?.pack && (lesson || !playable) && <HistoryDownload pack={source.pack} title={source.title} showTitle={source.title !== title}/>}
        {!lesson && !source && !answer && <><p>{labels.missing}</p><p className="muted">{labels.content}: <code>{value.contentHash}</code></p></>}
      </div>;
    }}</DisclosurePanel>
  </article>;
}
