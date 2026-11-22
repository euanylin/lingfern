import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ResourceCatalogue } from '../../src/shared/resourceCatalogue';

const origin = 'http://127.0.0.1:8787';
const sentence = 'The book that she bought is new.';
const model = '英语依存句法解析器（UDPipe）';

test('recovers an optional parser install and regenerates after an offline reload', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.getByRole('group', { name: '句法树', exact: true }).getByRole('button').click();
  const row = page.locator('.package-row').filter({ hasText: model });
  await row.getByRole('checkbox').check();
  const download = page.getByRole('button', { name: '下载所选资源', exact: true });
  const path = '**/resources/tree-parser-v1/english.udpipe?offline-install=*';
  await page.route(path, route => route.abort());
  await download.click();
  await expect(page.getByRole('alert')).toContainText('下载或校验失败');
  await expect(row).not.toContainText('已安装');
  await page.unroute(path);
  await download.click();
  await expect(row).toContainText('已安装');

  await page.goto(origin + '/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await page.getByRole('button', { name: '类型: 成分树' }).click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  await source.fill(sentence);
  await source.press('Enter');
  await expect(page.getByText('acl:relcl', { exact: true })).toBeVisible();
  await expect(page.getByText('obj', { exact: true })).toBeVisible();
  await expect(page.getByText('mark', { exact: true })).toHaveCount(0);

  // Simulate a failed Worker launch without changing the installed package.
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    let rejectParser = true;
    window.Worker = class extends NativeWorker {
      constructor(url: URL | string, options?: WorkerOptions) {
        if (rejectParser && String(url).endsWith('/tree-parser/worker-v1.js')) {
          Reflect.set(window, 'failedUdpipe', true);
          rejectParser = false;
          throw new Error('Synthetic worker failure');
        }
        super(url, options);
        if (String(url).endsWith('/tree-parser/worker-v1.js')) this.addEventListener('message', event => {
          if (typeof event.data === 'string') Reflect.set(window, 'retriedUdpipe', true);
        });
      }
    };
  });
  await context.setOffline(true);
  await page.reload();
  await expect(source).toHaveValue(sentence);
  await source.fill('The jacket that she bought is new.');
  await source.press('Enter');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'failedUdpipe'))).toBe(true);
  await expect(page.getByRole('treeitem', { name: 'jacket', exact: true })).toBeVisible();
  await expect(page.getByText('acl:relcl', { exact: true })).toBeVisible();
  await source.fill(sentence);
  await source.press('Enter');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'retriedUdpipe'))).toBe(true);
  await expect(page.getByText('acl:relcl', { exact: true })).toBeVisible();
  await expect(page.getByText('obj', { exact: true })).toBeVisible();
  await expect(page.getByText('mark', { exact: true })).toHaveCount(0);
});

test('retains Worker CSP scope and reads a parser installed from a ZIP', async ({ page, context, request }) => {
  const policy = async (path: string) => (await request.get(origin + path)).headers()['content-security-policy'];
  expect(await policy('/tree-parser/worker-v1.js')).toContain("'wasm-unsafe-eval'");
  expect(await policy('/tree-parser/udpipe-v1.js')).not.toContain("'wasm-unsafe-eval'");
  expect(await policy('/library/trees')).not.toContain("'wasm-unsafe-eval'");
  const catalogue: ResourceCatalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8'));
  const pack = catalogue.downloads.packs.find(item => item.id === 'tree-parser')!;
  await page.goto(origin + '/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.getByLabel('导入 ZIP').setInputFiles('public' + pack.path);
  await page.getByRole('group', { name: '句法树', exact: true }).getByRole('button').click();
  await expect(page.locator('.package-row').filter({ hasText: model })).toContainText('已安装');
  await context.setOffline(true);
  await page.goto(origin + '/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await page.getByRole('button', { name: '类型: 成分树' }).click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  await source.fill(sentence);
  await source.press('Enter');
  await expect(page.getByText('acl:relcl', { exact: true })).toBeVisible();
});

test('generates fresh constituent and dependency trees offline with no installed packs', async ({ page, context }) => {
  await page.goto(origin + '/library/trees');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.addInitScript(() => {
    const optional: string[] = [];
    Reflect.set(window, 'optionalTreeRequests', optional);
    const fetchResource = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const path = new URL(input instanceof Request ? input.url : input, location.href).pathname;
      if (path.startsWith('/dictionary/oewn-2025/') || path.startsWith('/tree-parser/')) optional.push(path);
      return fetchResource(input, init);
    };
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: URL | string, options?: WorkerOptions) {
        optional.push(String(url));
        super(url, options);
      }
    };
  });
  await page.reload();
  expect(await page.evaluate(async () => (await caches.keys()).filter(name => /^lingfern-public-(?:dictionary|tree-)/u.test(name)))).toEqual([]);
  const source = page.locator('#tree-source');
  await source.fill(sentence);
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'that₁', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 't₁', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '类型: 成分树' }).click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  await expect(page.getByText('acl:relcl', { exact: true })).toBeVisible();
  await expect(page.getByText('obj', { exact: true })).toBeVisible();
  await source.fill('The claim that she left surprised me.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'claim', exact: true })).toBeVisible();
  await expect(page.getByText('mark', { exact: true })).toBeVisible();
  await expect(page.getByText('acl:relcl', { exact: true })).toHaveCount(0);
  await source.fill('The parcel, which they sent, arrived.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'arrived', exact: true })).toBeVisible();
  await expect(page.getByText('acl:relcl', { exact: true })).toBeVisible();
  await source.fill('“We stayed because of the rain.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: '“', exact: true })).toBeVisible();
  await expect(page.getByText('fixed', { exact: true })).toBeVisible();
  await source.fill('He studied maps that show rivers.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'rivers', exact: true })).toBeVisible();
  await expect(page.getByText('acl:relcl', { exact: true })).toBeVisible();
  await source.fill('I want to be invited.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'invited', exact: true })).toBeVisible();
  await expect(page.getByText('aux:pass', { exact: true })).toBeVisible();
  await expect(page.getByText('nsubj', { exact: true })).toBeVisible();
  await expect(page.getByText('nsubj:pass', { exact: true })).toHaveCount(0);
  await source.fill('The lights dimmed, the speakers crackled, and the room fell quiet.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'dimmed', exact: true })).toHaveAttribute('draggable', 'false');
  await expect(page.getByText('conj', { exact: true })).toHaveCount(2);
  expect(await page.evaluate(() => Reflect.get(window, 'optionalTreeRequests'))).toEqual([]);
});

test('uses the installed dictionary to identify the agent of a coordinated passive offline', async ({ page, context }) => {
  const catalogue: ResourceCatalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8'));
  await page.goto(origin + '/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  for (const id of ['dictionary', 'tree-parser']) {
    const pack = catalogue.downloads.packs.find(item => item.id === id)!;
    const group = catalogue.offline.groups.find(item => item.id === id)!;
    await page.getByLabel('导入 ZIP').setInputFiles('public' + pack.path);
    await expect.poll(() => page.evaluate(async marker => Boolean(await caches.match(marker)), `/offline-complete-${id}-${group.version}`)).toBe(true);
  }
  await context.setOffline(true);
  await page.goto(origin + '/library/trees');
  await page.getByRole('button', { name: '类型: 成分树' }).click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  const source = page.locator('#tree-source');
  await source.fill('(b) The patient was examined by a neurologist and returned home after the consultation.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: '(b)', exact: true })).toBeVisible();
  await expect(page.getByText('obl:agent', { exact: true })).toBeVisible();
  await source.fill('(computing): terminal');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'terminal', exact: true })).toBeVisible();
  await expect(page.getByText('parataxis', { exact: true })).toBeVisible();
  await source.fill('(obsolete) (computing): terminal');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'terminal', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('treeitem', { name: 'obsolete', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'computing', exact: true })).toBeVisible();
});
