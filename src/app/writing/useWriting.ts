import { useEffect, useMemo, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { pendingWriting, readWritingDocuments, readWritingView, readWritingDocument, purgeWriting, saveWriting, type WritingView } from '../../data/writing';
import { queueWriting } from '../../data/writingSync';
import { writingFields, type WritingContent, type WritingRevision } from '../../shared/writing';

type Draft = { base: WritingRevision; content: WritingContent; expected: string; status: 'saving' | 'error' | 'conflict'; command?: boolean };
type QueueIssue = { revision: string; reason: 'tooLarge' | 'queueFailed' };

export function useWriting(profileId: string, ready: boolean) {
  const [documents, setDocuments] = useState<WritingRevision[]>();
  const [view, setView] = useState<WritingView | null>();
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [edits, setEdits] = useState<Record<string, Draft>>({});
  const [queueIssues, setQueueIssues] = useState<Record<string, QueueIssue>>({});
  const queuing = useRef(new Map<string, string>());
  const pending = useRef(new Map<string, Draft>());
  const running = useRef(new Map<string, Promise<boolean>>());
  const lastVersion = useRef(new Map<string, number>());
  // Keep saved content and revision paired until the next render.
  const committed = useRef(new Map<string, WritingRevision>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const settle = 400;

  useEffect(() => {
    for (const row of documents ?? []) {
      if (committed.current.get(row.id)?.revision === row.revision) committed.current.delete(row.id);
    }
  }, [documents]);

  useEffect(() => {
    if (!ready) return;
    // Panel changes must not reload document bodies.
    const error = () => setLoadError(true);
    const rows = liveQuery(() => readWritingDocuments(profileId)).subscribe({ next: setDocuments, error });
    const prefs = liveQuery(() => readWritingView(profileId)).subscribe({ next: value => setView(value ?? null), error });
    const uploads = liveQuery(() => pendingWriting(profileId)).subscribe({
      next: next => setQueueIssues(Object.fromEntries(next)), error,
    });
    return () => { rows.unsubscribe(); prefs.unsubscribe(); uploads.unsubscribe(); };
  }, [profileId, ready, reload]);

  useEffect(() => {
    const prevent = (event: BeforeUnloadEvent) => {
      if (!pending.current.size) return;
      event.preventDefault();
      event.returnValue = true;
    };
    const leaving = () => { if (document.visibilityState === 'hidden' && pending.current.size) void flushAll(); };
    window.addEventListener('beforeunload', prevent);
    document.addEventListener('visibilitychange', leaving);
    return () => {
      window.removeEventListener('beforeunload', prevent);
      document.removeEventListener('visibilitychange', leaving);
      void flushAll();
    };
  }, []);

  async function queue(row: WritingRevision) {
    // Sync failures stay separate from edits that have already committed locally.
    if (queuing.current.get(row.id) === row.revision) return;
    queuing.current.set(row.id, row.revision);
    try { await queueWriting(profileId, row, { saved: true }); }
    catch { /* The durable marker stays visible until the queue commit succeeds. */ }
    if (queuing.current.get(row.id) !== row.revision) return;
    queuing.current.delete(row.id);
    setQueueIssues(prior => prior[row.id]?.revision === row.revision ? { ...prior } : prior);
  }

  function clearDraft(id: string) {
    pending.current.delete(id);
    setEdits(prior => { const { [id]: done, ...rest } = prior; void done; return rest; });
  }

  function flush(id: string) {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const previous = running.current.get(id);
    if (previous) return previous;
    const operation = (async () => {
      while (pending.current.get(id)?.status === 'saving') {
        const draft = pending.current.get(id)!;
        const now = Date.now();
        const version = draft.command || now - (lastVersion.current.get(id) ?? 0) >= 30_000;
        try {
          const saved = await saveWriting(profileId, id, draft.expected, draft.content, version);
          committed.current.set(id, saved);
          void queue(saved);
          if (version) lastVersion.current.set(id, now);
          const next = pending.current.get(id);
          if (next && next !== draft) {
            next.expected = saved.revision;
            if (!draft.command) continue;
            // A later edit has its own outcome and must not change the command result.
          } else clearDraft(id);
          setDocuments(prior => prior?.map(row => row.id === id ? saved : row));
          return true;
        } catch (error) {
          const latest = pending.current.get(id) ?? draft;
          // A failed trash, restore or batch command must never run on the next autosave.
          if (draft.command) {
            if (latest === draft) { clearDraft(id); return false; }
            // Keep any title or folder typed while the command was in flight.
            const { title, folder } = latest.content;
            latest.content = {
              ...writingFields(draft.base),
              ...(title !== draft.content.title && { title }),
              ...(folder !== draft.content.folder && { folder }),
            };
          }
          latest.status = error instanceof Error && error.message === 'WRITING_CONFLICT' ? 'conflict' : 'error';
          setEdits(prior => ({ ...prior, [id]: { ...latest } }));
          return false;
        }
      }
      return !pending.current.has(id);
    })().finally(() => {
      running.current.delete(id);
      if (pending.current.get(id)?.status === 'saving') schedule(id);
    });
    running.current.set(id, operation);
    return operation;
  }

  function schedule(id: string) {
    clearTimeout(timers.current.get(id));
    timers.current.set(id, setTimeout(() => { void flush(id); }, settle));
  }

  function change(row: WritingRevision, patch: Partial<WritingContent>, command = false) {
    const prior = pending.current.get(row.id);
    const base = committed.current.get(row.id) ?? row;
    const draft = {
      base: prior?.base ?? base,
      content: { ...writingFields(prior?.content ?? base), ...patch },
      expected: prior?.expected ?? base.revision,
      status: prior?.status ?? 'saving',
      command,
    } satisfies Draft;
    pending.current.set(row.id, draft);
    setEdits(edits => ({ ...edits, [row.id]: draft }));
    if (draft.status !== 'saving') return Promise.resolve(false);
    if (command) return flush(row.id);
    schedule(row.id);
    return Promise.resolve(true);
  }

  async function commit(row: WritingRevision, patch: Partial<WritingContent>) {
    // Resolve real edits first so rolling back a command cannot lose them.
    if (pending.current.has(row.id)) {
      if (pending.current.get(row.id)?.command || !await flushDraft(row.id) || pending.current.has(row.id)) return false;
    }
    return change(row, patch, true);
  }

  function remember(rows: WritingRevision[]) {
    const ids = new Set(rows.map(row => row.id));
    for (const row of rows) {
      committed.current.set(row.id, row);
      void queue(row);
    }
    setDocuments(prior => prior && [...prior.filter(row => !ids.has(row.id)), ...rows]);
  }

  function currentContent(row: WritingRevision) {
    return { ...row, ...pending.current.get(row.id)?.content };
  }

  async function latest(row: WritingRevision) {
    const saved = await readWritingDocument(profileId, row.id);
    if (saved) return currentContent(saved);
    const draft = pending.current.get(row.id);
    if (draft) return { ...draft.base, ...draft.content };
    throw new Error('WRITING_CONFLICT');
  }

  function flushDraft(id: string) {
    if (pending.current.get(id)?.status === 'saving') return flush(id);
  }

  function flushAll() {
    return Promise.all([...pending.current.keys()].map(flushDraft));
  }

  async function settleDocument(id: string) {
    while (pending.current.has(id)) {
      if (!await flushDraft(id)) throw new Error('WRITING_SAVE');
    }
  }

  async function settleForBackup() {
    while (pending.current.size) await Promise.all([...pending.current.keys()].map(settleDocument));
  }

  async function recover(row: WritingRevision) {
    const draft = pending.current.get(row.id);
    if (!draft) return;
    const copy = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...draft.content, deleted: false });
    if (pending.current.get(row.id) === draft) clearDraft(row.id);
    return copy;
  }

  function retry(id: string) {
    const current = pending.current.get(id);
    if (current?.status === 'error') {
      current.status = 'saving';
      setEdits(prior => ({ ...prior, [id]: { ...current } }));
      return flush(id);
    }
  }

  async function purge(row: WritingRevision) {
    if (pending.current.has(row.id)) throw new Error('WRITING_BUSY');
    return purgeWriting(profileId, [row]);
  }

  // Keep failed edits recoverable even if the document was trashed during the write.
  const visible = useMemo(() => {
    if (!documents) return;
    let rows = documents;
    for (const { base, content, status } of Object.values(edits)) {
      if (base.deleted || content.deleted && status === 'saving') continue;
      const current = rows.find(row => row.id === base.id);
      if (!current || current.deleted) rows = [...rows.filter(row => row !== current), base];
    }
    return rows;
  }, [documents, edits]);

  return {
    documents: visible, view, loadError, retryLoad: () => { setLoadError(false); setReload(value => value + 1); },
    edits, change, commit, remember, currentContent, latest, retry, recover, purge, flushDraft, flushAll, settleDocument, settleForBackup,
    hasPending: (id: string) => pending.current.has(id),
    queueIssue: (row: WritingRevision) => queuing.current.get(row.id) !== row.revision && queueIssues[row.id]?.revision === row.revision ? queueIssues[row.id].reason : undefined,
    retryQueue: queue,
  };
}
