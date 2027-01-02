import { AnimatedDetails } from './AnimatedDetails';
import { messages } from '../locales';
import { useState } from 'react';
import { confirmCompletionTime, type CompletionTime } from '../data/completionTiming';
import type { Locale } from '../shared/content';
import { useLocalCalendar } from './useLocalCalendar';

const labels = messages('completionTiming');
const wallTime = (date: Date) => date.getTime() - date.getTimezoneOffset() * 60_000;
const localTime = (time: string) => new Date(wallTime(new Date(time))).toISOString().slice(0, 23);
type Draft = { value: string; correctionId: string | null; timeZone: string };

export function CompletionTiming({ locale, profileId, rows, onChange }: { locale: Locale; profileId: string; rows: CompletionTime[]; onChange: () => Promise<void> }) {
  const t = labels[locale];
  const { timeZone } = useLocalCalendar();
  const [drafts, setDrafts] = useState(() => new Map<string, Draft>());
  const [pending, setPending] = useState<'saving' | CompletionTime>();
  const [failed, setFailed] = useState(false);
  if (!rows.length) return null;
  // A newer history refresh can supersede the one we await after saving.
  const busy = pending === 'saving' || !!pending && rows.some(row =>
    row.id === pending.id && row.correctionId === pending.correctionId);
  function updateDraft(id: string, draft?: Draft) {
    setDrafts(current => {
      const next = new Map(current);
      if (draft) next.set(id, draft);
      else next.delete(id);
      return next;
    });
    setFailed(false);
  }
  async function confirm(row: CompletionTime, draft?: Draft) {
    setPending('saving'); setFailed(false);
    try {
      let time = new Date(row.time);
      if (draft) {
        const entered = Date.parse(draft.value + 'Z');
        // Preserve the saved offset during a repeated hour.
        if (entered !== wallTime(time)) time = new Date(draft.value);
        if (wallTime(time) !== entered) throw new Error('COMPLETION_CLOCK');
      }
      await confirmCompletionTime(profileId, row.id, row.hash, time.toISOString(), draft ? draft.correctionId : row.correctionId);
      updateDraft(row.id);
      setPending(row);
      await onChange();
    } catch (error) {
      setPending(undefined);
      setFailed(true);
      if (error instanceof Error && error.message === 'SYNC_LOCAL_CHANGED') await onChange();
    }
  }
  return <AnimatedDetails className="review-timing completion-timing">
    <summary>{t.title}</summary><p className="muted">{t.detail}</p>
    {rows.map(row => {
      const draft = drafts.get(row.id);
      const changed = draft && (draft.correctionId !== row.correctionId || draft.timeZone !== timeZone);
      return <div key={row.id}>
        <p className="muted">{row.deviceId} / {row.recordId}<br/>{t.original}: <time>{row.originalTime}</time></p>
        {row.invalid && <p className="error" role="status">{t.invalid}</p>}
        <label>{t.time}<input autoComplete="off" type="datetime-local" step="0.001" disabled={busy}
          value={draft?.value ?? localTime(row.time)} onChange={event => updateDraft(row.id, {
            value: event.currentTarget.value, correctionId: draft ? draft.correctionId : row.correctionId, timeZone: draft?.timeZone ?? timeZone,
          })}/></label>
        {changed ? <>
          <p role="alert">
            {draft.correctionId !== row.correctionId && t.changed}
            {draft.timeZone !== timeZone && <> <bdi dir="ltr">{draft.timeZone} → {timeZone}</bdi></>}
            {' '}<time dateTime={row.time} dir="ltr">{localTime(row.time).replace('T', ' ')}</time>
          </p>
          <div className="action-row">
            <button className="button" type="button" disabled={busy} onClick={() => updateDraft(row.id)}>{t.useSaved}</button>
            <button className="button" type="button" disabled={busy} onClick={() => updateDraft(row.id, { ...draft, correctionId: row.correctionId, timeZone })}>{t.keep}</button>
          </div>
        </> : <button className="button" type="button" disabled={busy} onClick={() => void confirm(row, draft)}>{t.confirm}</button>}
      </div>;
    })}
    {failed && <p className="error" role="status">{t.failed}</p>}
  </AnimatedDetails>;
}
