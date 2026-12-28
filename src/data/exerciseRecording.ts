import type { Lesson } from '../shared/content';
import { communityCacheName, communityMarker } from './communityInstall';
import { communityPacks, type CommunityPackageRecord } from './db';
import { verifyBytes } from './resourceBytes';

type Recording = Pick<NonNullable<Lesson['materials'][number]['audio']>, 'src' | 'sha256'>;

export async function stagedRecording(owner: CommunityPackageRecord, audio: Recording) {
  const blob = owner.preview?.recordings[audio.src];
  if (owner.state !== 'staged' || !audio.src.startsWith('/audio/community-' + owner.hash + '/') ||
    !blob || blob.type !== 'audio/mpeg' || blob.size > 20 * 1024 * 1024) throw new Error('MISSING_MEDIA');
  await verifyBytes(new Uint8Array(await blob.arrayBuffer()), audio.sha256, 'MISSING_MEDIA');
  return blob;
}

// Use a local object URL until the full package is available through the service worker.
export async function exerciseRecording(profileId: string, hash: string, audio: Recording) {
  const staged = (await communityPacks.where('state').equals('staged').primaryKeys())
    .some(([id, key]) => id === profileId && key === hash);
  if (!staged && navigator.serviceWorker?.controller) return;
  const owner = await communityPacks.get([profileId, hash]);
  if (owner?.state === 'staged') return stagedRecording(owner, audio);
  if (owner?.state !== 'ready' || navigator.serviceWorker?.controller) return;
  const options = { cacheName: communityCacheName(hash) };
  if (!await caches.match(communityMarker(hash), options)) return;
  const blob = await (await caches.match(audio.src, options))?.blob();
  if (blob && blob.size <= 20 * 1024 * 1024) {
    await verifyBytes(new Uint8Array(await blob.arrayBuffer()), audio.sha256, 'MISSING_MEDIA');
    return blob;
  }
}
