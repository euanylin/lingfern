import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { paletteId, paletteIds, paletteOrder } from '../src/shared/palettes';
import { syncSettingSchema } from '../src/shared/sync';

it('keeps exactly 33 validated choices in settings, early boot and styles', () => {
  expect(paletteIds).toHaveLength(33);
  expect(new Set(paletteIds).size).toBe(33);
  const script = readFileSync('public/appearance.js', 'utf8');
  const css = readFileSync('public/palettes.css', 'utf8');
  for (const palette of paletteIds) {
    expect(paletteId(palette)).toBe(palette);
    expect(syncSettingSchema.parse({ key: 'palette', value: palette }).value).toBe(palette);
    expect(script).toContain(`"${palette}"`);
    if (palette !== 'original') expect(css).toContain(`[data-palette=${palette}]`);
  }
  expect(syncSettingSchema.safeParse({ key: 'palette', value: 'unknown' }).success).toBe(false);
  expect(paletteId('unknown')).toBe('basic');
});

it.each([null, '{}', '{"palette":"unknown","mode":"invalid"}', '{broken', '{"palette":"original","mode":"dark"}'])('restores only valid first-paint preferences: %s', saved => {
  const dataset: Record<string, string> = {};
  runInNewContext(readFileSync('public/appearance.js', 'utf8'), { document: { documentElement: { dataset } }, localStorage: { getItem: () => saved }, window: { addEventListener: () => {} }, setTimeout: () => {} });
  expect(dataset.theme).toBe(saved?.includes('original') ? 'dark' : 'system');
  expect(dataset.palette).toBe(saved?.includes('original') ? 'original' : 'basic');
});

it('reveals public content early only after ruling out an existing local profile', async () => {
  for (const databases of [[], [{ name: 'lingfern' }], undefined]) {
    const dataset: Record<string, string> = {};
    const result = databases ? Promise.resolve(databases) : Promise.reject(new Error('unavailable'));
    runInNewContext(readFileSync('public/appearance.js', 'utf8'), {
      document: { documentElement: { dataset }, currentScript: { dataset: { prerendered: '' } } },
      localStorage: { getItem: () => null }, indexedDB: { databases: () => result },
      window: { addEventListener() {} }, setTimeout() {},
    });
    expect(dataset).toHaveProperty('appearancePending');
    await result.catch(() => {});
    expect('appearancePending' in dataset).toBe(databases?.length !== 0);
  }
});

it('preloads the introduction only on a fresh root visit with no local database', async () => {
  for (const [seen, databases, welcome] of [
    [false, [], true], [true, [], false], [false, [{ name: 'lingfern' }], false], [false, undefined, false],
  ] as const) {
    const links: string[] = [];
    const entryModules = JSON.stringify({ en: ['assets/en.js'], '/introduction': ['assets/Welcome.js'] });
    runInNewContext(readFileSync('public/appearance.js', 'utf8'), {
      document: {
        documentElement: { lang: 'en', dataset: {} }, currentScript: { dataset: { entryModules } },
        createElement: () => ({}), head: { appendChild: (link: { href: string }) => links.push(link.href) },
      },
      location: { pathname: '/', search: '' },
      localStorage: { getItem: (key: string) => seen && key === 'lingfern.onboarding.seen' ? '1' : null },
      indexedDB: { databases: databases && (() => Promise.resolve(databases)) },
      window: { addEventListener() {} }, setTimeout() {},
    });
    await Promise.resolve();
    expect(links).toEqual(welcome ? ['/assets/en.js', '/assets/Welcome.js'] : ['/assets/en.js']);
  }
});

it('preloads only the board and locale on private tree links, independently of the query', () => {
  const entryModules = JSON.stringify({ en: ['assets/en.js'], '/library/trees': ['assets/TreeDiagram.js'], '/writing': ['assets/Writing.js'] });
  for (const [pathname, search] of [['/library/trees','?q=private'],['/library/trees','?%5BS%20private%5D'],['/writing','?q=private']]) {
    const links: string[] = [];
    runInNewContext(readFileSync('public/appearance.js','utf8'), {
      document: {
        documentElement: { lang:'en', dataset:{} }, currentScript: {dataset:{entryModules}},
        createElement: () => ({}), head: { appendChild: (link: {href:string}) => links.push(link.href) },
      },
      location: {pathname, search}, localStorage: { getItem: () => null }, performance: { getEntriesByType: () => [] },
      window: { addEventListener() {} }, setTimeout() {},
    });
    expect(links).toEqual(pathname === '/library/trees' ? ['/assets/TreeDiagram.js','/assets/en.js'] : []);
  }
});

it('keeps Basic and Fern first and groups muted alternatives within their color families', () => {
  expect(paletteOrder.slice(0, 2)).toEqual(['basic', 'original']);
  expect([...paletteOrder].sort()).toEqual([...paletteIds].sort());
  for (const [before, middle, after] of [['terracotta', 'cocoa', 'amber'], ['amber', 'sand', 'honey'], ['sky', 'slate', 'ocean']]) {
    const order: readonly string[] = paletteOrder;
    expect(order.indexOf(middle)).toBe(order.indexOf(before) + 1);
    expect(order.indexOf(after)).toBe(order.indexOf(middle) + 1);
  }
});
