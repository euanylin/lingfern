import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const reading = JSON.parse(readFileSync('tests/fixtures/content/a1-reading.json', 'utf8'));
const grammarCount = JSON.parse(readFileSync('public/grammar/entries.json', 'utf8')).entries.length;

async function trackListResizes(page: Page) {
  const errors: string[] = [];
  await page.exposeFunction('reportListResize', (message: string) => { errors.push(message); });
  await page.addInitScript(() => {
    window.addEventListener('error', (event: ErrorEvent) => {
      if (event.message?.includes('ResizeObserver loop')) void Reflect.get(window,'reportListResize')(event.message);
    });
  });
  return errors;
}

test('reference pages skip saved lesson scans and resume them on the history route', async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('.practice-card').first()).toBeVisible();
  const id = await page.evaluate(async lesson => {
    const { createSession } = await import('/src/data/db.ts' as string);
    return (await createSession(lesson)).id as string;
  }, reading);
  await page.addInitScript(() => {
    const scans: string[] = [];
    Reflect.set(window, 'lessonScans', scans);
    for (const method of ['getAll', 'openCursor'] as const) {
      const original = IDBIndex.prototype[method];
      Reflect.set(IDBIndex.prototype, method, function(this: IDBIndex, ...args: unknown[]) {
        if (this.name === 'profileId' && ['sessions', 'attempts'].includes(this.objectStore.name)) scans.push(this.objectStore.name);
        return Reflect.apply(original, this, args);
      });
    }
  });
  await page.goto('/library/dictionary');
  await expect(page.locator('.dictionary textarea').first()).toBeEnabled();
  expect(await page.evaluate(() => Reflect.get(window, 'lessonScans'))).toEqual([]);
  await page.locator('nav:visible a[href="/today"]').first().click();
  await page.locator('.practice-section-heading a[href="/progress"]').click();
  await expect(page.locator('.history-entry-link')).toHaveAttribute('href', '/learn/' + id);
  expect(await page.evaluate(() => Reflect.get(window, 'lessonScans'))).toEqual(expect.arrayContaining(['sessions', 'attempts']));
});

for (const changed of [false, true]) test(`returning to Today ${changed ? 'waits for changed sessions' : 'can use an unchanged profile'} during a delayed read`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/src/data/progress.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const mergeBeforeReturn = mergeLearningRecords;
      mergeLearningRecords = async (...args) => {
        if (location.pathname === '/today' && window.holdToday) await new Promise(resolve => window.releaseToday = resolve);
        return mergeBeforeReturn(...args);
      };` });
  });
  await page.goto('/today');
  const card = page.locator('.practice-card').first();
  await expect(card).toBeVisible();
  await page.locator('.mobile-nav a[href="/settings"]').click();
  await expect(page.locator('.settings-language .setting-trigger')).toBeEnabled();
  const id = await page.evaluate(async ({ changed, lesson }) => {
    Reflect.set(window, 'holdToday', true);
    if (changed) return (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id;
  }, { changed, lesson: reading });
  await page.locator('.mobile-nav a[href="/today"]').click();
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseToday') === 'function');
  if (changed) await expect(card).toHaveCount(0);
  else await expect(card).toBeVisible();
  await page.evaluate(() => { Reflect.set(window, 'holdToday', false); Reflect.get(window, 'releaseToday')(); });
  await expect(card).toBeVisible();
  if (changed) {
    await page.locator('.practice-section-heading a[href="/progress"]').click();
    await expect(page.locator('.history-entry-link')).toHaveAttribute('href', '/learn/' + id);
  }
});

test('a delayed Today read leaves a newer keyboard focus choice intact', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/src/data/progress.ts*', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const merge = mergeLearningRecords;
      mergeLearningRecords = async (...args) => {
        if (location.pathname === '/today') await new Promise(resolve => window.releaseToday = resolve);
        return merge(...args);
      };` });
  });
  await page.goto('/library/dictionary');
  await expect(page.locator('.dictionary textarea').first()).toBeEnabled();
  await page.locator('.mobile-nav a[href="/today"]').press('Enter');
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseToday') === 'function');
  const next = page.locator('.mobile-nav a[href="/settings"]');
  await next.focus();
  await page.evaluate(() => Reflect.get(window, 'releaseToday')());
  await expect(page.locator('.practice-card').first()).toBeVisible();
  await expect(next).toBeFocused();
});

test('a phone opens practice details on demand and can leave during a slow download', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const chunk = '**/assets/TaskDetail-*.js';
  const requests: string[] = [];
  await page.route(chunk, async route => { requests.push(route.request().url()); await gate; await route.continue(); });
  try {
    await page.goto('http://127.0.0.1:8787/today');
    const start = page.locator('.reading-task .practice-card-action');
    await expect(start).toBeEnabled();
    expect(requests).toHaveLength(0);
    await start.tap();
    await expect.poll(() => requests.length).toBeGreaterThan(0);
    await page.locator('.mobile-nav a[href="/library"]').tap();
    await expect(page.locator('.library-page-heading')).toBeVisible();
    const finished = page.waitForResponse(chunk);
    release();
    await finished;
    await page.locator('.mobile-nav a[href="/today"]').tap();
    await expect(start).toBeEnabled();
    await expect(page.locator('.task-detail')).toHaveCount(0);
    await start.tap();
    await expect(page.locator('.task-detail')).toBeVisible({ timeout: 20000 });
    expect(new Set(requests).size).toBe(requests.length);
    expect(await page.pageErrors()).toEqual([]);
  } finally { release(); await page.unrouteAll({ behavior: 'wait' }); await context.close(); }
});

test('a pending tree assistant import can be dismissed and reopened on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let requested = false;
  await page.route('**/src/app/TreeAgent.tsx*', async route => {
    requested = true;
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/library/trees');
    const button = page.locator('[aria-controls="structure-assistant"]');
    await expect(button).toBeEnabled();
    expect(requested).toBe(false);
    await button.click();
    await expect.poll(() => requested).toBe(true);
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await expect(button).not.toHaveAttribute('aria-busy');
    release();
    await expect(page.locator('#structure-assistant')).toBeHidden();
    await button.click();
    await expect(page.locator('#structure-assistant .writing-chat')).toBeVisible();
  } finally { release(); }
});

test('each open Library scans a changed cache just once and the next change is visible in both tabs', async ({ page, context }) => {
  const tabs = [page, await context.newPage()];
  try {
    for (const tab of tabs) {
      await tab.goto('/library');
      await expect(tab.locator('.offline-search textarea')).toBeEnabled();
      await tab.evaluate(async () => {
        const { offlineGroups, offlineCacheName, offlineMarker } = await import('/src/data/offline.ts' as string) as typeof import('../../src/data/offline');
        const { notifyResourceChange } = await import('/src/data/resourceChanges.ts' as string);
        const group = offlineGroups.find(item => item.id === 'tree-parser')!;
        const path = new URL(group.files[0].path, location.origin).href;
        const keys = Cache.prototype.keys;
        let scans = 0;
        Cache.prototype.keys = async function(...args) {
          const requests = await keys.apply(this, args);
          if (requests.some(request => request.url === path)) scans++;
          return requests;
        };
        navigator.serviceWorker.getRegistration = async () => ({ active: {} }) as ServiceWorkerRegistration;
        Reflect.set(window, 'inventoryScans', () => scans);
        Reflect.set(window, 'changeCache', async (complete: boolean) => {
          const cache = await caches.open(offlineCacheName(group));
          for (const file of group.files) await cache.put(file.path, new Response('synthetic'));
          await cache.put(offlineMarker(group), new Response(complete ? group.version : 'incomplete'));
          notifyResourceChange();
        });
      });
    }
    for (const [index, sender] of tabs.entries()) {
      await sender.evaluate(complete => Reflect.get(window, 'changeCache')(complete), index === 0);
      for (const tab of tabs) {
        const toggle = tab.getByRole('group', { name: '句法树', exact: true }).getByRole('button');
        if (!index) await expect(toggle).toContainText('已装 1');
        else await expect(toggle).not.toContainText('已装 1');
        expect(await tab.evaluate(() => Reflect.get(window, 'inventoryScans')())).toBe(index + 1);
      }
    }
  } finally { await tabs[1].close(); }
});

test('an immediate select-all tap uses the current Library search while the list catches up', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/library');
  const search = page.locator('.offline-search textarea');
  await expect(search).toBeEnabled();
  await expect(page.locator('.offline-select-all')).toBeEnabled();
  await search.evaluate(field => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, '英英词典');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector<HTMLButtonElement>('.offline-select-all')!.click();
  });
  await expect(page.locator('.package-row')).toHaveCount(1);
  await expect(page.locator('.package-row input')).toBeChecked();
  await expect(page.locator('.offline-package-heading')).toContainText('已选 1 项');
  await search.fill('');
  await expect(page.locator('.offline-package-heading')).toContainText('已选 1 项');
});

test('resource topic rows mount on expansion and retain their selection through collapse and search', async ({ page }) => {
  await page.goto('/library');
  const group = page.locator('.offline-source-group').filter({ has: page.locator('.offline-source-group-toggle:not([aria-controls$=":general"])') }).first();
  const toggle = group.locator('.offline-source-group-toggle');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(group.locator('.package-row')).toHaveCount(0);
  await toggle.click();
  const checkbox = group.locator('.package-row input').first();
  const name = (await checkbox.getAttribute('aria-label'))!;
  await checkbox.check();
  await toggle.click();
  await expect(group.locator('.package-row')).toHaveCount(0);
  await expect(page.locator('.offline-package-heading')).toContainText('已选 1 项');
  await toggle.click();
  await expect(group.getByRole('checkbox', { name, exact: true })).toBeChecked();
  await page.getByRole('textbox', { name: '搜索内容' }).fill(name);
  await expect(page.getByRole('checkbox', { name, exact: true })).toBeChecked();
});

test('dictionary suggestions reuse community terms while typing and refresh after a local package change', async ({ page }) => {
  await page.goto('/library/dictionary');
  await expect(page.getByRole('textbox')).toBeVisible();
  await expect(page.getByRole('textbox')).toBeEnabled();
  await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path), where = data.communityPacks.where.bind(data.communityPacks);
    Reflect.set(window, 'dictionaryReads', 0);
    data.communityPacks.where = (index: unknown) => { Reflect.set(window, 'dictionaryReads', Reflect.get(window, 'dictionaryReads') + 1); return where(index); };
  });
  for (const term of ['apple', 'book', 'record']) {
    await page.getByRole('textbox').fill(term);
    await expect(page.getByRole('option', { name: term, exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => Reflect.get(window, 'dictionaryReads'))).toBe(1);
  await page.evaluate(async () => {
    const path = '/src/data/db.ts', data = await import(path), profileId = (await data.settings.get('activeProfile'))?.value ?? 'local-guest';
    await data.communityPacks.put({ profileId, hash: 'a'.repeat(64), id: 'synthetic-term-refresh', lessons: [], sources: [], dictionary: [{ term: 'fernlookupword', sourceId: 'synthetic', definition: 'Synthetic browser test only.', example: 'A synthetic term.' }], state: 'ready', installedAt: new Date().toISOString() });
  });
  await page.getByRole('textbox').fill('fernlookup');
  await expect(page.getByRole('option', { name: 'fernlookupword', exact: true })).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, 'dictionaryReads'))).toBeGreaterThan(1);
});

test('collapsed session history omits answer DOM and reopens every saved response unchanged', async ({ page }) => {
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await page.evaluate(async lesson => {
    const path = '/src/data/db.ts', data = await import(path);
    for (let i = 0; i < 2; i++) {
      const session = await data.createSession(lesson);
      await data.claimSession(session.id, 'history-performance-test');
      const questions = session.lesson.materials.flatMap((material: { questions: { answer: number }[] }) => material.questions);
      for (const [index, question] of questions.entries()) {
        await data.submit(session.id, 'history-performance-test', question.answer);
        if (index + 1 < questions.length) await data.advance(session.id, 'history-performance-test');
      }
    }
  }, reading);
  await page.goto('/progress');
  await expect(page.locator('.history')).toHaveCount(2);
  await expect(page.locator('.history-entry-records section')).toHaveCount(0);
  const entry = page.locator('.history').first();
  await expect(entry.locator('.history-records-toggle')).toHaveAccessibleName('已保存作答: 4');
  await entry.locator('.history-records-toggle').click();
  await expect(entry.locator('.history-entry-records section')).toHaveCount(4);
  await expect(entry).toContainText(reading.materials[0].questions[0].prompt);
  await entry.locator('.history-records-toggle').click();
  await expect(entry.locator('.history-entry-records section')).toHaveCount(0);
  await entry.locator('.history-records-toggle').click();
  await expect(entry.locator('.history-entry-records section')).toHaveCount(4);
  expect(await page.evaluate(async () => { const path = '/src/data/db.ts'; return (await import(path)).attempts.count(); })).toBe(8);
});

test.describe('mobile lists and tree startup', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });

  test('a long bookmark list keeps its height, disclosure state and star targets across groups', async ({ page }) => {
    const resizeErrors = await trackListResizes(page);
    await page.goto('/today');
    await expect(page.locator('.practice-card').first()).toBeVisible();
    await page.evaluate(async () => {
      const data = await import('/src/data/db.ts' as string);
      await data.memories.bulkAdd(Array.from({length:121},(_,i) => ({
        profileId:'local-guest',memoryId:'word-'+i,term:'Term '+i,
        definition:'A definition with multiple lines. '.repeat(1+i%4),
        savedAt:new Date(Date.UTC(2025,0,1,0,i)).toISOString(),
      })));
    });
    await page.goto('/library/saved');
    const rows = page.locator('.saved-word');
    await expect(rows).toHaveCount(121);
    await expect(page.locator('.saved-words-group').last()).toHaveCSS('content-visibility','auto');
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const original = await height();
    const first = rows.first().locator('details');
    const last = rows.last().locator('.sense-star');
    await rows.first().locator('h2').tap();
    await last.focus();
    await expect(last).toBeInViewport();
    await expect(first).not.toHaveAttribute('open');
    await expect.poll(height).toBeLessThan(original);
    await expect(rows.last().locator('h2')).toHaveText('Term 0');
    // The first block commits its collapsed height on the next frame.
    await expect(page.locator('.saved-words-group[data-measured]')).toHaveCount(7);
    await page.evaluate(() => {
      const groups = document.querySelector('.saved-words-list')!;
      const changes = new MutationObserver(() => groups.setAttribute('data-remeasured',''));
      changes.observe(groups, { subtree:true, attributeFilter:['data-measured'] });
    });
    await last.tap();
    await expect(last).toHaveAttribute('aria-pressed','false');
    await expect(last).toHaveAttribute('aria-disabled','false');
    await expect(page.locator('.saved-words-list')).not.toHaveAttribute('data-remeasured');
    await expect(first).not.toHaveAttribute('open');
    await page.setViewportSize({width:844,height:390});
    await last.tap();
    await expect(last).toHaveAttribute('aria-pressed','true');
    await page.setViewportSize({width:390,height:844});
    await rows.first().locator('h2').tap();
    await expect(first).toHaveAttribute('open');
    await expect(first).not.toHaveAttribute('data-expanded');
    await expect.poll(height).toBe(original);
    await expect(rows).toHaveCount(121);
    expect(resizeErrors).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
  });

  test('a long history preserves every position, keyboard target and expanded record across scrolling and rotation', async ({ page }) => {
    const resizeErrors = await trackListResizes(page);
    await page.goto('/today');
    await expect(page.locator('.practice-card').first()).toBeVisible();
    await page.evaluate(async lesson => {
      const data = await import('/src/data/db.ts' as string);
      const original = await data.createSession(lesson);
      await data.sessions.bulkAdd(Array.from({length:160},(_,i) => {
        const startedAt = new Date(Date.UTC(2025,0,1,0,i)).toISOString();
        return {...original,id:'history-list-'+i,startedAt,completedAt:startedAt,status:'completed'};
      }));
    }, reading);
    await page.goto('/progress');
    const rows = page.locator('.history-grid>.history');
    await expect(rows).toHaveCount(161);
    await expect(page.locator('.history-entry-records')).toHaveCount(0);
    const bottom = rows.last().locator('.history-records-toggle');
    const middle = rows.nth(79).locator('.history-records-toggle');
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const original = await height();
    const visibility = () => bottom.evaluate(button => getComputedStyle(button.closest('.history-grid')!).contentVisibility);
    await expect.poll(visibility).toBe('auto');
    await bottom.focus();
    await expect(bottom).toBeFocused();
    await expect(bottom).toBeInViewport();
    // Changing containment on blur can retarget a WebKit tap to the wrapper.
    await expect.poll(visibility).toBe('visible');
    await bottom.blur();
    expect(await visibility()).toBe('visible');
    await bottom.focus();
    await expect(rows.last().locator('a')).toHaveAttribute('href','/learn/history-list-0');
    await bottom.press('Enter');
    await expect(rows.last().locator('.history-entry-records')).toBeVisible();
    await middle.scrollIntoViewIfNeeded();
    await middle.tap();
    await expect(page.locator('.history-entry-records')).toHaveCount(2);
    await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
    await expect(rows.first()).toBeInViewport();
    await page.setViewportSize({width:844,height:390});
    await expect(page.locator('.history-entry-records')).toHaveCount(2);
    await page.setViewportSize({width:390,height:844});
    await middle.tap();
    await bottom.tap();
    await expect(page.locator('.history-entry-records')).toHaveCount(0);
    await expect.poll(height).toBe(original);
    await expect(bottom).toBeInViewport();
    await expect(rows).toHaveCount(161);
    // Removing the first record moves the last one to another rendering block.
    await bottom.tap();
    await expect(bottom).toHaveAttribute('aria-expanded','true');
    await rows.first().locator('.history-delete').tap();
    await page.locator('dialog .offline-remove-confirm').tap();
    await expect(rows).toHaveCount(160);
    await expect(rows.last().locator('.history-entry-link')).toHaveAttribute('href','/learn/history-list-0');
    await expect(bottom).toHaveAttribute('aria-expanded','true');
    await expect(rows.last().locator('.history-entry-records')).toHaveCount(1);
    expect(resizeErrors).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
  });

  for (const live of [false,true]) test(`typing during a written tree lookup ${live ? 'resumes the next live preview' : 'keeps the submitted board and the new input'}`, async ({ page }) => {
    await page.addInitScript(() => {
      window.Worker = class extends Worker {
        override postMessage(message: unknown, options?: Transferable[] | StructuredSerializeOptions) {
          const post = () => Reflect.apply(super.postMessage, this, [message, options]);
          if ((message as { kind?: string })?.kind !== 'english' || Reflect.has(window,'releaseWords')) return post();
          Reflect.set(window,'releaseWords',post);
        }
      };
    });
    await page.goto('/library/trees');
    const field = page.locator('#tree-source');
    await expect(field).toBeEnabled();
    await field.fill('[Sentence [NP Orchids] [VP bloom]]');
    if (live) {
      await page.locator('.tree-style-trigger').click();
      await page.locator('.tree-style [data-option=live] input').check();
    }
    await field.press('Enter');
    await page.waitForFunction(() => typeof Reflect.get(window,'releaseWords') === 'function');
    const draft = live ? '[S [NP Birds] [VP fly]]' : 'Next draft';
    await field.fill(draft);
    // Hold the previous lookup beyond the live preview debounce.
    if (live) await page.evaluate(() => new Promise(resolve => setTimeout(resolve,450)));
    await page.evaluate(() => Reflect.get(window,'releaseWords')());
    await expect(page.getByRole('treeitem',{name:live ? 'Birds' : 'Orchids', exact:true})).toBeVisible();
    await expect(field).toHaveValue(draft);
    await expect(page.locator('.tree-board')).not.toHaveAttribute('aria-busy','true');
  });

  test('the built tree board is editable before any parser or language data is loaded', async ({ page }) => {
    const requests:string[] = [];
    page.context().on('request', request => requests.push(new URL(request.url()).pathname));
    await page.goto('http://127.0.0.1:8787/library/trees', {waitUntil:'domcontentloaded'});
    const field = page.locator('#tree-source');
    await expect(field).toBeEnabled();
    await expect(page.locator('.tree-board [data-tree-node]')).toHaveCount(29);
    await page.locator('#tree-label').fill('Root');
    await expect(page.getByRole('treeitem',{name:'Root',exact:true})).toBeVisible();
    const heavy = /\/assets\/(?:treeAnalysis\.worker|tree-forms|tree-lexicon|tree-language-\d|analysisTools)-/;
    expect(requests.filter(url=>heavy.test(url))).toEqual([]);
    await field.fill('Birds fly.');
    await expect.poll(() => requests.some(url=>url.includes('/tree-lexicon-'))).toBe(true);
    expect(requests.filter(url=>url.includes('/treeParser-'))).toEqual([]);
    await field.press('Enter');
    await expect(page.locator('.tree-board')).toContainText('Birds');
    await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser','rules');
    expect(requests.filter(url=>url.includes('/treeParser-'))).toHaveLength(1);
    expect(requests.filter(url=>url.includes('/tree-lexicon-'))).toHaveLength(1);
    expect(requests.filter(url=>/\/(?:tree-language-\d|analysisTools)-/.test(url))).toEqual([]);
    expect(requests.filter(url=>/\/dictionary\/oewn-2025\/(?:pos-|forms\.)/.test(url))).toEqual([]);
    await page.waitForFunction(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('lingfern');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        const request = db.transaction('settings').objectStore('settings').get('profile:local-guest:treeDraft');
        return await new Promise<boolean>((resolve, reject) => {
          request.onsuccess = () => resolve(JSON.parse(request.result?.value ?? '{}').diagram?.analysis?.original === 'Birds fly.');
          request.onerror = () => reject(request.error);
        });
      } finally { db.close(); }
    });
    requests.length = 0;
    await page.reload();
    await expect(field).toBeEnabled();
    await expect(field).toHaveValue('Birds fly.');
    await expect(page.locator('.tree-board')).toContainText('Birds');
    expect(requests.filter(url=>heavy.test(url))).toEqual([]);
    requests.length = 0;
    await page.goto('http://127.0.0.1:8787/library/trees?' + encodeURIComponent('[S [NP Flowers] [VP bloom]]'));
    await expect(field).toBeEnabled();
    await expect(page.locator('.tree-board')).toContainText('Flowers');
    expect(requests.filter(url=>/\/(?:tree-parse|tree-forms|analysisTools)-/.test(url))).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
  });
});

test('grammar searches full explanations without mounting closed detail bodies', async ({ page }) => {
  await page.goto('/library/grammar');
  await expect(page.locator('.grammar-results summary')).toHaveCount(grammarCount);
  await expect(page.locator('.grammar-detail')).toHaveCount(0);
  await page.getByRole('textbox').fill('I have lived here since 2020.');
  const entry = page.locator('.grammar-results details').filter({ hasText: 'since / for' });
  await expect(entry).toHaveCount(1);
  await entry.locator('summary').click();
  await expect(entry.locator('.grammar-detail')).toBeVisible();
  await expect(entry).toContainText('I have lived here since 2020.');
  await entry.locator('summary').click();
  await expect(page.locator('.grammar-detail')).toHaveCount(0);
});

for (const width of [390, 1440]) test(`slow settings cards keep backup under the original pointer at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const signedOut = width === 1440;
  await page.route('**/api/session', route => route.fulfill(signedOut
    ? { json: { account: null, syncAvailable: false } }
    : { status: 503, json: { error: 'AUTH_NOT_CONFIGURED' } }));
  const held = new Set<string>();
  const gate = Promise.withResolvers<void>();
  await page.route(/\/src\/app\/(?:api\/ApiSettingsSummary|GithubIdentity)\.tsx/, async route => {
    held.add(new URL(route.request().url()).pathname);
    await gate.promise;
    await route.continue();
  });
  try {
    await page.goto('/settings', { waitUntil: 'domcontentloaded' });
    const backup = page.locator('.backup-download');
    await expect(backup).toBeEnabled();
    await expect.poll(() => held.size).toBe(2);
    if (signedOut) await expect(page.locator('[data-connect-pending]')).toBeVisible();
    await expect(page.locator('.settings-assistant-link')).toBeVisible();
    await backup.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const first = (await backup.boundingBox())!;
    const x = first.x + first.width / 2, y = first.y + first.height / 2;
    await page.mouse.move(x, y);
    await expect(backup).toBeInViewport();
    gate.resolve();
    await expect(page.locator('.github-status-line')).toHaveAttribute('data-status', signedOut ? 'signed-out' : 'unavailable');
    await expect(page.locator('#mcp .sharing-endpoint')).toBeVisible();
    expect(Math.abs((await backup.boundingBox())!.y - first.y)).toBeLessThan(2);
    await page.mouse.click(x, y);
    await expect(page.locator('.backup-export-dialog')).toBeVisible();
    expect(await page.pageErrors()).toEqual([]);
  } finally {
    gate.resolve();
    await page.unrouteAll({ behavior: 'wait' });
  }
});
