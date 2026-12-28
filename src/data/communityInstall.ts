import { forPackageFiles } from './packageFiles';
import { cachedFilesPresent, waitForOfflineWorker } from './offline';
import { communityPacks, db, syncClocks, type CommunityPackageRecord } from './db';
import type { CommunityPack } from './communityPack';
import { lookupDictionary, normaliseTerm } from '../shared/dictionary';
import { materialPackageId, type Lesson } from '../shared/content';
import { mutateResourceCache } from './resourceMutation';

export const communityCacheName = (hash: string) => `lingfern-community-${hash}`;
export const communityMarker = (hash: string) => `/audio/community-${hash}/ready`;

/** Validate immutable recordings before multi-package practice starts. */
export async function communityLessonReady(lesson: Lesson, profileId: string) {
  if (!('caches' in window)) return false;
  const openOwner = async (hash: string) => {
    const name = communityCacheName(hash);
    const [pack, present] = await Promise.all([communityPacks.get([profileId, hash]), caches.has(name)]);
    if (!pack || pack.state !== 'ready' || !present) return;
    const cache = await caches.open(name);
    if (await cache.match(communityMarker(hash))) return { pack, cache };
  };
  const owners = new Map<string, ReturnType<typeof openOwner>>();
  const check = async (material: Lesson['materials'][number]) => {
    const hash = materialPackageId(lesson, material);
    if (!hash || !material.audio) return false;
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
    const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('');
    return digest === material.audio.sha256;
  };
  let ready = true;
  await forPackageFiles(lesson.materials, async material => {
    if (ready && !await check(material)) ready = false;
  });
  return ready;
}

export async function communityDictionary(profileId: string, raw: string) {
  const term = normaliseTerm(raw);
  if (!term) return [];
  const packs = await communityPacks.where('profileId').equals(profileId).filter(pack => pack.state === 'ready' && !!pack.dictionary?.length).toArray();
  return packs.flatMap(pack => (pack.dictionary ?? []).filter(entry => normaliseTerm(entry.term) === term).map(entry => ({ ...entry, source: pack.sources.find(source => source.id === entry.sourceId)?.title ?? pack.id })));
}

export async function lookupLocalDictionary(profileId: string, raw: string) {
  const [communityResult, dictionaryResult] = await Promise.allSettled([communityDictionary(profileId, raw), lookupDictionary(raw)]);
  if (communityResult.status === 'rejected') throw communityResult.reason;
  const community = communityResult.value;
  if (dictionaryResult.status === 'rejected' && !community.length) throw dictionaryResult.reason;
  const found = dictionaryResult.status === 'fulfilled' ? dictionaryResult.value : { term: normaliseTerm(raw), matched: normaliseTerm(raw), senses: [], course: [] };
  return { ...found, community };
}

export async function communityDictionaryTerms(profileId: string) {
  const packs = await communityPacks.where('profileId').equals(profileId).filter(pack => pack.state === 'ready' && !!pack.dictionary?.length).toArray();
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

async function checkIllustration(bytes: Uint8Array, signal?: AbortSignal) {
  const decoded = createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
  let bitmap: ImageBitmap | undefined;
  let finished = false;
  void decoded.then(image => { if (finished && !bitmap) image.close(); }, () => {});
  let rejectAbort: ((reason?: unknown) => void) | undefined;
  const abort = () => rejectAbort?.(new DOMException('Cancelled', 'AbortError'));
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    bitmap = await Promise.race([
      decoded,
      new Promise<never>((_, reject) => {
        rejectAbort = reject;
        timer = setTimeout(() => reject(new Error('COMMUNITY_MEDIA')), 10_000);
        signal?.addEventListener('abort', abort, { once: true });
        if (signal?.aborted) abort();
      }),
    ]);
    if (!bitmap.width || !bitmap.height || bitmap.width > 2048 || bitmap.height > 2048) throw new Error('COMMUNITY_MEDIA');
  } finally { finished = true; clearTimeout(timer); signal?.removeEventListener('abort', abort); bitmap?.close(); }
}

export async function checkRecording(bytes: Uint8Array, expected: { duration: number; lastEvidence: number }[], signal?: AbortSignal) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'audio/mpeg' }));
  const audio = new Audio();
  try {
    await new Promise<void>((resolve, reject) => {
      const finish = (error?: Error) => { clearTimeout(timeout); signal?.removeEventListener('abort', abort); if (error) reject(error); else resolve(); };
      const abort = () => finish(new DOMException('Cancelled', 'AbortError'));
      const timeout = setTimeout(() => finish(new Error('COMMUNITY_MEDIA')), 10_000);
      signal?.addEventListener('abort', abort, { once: true });
      audio.onloadedmetadata = () => Number.isFinite(audio.duration) && audio.duration > 0 && expected.every(({ duration, lastEvidence }) => Math.abs(duration - audio.duration) <= Math.max(.5, duration * .1) && lastEvidence <= audio.duration + .1) ? finish() : finish(new Error('COMMUNITY_MEDIA'));
      audio.onerror = () => finish(new Error('COMMUNITY_MEDIA'));
      audio.preload = 'metadata'; audio.src = url; audio.load();
      if (signal?.aborted) abort();
    });
  } finally { audio.onloadedmetadata = null; audio.onerror = null; audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(url); }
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

export async function installCommunityPack(pack: CommunityPack, profileId: string, signal?: AbortSignal, previewToken?: string) {
  if (!('caches' in window) || !('serviceWorker' in navigator)) throw new Error('UNSUPPORTED');
  signal?.throwIfAborted();
  // Metadata checks use local blobs. Wait for both checks and activation before writing anything.
  const controller = new AbortController();
  const checking = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  let verified = false;
  try {
    await Promise.all([waitForOfflineWorker(checking), (async () => {
      if (await communityPackageReady(pack)) return;
      await checkPackageMedia(pack, checking);
      verified = true;
    })()]);
  } finally { controller.abort(); }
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
      signal?.throwIfAborted(); assertActive();
      if (ready) { if (previous?.state !== 'ready') await save(); return; }
      // The previous installation could have been removed while waiting for the lock.
      if (!verified) await checkPackageMedia(pack, signal);
      created = !await caches.has(name);
      signal?.throwIfAborted(); assertActive();
      const cache = await caches.open(name);
      await forPackageFiles(Object.entries(pack.media), async ([filename, data]) => {
        assertActive();
        const image = filename.endsWith('.png');
        await cache.put(`/${image ? 'images' : 'audio'}/community-${pack.hash}/${filename}`, new Response(new Uint8Array(data), { headers: { 'Content-Type': image ? 'image/png' : 'audio/mpeg', 'Content-Length': String(data.length) } }));
      }, signal);
      signal?.throwIfAborted(); assertActive();
      await cache.put(communityMarker(pack.hash), new Response('ready'));
      signal?.throwIfAborted(); assertActive();
      if (!await communityPackageReady(pack)) throw new Error('INCOMPLETE_PACKAGE');
      assertActive(); await save();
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
