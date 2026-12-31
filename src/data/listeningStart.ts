import { inflateSync } from 'fflate';
import type { SpokenCorpus } from '../core/spokenSchema';
import type { Lesson } from '../shared/content';
import { listeningRanges, priorityHeader, type ListeningFiles, type ListeningManifest, type ListeningRange } from '../shared/listeningRanges';
import { checkRecording, communityCacheName } from './communityInstall';
import { communityPacks, db, syncClocks } from './db';
import { openResourceReader, verifiedResourceBytes, verifyBytes } from './resourceBytes';
import { untilAborted, withDeadline } from '../shared/deadline';
import { mutateResourceCache } from './resourceMutation';
import { loadRuntimeResources } from './runtimeResources';
import { completeListeningPack, pendingListening, sourcePacks } from './sourcePacks';
import { reviewedSpokenBank } from './spokenCorpora';

type Entry = typeof sourcePacks[number];
const error = 'CORPUS_INTEGRITY';

// A slow connection can take minutes to finish a large archive. Only time out
// a stalled network read, never local verification or time spent saving a lesson.
async function receive<T>(controller: AbortController, read: () => Promise<T>) {
  controller.signal.throwIfAborted();
  const timer = setTimeout(() => controller.abort(new DOMException('Download stalled', 'TimeoutError')), 30_000);
  try { return await untilAborted(controller.signal, read); }
  finally { clearTimeout(timer); }
}

// The browser may split or combine ranges at any byte. Preserve unused data
// between the early recording checks and the rest of the ordinary ZIP verifier.
export function archiveReader(body: ReadableStream<Uint8Array>, size: number, controller = new AbortController()) {
  const { reader, close } = openResourceReader(body, controller.signal);
  const bytes = new Uint8Array(size);
  const nextChunk = () => receive(controller, async () => {
    for (;;) {
      const next = await reader.read();
      controller.signal.throwIfAborted();
      if (next.done || next.value.length) return next;
    }
  });
  let chunk: Uint8Array | undefined;
  let received = 0;
  const read = async (parts: ListeningRange[], progress?: (bytes: number) => void) => {
    for (const [start, end] of parts) {
      let offset = start;
      while (offset < end) {
        controller.signal.throwIfAborted();
        if (!chunk?.length) {
          const next = await nextChunk();
          if (next.done) throw new Error(error);
          chunk = next.value;
        }
        const length = Math.min(chunk.length, end - offset);
        bytes.set(chunk.subarray(0, length), offset);
        offset += length;
        received += length;
        progress?.(received);
        chunk = chunk.subarray(length);
      }
    }
  };
  return {
    bytes, read, close,
    async finish(parts: ListeningRange[], progress?: (bytes: number) => void) {
      try {
        await read(parts, progress);
        if (chunk?.length || !(await nextChunk()).done) throw new Error(error);
        return bytes;
      } finally { close(); }
    },
  };
}

async function stage(entry: Entry, profileId: string, recordings: Record<string, Blob>) {
  const token = crypto.randomUUID();
  await mutateResourceCache(communityCacheName(entry.sha256), assertActive =>
    db.transaction('rw', communityPacks, syncClocks, async () => {
      if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
      assertActive();
      // Never overwrite another tab's completed installation or unfinished exercise.
      await communityPacks.add({ profileId, id: entry.id, hash: entry.sha256, lessons: [], sources: [],
        state: 'staged', preview: { token, recordings }, installedAt: new Date().toISOString() });
      assertActive();
    }));
  return token;
}

async function prioritize(entry: Entry, profileId: string, bank: SpokenCorpus, files: ListeningFiles, lesson: Lesson) {
  const paths = new Set(lesson.materials.map(material => material.audio?.src));
  const clips = bank.records.flatMap(record => record.clips).filter(clip => paths.has(clip.audio.src));
  if (!paths.size || paths.size > 2 || paths.has(undefined) || clips.length !== paths.size || pendingListening(profileId)) return false;
  const file = (clip: typeof clips[number]) => files[clip.audio.src.split('/').at(-1)!];
  const priority = clips.map(file).sort(([a], [b]) => a - b).map(([from, to]) => from + '-' + to).join(',');
  const plan = listeningRanges(priority, entry.bytes);
  if (!plan) return false;
  const controller = new AbortController();
  const body = await receive(controller, async () => {
    const response = await fetch('/api/listening-stream/' + entry.id + '.zip', { credentials: 'omit', cache: 'no-store',
      headers: { [priorityHeader]: priority }, redirect: 'error', priority: 'high', signal: controller.signal });
    if (!controller.signal.aborted && response.status === 200 && response.headers.get(priorityHeader) === priority) return response.body;
    void response.body?.cancel().catch(() => {});
  });
  if (!body) return false;
  const archive = archiveReader(body, entry.bytes, controller);
  try {
    await archive.read(plan.first);
    const recordings: Record<string, Blob> = {};
    await Promise.all(clips.map(async clip => {
      const [start, end, size] = file(clip);
      const bytes = new Uint8Array(size);
      const data = inflateSync(archive.bytes.subarray(start, end), { out: bytes });
      if (data.length !== bytes.length) throw new Error(error);
      await verifyBytes(bytes, clip.audio.sha256, error);
      await checkRecording(bytes, [{ duration: clip.audio.duration, lastEvidence: clip.segments.at(-1)!.audioEnd }]);
      recordings[clip.audio.src] = new Blob([bytes], { type: 'audio/mpeg' });
    }));
    if (pendingListening(profileId) || !sourcePacks.some(row => row.id === entry.id && row.sha256 === entry.sha256)) {
      archive.close();
      return false;
    }
    const token = await stage(entry, profileId, recordings);
    // A failed tail leaves only the verified exercise copy. It cannot be drawn
    // from as an installed bank; the ordinary installer can repair it later.
    completeListeningPack(entry, profileId, token, controller, report => archive.finish(plan.rest, report));
    return true;
  } catch (reason) {
    archive.close();
    throw reason;
  }
}

export async function listeningStart(manifest: ListeningManifest, entry: Entry, profileId: string) {
  const file = manifest[entry.sha256];
  if (!file || !navigator.serviceWorker || entry.path !== '/source-packs/' + entry.id + '.zip') return;
  const catalogue = await loadRuntimeResources('await-refresh');
  if (!catalogue.sources.packs.some(row => row.id === entry.id && row.sha256 === entry.sha256 && row.bytes === entry.bytes)) return;
  const bytes = await withDeadline(new AbortController().signal, 12_000, async signal => {
    const response = await fetch('/assets/listen-' + file.sha256 + '.bin', {
      credentials: 'omit', redirect: 'error', priority: 'high', signal,
    });
    if (!response.ok || !response.body || signal.aborted) { void response.body?.cancel().catch(() => {}); return; }
    return verifiedResourceBytes(response.body, file, error, signal);
  }, 'CORPUS_DOWNLOAD_TIMEOUT');
  if (!bytes) return;
  const json = inflateSync(bytes, { out: new Uint8Array(file.expanded) });
  if (json.length !== file.expanded) throw new Error(error);
  const data: { id: string; bank: unknown; files: ListeningFiles } = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json));
  if (data.id !== entry.id) throw new Error(error);
  const bank = await reviewedSpokenBank(data.bank, entry.sha256);
  if (bank) return { spoken: bank, prepare: (lesson: Lesson) => prioritize(entry, profileId, bank, data.files, lesson) };
}
