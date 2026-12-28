import { liveQuery } from 'dexie';
import { expect, it, vi } from 'vitest';
import { communityPacks, type CommunityPackageRecord } from '../src/data/db';
import { readyPracticePacks } from '../src/data/practicePacks';

it('reads ordered pages from one profile and tracks changes beyond the first page', async () => {
  const profile = 'batch-reader';
  const owners = [profile, profile + '-other'];
  const rows: CommunityPackageRecord[] = owners.flatMap(profileId => Array.from({ length: 72 }, (_, i) => ({
    profileId, id: 'fixture-' + i, hash: i.toString(16).padStart(64, '0'), state: i % 3 ? 'ready' as const : 'staged' as const,
    lessons: [], sources: [], installedAt: '2026-01-01T00:00:00Z',
  })));
  const accepts = (pack: CommunityPackageRecord) => !pack.hash.endsWith('f');
  const snapshots: CommunityPackageRecord[][] = [];
  const read = () => readyPracticePacks(profile, accepts);
  const expected = rows.filter(row => row.profileId === profile && row.state === 'ready' && accepts(row));
  await communityPacks.bulkPut([...rows].reverse());
  const subscription = liveQuery(read).subscribe(result => snapshots.push(result));
  try {
    await vi.waitFor(() => expect(snapshots.at(-1)).toEqual(expected));
    const last = expected.at(-1)!;
    await communityPacks.update([profile, last.hash], { state: 'staged' });
    await vi.waitFor(() => expect(snapshots.at(-1)).toEqual(expected.slice(0, -1)));
    await communityPacks.where('profileId').equals(profile).delete();
    await vi.waitFor(() => expect(snapshots.at(-1)).toEqual([]));
  } finally {
    subscription.unsubscribe();
    await communityPacks.where('profileId').anyOf(owners).delete();
  }
});
