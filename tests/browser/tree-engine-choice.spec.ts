import { expect, test, type Page } from '@playwright/test';
import { openParsers, preferParser } from './tree-engine-helpers';

async function close(page: Page) {
  await page.locator('.tree-resources-dialog .tree-shortcuts-heading button').click();
  await expect(page.locator('.tree-resources-dialog')).toBeHidden();
}

async function switchForm(page: Page, form: string) {
  const picker = page.locator('.tree-form');
  await picker.locator('.setting-trigger').click();
  await picker.locator(`[role=option][data-value=${form}]`).click();
  await expect(picker.locator('.setting-trigger')).toHaveAttribute('data-value', form);
}

test('the parser card opens at its final height and reuses the catalogue on subsequent opens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 845 });
  const gate = Promise.withResolvers<void>();
  let requests = 0;
  await page.route('**/resources/catalogue.json', async route => {
    requests++;
    await gate.promise;
    await route.continue();
  });
  await page.goto('/library/trees', { waitUntil: 'domcontentloaded' });
  const trigger = page.locator('.tree-resources-trigger');
  const dialog = page.locator('.tree-resources-dialog');
  try {
    await expect(trigger).toBeEnabled();
    // Measure layout independently of the press and hover transforms.
    const layout = () => trigger.evaluate((el: HTMLElement) => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]);
    const resting = await layout();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-busy', 'true');
    const label = trigger.locator('bdi').first();
    await expect(label).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    expect(await label.evaluate(el => getComputedStyle(el, '::after').content)).toBe('none');
    expect(await layout()).toEqual(resting);
    await expect(dialog).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(trigger).not.toHaveAttribute('aria-busy');
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-busy', 'true');
  } finally { gate.resolve(); }
  await expect(dialog.locator('.package-row')).toHaveCount(5);
  await close(page);
  const initialRequests = requests;
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    const frames = await trigger.evaluate(async button => {
      const heights = new Set<number>();
      let complete = true;
      (button as HTMLButtonElement).click();
      let card: HTMLDialogElement | null;
      do {
        await new Promise(requestAnimationFrame);
        card = document.querySelector<HTMLDialogElement>('.tree-resources-dialog[open]');
        if (card) {
          heights.add(card.offsetHeight);
          complete &&= card.querySelectorAll('.package-row').length === 5 &&
            !!card.querySelector('.tree-resources-actions') && !card.textContent?.includes('正在检查');
        }
      } while (!card || card.getAnimations().some(animation => animation.playState === 'running'));
      return { heights: [...heights], complete };
    });
    expect(frames.complete).toBe(true);
    expect(frames.heights).toHaveLength(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
  expect(requests).toBe(initialRequests);
});

test('an explicit install revalidates the catalogue and can be cancelled before downloading', async ({ page }) => {
  await page.goto('/library/trees');
  const dialog = await openParsers(page);
  await preferParser(page, 'light');
  const gate = Promise.withResolvers<void>();
  const catalogue = '**/resources/catalogue.json';
  await page.route(catalogue, async route => {
    await gate.promise;
    await route.continue();
  });
  const downloads: string[] = [];
  page.on('request', request => {
    if (request.url().includes('offline-install=')) downloads.push(request.url());
  });
  const install = dialog.locator('.tree-resources-actions .primary');
  try {
    await Promise.all([page.waitForRequest(catalogue), install.click()]);
    await dialog.locator('.offline-download-progress button').click();
    await expect(install).toBeEnabled();
  } finally { gate.resolve(); }
  await page.unrouteAll({ behavior: 'wait' });
  await close(page);
  expect(downloads).toEqual([]);
});

test('a fresh profile can prefer every applicable parser without starting a download', async ({ page }) => {
  const downloads: string[] = [];
  page.on('request', request => {
    if (request.url().includes('offline-install=') || request.url().includes('/tree-parser/')) downloads.push(request.url());
  });
  await page.goto('/library/trees');
  const trigger = page.locator('.tree-resources-trigger');
  const result = page.locator('.tree-parser-result');
  await expect(trigger).toContainText('内置规则');
  const dialog = await openParsers(page);
  const selector = dialog.locator('.setting-trigger');
  const automatic = dialog.getByRole('switch');
  await expect(automatic).toBeChecked();
  await expect(selector).toContainText('无需下载');
  await expect(dialog.locator('.package-row')).toHaveCount(5);
  await expect(dialog.locator('.package-row input:checked')).toHaveCount(0);
  await expect(dialog.locator('.tree-resources-actions .primary')).toBeDisabled();
  await preferParser(page, 'aj');
  await expect(automatic).not.toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: /AJ-BERT/ })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: /（UDPipe）/ })).toBeDisabled();
  await expect(dialog.locator('.tree-resources-actions .primary')).toContainText('158.3 MiB');
  await preferParser(page, 'light');
  await expect(dialog.locator('.package-row input:checked')).toHaveCount(1);
  await expect(dialog.getByRole('checkbox', { name: /Charniak/ })).toBeChecked();
  await expect(dialog.locator('.tree-resources-actions .primary')).toContainText('7.0 MiB');
  await expect(result).toHaveCount(0);
  await dialog.getByRole('button', { name: '重新解析' }).click();
  await expect(result).toHaveAttribute('data-parser', 'rules');
  await expect(trigger).toContainText('Charniak');
  await openParsers(page);
  await expect(dialog.locator('.tree-engine-current bdi')).toHaveText('Charniak → 内置规则');
  await preferParser(page, 'rules');
  await expect(dialog.locator('.tree-engine-current bdi')).toHaveText('Charniak → 内置规则');
  await preferParser(page, 'light');
  await close(page);
  await switchForm(page, 'dependency');
  await openParsers(page);
  await expect(dialog.locator('.package-row')).toHaveCount(3);
  await expect(selector).toContainText('内置规则');
  await expect(automatic).toBeChecked();
  await preferParser(page, 'udpipe');
  await expect(dialog.getByRole('checkbox', { name: /（UDPipe）/ })).toBeEnabled();
  await expect(dialog.locator('.package-row input:checked')).toHaveCount(1);
  await close(page);
  await switchForm(page, 'ccg');
  await openParsers(page);
  await expect(dialog.locator('.package-row')).toHaveCount(2);
  await expect(selector).toContainText('内置规则');
  await expect(automatic).toBeChecked();
  await preferParser(page, 'rules');
  await expect(automatic).not.toBeChecked();
  await expect(selector).toContainText('无需下载');
  await expect(dialog.locator('.tree-resources-actions .primary')).toBeDisabled();
  await close(page);
  await page.reload();
  await expect(trigger).toContainText('内置规则');
  await openParsers(page);
  await expect(automatic).not.toBeChecked();
  await automatic.check();
  await expect(automatic).toBeChecked();
  await close(page);
  await switchForm(page, 'dependency');
  await expect(trigger).toContainText('UDPipe');
  await switchForm(page, 'constituency');
  await expect(trigger).toContainText('Charniak');
  await switchForm(page, 'xbar');
  await expect(trigger).toContainText('内置规则');
  await openParsers(page);
  await selector.click();
  await expect(dialog.locator('[role=option]')).toHaveCount(3);
  await expect(dialog.locator('[role=option][data-value=aj]')).toHaveCount(0);
  expect(downloads).toEqual([]);
});

test('changing parsers preserves pending text, manual labels and undo in the editor and across tabs', async ({ page, context }) => {
  await page.goto('/library/trees');
  await page.getByRole('treeitem', { name: 'caught', exact: true }).click();
  await page.locator('#tree-label').fill('ManualVerb');
  const input = page.locator('#tree-source');
  const edited = page.getByRole('treeitem', { name: 'ManualVerb', exact: true });
  const undo = page.getByRole('button', { name: '撤销', exact: true });
  await expect(edited).toBeVisible();
  const dialog = await openParsers(page);
  await expect(dialog.getByRole('button', { name: '重新解析' })).toHaveCount(0);
  await preferParser(page, 'light');
  await close(page);
  await expect(edited).toBeVisible();
  await expect(undo).toBeEnabled();
  const pending = 'A small bird crossed the garden.';
  await input.fill(pending);
  await expect(input).toHaveValue(pending);
  const library = await context.newPage();
  await library.goto('/library');
  await library.locator('.offline-source-group-toggle[aria-controls$=":trees"]').click();
  const picker = library.locator('.tree-engine-choice');
  await expect(picker.locator('.setting-trigger')).toHaveAttribute('data-value', 'light');
  await expect(input).toHaveValue(pending);
  await preferParser(library, 'rules');
  await expect(page.locator('.tree-resources-trigger')).toContainText('内置规则');
  await picker.locator('.tree-engine-form button[aria-haspopup]').click();
  await picker.locator('[role=option][data-value=dependency]').click();
  await expect(picker.getByRole('switch')).toBeChecked();
  await preferParser(library, 'standard');
  await expect(picker.locator('.setting-trigger')).toContainText('Stanza');
  await picker.getByRole('button', { name: '勾选所需资源' }).click();
  const group = library.locator('.offline-source-group').filter({ has: picker });
  await expect(group.getByRole('checkbox', { name: /依存句法解析器（Stanza/ })).toBeChecked();
  await expect(group.getByRole('checkbox', { name: /（UDPipe）/ })).toBeDisabled();
  await preferParser(library, 'udpipe');
  await expect(group.getByRole('checkbox', { name: /依存句法解析器（Stanza/ })).toBeChecked();
  await expect(input).toHaveValue(pending);
  await expect(edited).toBeVisible();
  await expect(page.locator('.tree-parser-result')).toHaveCount(0);
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(page.getByRole('treeitem', { name: 'caught', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect(edited).toBeVisible();
});

test('a failed catalogue does not hide the selector, and blocked storage does not pretend to save', async ({ page }) => {
  await page.route('**/resources/catalogue.json', route => route.abort());
  await page.goto('/library/trees');
  const dialog = await openParsers(page);
  await expect(dialog.getByRole('alert')).toContainText('无法加载');
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('lingfern:tree-engine')) throw new DOMException('blocked', 'SecurityError');
      return setItem.call(this, key, value);
    };
  });
  await dialog.locator('.setting-trigger').click();
  await dialog.locator('[role=option][data-value=light]').click();
  await expect(dialog.locator('.tree-engine-choice [role=alert]')).toContainText('未能保存');
  await expect(dialog.locator('.setting-trigger')).toHaveAttribute('data-value', 'rules');
  await expect(dialog.getByRole('switch')).toBeChecked();
  await expect(dialog.locator('.tree-resources-actions')).toHaveCount(0);
  await page.unroute('**/resources/catalogue.json');
  await dialog.locator('.tree-resources-list > .error button').click();
  await expect(dialog.locator('.package-row')).toHaveCount(5);
  await expect(dialog.locator('.tree-resources-actions')).toBeVisible();
});

test('the parser and install actions stay reachable on a short landscape screen', async ({ page }) => {
  await page.setViewportSize({width:667, height:320});
  await page.goto('/library/trees');
  const dialog = await openParsers(page);
  await preferParser(page, 'aj');
  await expect(dialog.locator('.tree-resources-actions .primary')).toBeInViewport({ratio:1});
  await expect(dialog.locator('.tree-shortcuts-heading button')).toBeInViewport({ratio:1});
  await preferParser(page, 'rules');
  await dialog.getByRole('button', { name: '重新解析' }).click();
  await expect(page.locator('.tree-parser-result')).toHaveText('内置规则');
});
