import { messages } from '../locales';
import { liveQuery } from 'dexie';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { db } from '../data/db';
import { syncConflictReport, type StoredBatch } from '../data/sync';
import type { Locale } from '../shared/content';
import { downloadTextFile } from './downloadTextFile';

const labels = messages('syncConflicts');

export function SyncConflicts({ profileId, locale }: { profileId: string; locale: Locale }) {
  const t = labels[locale];
  const revision = useRef(0);
  useLayoutEffect(() => () => { revision.current++; }, [profileId]);
  const [rows, setRows] = useState<Pick<StoredBatch, 'hash' | 'batchId' | 'deviceId'>[]>([]), [failed, setFailed] = useState(false);
  useEffect(() => {
    setRows([]); setFailed(false);
    const observer = liveQuery(async () => {
      const conflict = await db.table('syncConflicts').where('profileId').equals(profileId).toArray();
      const batches: StoredBatch[] = await db.table('syncBatches').where('[profileId+state]').equals([profileId, 'conflict']).toArray();
      return [...conflict.map(row => ({ hash: row.hash, batchId: row.batch.batchId, deviceId: row.batch.deviceId })), ...batches.map(({ hash, batchId, deviceId }) => ({ hash, batchId, deviceId }))];
    }).subscribe({ next: setRows, error() { setFailed(true); } });
    return () => observer.unsubscribe();
  }, [profileId]);
  async function download(hash: string) {
    const request = revision.current;
    setFailed(false);
    try {
      const report = await syncConflictReport(profileId, hash);
      if (request === revision.current) downloadTextFile(`lingfern-conflict-${hash}.json`, JSON.stringify(report, null, 2), 'application/json');
    } catch { if (request === revision.current) setFailed(true); }
  }
  if (!rows.length && !failed) return null;
  return <section className="sync-conflicts"><h3>{t.title}</h3><p className="muted">{t.detail}</p>{rows.map(row => <div key={row.hash}><p className="muted">{row.deviceId} / {row.batchId}</p><button className="button" type="button" onClick={() => void download(row.hash)}>{t.export}</button></div>)}{failed && <p className="error" role="status">{t.failed}</p>}</section>;
}
