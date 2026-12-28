import retainedListening from '../../content/corpus/retained-listening-packs.json';
import { withDeadline } from './workerLifecycle';
import { readResourceBytes } from './resourceBytes';
import { loadRuntimeResources, runtimeResources } from './runtimeResources';
import { communityPacks } from './db';
import { readyPracticePacks } from './practicePacks';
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
const pending = new Map<string, { hash: string; controller: AbortController; task: ReturnType<typeof installSourceBytes>; listeners: Set<(bytes: number) => void> }>();
export function pendingListening(profileId: string) {
  return pending.get(profileId)?.task.then(() => {}, () => {});
}
export async function partialSourcePacks(profileId: string) {
  const staged = await communityPacks.where('state').equals('staged').primaryKeys();
  const hashes = new Set(staged.filter(([owner]) => owner === profileId).map(([, hash]) => hash));
  return sourcePacks.filter(entry => installedHashes(entry).some(hash => hashes.has(hash))).map(entry => entry.id);
}
export function listeningSourcePack(hash?: string) {
  return sourcePacks.find(pack => pack.skill === 'listening' && pack.sha256 === hash);
}
export function isSourcePack(hash: string) {
  return sourcePacks.some(pack => pack.sha256 === hash || previousHashes.get(pack.sha256) === hash);
}
export async function installedSourcePacks(profileId: string, skill?: 'reading' | 'listening') {
  await loadRuntimeResources();
  const hashes = new Set(sourcePacks.filter(pack => !skill || pack.skill === skill).flatMap(installedHashes));
  const packs = await readyPracticePacks(profileId, pack => hashes.has(pack.hash), skill);
  const ready = new Set(await Promise.all(packs.map(async pack => await communityPackageReady(pack) ? pack.hash : undefined)));
  return new Set(sourcePacks.filter(pack => installedHashes(pack).some(hash => ready.has(hash))).map(pack => pack.id));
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
          active.onmessageerror = () => resolve(undefined);
          active.onmessage = ({ data }: MessageEvent<{ kind: 'community'; pack: CommunityPack } | { error: string }>) => {
            if ('error' in data) reject(new Error(data.error));
            else if (data.kind === 'community') resolve(data.pack);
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

export async function installSourcePack(id: string, profileId: string, signal?: AbortSignal, onProgress: (bytes: number) => void = () => {}) {
  await loadRuntimeResources('await-refresh');
  const entry = sourcePacks.find(pack => pack.id === id || pack.sha256 === id);
  if (!entry) throw new Error('UNKNOWN_PACKAGE');
  const active = pending.get(profileId);
  if (active?.hash === entry.sha256) {
    signal?.throwIfAborted();
    const cancel = () => active.controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    active.listeners.add(onProgress);
    try { return await active.task; }
    finally { active.listeners.delete(onProgress); signal?.removeEventListener('abort', cancel); }
  }
  const response = await fetch(entry.path, { cache: 'no-cache', redirect: 'error', credentials: 'omit', signal });
  if (!response.ok || !response.body) { await response.body?.cancel().catch(() => {}); throw new Error('MISSING_CORPUS'); }
  return installSourceBytes(entry, profileId, () => readResourceBytes(response.body!, entry.bytes, 'CORPUS_INTEGRITY', onProgress, true), signal);
}

export function completeListeningPack(entry: typeof sourcePacks[number], profileId: string, token: string, controller: AbortController, finish: (report: (bytes: number) => void) => Promise<Uint8Array>) {
  const listeners = new Set<(bytes: number) => void>();
  const task = installSourceBytes(entry, profileId, () => finish(bytes => listeners.forEach(listener => listener(bytes))), controller.signal, token);
  pending.set(profileId, { hash: entry.sha256, controller, task, listeners });
  const done = () => {
    if (pending.get(profileId)?.task === task) pending.delete(profileId);
    notifyResourceChange();
  };
  void task.then(done, done);
}

async function installSourceBytes(entry: typeof sourcePacks[number], profileId: string, read: () => Promise<Uint8Array>, signal?: AbortSignal, previewToken?: string) {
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
  if (previewToken) await installCommunityPack(pack, profileId, signal, previewToken);
  else await installCommunityPack(pack, profileId, signal);
  return { ...pack,
    ...(pack.corpus ? { corpus: { ...pack.corpus, records: await (await import('./corpus')).reviewedReading(pack.corpus.records) } } : {}),
    ...(pack.spoken ? { spoken: { ...pack.spoken, records: (await Promise.all(pack.spoken.records.map(async record => ({ ...record,
      clips: await reviewedExcerpts(record, record.clips) })))).filter(record => record.clips.length) } } : {}) };
}
export async function removeSourcePack(ids: string | string[], profileId: string) {
  await loadRuntimeResources('await-refresh');
  const selected = [...new Set(typeof ids === 'string' ? [ids] : ids)];
  const entries = selected.map(id => { const entry = sourcePacks.find(pack => pack.id === id); if (!entry) throw new Error('UNKNOWN_PACKAGE'); return entry; });
  await removeResources(entries.flatMap(installedHashes), hash => {
    const active = pending.get(profileId);
    if (active?.hash === hash) active.controller.abort();
    const name = communityCacheName(hash);
    return mutateResourceCache(name, async assertActive => {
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
  });
}
