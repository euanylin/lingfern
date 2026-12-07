import type { Table } from 'dexie';
import { apiSettingsSchema, cleanApiSettings, type ApiSettings } from '../shared/apiSettings';
import { db, syncClocks } from './db';

const store = db.table('apiSettings') as Table<ApiSettings, string>;
export const readApiSettings = (profileId: string) => store.get(profileId);

export async function writeApiSettings(profileId: string, change: (prior: ApiSettings) => ApiSettings) {
  return db.transaction('rw', store, syncClocks, async () => {
    if ((await syncClocks.get(profileId))?.deleted) throw new Error('PROFILE_DELETED');
    const prior = await store.get(profileId) ?? { profileId, models: [], choices: {} };
    const next = apiSettingsSchema.parse(cleanApiSettings(change(prior)));
    await store.put(next);
    return next;
  });
}
