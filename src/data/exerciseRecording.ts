import type { Lesson } from '../shared/content';
import { communityCacheName, communityMarker, pairedRecording } from './communityInstall';
import { communityPacks, type CommunityPackageRecord } from './db';
import { consumeResource, verifyBytes } from './resourceBytes';
import { serviceWorkers, withDeadline } from './workerLifecycle';

// Preview checks availability only. Drain the body without retaining a second copy.
export function checkPreviewMedia(signal: AbortSignal, kind: 'audio/' | 'image/', read: (signal: AbortSignal) => Promise<Response | undefined>) {
  const idle = 30_000;
  return withDeadline(signal, idle, async (operation, extend) => {
    const response = await read(operation);
    const type = response?.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
    // Older imported images can have a generic or plain-text cache type.
    if (operation.aborted || response?.status !== 200 || !response.body
      || type && type !== 'text/plain' && type !== 'application/octet-stream' && !type.startsWith(kind)) {
      void response?.body?.cancel().catch(() => {});
      operation.throwIfAborted();
      throw new Error('MISSING_MEDIA');
    }
    let received = false;
    extend(idle);
    await consumeResource(response.body, operation, () => {
      received = true;
      extend(idle);
    });
    if (!received) throw new Error('MISSING_MEDIA');
  }, 'MISSING_MEDIA');
}

type Recording = Pick<NonNullable<Lesson['materials'][number]['audio']>, 'src' | 'sha256'>;

export async function stagedRecording(owner: CommunityPackageRecord, audio: Recording) {
  const blob = owner.preview?.recordings[audio.src];
  if (owner.state !== 'staged' || !audio.src.startsWith('/audio/community-' + owner.hash + '/') ||
    !blob || blob.type !== 'audio/mpeg' || blob.size > 20 * 1024 * 1024) throw new Error('MISSING_MEDIA');
  await verifyBytes(new Uint8Array(await blob.arrayBuffer()), audio.sha256, 'MISSING_MEDIA');
  return blob;
}

// Use a local object URL until the full package is available through the service worker.
export async function exerciseRecording(profileId: string, hash: string, material: Lesson['materials'][number]) {
  const audio = material.audio;
  if (!audio) return;
  const staged = (await communityPacks.where('state').equals('staged').primaryKeys())
    .some(([id, key]) => id === profileId && key === hash);
  if (!staged) {
    const paired = pairedRecording(profileId, hash, material);
    if (paired) return paired;
    if (serviceWorkers()?.controller) return;
  }
  const owner = await communityPacks.get([profileId, hash]);
  if (owner?.state === 'staged') return stagedRecording(owner, audio);
  if (owner?.state !== 'ready' || serviceWorkers()?.controller) return;
  const options = { cacheName: communityCacheName(hash) };
  if (!await caches.match(communityMarker(hash), options)) return;
  const blob = await (await caches.match(audio.src, options))?.blob();
  if (blob && blob.size <= 20 * 1024 * 1024) {
    await verifyBytes(new Uint8Array(await blob.arrayBuffer()), audio.sha256, 'MISSING_MEDIA');
    return blob;
  }
}
