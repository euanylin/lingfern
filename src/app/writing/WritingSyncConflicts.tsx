import { AnimatedDetails } from '../AnimatedDetails';
import { liveQuery } from 'dexie';
import { messages } from '../../locales';
import { useEffect, useState } from 'react';
import { matchingWriting, observeWritingBranches, writingBranches, type WritingBranch } from '../../data/writingBranches';
import { resolveWritingBranches, saveWritingBranch } from '../../data/writingSync';
import type { Locale } from '../../shared/content';
import type { WritingRevision, WritingSyncVersion } from '../../shared/writing';

const labels = messages('writingSync');
type Labels = (typeof labels)[keyof typeof labels];
function VersionDetails({ row, head, t, locale, busy, onKeep, onCopy }: {
  row: WritingRevision; head?: WritingSyncVersion; t: Labels; locale: Locale; busy: boolean;
  onKeep: () => void; onCopy: () => void;
}) {
  const [open, setOpen] = useState(false);
  return <AnimatedDetails onExpandedChange={expanded => { if (expanded) setOpen(true); }}
    onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{head ? t.version + ' ' + head.revision.slice(0, 8) : t.local} · <time dateTime={row.updatedAt}>{new Date(row.updatedAt).toLocaleString(locale)}</time>{row.deleted ? ' · ' + t.deleted : ''}</summary>
    {open && <>
      <strong>{row.title}</strong>
      <pre tabIndex={0} aria-label={messages('writing')[locale].preview}>{row.markdown}</pre>
      <button type="button" className="button" disabled={busy} onClick={onKeep}>{t.retain}</button>
      {head && <button type="button" className="button" disabled={busy} onClick={onCopy}>{t.copy}</button>}
    </>}
  </AnimatedDetails>;
}

export function WritingSyncConflicts({ locale, profileId, onPrepare, onSaved }: {
  locale: Locale; profileId: string; onPrepare: () => Promise<boolean>; onSaved: (row: WritingRevision) => void;
}) {
  const [groups, setGroups] = useState<WritingBranch[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'resolved' | 'copied' | 'failed'>();
  const t = labels[locale];
  useEffect(() => {
    let generation = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      const current = ++generation;
      void writingBranches(profileId).then(
        groups => { if (current === generation) setGroups(groups); },
        () => { if (current === generation) setResult('failed'); },
      );
    };
    // Keep this view current across tabs without revalidating all bodies on each keystroke.
    const sub = liveQuery(() => observeWritingBranches(profileId)).subscribe({
      next: () => {
        clearTimeout(timer);
        if (generation === 0) refresh();
        else timer = setTimeout(refresh, 600);
      },
      error: () => setResult('failed'),
    });
    return () => { generation++; clearTimeout(timer); sub.unsubscribe(); };
  }, [profileId]);
  const perform = async (group: WritingBranch, choice: string, copy?: WritingSyncVersion) => {
    setBusy(true);
    setResult(undefined);
    try {
      if (!await onPrepare()) throw new Error('WRITING_SAVE');
      const saved = copy ? await saveWritingBranch(profileId, copy) : await resolveWritingBranches(profileId, group.id, group.local?.revision, group.heads.map(head => head.revision), choice);
      onSaved(saved);
      setResult(copy ? 'copied' : 'resolved');
    } catch { setResult('failed'); }
    finally { setBusy(false); }
  };
  if (!groups.length && !result) return null;
  return <section className="writing-sync-conflicts" aria-label={t.conflicts}>
    {result && <p role={result === 'failed' ? 'alert' : 'status'}>{t[result]}</p>}
    {!!groups.length && <AnimatedDetails>
      <summary>{t.conflicts} ({groups.length})</summary>
      {groups.map(group => <section key={group.id}>
        <h3>{group.local?.title ?? group.heads[0]?.title}</h3>
        {[...(group.local ? [{ row: group.local, head: undefined }] : []),
          ...group.heads.filter(head => !group.local || !matchingWriting(head, group.local)).map(head => ({ row: head, head }))]
          .map(({ row, head }) => <VersionDetails key={head?.revision ?? 'local'} row={row} head={head} t={t} locale={locale} busy={busy}
            onKeep={() => void perform(group, head?.revision ?? 'local')}
            onCopy={() => { if (head) void perform(group, head.revision, head); }}/>)}
      </section>)}
    </AnimatedDetails>}
  </section>;
}
