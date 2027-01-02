import retainedListening from '../../content/corpus/retained-listening-packs.json';
import { sha256Hex } from '../shared/digest';
import { forPackageFiles } from './packageFiles';
import { consumeResource } from './resourceBytes';
import type { ResourcePack } from './resourcePack';
import { withDeadline } from './workerLifecycle';
import { cachedFilesPresent } from './offline';
import { prepareDownload, type PreparationProgress } from './workerReady';
import { communityPacks, db, syncClocks, type CommunityPackageRecord } from './tables';
import { checkCorpusCapacity, communityImports, prepareCorpusCheck } from './communityInventory';
import type { CommunityPack } from './communityPack';
import { type DictionaryResult, lookupDictionary, normaliseTerm } from '../shared/dictionary';
import { materialPackageId, type Lesson } from '../shared/content';
import { mutateResourceCache } from './resourceMutation';

export const communityCacheName = (hash: string) => `lingfern-community-${hash}`;
export const communityMarker = (hash: string) => `/audio/community-${hash}/ready`;

type ReadOwner = (hash: string) => Promise<CommunityPackageRecord | undefined>;

// Share one read per edition within a preview or readiness check.
export function communityOwnerReader(profileId: string): ReadOwner {
  const owners = new Map<string, ReturnType<ReadOwner>>();
  return hash => {
    const pending = owners.get(hash) ?? communityPacks.get([profileId, hash]);
    owners.set(hash, pending);
    return pending;
  };
}

// A saved lesson can name either side of a reviewed metadata-only reissue.
export function recordingPair(hash: string) {
  return retainedListening.records.find(row => row.replacementSha256 && (row.sha256 === hash || row.replacementSha256 === hash));
}

export function pairedRecording(profileId: string, hash: string, material: Lesson['materials'][number], readOwner?: ReadOwner) {
  const pair = recordingPair(hash);
  if (pair?.replacementSha256) return readPairedRecording(profileId, hash, material, pair.sha256, pair.replacementSha256, readOwner);
}

async function readPairedRecording(profileId: string, requested: string, material: Lesson['materials'][number],
  previous: string, current: string, readOwner: ReadOwner = hash => communityPacks.get([profileId, hash])) {
  const { audio } = material;
  const id = /^corpus-([a-f0-9]{64})$/.exec(material.id)?.[1];
  if (!id || !audio || material.blocks.length !== 1 || audio.src !== `/audio/community-${requested}/${id}.mp3`) return;
  for (const hash of [requested, requested === previous ? current : previous]) {
    const pack = await readOwner(hash);
    if (pack?.state !== 'ready' || pack.profileId !== profileId || pack.hash !== hash || pack.spoken?.communityPackageId !== hash) continue;
    const source = pack.spoken.records.find(row => row.rootId === material.rootId && row.id === material.sourceId);
    const clip = source?.clips.find(clip => clip.id === id);
    if (!source || !clip || clip.audio.src !== `/audio/community-${hash}/${id}.mp3` || clip.text !== material.blocks[0].text
      || clip.audio.duration !== audio.duration || clip.audio.author !== audio.author || clip.audio.sourceUrl !== audio.sourceUrl
      || clip.audio.license !== audio.license || clip.audio.synthetic !== audio.synthetic) continue;
    if (hash === requested && clip.audio.sha256 !== audio.sha256) continue;
    if (hash !== requested) {
      const { matchingRecordingEdition } = await import('../core/spokenSchema');
      if (!matchingRecordingEdition(source, clip, hash === previous, audio.sha256)) continue;
    }
    const options = { cacheName: communityCacheName(hash) };
    if (!await caches.match(communityMarker(hash), options)) continue;
    const response = await caches.match(clip.audio.src, options);
    if (response?.status !== 200 || !response.body || !/^audio\//i.test(response.headers.get('Content-Type') ?? '')) continue;
    const blob = await response.blob();
    if (blob.size <= 20 * 1024 * 1024 && await sha256Hex(new Uint8Array(await blob.arrayBuffer())) === clip.audio.sha256) return blob;
  }
}

/** Validate immutable recordings before multi-package practice starts. */
export async function communityLessonReady(lesson: Lesson, profileId: string) {
  if (!('caches' in window)) return false;
  const readOwner = communityOwnerReader(profileId);
  const openOwner = async (hash: string) => {
    const name = communityCacheName(hash);
    const [pack, present] = await Promise.all([readOwner(hash), caches.has(name)]);
    if (!pack || pack.state !== 'ready' || !present) return;
    const cache = await caches.open(name);
    if (await cache.match(communityMarker(hash))) return { pack, cache };
  };
  const owners = new Map<string, ReturnType<typeof openOwner>>();
  const check = async (material: Lesson['materials'][number]) => {
    const hash = materialPackageId(lesson, material);
    if (!hash || !material.audio) return false;
    const paired = pairedRecording(profileId, hash, material, readOwner);
    if (paired) return !!await paired;
    const pending = owners.get(hash) ?? openOwner(hash);
    owners.set(hash, pending);
    const owner = await pending;
    if (!owner) return false;
    const { pack, cache } = owner;
    const clip = pack.spoken?.records.find(record => record.rootId === material.rootId)?.clips.find(clip => clip.audio.src === material.audio!.src);
    if (!clip || clip.audio.sha256 !== material.audio.sha256 || clip.text !== material.blocks[0]?.text) return false;
    const response = await cache.match(material.audio.src);
    if (!response || !/audio\//i.test(response.headers.get('Content-Type') ?? '')) return false;
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 32 * 1024 * 1024) return false;
    return await sha256Hex(new Uint8Array(bytes)) === material.audio.sha256;
  };
  let ready = true;
  await forPackageFiles(lesson.materials, async material => {
    if (ready && !await check(material)) ready = false;
  });
  return ready;
}

const dictionaryPacks = (profileId: string) => communityImports(profileId, pack => !!pack.dictionary?.length);

export async function communityDictionary(profileId: string, raw: string) {
  const term = normaliseTerm(raw);
  if (!term) return [];
  const { imports: packs } = await dictionaryPacks(profileId);
  return packs.flatMap(pack => (pack.dictionary ?? []).filter(entry => normaliseTerm(entry.term) === term).map(entry => ({ ...entry, source: pack.sources.find(source => source.id === entry.sourceId)?.title ?? pack.id })));
}

export async function lookupLocalDictionary(profileId: string, raw: string) {
  const [communityResult, dictionaryResult] = await Promise.allSettled([communityDictionary(profileId, raw), lookupDictionary(raw)]);
  if (communityResult.status === 'rejected') throw communityResult.reason;
  const community = communityResult.value;
  if (dictionaryResult.status === 'rejected' && !community.length) throw dictionaryResult.reason;
  const found: DictionaryResult = dictionaryResult.status === 'fulfilled' ? dictionaryResult.value : { term: normaliseTerm(raw), matched: normaliseTerm(raw), senses: [], course: [] };
  return { ...found, community };
}

export async function communityDictionaryTerms(profileId: string) {
  const { imports: packs } = await dictionaryPacks(profileId);
  return [...new Set(packs.flatMap(pack => (pack.dictionary ?? []).map(entry => normaliseTerm(entry.term))))];
}

export async function communityPackageReady(pack: Pick<CommunityPackageRecord, 'hash' | 'lessons' | 'spoken'>) {
  if (!('caches' in window)) return false;
  if (!await caches.has(communityCacheName(pack.hash))) return false;
  const cache = await caches.open(communityCacheName(pack.hash));
  const media = new Set(pack.lessons.flatMap(lesson => lesson.materials.flatMap(material => [material.audio?.src, material.illustration?.src].filter((src): src is string => !!src))));
  for (const record of pack.spoken?.records ?? []) for (const clip of record.clips) media.add(clip.audio.src);
  return cachedFilesPresent(cache, [communityMarker(pack.hash), ...media]);
}

export function packageContentType(path: string) {
  if (path.endsWith('.mp3')) return 'audio/mpeg';
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.json')) return 'application/json';
  if (path.endsWith('.wasm')) return 'application/wasm';
  if (/\.(?:udpipe|bin)$/u.test(path)) return 'application/octet-stream';
  return 'text/plain';
}

function packageTypeMatches(path: string, type?: string) {
  const expected = packageContentType(path);
  return type === expected || expected === 'text/plain' && type === 'text/markdown'
    || expected === 'application/json' && !!type?.endsWith('+json')
    || expected === 'application/octet-stream' && type === 'binary/octet-stream';
}

// Compare only during explicit installation. The ZIP manifest is never a cached resource.
export async function damagedPackageFiles(cacheName: string, pack: CommunityPack | ResourcePack, signal = new AbortController().signal) {
  const files = 'media' in pack ? pack.media : pack.files;
  const damaged = new Set<string>();
  await forPackageFiles(Object.entries(files), async ([filename, expected]) => {
    if (filename === 'manifest.json') return;
    const path = 'media' in pack ? `/${filename.endsWith('.png') ? 'images' : 'audio'}/community-${pack.hash}/${filename}` : '/' + filename;
    try {
      await withDeadline(signal, 10_000, async (operation, extend) => {
        const response = await caches.match(path, { cacheName });
        const type = response?.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
        if (operation.aborted || response?.status !== 200 || !response.body || !packageTypeMatches(path, type)) {
          void response?.body?.cancel().catch(() => {});
          throw new Error('PACKAGE_INTEGRITY');
        }
        let offset = 0;
        await consumeResource(response.body, operation, chunk => {
          for (let i = 0; i < chunk.length; i++) if (chunk[i] !== expected[offset++]) throw new Error('PACKAGE_INTEGRITY');
          extend(10_000);
        });
        if (offset !== expected.length) throw new Error('PACKAGE_INTEGRITY');
      });
    } catch {
      signal.throwIfAborted();
      damaged.add(filename);
    }
  }, signal);
  return damaged;
}

function checkIllustration(bytes: Uint8Array, signal?: AbortSignal) {
  return withDeadline(signal ?? new AbortController().signal, 10_000, async () => {
    // Decoding can finish after cancellation. Close the bitmap in the decoding task.
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
    try {
      if (!bitmap.width || !bitmap.height || bitmap.width > 2048 || bitmap.height > 2048) throw new Error('COMMUNITY_MEDIA');
    } finally { bitmap.close(); }
  }, 'COMMUNITY_MEDIA');
}

export async function checkRecording(bytes: Uint8Array, expected: { duration: number; lastEvidence: number }[], signal?: AbortSignal) {
  signal?.throwIfAborted();
  const audio = new Audio();
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'audio/mpeg' }));
  try {
    await withDeadline(signal ?? new AbortController().signal, 10_000, () => new Promise<void>((resolve, reject) => {
      audio.onloadedmetadata = () => {
        const valid = Number.isFinite(audio.duration) && audio.duration > 0 && expected.every(({ duration, lastEvidence }) =>
          Math.abs(duration - audio.duration) <= Math.max(.5, duration * .1) && lastEvidence <= audio.duration + .1);
        if (valid) resolve();
        else reject(new Error('COMMUNITY_MEDIA'));
      };
      audio.onerror = () => reject(new Error('COMMUNITY_MEDIA'));
      audio.preload = 'metadata';
      audio.src = url;
      audio.load();
    }), 'COMMUNITY_MEDIA');
  } finally {
    audio.onloadedmetadata = null;
    audio.onerror = null;
    try { audio.removeAttribute('src'); audio.load(); }
    finally { URL.revokeObjectURL(url); }
  }
}

async function checkPackageMedia(pack: CommunityPack, signal?: AbortSignal) {
  const checks = new Map<string, { duration: number; lastEvidence: number }[]>();
  const add = (path: string, duration: number, lastEvidence: number) => {
    const items = checks.get(path) ?? [];
    items.push({ duration, lastEvidence });
    checks.set(path, items);
  };
  for (const lesson of pack.lessons) for (const material of lesson.materials) if (material.audio) {
    add(material.audio.src, material.audio.duration, Math.max(...material.questions.flatMap(question =>
      [question.evidence.audioEnd ?? 0, ...(question.additionalEvidence ?? []).map(evidence => evidence.audioEnd ?? 0)])));
  }
  for (const record of pack.spoken?.records ?? []) for (const clip of record.clips) {
    add(clip.audio.src, clip.audio.duration, clip.segments.at(-1)!.audioEnd);
  }
  await forPackageFiles(Object.entries(pack.media), async ([filename, data]) => {
    if (filename.endsWith('.png')) return checkIllustration(data, signal);
    const expected = checks.get(`/audio/community-${pack.hash}/${filename}`);
    if (!expected?.length) throw new Error('COMMUNITY_MEDIA');
    await checkRecording(data, expected, signal);
  }, signal);
}

type InstallOptions = {
  previewToken?: string;
  onPrepare?: PreparationProgress;
  onFilesReady?: () => void;
};

export async function installCommunityPack(pack: CommunityPack, profileId: string, signal?: AbortSignal,
  { previewToken, onPrepare, onFilesReady }: InstallOptions = {}) {
  if (!('caches' in window) || !('serviceWorker' in navigator)) throw new Error('UNSUPPORTED');
  signal?.throwIfAborted();
  // Metadata checks use local blobs. Wait for both checks and activation before writing anything.
  const controller = new AbortController();
  const checking = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  let verified = false;
  try {
    await Promise.all([prepareDownload(checking, onPrepare), (async () => {
      if (await communityPackageReady(pack)) return;
      await checkPackageMedia(pack, checking);
      verified = true;
    })()]);
  } finally { controller.abort(); }
  signal?.throwIfAborted();
  const known = await prepareCorpusCheck(profileId, pack, signal);
  signal?.throwIfAborted();
  // An optional browser permission prompt must not block saving or cancellation.
  void navigator.storage?.persist?.().catch(() => false);
  const name = communityCacheName(pack.hash);
  const checkPreview = (row?: CommunityPackageRecord) => {
    if (previewToken && (row?.state !== 'staged' || row.preview?.token !== previewToken)) throw new Error('PREVIEW_REMOVED');
  };
  const save = () => db.transaction('rw', communityPacks, syncClocks, async () => {
    signal?.throwIfAborted();
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    if (previewToken) checkPreview(await communityPacks.get([profileId, pack.hash]));
    await checkCorpusCapacity(profileId, pack, known, signal);
    signal?.throwIfAborted();
    await communityPacks.put({ profileId, hash: pack.hash, id: pack.id, lessons: pack.lessons, sources: pack.sources, dictionary: pack.dictionary, ...(pack.corpus ? { corpus: pack.corpus } : {}), ...(pack.spoken ? { spoken: pack.spoken } : {}), state: 'ready', installedAt: new Date().toISOString() });
    signal?.throwIfAborted();
  });
  let created = false;
  try {
    return await mutateResourceCache(name, async assertActive => {
      const previous = await communityPacks.get([profileId, pack.hash]);
      if (previewToken && previous?.state === 'ready') return;
      checkPreview(previous);
      const ready = await communityPackageReady(pack);
      const repair = ready ? await damagedPackageFiles(name, pack, signal) : undefined;
      signal?.throwIfAborted(); assertActive();
      if (ready && !repair?.size) { if (previous?.state !== 'ready') await save(); return; }
      // The previous installation could have been removed while waiting for the lock.
      if (!verified) await checkPackageMedia(pack, signal);
      created = !await caches.has(name);
      signal?.throwIfAborted(); assertActive();
      const cache = await caches.open(name);
      const media = Object.entries(pack.media);
      let remaining = repair?.size ?? media.length;
      if (!remaining) onFilesReady?.();
      await forPackageFiles(media, async ([filename, data]) => {
        if (repair && !repair.has(filename)) return;
        assertActive();
        const image = filename.endsWith('.png');
        await cache.put(`/${image ? 'images' : 'audio'}/community-${pack.hash}/${filename}`, new Response(new Uint8Array(data), { headers: { 'Content-Type': image ? 'image/png' : 'audio/mpeg', 'Content-Length': String(data.length) } }));
        if (--remaining === 0) onFilesReady?.();
      }, signal);
      signal?.throwIfAborted(); assertActive();
      if (!ready) await cache.put(communityMarker(pack.hash), new Response('ready'));
      signal?.throwIfAborted(); assertActive();
      if (!await communityPackageReady(pack)) throw new Error('INCOMPLETE_PACKAGE');
      assertActive();
      if (!ready || previous?.state !== 'ready') await save();
      signal?.throwIfAborted(); assertActive();
    }, signal);
  } catch (error) {
    if (created) await mutateResourceCache(name, async assertActive => {
      const ownPreview = previewToken && (await communityPacks.get([profileId, pack.hash]))?.preview?.token === previewToken;
      const referenced = (await communityPacks.toCollection().primaryKeys()).some(key => key[1] === pack.hash && (!ownPreview || key[0] !== profileId));
      assertActive();
      if (!referenced) await caches.delete(name);
    });
    throw error;
  }
}
