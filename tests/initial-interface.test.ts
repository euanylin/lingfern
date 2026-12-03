import { beforeEach, expect, it } from 'vitest';
import { db, profiles, settings } from '../src/data/db';
import { defaultInterface, readInitialInterface } from '../src/app/initialInterface';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });

it('returns defaults without creating a profile or writing settings', async () => {
  expect(await readInitialInterface('fr')).toEqual(defaultInterface('fr'));
  expect(await profiles.count()).toBe(0); expect(await settings.count()).toBe(0);
});

it('reads the selected profile atomically and leaves both profiles unchanged', async () => {
  await profiles.bulkAdd(['a', 'b'].map(id => ({ id, name: id, createdAt: new Date().toISOString() })));
  await settings.bulkPut([
    { key: 'activeProfile', value: 'b' }, { key: 'profile:a:locale', value: 'fr' },
    ...Object.entries({ locale: 'ar', theme: 'dark', palette: 'basic', desktopNavDisplay: 'both', mobileNavDisplay: 'icon' }).map(([key, value]) => ({ key: `profile:b:${key}`, value })),
  ]);
  const before = await settings.toArray();
  expect(await readInitialInterface('en')).toEqual({ locale: 'ar', theme: 'dark', palette: 'basic', desktopNavDisplay: 'both', mobileNavDisplay: 'icon' });
  expect(await settings.toArray()).toEqual(before); expect(await profiles.count()).toBe(2);
});

it('uses the same first-profile fallback as the application without changing selection', async () => {
  await profiles.add({ id: 'first', name: 'First', createdAt: new Date().toISOString() });
  await settings.bulkPut([{ key: 'activeProfile', value: 'missing' }, { key: 'profile:first:locale', value: 'ja' }]);
  expect((await readInitialInterface('en')).locale).toBe('ja');
  expect((await settings.get('activeProfile'))?.value).toBe('missing');
});

it('checks for a draft only for the selected tree editor', async () => {
  await profiles.bulkAdd(['a', 'b'].map(id => ({ id, name: id, createdAt: new Date().toISOString() })));
  await settings.bulkPut([{ key: 'activeProfile', value: 'b' }, { key: 'profile:a:treeDraft', value: '{}' }]);
  expect(await readInitialInterface('en', true)).toEqual(defaultInterface('en'));
  await settings.put({ key: 'profile:b:treeDraft', value: '{}' });
  expect(await readInitialInterface('en')).toEqual(defaultInterface('en'));
  expect(await readInitialInterface('en', true)).toEqual({ ...defaultInterface('en'), hasTreeDraft: true });
});

it('rejects invalid display values without replacing stored settings', async () => {
  await profiles.add({ id: 'a', name: 'A', createdAt: new Date().toISOString() });
  await settings.bulkPut(['locale', 'theme', 'desktopNavDisplay', 'mobileNavDisplay'].map(key => ({ key: `profile:a:${key}`, value: '<invalid>' })));
  const before = await settings.toArray();
  expect(await readInitialInterface('zh-Hant')).toEqual(defaultInterface('zh-Hant'));
  expect(await settings.toArray()).toEqual(before);
});

for (const palette of ['original', 'ruby', 'basic', '<invalid>']) it(`restores an explicit palette ${palette} independently of display mode`, async () => {
  await profiles.add({ id: 'a', name: 'A', createdAt: new Date().toISOString() });
  await settings.bulkPut([{ key: 'profile:a:palette', value: palette }, { key: 'profile:a:theme', value: 'dark' }]);
  expect(await readInitialInterface('en')).toMatchObject({ theme: 'dark', palette: palette === '<invalid>' ? 'basic' : palette });
});
