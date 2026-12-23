import { devices, expect, test, type Page } from '@playwright/test';
import { localeSchema } from '../../src/shared/locale';

const origin = 'http://127.0.0.1:8787';
const trees = origin + '/library/trees';
const ajWorker = '/tree-parser/aj-bert-v1.js';
const fallback = '/tree-parser/constituency-v1.js';

async function openResources(page: Page) {
  await page.locator('.tree-resources-trigger').click();
  const dialog = page.locator('.tree-resources-dialog');
  await expect(dialog.locator('.tree-resources-list')).toBeVisible();
  return dialog;
}

async function closeResources(page: Page) {
  await page.locator('.tree-resources-dialog .tree-shortcuts-heading button').click();
  await expect(page.locator('.tree-resources-dialog')).toBeHidden();
}

async function choose(page: Page, mode: 'aj' | 'standard' | 'light') {
  const engine = page.locator('.tree-engine-choice');
  await engine.locator('.setting-trigger').click();
  await engine.locator('[role=option][data-value=' + mode + ']').press('Enter');
  await expect(engine.locator('.setting-trigger')).toHaveAttribute('data-value', mode);
}

test('automatic selection follows verified packs and recovers offline without input leaving the device', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(210000);
  const csp = (await request.get(origin + ajWorker)).headers()['content-security-policy'];
  expect(csp).toContain("connect-src 'none'");
  expect(csp).toContain("'wasm-unsafe-eval'");
  const downloads: string[] = [];
  page.on('request', r => {
    if (/\/resources\/tree-aj-bert-v1\/.*\.(?:wasm|bin|json)|\/tree-aj-bert-v1\/vocab\.txt/u.test(r.url()))
      downloads.push(r.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          Reflect.set(window, 'copiedTree', text);
        },
      },
    });
    const Native = window.Worker;
    const responses: Record<string, string[]> = {};
    Reflect.set(window, 'parserResponses', responses);
    window.Worker = class extends Native {
      constructor(url: URL | string, options?: WorkerOptions) {
        super(url, options);
        const path = new URL(url, location.href).pathname;
        if (path.startsWith('/tree-parser/'))
          this.addEventListener('message', ({ data }) => {
            (responses[path] ??= []).push(typeof data === 'string' ? data : (data?.problem ?? 'invalid'));
          });
      }
    };
  });
  await page.goto(trees);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  let dialog = await openResources(page);
  const aj = dialog.getByRole('checkbox', { name: /AJ-BERT/u });
  const pos = dialog.getByRole('checkbox', { name: /（UDPipe）/u });
  const stanza = dialog.getByRole('checkbox', { name: /成分句法解析器（Stanza/u });
  await expect(stanza).not.toBeChecked();
  await expect(dialog.getByRole('switch')).toBeChecked();
  await expect(dialog.locator('.tree-engine-choice .setting-trigger')).toHaveAttribute('data-value', 'rules');
  await expect(aj).not.toBeChecked();
  expect(downloads).toEqual([]);
  await aj.check();
  await expect(stanza).not.toBeChecked();
  await expect(pos).toBeChecked();
  await expect(pos).toBeDisabled();
  await expect(dialog.locator('.tree-engine-choice')).toContainText('317 MiB');
  await dialog.getByRole('checkbox', { name: /Charniak/u }).check();
  await expect(dialog.locator('.tree-engine-choice')).toContainText('331 MiB');
  const submit = dialog.locator('.tree-resources-actions .primary');
  const failed = '**/resources/tree-aj-bert-v1/weights-02.bin?offline-install=*';
  await page.route(failed, route => route.fulfill({ status: 200, body: 'invalid offline fragment' }));
  await submit.click();
  await expect(dialog.getByRole('alert')).toBeVisible({ timeout: 80000 });
  await expect(dialog.locator('.package-row[data-installed]')).toHaveCount(2);
  await expect(dialog.locator('.tree-engine-choice .setting-trigger')).toHaveAttribute('data-value', 'light');
  await expect(aj).toBeEnabled();
  const marked = () =>
    page.evaluate(async () => (await caches.keys()).filter(x => x.startsWith('lingfern-public-tree-aj-bert-')));
  expect(await marked()).toEqual([]);
  await page.unroute(failed);
  await page.evaluate(() => {
    const put = Cache.prototype.put;
    Cache.prototype.put = function (key, body) {
      if (String(key).endsWith('tree-aj-bert-v1/weights-01.bin')) {
        Cache.prototype.put = put;
        return Promise.reject(new DOMException('Synthetic quota', 'QuotaExceededError'));
      }
      return put.call(this, key, body);
    };
  });
  await submit.click();
  await expect(dialog.getByRole('alert')).toContainText('本机空间不足');
  await expect(dialog.locator('.package-row[data-installed]')).toHaveCount(2);
  expect(await marked()).toEqual([]);
  const started = Promise.withResolvers<void>(),
    release = Promise.withResolvers<void>();
  await page.route(failed, async route => {
    started.resolve();
    await release.promise;
    await route.abort().catch(() => {});
  });
  await submit.click();
  await started.promise;
  await dialog.locator('.offline-download-progress button').click();
  release.resolve();
  await expect(submit).toBeEnabled();
  expect(await marked()).toEqual([]);
  await page.unroute(failed);
  await submit.click();
  await expect(dialog.locator('.package-row[data-installed]')).toHaveCount(3, { timeout: 80000 });
  await expect(dialog.locator('.tree-engine-choice .setting-trigger')).toHaveAttribute('data-value', 'aj');
  await expect(dialog.getByRole('switch')).toBeChecked();
  expect((await marked()).length).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('lingfern:tree-engine:local-guest'))).toBeNull();
  await closeResources(page);
  await context.setOffline(true);
  await page.reload();
  const source = page.locator('#tree-source');
  const submitText = async (text: string) => {
    await source.fill(text);
    await source.press('Enter');
  };
  const result = (id: string) =>
    page.evaluate(key => (Reflect.get(window, 'parserResponses')[key] ?? []) as string[], id);
  const before = downloads.length;
  await submitText('The teacher saw a cat.');
  await expect.poll(() => result(ajWorker), { timeout: 18000 }).toEqual([expect.stringContaining('(S1 ')]);
  await expect(page.locator('.tree-node').filter({ hasText: /^teacher$/u })).toHaveCount(1);
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser', 'tree-aj-bert');
  await expect.poll(() => result(fallback)).toEqual([]);
  expect(downloads).toHaveLength(before);
  // Same-size corruption leaves every key intact. The inference-time hash,
  // rather than a missing marker, has to detect it.
  const [cacheName] = await marked();
  await page.evaluate(async name => {
    const cache = await caches.open(name);
    const path = '/resources/tree-aj-bert-v1/weights-01.bin';
    const prior = (await cache.match(path))!;
    const bytes = new Uint8Array(await prior.arrayBuffer());
    bytes[200] ^= 1;
    await cache.put(path, new Response(bytes, { headers: prior.headers }));
  }, cacheName);
  await page.reload();
  await submitText('My brother opened the door.');
  await expect.poll(() => result(ajWorker), { timeout: 18000 }).toEqual(['repair']);
  await expect.poll(() => result(fallback), { timeout: 18000 }).toEqual([expect.stringContaining('(S1 ')]);
  await expect(page.locator('.tree-engine-alert')).toBeVisible();
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser', 'tree-constituency');
  expect(downloads).toHaveLength(before);
  await context.setOffline(false);
  dialog = await openResources(page);
  await expect(dialog.locator('.tree-engine-current bdi')).toHaveText('AJ-BERT → Charniak');
  await dialog.locator('.tree-engine-repair summary').click();
  await dialog.locator('.tree-engine-repair button').filter({ hasText: 'AJ-BERT' }).click();
  await expect(dialog.locator('.offline-download-progress')).toBeVisible();
  await expect(dialog.locator('.offline-download-progress')).toBeHidden({ timeout: 80000 });
  await expect(dialog.locator('.error')).toHaveCount(0);
  await closeResources(page);
  await context.setOffline(true);
  await submitText('The birds have left.');
  await expect.poll(() => result(ajWorker), { timeout: 18000 }).toEqual(['repair', expect.stringContaining('(S1 ')]);
  await openResources(page);
  await choose(page, 'light');
  await closeResources(page);
  await expect(source).toHaveValue('The birds have left.');
  await submitText('The young artist painted a wall.');
  await expect.poll(async () => (await result(fallback)).length, { timeout: 18000 }).toBe(2);
  expect((await result(ajWorker)).length).toBe(2);
  expect(await marked()).toEqual([cacheName]);
  await expect(page.locator('.tree-node').filter({ hasText: /^artist$/u })).toHaveCount(1);
  await page.getByRole('treeitem', { name: 'artist', exact: true }).click();
  await page.locator('#tree-label').fill('Painter');
  const copy = page.getByRole('button', { name: '复制文本', exact: true });
  await copy.click();
  const manual = await page.evaluate(() => Reflect.get(window, 'copiedTree') as string);
  expect(manual).toContain('Painter');
  // The installed assets are shared. A change through the Library in a
  // second tab must not redraw or overwrite a manually edited tree.
  const library = await context.newPage();
  await library.goto(origin + '/library');
  const group = library.getByRole('group', { name: '句法树', exact: true });
  await group.locator('.offline-source-group-toggle').click();
  await choose(library, 'standard');
  await openResources(page);
  await expect(page.locator('.tree-engine-choice .setting-trigger')).toHaveAttribute('data-value', 'standard');
  await closeResources(page);
  await copy.click();
  expect(await page.evaluate(() => Reflect.get(window, 'copiedTree'))).toBe(manual);
  await page.reload();
  await expect(page.locator('.tree-node').filter({ hasText: /^Painter$/u })).toHaveCount(1);
  await expect(page.locator('.tree-resources-trigger')).toContainText('Stanza');
  await submitText('The green leaves have fallen.');
  await expect.poll(async () => (await result(fallback)).length, { timeout: 18000 }).toBe(1);
  expect(await result(ajWorker)).toEqual([]);
  expect(await marked()).toEqual([cacheName]);
  await group.getByRole('switch').check();
  await expect(page.locator('.tree-resources-trigger')).toContainText('AJ-BERT');
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser', 'tree-constituency');
  await submitText('The teacher opened a window.');
  await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser', 'tree-aj-bert', { timeout: 18000 });
});

test('concurrent tree downloads reuse one verified model and a waiting tab can cancel', async ({ page, context }) => {
  test.setTimeout(140000);
  await page.goto(trees);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  const second = await context.newPage();
  await second.goto(trees);
  const dialogs = await Promise.all([openResources(page), openResources(second)]);
  for (const dialog of dialogs) await dialog.getByRole('checkbox', { name: /AJ-BERT/u }).check();
  const submit = (index: number) => dialogs[index].locator('.tree-resources-actions .primary').click();
  // Hold a real shard in flight so both cancellation and the second attempt
  // hit the queue before the first tab can commit its pack.
  const shards: string[] = [];
  for (const tab of [page, second])
    tab.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (/\/tree-aj-bert-v1\/weights-\d+\.bin$/u.test(path)) shards.push(path);
    });
  const gate = Promise.withResolvers<void>();
  let entered = false;
  await page.route('**/tree-aj-bert-v1/weights-01.bin?offline-install=*', async route => {
    entered = true;
    await gate.promise;
    await route.continue();
  });
  const queued = () =>
    second.evaluate(async () =>
      (await navigator.locks.query()).pending?.some(lock => lock.name?.startsWith('lingfern-public-tree-aj-bert-'))
    );
  try {
    await submit(0);
    await expect.poll(() => entered, { timeout: 40000 }).toBe(true);
    await submit(1);
    await expect.poll(queued).toBe(true);
    await dialogs[1].locator('.offline-download-progress button').click();
    await expect.poll(queued).toBe(false);
    await expect(dialogs[1].locator('.offline-download-progress')).toBeHidden();
    await expect(dialogs[0].locator('.offline-download-progress')).toBeVisible();
    await submit(1);
    await expect.poll(queued).toBe(true);
  } finally {
    gate.resolve();
  }
  for (const dialog of dialogs) {
    await expect(dialog.locator('.offline-download-progress')).toBeHidden({ timeout: 80000 });
    await expect(dialog.locator('.package-row[data-installed]')).toHaveCount(2);
    await expect(dialog.locator('.tree-engine-choice .setting-trigger')).toHaveAttribute('data-value', 'aj');
    await expect(dialog.getByRole('switch')).toBeChecked();
    await expect(dialog.getByRole('alert')).toHaveCount(0);
  }
  expect(shards).toHaveLength(9);
  expect(new Set(shards).size).toBe(9);
});

for (const device of ['Pixel 7', 'iPhone 13']) test.describe(device, () => {
  const { viewport, userAgent } = devices[device];
  test.use({ viewport, userAgent, hasTouch: true, isMobile: true });

  test('installs AJ and UDPipe by touch and parses after an offline reload', async ({ page, context }) => {
    test.setTimeout(120000);
    const library = device === 'Pixel 7';
    const shards: string[] = [];
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (/\/tree-aj-bert-v1\/weights-\d+\.bin$/u.test(path)) shards.push(path);
    });
    await page.goto(trees);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    const panel = library ? page.getByRole('group', { name: '句法树', exact: true }) : await openResources(page);
    if (library) {
      await page.goto(origin + '/library');
      await panel.locator('.offline-source-group-toggle').tap();
    }
    const aj = panel.getByRole('checkbox', { name: /AJ-BERT/u });
    await expect(aj).not.toBeChecked();
    if (library) await aj.tap();
    else {
      await panel.locator('.tree-engine-choice .setting-trigger').tap();
      await panel.locator('[role=option][data-value=aj]').tap();
    }
    await expect(aj).toBeChecked();
    const pos = panel.getByRole('checkbox', { name: /（UDPipe）/u });
    await expect(pos).toBeChecked();
    await expect(pos).toBeDisabled();
    await expect(panel.locator('.tree-engine-choice')).toContainText('317 MiB');
    const actions = page.locator(library ? '.offline-selection-actions' : '.tree-resources-actions');
    await expect(actions).toContainText('158.3 MiB');
    expect(shards).toEqual([]);
    await actions.locator('.primary').tap();
    await expect(panel.locator('.tree-engine-choice .setting-trigger')).toContainText('已安装', { timeout: 80000 });
    await expect(panel.getByRole('switch')).toBeChecked({ checked: library });
    expect(new Set(shards).size).toBe(9);
    if (library) await page.goto(trees);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.tree-resources-trigger')).toContainText('AJ-BERT');
    const source = page.locator('#tree-source');
    await source.fill('The teacher saw a cat.');
    await source.press('Enter');
    await expect(page.locator('.tree-parser-result')).toHaveAttribute('data-parser', 'tree-aj-bert', { timeout: 18000 });
    expect(shards).toHaveLength(9);
  });
});

test('without SIMD bulk selection skips AJ and a stale preference can be disabled', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(() => {
    Object.defineProperty(WebAssembly, 'validate', { value: () => false });
  });
  await page.goto(origin + '/library');
  const group = page.getByRole('group', { name: '句法树', exact: true });
  await group.locator('.offline-group-check input').check();
  await expect(group.locator('.package-row input:checked')).toHaveCount(5);
  await expect(group.getByRole('checkbox', { name: /AJ-BERT/u })).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem('lingfern:tree-engine:local-guest', 'aj'));
  await page.goto(trees);
  const dialog = await openResources(page);
  await expect(dialog.locator('.tree-engine-choice [role=status]')).toContainText('此设备暂不支持');
  await expect(dialog.getByRole('checkbox', { name: /AJ-BERT/u })).toHaveCount(0);
  await expect(dialog.getByRole('checkbox', { name: /Charniak/u })).toBeChecked();
  await dialog.locator('.tree-engine-choice .setting-trigger').click();
  await dialog.locator('.tree-engine-choice [role=option][data-value=standard]').press('Enter');
  await expect(dialog.locator('.tree-engine-choice .setting-trigger')).toHaveAttribute('data-value', 'standard');
  await dialog.locator('.tree-engine-choice .setting-trigger').click();
  await expect(dialog.locator('.tree-engine-choice [role=option][data-value=aj]')).toHaveCount(0);
  await expect(dialog.locator('.tree-engine-choice [role=option][data-value=rules]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('checkbox', { name: /成分句法解析器（Stanza/u })).toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem('lingfern:tree-engine:local-guest'))).toBe('standard');
});

test('engine names and keyboard selection fit both panels in every language at 320px', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(trees);
  // A saved preference also exposes the selector while a pack is unavailable.
  await page.evaluate(() => localStorage.setItem('lingfern:tree-engine:local-guest', 'aj'));
  for (const locale of localeSchema.options) {
    await page.goto(origin + '/settings');
    const lang = page.locator('.settings-language .setting-trigger');
    if ((await lang.getAttribute('data-value')) !== locale) {
      await lang.click();
      await page
        .locator('[role=option][data-value="' + locale + '"]')
        .first()
        .click();
      await expect(lang).toHaveAttribute('data-value', locale);
    }
    for (const path of [trees, origin + '/library']) {
      await page.goto(path);
      if (path === trees) await openResources(page);
      else await page.locator('.offline-source-group-toggle[aria-controls$=":trees"]').click();
      const engine = page.locator('.tree-engine-choice');
      const trigger = engine.locator('.setting-trigger');
      await expect(trigger).toHaveAttribute('data-value', 'aj');
      await expect(trigger).toHaveAccessibleName(/AJ-BERT/u);
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      const overflow = await engine
        .locator('.setting, .setting-trigger > span:first-child, .tree-engine-auto, .tree-engine-heading, .tree-engine-note, .tree-package, .package-title, .tree-package-info')
        .evaluateAll(nodes => nodes.filter(node => node.scrollWidth > node.clientWidth + 2).length);
      expect(overflow, locale + ' ' + path).toBe(0);
      await trigger.press('Enter');
      const current = engine.locator('[role=option][data-value=aj]');
      await expect(current).toBeVisible();
      const order = await engine.locator('[role=option]').evaluateAll(rows => rows.map(row => row.getAttribute('data-value')));
      expect(order, locale + ' ' + path).toEqual(['aj', 'standard', 'light', 'rules']);
      await current.press('Escape');
      await expect(trigger).toBeFocused();
      if (path === trees) await closeResources(page);
    }
  }
});

test('the library shows the true AJ dependency and never auto-enables a bulk selection', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.storage, 'estimate', {
      value: async () => ({ quota: 230 * 1024 * 1024, usage: 0 }),
    });
  });
  await page.goto(origin + '/library');
  const group = page.getByRole('group', { name: '句法树', exact: true });
  await group.locator('.offline-source-group-toggle').click();
  const aj = group.getByRole('checkbox', { name: /AJ-BERT/u });
  const pos = group.getByRole('checkbox', { name: /（UDPipe）/u });
  await expect(aj).not.toBeChecked();
  await aj.check();
  await expect(pos).toBeChecked();
  await expect(pos).toBeDisabled();
  await expect(group.locator('.tree-packages .tree-engine-heading')).toContainText('已选 2 项');
  await expect(page.locator('.offline-selection-actions')).toContainText('已选 2 项');
  await expect(page.locator('.offline-selection-actions')).toContainText('158.3 MiB');
  await expect(group.locator('.tree-engine-choice')).toContainText('317 MiB');
  await expect(group.locator('.tree-engine-choice')).toContainText('本机空间不足');
  const search = page.locator('.offline-search textarea');
  await search.fill('成分树');
  await expect(group.locator('.package-title bdi')).toHaveText(['AJ-BERT', 'Stanza', 'Charniak']);
  await expect(group.locator('.tree-packages')).toContainText('UDPipe 自动勾选');
  await expect(page.locator('.offline-selection-actions')).toContainText('158.3 MiB');
  await search.clear();
  await aj.uncheck();
  await expect(pos).not.toBeChecked();
  await group.locator('.offline-group-check input').check();
  await expect(aj).toBeChecked();
  expect(
    await page.evaluate(() => Object.keys(localStorage).some(key => key.startsWith('lingfern:tree-engine:')))
  ).toBe(false);
});

test('a Library install resolves an open editor warning without rewriting its previous result', async ({ page, context }) => {
  test.setTimeout(120000);
  await page.goto(trees);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  const panel = await openResources(page);
  await choose(page, 'aj');
  await closeResources(page);
  const source = page.locator('#tree-source');
  const result = page.locator('.tree-parser-result');
  await source.fill('A little bird crossed the garden.');
  await source.press('Enter');
  await expect(result).toHaveAttribute('data-parser', 'rules');
  await openResources(page);
  await expect(panel.locator('.tree-engine-status')).toContainText('资源未齐');
  await expect(panel.locator('.tree-engine-current bdi')).toHaveText('AJ-BERT → 内置规则');

  const library = await context.newPage();
  await library.goto(origin + '/library');
  const group = library.getByRole('group', { name: '句法树', exact: true });
  await group.locator('.offline-source-group-toggle').click();
  await group.getByRole('button', { name: '勾选所需资源' }).click();
  await expect(group.locator('.package-row input:checked')).toHaveCount(2);
  await expect(library.locator('.offline-selection-actions')).toContainText('158.3 MiB');
  await library.getByRole('button', { name: '下载所选资源', exact: true }).click();
  await expect(panel.locator('.tree-engine-choice .setting-trigger')).toContainText('已安装', { timeout: 80000 });
  await expect(panel.locator('.tree-engine-status')).toHaveCount(0);
  await expect(panel.locator('.tree-engine-current bdi')).toHaveText('AJ-BERT → 内置规则');
  await expect(result).toHaveAttribute('data-parser', 'rules');
  await expect(source).toHaveValue('A little bird crossed the garden.');
  await context.setOffline(true);
  await panel.getByRole('button', { name: '重新解析' }).click();
  await expect(result).toHaveAttribute('data-parser', 'tree-aj-bert', { timeout: 18000 });
  await expect(page.locator('.tree-engine-alert')).toHaveCount(0);
});
