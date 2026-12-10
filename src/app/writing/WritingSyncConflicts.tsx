import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { matchingWriting, observeWritingBranches, writingBranches, type WritingBranch } from '../../data/writingBranches';
import { resolveWritingBranches, saveWritingBranch } from '../../data/writingSync';
import type { Locale } from '../../shared/content';
import type { WritingRevision, WritingSyncVersion } from '../../shared/writing';

const labels = {
  en: { conflicts: 'Document sync conflicts', local: 'This device', version: 'Synced version', deleted: 'In trash', retain: 'Keep this version', copy: 'Save as a separate document', resolved: 'Version selected. Other versions are in document history.', copied: 'Saved as a separate document.', failed: 'Could not finish. Save any pending edits and make sure sync is enabled, then try again.', preview: 'Preview' },
  'zh-CN': { conflicts: '文档同步冲突', local: '此设备版本', version: '同步版本', deleted: '已移入垃圾箱', retain: '保留此版本', copy: '另存为独立文档', resolved: '已选定版本，其余版本保留在文档历史中。', copied: '已另存为独立文档。', failed: '操作未完成。请保存未提交的编辑并确认同步已开启，然后重试。', preview: '预览' },
  'zh-TW': { conflicts: '文件同步衝突', local: '此裝置版本', version: '同步版本', deleted: '已移至垃圾桶', retain: '保留此版本', copy: '另存為獨立文件', resolved: '已選定版本，其餘版本保留在文件歷史中。', copied: '已另存為獨立文件。', failed: '操作未完成。請儲存未提交的編輯並確認同步已開啟，然後重試。', preview: '預覽' },
} as const;

type Labels = (typeof labels)[keyof typeof labels];
function VersionDetails({ row, head, t, locale, busy, onKeep, onCopy }: {
  row: WritingRevision; head?: WritingSyncVersion; t: Labels; locale: Locale; busy: boolean;
  onKeep: () => void; onCopy: () => void;
}) {
  const [open, setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{head ? t.version + ' ' + head.revision.slice(0, 8) : t.local} · <time dateTime={row.updatedAt}>{new Date(row.updatedAt).toLocaleString(locale)}</time>{row.deleted ? ' · ' + t.deleted : ''}</summary>
    {open && <>
      <strong>{row.title}</strong>
      <pre tabIndex={0} aria-label={t.preview}>{row.markdown}</pre>
      <button type="button" className="button" disabled={busy} onClick={onKeep}>{t.retain}</button>
      {head && <button type="button" className="button" disabled={busy} onClick={onCopy}>{t.copy}</button>}
    </>}
  </details>;
}

export function WritingSyncConflicts({ locale, profileId, onPrepare, onSaved }: {
  locale: Locale; profileId: string; onPrepare: () => Promise<boolean>; onSaved: (row: WritingRevision) => void;
}) {
  const [groups, setGroups] = useState<WritingBranch[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<'resolved' | 'copied' | 'failed'>();
  const t = locale === 'zh-Hant' ? labels['zh-TW'] : locale === 'zh-Hans' ? labels['zh-CN'] : labels.en;
  useEffect(() => {
    let alive = true, timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      void writingBranches(profileId).then(groups => { if (alive) setGroups(groups); }, () => { if (alive) setResult('failed'); });
    };
    // Keep this view current across tabs without revalidating all bodies on each keystroke.
    const sub = liveQuery(() => observeWritingBranches(profileId)).subscribe({
      next: () => { clearTimeout(timer); timer = setTimeout(refresh, 600); },
      error: () => setResult('failed'),
    });
    refresh();
    return () => { alive = false; clearTimeout(timer); sub.unsubscribe(); };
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
    {!!groups.length && <details>
      <summary>{t.conflicts} ({groups.length})</summary>
      {groups.map(group => <section key={group.id}>
        <h3>{group.local?.title ?? group.heads[0]?.title}</h3>
        {[...(group.local ? [{ row: group.local, head: undefined }] : []),
          ...group.heads.filter(head => !group.local || !matchingWriting(head, group.local)).map(head => ({ row: head, head }))]
          .map(({ row, head }) => <VersionDetails key={head?.revision ?? 'local'} row={row} head={head} t={t} locale={locale} busy={busy}
            onKeep={() => void perform(group, head?.revision ?? 'local')}
            onCopy={() => { if (head) void perform(group, head.revision, head); }}/>)}
      </section>)}
    </details>}
  </section>;
}
