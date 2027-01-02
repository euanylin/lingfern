import retainedListening from '../../content/corpus/retained-listening-packs.json';
import { withDeadline } from './workerLifecycle';
import type { PreparationProgress } from './workerReady';
import { downloadCorpusBytes } from './corpusDownload';
import { catalogueRevision, loadRuntimeResources, runtimeResources } from './runtimeResources';
import { communityPacks, type CommunityPackageRecord } from './db';
import { communityPackKeys, isCustomCorpus } from './communityInventory';
import { communityCacheName, communityPackageReady, installCommunityPack } from './communityInstall';
import { notifyResourceChange, removeResources } from './resourceChanges';
import { mutateResourceCache } from './resourceMutation';
import type { CommunityPack } from './communityPack';

export const sourcePacks = runtimeResources.sources.packs;
// A metadata-only reissue keeps the original installation and lesson media
// under their own hashes. New downloads always require the current hash.
const previousHashes = new Map(retainedListening.records.flatMap(row => row.replacementSha256 ? [[row.replacementSha256, row.sha256] as const] : []));
function installedHashes(entry: typeof sourcePacks[number]) {
  const previous = previousHashes.get(entry.sha256);
  return previous ? [entry.sha256, previous] : [entry.sha256];
}
type Listener = { onProgress: (bytes: number) => void; onPrepare?: PreparationProgress };
const pending = new Map<string, { hash: string; controller: AbortController; task: ReturnType<typeof installSourceBytes>; listeners: Set<Listener> }>();
export function pendingListening(profileId: string) {
  return pending.get(profileId)?.task.then(() => {}, () => {});
}
export function listeningSourcePack(hash?: string) {
  return hash ? sourcePacks.find(pack => pack.skill === 'listening' && (pack.sha256 === hash || previousHashes.get(pack.sha256) === hash)) : undefined;
}
export function isSourcePack(hash: string) {
  return sourcePacks.some(pack => pack.sha256 === hash || previousHashes.get(pack.sha256) === hash);
}
export async function installedSourcePacks(profileId: string, skill?: 'reading' | 'listening') {
  return (await sourcePackInventory(profileId, skill)).installed;
}
export async function sourcePackInventory(profileId: string, skill?: 'reading' | 'listening') {
  await loadRuntimeResources();
  const packs = sourcePacks.filter(pack => !skill || pack.skill === skill);
  const known = new Set(packs.flatMap(installedHashes));
  const keys = (await communityPackKeys(profileId)).filter(([, hash]) => known.has(hash));
  const stored = new Set<string>(), ready = new Set<string>();
  // Keep only one page of matching lesson banks in memory during media checks.
  for (let start = 0; start < keys.length; start += 24) {
    const rows = await communityPacks.bulkGet(keys.slice(start, start + 24));
    await Promise.all(rows.map(async row => {
      if (!row) return;
      stored.add(row.hash);
      if (row.state === 'ready' && await communityPackageReady(row)) ready.add(row.hash);
    }));
  }
  const ids = (hashes: Set<string>) => new Set(packs.filter(pack => installedHashes(pack).some(hash => hashes.has(hash))).map(pack => pack.id));
  // A staged or damaged copy must remain removable even if the marker disappeared.
  return { installed: ids(ready), stored: ids(stored) };
}

// Compile the verifier during the download. Keep the bytes for browsers that cannot run module workers.
async function inspectDownload(read: () => Promise<Uint8Array>, size: number, signal: AbortSignal | undefined, background: boolean) {
  signal?.throwIfAborted();
  let worker: Worker | undefined, unavailable = false;
  // Even a small archive can block the first playable frame while its tail finishes.
  if (typeof Worker !== 'undefined' && (background || size >= 512 * 1024)) {
    try {
      worker = new Worker(new URL('./importPack.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = event => { event.preventDefault(); unavailable = true; };
    } catch { /* Use the same verifier below. */ }
  }
  try {
    const bytes = await read();
    signal?.throwIfAborted();
    const active = worker;
    if (active && !unavailable) {
      const result = await withDeadline(signal ?? new AbortController().signal, 60_000, () =>
        new Promise<CommunityPack | undefined>((resolve, reject) => {
          active.onerror = event => { event.preventDefault(); resolve(undefined); };
          active.addEventListener('messageerror', () => resolve(undefined));
          active.onmessage = ({ data }: MessageEvent<{ kind: 'community'; pack: CommunityPack } | { error: string }>) => {
            if ('error' in data) {
              if (data.error === 'PACKAGE_MESSAGE') resolve(undefined);
              else reject(new Error(data.error));
            } else if (data.kind === 'community') resolve(data.pack);
            else reject(new Error('CORPUS_INTEGRITY'));
          };
          active.postMessage(bytes);
        }), 'PACKAGE_INSPECTION_TIMEOUT');
      if (result) return result;
    }
    signal?.throwIfAborted();
    return (await import('./communityPack')).inspectCommunityPack(bytes);
  } finally { worker?.terminate(); }
}

export async function installSourcePack(target: string | typeof sourcePacks[number], profileId: string, signal?: AbortSignal, onProgress: (bytes: number) => void = () => {},
  onPrepare?: PreparationProgress) {
  await loadRuntimeResources('await-refresh', signal);
  const entry = typeof target === 'string' ? sourcePacks.find(pack => pack.id === target || pack.sha256 === target)
    : sourcePacks.find(pack => pack.id === target.id && pack.sha256 === target.sha256 && pack.bytes === target.bytes);
  if (!entry) throw new Error(typeof target === 'string' ? 'UNKNOWN_PACKAGE' : 'RESOURCE_CATALOGUE_CHANGED');
  const active = pending.get(profileId);
  let installed;
  if (active?.hash === entry.sha256) {
    signal?.throwIfAborted();
    const cancel = () => active.controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    const listener = { onProgress, onPrepare };
    active.listeners.add(listener);
    try { installed = await active.task; }
    finally { active.listeners.delete(listener); signal?.removeEventListener('abort', cancel); }
  } else {
    installed = await installSourceBytes(entry, profileId, () => downloadCorpusBytes(entry, signal, { onProgress }), signal, { onPrepare });
  }
  // Keep a valid download for recovery even if the catalogue changed while it was in flight.
  if (typeof target !== 'string' && !sourcePacks.some(pack => pack.id === entry.id && installedHashes(pack).includes(entry.sha256))) {
    throw new Error('RESOURCE_CATALOGUE_CHANGED');
  }
  return installed;
}

export function completeListeningPack(entry: typeof sourcePacks[number], profileId: string, token: string, controller: AbortController, finish: (report: (bytes: number) => void) => Promise<Uint8Array>) {
  const listeners = new Set<Listener>();
  const task = installSourceBytes(entry, profileId, () => finish(bytes => listeners.forEach(listener => listener.onProgress(bytes))),
    controller.signal, { previewToken: token, onPrepare: fraction => listeners.forEach(listener => listener.onPrepare?.(fraction)) });
  pending.set(profileId, { hash: entry.sha256, controller, task, listeners });
  const done = () => {
    if (pending.get(profileId)?.task === task) pending.delete(profileId);
    notifyResourceChange();
  };
  void task.then(done, done);
}

async function installSourceBytes(entry: typeof sourcePacks[number], profileId: string, read: () => Promise<Uint8Array>,
  signal: AbortSignal | undefined, { previewToken, onPrepare }: { previewToken?: string; onPrepare?: PreparationProgress }) {
  const [pack, { reviewedExcerpts }] = await Promise.all([
    inspectDownload(read, entry.bytes, signal, !!previewToken),
    import('./corpusReview'),
  ]);
  signal?.throwIfAborted();
  const bank = pack.corpus ?? pack.spoken;
  const excerpts = pack.corpus?.records.reduce((sum, record) => sum + record.passages.length, 0) ?? pack.spoken?.records.reduce((sum, record) => sum + record.clips.length, 0);
  const audioSeconds = pack.spoken?.records.reduce((sum, record) => sum + record.clips.reduce((seconds, clip) => seconds + clip.audio.duration, 0), 0) ?? 0;
  if (!bank || bank.records.length !== entry.roots || excerpts !== (entry.passages ?? entry.clips) || Math.abs(audioSeconds - entry.audioSeconds) > .000001) throw new Error('CORPUS_INTEGRITY');
  if (pack.hash !== entry.sha256 || pack.id !== entry.id) throw new Error('CORPUS_INTEGRITY');
  if (previewToken && !sourcePacks.some(current => current.id === entry.id && current.sha256 === entry.sha256)) throw new Error('UNKNOWN_PACKAGE');
  await installCommunityPack(pack, profileId, signal, { previewToken, onPrepare });
  // Preview downloads notify listeners when their pending task clears.
  if (!previewToken) notifyResourceChange();
  return { ...pack,
    ...(pack.corpus ? { corpus: { ...pack.corpus, records: await (await import('./corpus')).reviewedReading(pack.corpus.records) } } : {}),
    ...(pack.spoken ? { spoken: { ...pack.spoken, records: (await Promise.all(pack.spoken.records.map(async record => ({ ...record,
      clips: await reviewedExcerpts(record, record.clips) })))).filter(record => record.clips.length) } } : {}) };
}
export async function removeSourcePack(ids: string | string[], profileId: string, revision?: number) {
  await loadRuntimeResources('await-refresh');
  if (revision !== undefined && revision !== catalogueRevision) throw new Error('RESOURCE_CATALOGUE_CHANGED');
  const selected = [...new Set(typeof ids === 'string' ? [ids] : ids)];
  const entries = selected.map(id => { const entry = sourcePacks.find(pack => pack.id === id); if (!entry) throw new Error('UNKNOWN_PACKAGE'); return entry; });
  await removeResources(entries.flatMap(installedHashes), hash => {
    const active = pending.get(profileId);
    if (active?.hash === hash) active.controller.abort();
    return removeInstalledPack(profileId, hash);
  });
}

type ImportedPack = Pick<CommunityPackageRecord, 'profileId' | 'hash' | 'id' | 'installedAt'>;

export function removeImportedCorpus(pack: ImportedPack) {
  return removeResources([pack.hash], hash => removeInstalledPack(pack.profileId, hash, pack));
}

function removeInstalledPack(profileId: string, hash: string, expected?: ImportedPack) {
  const name = communityCacheName(hash);
  return mutateResourceCache(name, async assertActive => {
    if (expected) {
      const saved = await communityPacks.get([profileId, hash]);
      if (saved?.state !== 'ready' || saved.installedAt !== expected.installedAt || saved.id !== expected.id ||
        isSourcePack(hash) || !isCustomCorpus(saved)) throw new Error('RESOURCE_CATALOGUE_CHANGED');
    }
    // Keep the final owner registered until cache removal succeeds so it can retry.
    const shared = (await communityPacks.toCollection().primaryKeys()).some(([owner, stored]) => owner !== profileId && stored === hash);
    if (!shared) {
      assertActive();
      await caches.delete(name);
      if (await caches.has(name)) throw new Error('REMOVE_FAILED');
    }
    assertActive();
    await communityPacks.delete([profileId, hash]);
  });
}
