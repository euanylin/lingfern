import { AnimatedDetails } from './AnimatedDetails';
import { messages } from '../locales';
import { useState } from 'react';
import { confirmCompletionTime, type CompletionTime } from '../data/completionTiming';
import type { Locale } from '../shared/content';

const labels = messages('completionTiming');
const wallTime = (date: Date) => date.getTime() - date.getTimezoneOffset() * 60_000;

export function CompletionTiming({ locale, profileId, rows, onChange }: { locale: Locale; profileId: string; rows: CompletionTime[]; onChange: () => Promise<void> }) {
  const t = labels[locale];
  const [drafts, setDrafts] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  if (!rows.length) return null;
  const localTime = (time: string) => new Date(wallTime(new Date(time))).toISOString().slice(0, 23);
  async function confirm(row: CompletionTime) {
    setBusy(true); setFailed(false);
    try {
      let time = new Date(row.time);
      const draft = drafts[row.id];
      if (draft !== undefined) {
        const entered = Date.parse(draft + 'Z');
        // Preserve the saved offset during a repeated hour.
        if (entered !== wallTime(time)) time = new Date(draft);
        if (wallTime(time) !== entered) throw new Error('COMPLETION_CLOCK');
      }
      await confirmCompletionTime(profileId, row.id, row.hash, time.toISOString());
      await onChange();
    }
    catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <AnimatedDetails className="review-timing completion-timing"><summary>{t.title}</summary><p className="muted">{t.detail}</p>{rows.map(row => <div key={row.id}><p className="muted">{row.deviceId} / {row.recordId}<br/>{t.original}: <time>{row.originalTime}</time></p>{row.invalid && <p className="error" role="status">{t.invalid}</p>}<label>{t.time}<input autoComplete="off" type="datetime-local" step="0.001" disabled={busy} value={drafts[row.id] ?? localTime(row.time)} onChange={event => setDrafts(current => ({ ...current, [row.id]: event.target.value }))}/></label><button className="button" type="button" disabled={busy} onClick={() => void confirm(row)}>{t.confirm}</button></div>)}{failed && <p className="error" role="status">{t.failed}</p>}</AnimatedDetails>;
}
