import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { ResourceCatalogue } from '../../src/shared/resourceCatalogue';
import { drawInstalledDependency, drawTree, exampleTree, treeSource } from '../../src/shared/tree';
import { posLookup } from '../../src/shared/wordnet-pos';

const origin = 'http://127.0.0.1:8787';
const coordination = Array(48).fill('we saw birds').join(' and ') + '.';
const replacement = Array(40).fill('we watched cranes').join(' and ') + '.';
type Work = { kind: string; source: string; dictionary?: boolean; form?: string; stopped: boolean; completed: boolean };

for (const installed of [false, true]) test(`long chart work can be edited, cancelled and superseded offline (${installed ? 'installed' : 'no packs'})`, async ({ page, context }) => {
  test.setTimeout(100_000);
  await page.goto(origin + (installed ? '/library' : '/library/trees'));
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  if (installed) {
    const catalogue: ResourceCatalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8'));
    for (const id of ['dictionary', 'tree-parser']) {
      const pack = catalogue.downloads.packs.find(item => item.id === id)!;
      const group = catalogue.offline.groups.find(item => item.id === id)!;
      await page.getByLabel('导入 ZIP').setInputFiles('public' + pack.path);
      await expect.poll(() => page.evaluate(marker => caches.match(marker).then(Boolean), `/offline-complete-${id}-${group.version}`)).toBe(true);
    }
  }

  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const jobs: Work[] = [];
    const terminated = new Map<number, Worker>();
    Reflect.set(window, 'treeWork', jobs);
    Reflect.set(window, 'lateTreeReply', (index: number, value: unknown) =>
      terminated.get(index)?.dispatchEvent(new MessageEvent('message', { data: { value } })));
    window.Worker = class extends NativeWorker {
      private analysis: boolean;
      private job: number | undefined;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.analysis = String(url).includes('treeAnalysis.worker');
        this.addEventListener('message', event => {
          if (this.job !== undefined) jobs[this.job].completed = true;
          if (String(url).endsWith('/tree-parser/worker-v1.js')) Reflect.set(window, 'longUdpipe', event.data);
        });
      }
      override postMessage(message: unknown, options?: Transferable[] | StructuredSerializeOptions) {
        const command = message as { kind: string; input: { source: string; dictionary?: boolean; form?: string } };
        if (this.analysis && (command.kind === 'draw' || command.kind === 'model')) {
          this.job = jobs.length;
          jobs.push({ kind: command.kind, ...command.input, stopped: false, completed: false });
        }
        if (Array.isArray(options)) super.postMessage(message, options);
        else super.postMessage(message, options);
      }
      override terminate() {
        if (this.job !== undefined) {
          jobs[this.job].stopped = true;
          terminated.set(this.job, this);
        }
        super.terminate();
      }
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true,
      value: { writeText: async (text: string) => { Reflect.set(window, 'longTreeCopy', text); } },
    });
  });
  await context.setOffline(true);
  await page.goto(origin + '/library/trees');
  const field = page.locator('#tree-source');
  const board = page.getByRole('tree');
  const editorPositions = () => page.evaluate(() =>
    ['#tree-source', '#tree-label', '.tree-save-actions'].map(selector => document.querySelector(selector)!.getBoundingClientRect().top));
  const jobs = () => page.evaluate(() => Reflect.get(window, 'treeWork') as Work[]);
  const start = async (source: string) => {
    const index = (await jobs()).length;
    await field.fill(source);
    await field.press('Enter');
    await expect.poll(async () => (await jobs())[index]).toMatchObject({
      kind: 'draw', source, dictionary: installed, completed: false, stopped: false,
    });
    await expect(board).toHaveAttribute('aria-busy', 'true');
    return index;
  };
  const stopped = async (index: number) => {
    await expect.poll(async () => (await jobs())[index]).toMatchObject({ stopped: true, completed: false });
    await expect(board).not.toHaveAttribute('aria-busy', 'true');
  };
  const copied = async () => {
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    return page.evaluate(() => Reflect.get(window, 'longTreeCopy'));
  };

  expect(coordination.split(/\s+/u)).toHaveLength(191);
  const edit = await start(coordination);
  await page.locator('#tree-label').fill('ManualRoot');
  await stopped(edit);
  await expect(board.getByRole('treeitem', { name: 'ManualRoot', exact: true })).toBeVisible();

  await field.focus();
  const before = await editorPositions();
  const escape = await start(coordination);
  await expect(page.getByRole('button', { name: '取消', exact: true })).toHaveCount(0);
  expect(await editorPositions()).toEqual(before);
  await field.press('Escape');
  await stopped(escape);
  expect(await editorPositions()).toEqual(before);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(coordination);
  await expect(board.getByRole('treeitem', { name: 'ManualRoot', exact: true })).toBeVisible();

  const stale = await start(coordination);
  await field.fill(replacement);
  await field.press('Enter');
  await expect(board.getByRole('treeitem', { name: 'cranes', exact: true }).first()).toBeVisible({ timeout: 25_000 });
  await stopped(stale);
  await page.evaluate(({ index, value }) => Reflect.get(window, 'lateTreeReply')(index, value), { index: stale, value: exampleTree() });

  const lookup = installed ? posLookup(
    new Map([...new Set('wcsba')].map(letter => [letter, JSON.parse(readFileSync(`public/dictionary/oewn-2025/pos-${letter}.json`, 'utf8'))])),
    JSON.parse(readFileSync('public/dictionary/oewn-2025/forms.json', 'utf8')),
  ) : undefined;
  await expect(field).toHaveValue(replacement);
  expect(await copied()).toBe(treeSource(drawTree(replacement, 'constituency', lookup)));
  await start(coordination);
  await expect(board.getByRole('treeitem', { name: 'birds', exact: true }).first()).toBeVisible({ timeout: 25_000 });
  expect(await copied()).toBe(treeSource(drawTree(coordination, 'constituency', lookup)));

  if (installed) {
    await page.getByRole('button', { name: '类型: 成分树' }).click();
    await page.getByRole('option', { name: '依存树', exact: true }).click();
    await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value', 'dependency', { timeout: 25_000 });
    expect((await jobs()).some(job => job.kind === 'model' && job.source === coordination && job.form === 'dependency' && job.completed)).toBe(true);
    const raw = await page.evaluate(() => Reflect.get(window, 'longUdpipe') as string);
    expect(await copied()).toBe(treeSource(drawInstalledDependency(coordination, raw)));
  }
  await expect(page.getByRole('alert')).toHaveCount(0);
});
