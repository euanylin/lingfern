import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ResourceCatalogue } from '../../src/shared/resourceCatalogue';
import { drawTree, exampleSentence, exampleTree, treeClipboardText } from '../../src/shared/tree';

const origin = 'http://127.0.0.1:8787';
const model = '英语成分句法解析器（Charniak）';
const sentence = 'She stayed while he lit the lamp.';

test('automatic and pinned choices survive installing and removing a model in a second tab', async ({ page, context }) => {
  test.setTimeout(90000);
  await page.goto(origin + '/library/trees');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const trigger = page.locator('.tree-resources-trigger');
  await expect(trigger).toContainText('内置规则');
  const library = await context.newPage();
  await library.goto(origin + '/library');
  const group = library.getByRole('group', { name: '句法树', exact: true });
  await group.locator('.offline-source-group-toggle').click();
  const automatic = group.getByRole('switch');
  const picker = group.locator('.tree-engine-choice .setting-trigger');
  const item = group.getByRole('checkbox', { name: model, exact: true });
  const row = group.locator('.package-row').filter({ hasText: model });
  const install = async () => {
    await item.check();
    await library.getByRole('button', { name: '下载所选资源', exact: true }).click();
    await expect(row).toContainText('已安装', { timeout: 30000 });
  };
  const remove = async () => {
    await item.check();
    await library.locator('.offline-actions .offline-remove').click();
    await library.locator('.offline-remove-confirm').click();
    await expect(row).not.toContainText('已安装');
  };
  await expect(automatic).toBeChecked();
  await install();
  await expect(trigger).toContainText('Charniak');
  await expect(picker).toHaveAttribute('data-value', 'light');
  await remove();
  await expect(trigger).toContainText('内置规则');
  await expect(picker).toHaveAttribute('data-value', 'rules');
  // Picking the current value is still an explicit choice.
  await picker.click();
  await group.locator('[role=option][data-value=rules]').click();
  await expect(automatic).not.toBeChecked();
  await install();
  await page.reload();
  await expect(trigger).toContainText('内置规则');
  await trigger.click();
  const panel = page.locator('.tree-resources-dialog');
  await expect(panel.getByRole('switch')).not.toBeChecked();
  await panel.getByRole('switch').check();
  await expect(automatic).toBeChecked();
  await expect(picker).toHaveAttribute('data-value', 'light');
  await expect(trigger).toContainText('Charniak');
  await panel.getByRole('switch').uncheck();
  await expect(automatic).not.toBeChecked();
  await remove();
  await expect(panel.locator('.tree-engine-status')).toContainText('内置规则');
  await expect(trigger).toContainText('Charniak');
  await expect(picker).toHaveAttribute('data-value', 'light');
});

test('uses an installed Charniak model offline and preserves automatic movement traces', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => { Reflect.set(window, 'copiedTree', text); } },
    });
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: URL | string, options?: WorkerOptions) {
        if (String(url).endsWith('/tree-parser/constituency-v1.js') && sessionStorage.getItem('failCharniak')) {
          sessionStorage.removeItem('failCharniak');
          Reflect.set(window, 'charniakLaunchFailed', true);
          throw new Error('Synthetic Worker launch failure');
        }
        super(url, options);
        if (String(url).endsWith('/tree-parser/constituency-v1.js')) this.addEventListener('message', event => {
          if (typeof event.data === 'string') Reflect.set(window, 'charniakOutput', event.data);
        });
      }
    };
  });
  await page.goto(origin + '/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.getByRole('group', { name: '句法树', exact: true }).getByRole('button').click();
  const row = page.locator('.package-row').filter({ hasText: model });
  await row.getByRole('checkbox').check();
  const download = page.getByRole('button', { name: '下载所选资源', exact: true });
  const path = '**/resources/tree-constituency-v1/model.bin?offline-install=*';
  await page.route(path, route => route.abort());
  await download.click();
  await expect(page.getByRole('alert')).toContainText('下载或校验失败');
  await expect(row).not.toContainText('已安装');
  await page.unroute(path);
  await download.click();
  await expect(row).toContainText('已安装');

  await context.setOffline(true);
  await page.goto(origin + '/library/trees');
  await page.evaluate(() => sessionStorage.setItem('failCharniak', '1'));
  const source = page.locator('#tree-source');
  const copy = page.getByRole('button', { name: '复制文本', exact: true });
  const copied = () => page.evaluate(() => Reflect.get(window, 'copiedTree'));
  await source.fill(sentence);
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'lit', exact: true })).toBeVisible();
  await copy.click();
  expect(await copied()).toContain('[VBD lit]');
  expect(await page.evaluate(() => Reflect.get(window, 'charniakLaunchFailed'))).toBe(true);
  expect(await page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toBeUndefined();
  await source.press('Enter');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toContain('(VBD lit)');
  await expect(page.locator('.tree-node').filter({ hasText: /^VBD$/u })).toHaveCount(2);
  await copy.click();
  expect(await copied()).toContain('[VBD lit]');
  const type = page.locator('.tree-form .setting-trigger');
  for (const form of ['xbar', 'bare', 'feature', 'constituency']) {
    await type.click();
    await page.locator('[role=option][data-value=' + form + ']').press('Enter');
    await expect(type).toHaveAttribute('data-value', form);
    await expect(page.getByRole('treeitem', { name: /^lit(?: V)?$/u }).first()).toBeVisible();
    if (form === 'constituency') {
      await copy.click();
      expect(await copied()).toContain('[VBD lit]');
    }
  }
  await source.fill('Who are you');
  await source.press('Enter');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toContain('(AUX are)');
  await expect(page.getByRole('treeitem', { name: 't₁', exact: true })).toHaveCount(1);
  await copy.click();
  expect(await copied()).toContain('[SQ [VBP are] [NP [PRP you]] [NP t_1]]');
  await source.fill('What sort of a nose did Cleopatra have?');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'Cleopatra', exact: true })).toBeVisible();
  await copy.click();
  expect(await copied()).toContain('[SQ [VBD did] [NP [NNP Cleopatra]] [VP [VB have] t_1]]');
  await source.fill('The dog that barked ran.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'that', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'WHNP₁', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 't₁', exact: true })).toBeVisible();

  await source.fill('Who does he think left?');
  await source.press('Enter');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toContain('(VBN left)');
  await expect(page.getByRole('treeitem', { name: 'left', exact: true })).toBeVisible();
  await copy.click();
  expect(await copied()).toContain('[S t_1 [VP [VBD left]]]');

  const related = 'The girl who wrote the letter is my sister';
  await source.fill(related);
  await source.press('Enter');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toMatch(/^\(S1 \(NP .*\(AUX is\)/u);
  await expect(page.getByRole('treeitem', { name: 'sister', exact: true })).toBeVisible();
  await copy.click();
  expect(await copied()).toBe(treeClipboardText(drawTree(related)));
  const modified = 'The girl who the guards stopped left angrily';
  await source.fill(modified);
  await source.press('Enter');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toContain('(VBN left)');
  await expect(page.getByRole('treeitem', { name: 'angrily', exact: true })).toBeVisible();
  await copy.click();
  expect(await copied()).toBe(treeClipboardText(drawTree(modified)));

  for (const [fragment, raw, terminal] of [
    ['The birds that followed cranes', '(NNS cranes)', 'cranes'],
    ['The birds that followed foxes nest nearby', '(NN nest)', 'nearby'],
    ['The bird that followed cranes', '(NN bird)', 'cranes'],
    ['The bird that followed cranes flies', '(VBZ flies)', 'flies'],
    ['The bird that followed cranes flew away', '(VBD flew)', 'away'],
    ['The bird that followed cranes its neck', '(NN neck)', 'neck'],
    ['The worker who fixes locks', '(VBZ locks)', 'locks'],
  ]) {
    await source.fill(fragment);
    await source.press('Enter');
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toContain(raw);
    await expect(page.getByRole('treeitem', { name: terminal, exact: true })).toBeVisible();
    await copy.click();
    expect(await copied()).toBe(treeClipboardText(drawTree(fragment)));
  }

  await source.fill(exampleSentence);
  await type.click();
  await page.locator('[role=option][data-value=xbar]').press('Enter');
  await expect(type).toHaveAttribute('data-value', 'xbar');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'charniakOutput'))).toContain('(AUX is)');
  await copy.click();
  expect(await copied()).toBe(treeClipboardText(exampleTree('xbar')));
});

test('accepts the constituency ZIP and keeps WASM permission scoped to the parser Worker', async ({ page, context, request }) => {
  const policy = async (path: string) => (await request.get(origin + path)).headers()['content-security-policy'];
  expect(await policy('/tree-parser/constituency-v1.js')).toContain("'wasm-unsafe-eval'");
  expect(await policy('/tree-parser/charniak-v1.js')).not.toContain("'wasm-unsafe-eval'");
  expect(await policy('/library/trees')).not.toContain("'wasm-unsafe-eval'");
  const catalogue: ResourceCatalogue = JSON.parse(readFileSync('public/resources/catalogue.json', 'utf8'));
  const pack = catalogue.downloads.packs.find(item => item.id === 'tree-constituency')!;
  await page.goto(origin + '/library');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.getByLabel('导入 ZIP').setInputFiles('public' + pack.path);
  await page.getByRole('group', { name: '句法树', exact: true }).getByRole('button').click();
  await expect(page.locator('.package-row').filter({ hasText: model })).toContainText('已安装');
  await context.setOffline(true);
  await page.goto(origin + '/library/trees');
  const source = page.locator('#tree-source');
  await source.fill(sentence);
  await source.press('Enter');
  await expect(page.locator('.tree-node').filter({ hasText: /^VBD$/u })).toHaveCount(2);
});
