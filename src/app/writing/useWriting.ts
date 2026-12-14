import { useEffect, useMemo, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { readWritingDocuments, readWritingView, readWritingDocument, purgeWriting, saveWriting, type WritingView } from '../../data/writing';
import { queueWriting } from '../../data/writingSync';
import { writingFields, type WritingContent, type WritingRevision } from '../../shared/writing';

type Draft = { base: WritingRevision; content: WritingContent; expected: string; status: 'saving' | 'error' | 'conflict'; checkpoint?: boolean };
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
  const running = useRef(new Map<string, Promise<void>>());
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
    return () => { rows.unsubscribe(); prefs.unsubscribe(); };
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
    return () => { window.removeEventListener('beforeunload', prevent); document.removeEventListener('visibilitychange', leaving); };
  }, []);

  async function queue(row: WritingRevision) {
    // Sync failures stay separate from edits that have already committed locally.
    if (queuing.current.get(row.id) === row.revision) return;
    queuing.current.set(row.id, row.revision);
    let issue: QueueIssue | undefined;
    try { await queueWriting(profileId, row); }
    catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (code !== 'SYNC_NOT_BOUND' && code !== 'WRITING_CONFLICT') {
        issue = { revision: row.revision, reason: code === 'WRITING_SYNC_SIZE' ? 'tooLarge' : 'queueFailed' };
      }
    }
    if (queuing.current.get(row.id) !== row.revision) return;
    queuing.current.delete(row.id);
    setQueueIssues(prior => {
      if (issue) return { ...prior, [row.id]: issue };
      if (!prior[row.id]) return prior;
      const next = { ...prior };
      delete next[row.id];
      return next;
    });
  }

  function flush(id: string) {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const previous = running.current.get(id);
    if (previous) return previous;
    const operation = (async () => {
      while (pending.current.has(id)) {
        const draft = pending.current.get(id)!;
        const now = Date.now();
        const version = draft.checkpoint || now - (lastVersion.current.get(id) ?? 0) >= 30_000;
        try {
          const saved = await saveWriting(profileId, id, draft.expected, draft.content, version);
          committed.current.set(id, saved);
          void queue(saved);
          if (version) lastVersion.current.set(id, now);
          const next = pending.current.get(id);
          if (next && next !== draft) {
            next.expected = saved.revision;
            continue;
          }
          pending.current.delete(id);
          setDocuments(prior => prior?.map(row => row.id === id ? saved : row));
          setEdits(prior => { const { [id]: done, ...rest } = prior; void done; return rest; });
        } catch (error) {
          const latest = pending.current.get(id) ?? draft;
          latest.status = error instanceof Error && error.message === 'WRITING_CONFLICT' ? 'conflict' : 'error';
          setEdits(prior => ({ ...prior, [id]: { ...latest } }));
          return;
        }
      }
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

  function change(row: WritingRevision, patch: Partial<WritingContent>, checkpoint = false) {
    const prior = pending.current.get(row.id);
    const base = committed.current.get(row.id) ?? row;
    const draft = {
      base: prior?.base ?? base,
      content: { ...writingFields(prior?.content ?? base), ...patch },
      expected: prior?.expected ?? base.revision,
      status: checkpoint && prior?.status === 'error' ? 'saving' : prior?.status ?? 'saving',
      checkpoint: checkpoint || prior?.checkpoint,
    } satisfies Draft;
    pending.current.set(row.id, draft);
    setEdits(edits => ({ ...edits, [row.id]: draft }));
    if (draft.status !== 'saving') return Promise.resolve();
    if (checkpoint) return flush(row.id);
    schedule(row.id);
    return Promise.resolve();
  }

  async function commit(row: WritingRevision, patch: Partial<WritingContent>) {
    await change(row, patch, true);
    return !pending.current.has(row.id);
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
    return Promise.all([...pending.current.keys()].map(id => flush(id)));
  }

  async function settleForBackup() {
    while (pending.current.size) {
      await flushAll();
      if ([...pending.current.values()].some(draft => draft.status !== 'saving')) throw new Error('WRITING_SAVE');
    }
  }

  async function recover(row: WritingRevision) {
    const draft = pending.current.get(row.id);
    if (!draft) return;
    const copy = await saveWriting(profileId, crypto.randomUUID(), undefined, { ...draft.content, deleted: false });
    if (pending.current.get(row.id) === draft) {
      pending.current.delete(row.id);
      setEdits(prior => { const { [row.id]: recovered, ...rest } = prior; void recovered; return rest; });
    }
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

  async function purge(ids: string[]) {
    if (ids.some(id => pending.current.has(id))) throw new Error('WRITING_BUSY');
    return purgeWriting(profileId, ids);
  }

  // Keep drafts recoverable after deletion in another tab.
  const visible = useMemo(() => {
    if (!documents) return;
    let rows = documents;
    for (const { base, content } of Object.values(edits)) {
      if (content.deleted || base.deleted) continue;
      const current = rows.find(row => row.id === base.id);
      if (!current || current.deleted) rows = [...rows.filter(row => row !== current), base];
    }
    return rows;
  }, [documents, edits]);

  return {
    documents: visible, view, loadError, retryLoad: () => { setLoadError(false); setReload(value => value + 1); },
    edits, change, commit, remember, currentContent, latest, retry, recover, purge, flushDraft, flushAll, settleForBackup,
    hasPending: (id: string) => pending.current.has(id),
    queueIssue: (row: WritingRevision) => queueIssues[row.id]?.revision === row.revision ? queueIssues[row.id].reason : undefined,
    retryQueue: queue,
  };
}
