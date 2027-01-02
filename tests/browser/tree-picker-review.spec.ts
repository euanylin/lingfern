import { expectImeKey } from './ime';
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('holding Enter keeps the tree export dialog and its format menu open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const dialog = page.locator('dialog[aria-labelledby="tree-export-title"]');
  const suffix = dialog.locator('.tree-format-suffix');
  for (const [trigger, first] of [
    [page.locator('.tree-save-actions > button').last(), dialog.locator('.offline-remove-dialog-actions button').first()],
    [suffix, dialog.getByRole('option', { name: 'SVG' })],
  ] as const) {
    await trigger.focus();
    await page.keyboard.down('Enter');
    try {
      await expect(first).toBeFocused();
      await page.keyboard.down('Enter');
      await expect(first).toBeFocused();
    } finally { await page.keyboard.up('Enter'); }
  }
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(suffix).toHaveText('.png');
  await expect(suffix).toBeFocused();
});

test('tree export format keys navigate from the suffix in both open and closed states', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  await page.locator('.tree-save-actions > button').last().click();
  const suffix = page.locator('.tree-format-suffix');
  await suffix.click();
  await suffix.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'PNG' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('option', { name: 'SVG' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(suffix).toBeFocused();
  await suffix.press('End');
  await expect(page.getByRole('option', { name: 'PDF' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(suffix).toHaveText('.pdf');
  await expect(suffix).toBeFocused();
});

test('End keeps the focused export format inside a short dialog after expansion', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 275 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/library/trees');
  await page.getByRole('button', { name: '导出', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('[aria-haspopup="listbox"]').press('End');
  const pdf = dialog.getByRole('option', { name: 'PDF' });
  await expect(pdf).toBeFocused();
  await dialog.evaluate(element => Promise.allSettled(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  await expect.poll(() => pdf.evaluate(option => {
    const bounds = option.closest('dialog')!.getBoundingClientRect();
    const rect = option.getBoundingClientRect();
    return rect.top >= bounds.top && rect.bottom <= bounds.bottom;
  })).toBe(true);
  await expect(pdf).toBeFocused();
});

test('tree export formats and the following actions move continuously through a reversal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/trees');
  await page.getByRole('button', { name: '导出', exact: true }).click();
  const suffix = page.getByRole('dialog').locator('[aria-haspopup="listbox"]');
  const toggle = (fractions: number[] = []) => suffix.evaluate(async (element, fractions) => {
    const button = element as HTMLButtonElement;
    const save = button.form!.querySelector<HTMLButtonElement>('[type="submit"]')!;
    const gap = () => save.getBoundingClientRect().top - button.getBoundingClientRect().bottom;
    const menu = button.form!.querySelector<HTMLElement>('.tree-format-menu')!;
    const opacity = () => Number(getComputedStyle(menu).opacity);
    const before = gap();
    button.click();
    await Promise.resolve();
    const start = gap(), startOpacity = opacity();
    const animations = button.form!.getAnimations({ subtree: true });
    const samples = fractions.map(fraction => {
      for (const animation of animations) {
        if (fraction === 1) animation.finish();
        else {
          animation.pause();
          animation.currentTime = Number(animation.effect!.getComputedTiming().duration) * fraction;
        }
      }
      return { gap: gap(), opacity: opacity() };
    });
    return { before, start, startOpacity, samples };
  }, fractions);

  const reducedOpen = await toggle([1]), reducedClose = await toggle([1]);
  const closed = reducedOpen.before, open = reducedOpen.samples[0].gap;
  expect(open).toBeGreaterThan(closed + 1);
  expect(reducedOpen.start).toBeCloseTo(open, 0);
  expect(reducedClose.start).toBeCloseTo(closed, 0);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const opening of [true, false]) {
    const { samples: [early, middle] } = await toggle([.15, .45]);
    expect(early.gap).toBeGreaterThan(closed + 1);
    expect(early.gap).toBeLessThan(open - 1);
    if (opening) expect(middle.gap).toBeGreaterThan(early.gap);
    else expect(middle.gap).toBeLessThan(early.gap);
    expect(early.opacity).toBeGreaterThan(0);
    expect(early.opacity).toBeLessThan(1);
    if (opening) expect(middle.opacity).toBeGreaterThan(early.opacity);
    else expect(middle.opacity).toBeLessThan(early.opacity);
    const reversed = await toggle([1]);
    expect(reversed.start).toBeCloseTo(middle.gap, 0);
    expect(reversed.startOpacity).toBeCloseTo(middle.opacity, 2);
    expect(reversed.samples[0].gap).toBeCloseTo(opening ? closed : open, 0);
    expect(reversed.samples[0].opacity).toBe(opening ? 0 : 1);
    if (opening) await toggle([1]);
  }
});

test('tree naming returns invalid filenames to the field in both dialogs', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 275 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const actions = page.locator('.tree-save-actions > button');
  for (const trigger of [actions.nth(1), actions.last()]) {
    await trigger.click();
    const dialog = page.getByRole('dialog');
    const name = dialog.locator('#tree-export-name');
    await name.fill('bad/name');
    await dialog.locator('[type=submit]').click();
    const error = dialog.getByRole('alert');
    await expect(error).toBeVisible();
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    expect((await name.getAttribute('aria-describedby'))?.split(' ')).toContain(await error.getAttribute('id'));
    await name.fill('Valid name');
    await expect(name).toHaveAttribute('aria-invalid', 'false');
    await expect(error).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  }
});

test('Tab leaves the tree format list in both directions without altering the extension', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  await page.locator('.tree-save-actions > button').last().click();
  const suffix = page.locator('.tree-format-suffix');
  await suffix.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'PNG' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.offline-remove-dialog-actions button').first()).toBeFocused();
  await expect(suffix).toHaveAttribute('aria-expanded', 'false');
  await suffix.press('End');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#tree-export-name')).toBeFocused();
  await expect(suffix).toHaveAttribute('aria-expanded', 'false');
  await expect(suffix).toHaveText('.svg');
});

test('selecting the current tree presentation preserves manual edits', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  await page.locator('#tree-source').fill('(OriginalRoot (N token))');
  await page.locator('#tree-source').press('Enter');
  await page.locator('#tree-label').fill('EditedRoot');
  await page.getByRole('button', { name: '类型: 成分树', exact: true }).click();
  await page.getByRole('option', { name: '成分树', exact: true }).click();
  await expect(page.getByRole('treeitem', { name: 'EditedRoot', exact: true })).toBeVisible();
});

test('a submitted bracket tree enters undo history before changing modes or forms', async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  await page.route('**/treeAnalysis.worker.ts*', async route => {
    await gate.promise;
    await route.continue();
  });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const mode = page.locator('.structure-mode h1 .setting-trigger');
  const form = page.locator('.tree-form .setting-trigger');
  const cats = page.getByRole('treeitem', { name: 'cats', exact: true });
  try {
    await source.fill('(S (NP (N cats)) (VP (V play)))');
    await source.press('Enter');
    await expect(page.locator('.tree-toolbar')).toHaveJSProperty('inert', true);
    await expect(mode).toBeDisabled();
    await expect(form).toBeDisabled();
    await expect(source).toBeEditable();
  } finally { gate.resolve(); }
  await expect(cats).toBeVisible();
  await expect(mode).toBeEnabled();
  await form.click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  await expect(form).toHaveAttribute('data-value', 'dependency');
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(form).toHaveAttribute('data-value', 'constituency');
  await expect(cats).toBeVisible();
});

test('switches an edited bracket tree, respects new input and preserves the board on incompatible choices', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const picker = page.locator('.tree-form .setting-trigger');
  const choose = async (name: string) => {
    await picker.click();
    await page.getByRole('option', { name, exact: true }).click();
  };
  const bracketed = '(S (NP (N cats)) (VP (V play)))';
  await source.fill(bracketed);
  await source.press('Enter');
  await choose('依存树');
  await expect(picker).toHaveAttribute('data-value', 'dependency');
  await expect(source).toHaveValue(bracketed);
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await page.getByRole('treeitem', { name: 'cats', exact: true }).click();
  await page.locator('#tree-label').fill('birds');
  await expect.poll(() => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true);
  await page.reload();
  const birds = page.getByRole('treeitem', { name: 'birds', exact: true });
  await expect(birds).toBeVisible();
  await choose('依存树');
  await expect(picker).toHaveAttribute('data-value', 'dependency');
  await expect(page.locator('.tree-board .tree-arrow')).toHaveCount(1);
  await expect(birds).toBeVisible();
  await expect(page.locator('#tree-generated-reference')).toBeVisible();
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(picker).toHaveAttribute('data-value', 'constituency');
  await expect(birds).toBeVisible();
  await expect(source).toHaveValue(bracketed);
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect(picker).toHaveAttribute('data-value', 'dependency');
  await expect(birds).toBeVisible();
  await page.getByRole('button', { name: '撤销', exact: true }).click();

  await source.fill('[S [NP [N bees]] [VP [V fly]]]');
  await choose('依存树');
  await expect(picker).toHaveAttribute('data-value', 'dependency');
  await expect(page.getByRole('treeitem', { name: 'bees', exact: true })).toBeVisible();
  await expect(birds).toHaveCount(0);

  await source.fill('1 Cats 2 nsubj\n2 play 0 root');
  await source.press('Enter');
  const cats = page.getByRole('treeitem', { name: 'Cats', exact: true });
  await expect(page.locator('#tree-generated-reference')).toHaveCount(0);
  await cats.click();
  await page.locator('#tree-label').fill('Birds');
  await choose('成分树');
  await expect(picker).toHaveAttribute('data-value', 'dependency');
  await expect(page.getByRole('alert')).toContainText('输入');
  await expect(page.getByRole('treeitem', { name: 'Birds', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(cats).toBeVisible();
  await source.fill('Birds fly.');
  await choose('成分树');
  await expect(picker).toHaveAttribute('data-value', 'constituency');
  await expect(page.getByRole('treeitem', { name: 'fly', exact: true })).toBeVisible();
});

test('IME confirmation keeps source, inline labels and filenames in editing mode', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('(Root (A))');
  await source.press('Enter');
  await source.fill('(Unconfirmed)');
  const node = page.getByRole('treeitem', { name: 'A', exact: true });
  await expect(node).toBeVisible();
  await expectImeKey(source, 'Enter');
  await node.dblclick();
  await expectImeKey(page.locator('.tree-node-edit'), 'Enter');
  await page.keyboard.press('Enter');
  await page.locator('.tree-save-actions button').last().click();
  await expectImeKey(page.locator('#tree-export-name'), 'Enter');
  await expect(page.locator('#tree-export-name')).toBeVisible();
});

test('a failed form switch does not change the next draw', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await source.fill('[unfinished');
  const form = page.locator('.tree-form .setting-trigger');
  await form.click();
  await page.locator('[role=option][data-value=dependency]').click();
  await expect(page.locator('.tree-page [role=alert]')).toBeVisible();
  await source.fill('She left.');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'left', exact: true })).toBeVisible();
  await expect(form).toHaveAttribute('data-value', 'constituency');
});

test('dependency relation labels align between the editor and SVG export', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await source.fill('1 She 2 nsubj\n2 left 0 root');
  await source.press('Enter');
  const label = page.locator('.tree-edge-label', { hasText: 'nsubj' });
  await expect(label).toBeVisible();
  const y = Number(await label.getAttribute('y'));
  await page.getByRole('button', { name: '导出', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click();
  const svg = await readFile((await (await download).path())!, 'utf8');
  expect(Number(/<text [^>]* y="([^"]+)"[^>]*>nsubj<\/text>/u.exec(svg)?.[1])).toBeCloseTo(y, 2);
});

test('encodes a real WebP even when the browser returns PNG', async ({ page }) => {
  await page.addInitScript(() => {
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      toBlob.call(this, callback, type === 'image/webp' ? 'image/png' : type, quality);
    };
  });
  await page.goto('/library/trees');
  const exportDialog = page.getByRole('dialog');
  await page.getByRole('button', { name: '导出', exact: true }).click();
  await exportDialog.getByRole('button', { name: '格式: .svg' }).click();
  await exportDialog.getByRole('option', { name: 'WebP', exact: true }).click();
  const pending = page.waitForEvent('download');
  await exportDialog.getByRole('button', { name: '保存', exact: true }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/\.webp$/);
  const bytes = await readFile((await file.path())!);
  expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
  expect(bytes.toString('ascii', 8, 16)).toBe('WEBPVP8L');
  expect(await page.evaluate(async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image.naturalWidth;
  }, 'data:image/webp;base64,' + bytes.toString('base64'))).toBeGreaterThan(100);
});

test('a picker closes and stops accepting choices when disabled', async ({ page }) => {
  await page.goto('/settings');
  await page.evaluate(async () => {
    const container = document.createElement('div'); container.id = 'review'; document.body.appendChild(container);
    const path = '/tests/browser/reviewControls.tsx';
    Reflect.set(window, 'updateReviewPicker', (await import(path)).mountPicker(container));
  });
  const control = page.locator('#review');
  await control.getByRole('button', { name: 'Audit palette: Default', exact: true }).focus();
  await control.getByRole('button', { name: 'Audit palette: Default', exact: true }).press('Enter');
  await expect(control.getByRole('option', { name: 'Fern' })).toBeVisible();
  await page.evaluate(() => Reflect.get(window, 'updateReviewPicker')(true));
  await expect(control.getByRole('button', { name: 'Audit palette: Default', exact: true })).toBeDisabled();
  await expect(control.getByRole('listbox')).toBeHidden();
  await expect(control).not.toHaveAttribute('data-choice');
});

test('a locale change does not reload a saved tree over manual edits', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('button', { name: '主题配色: 默认', exact: true })).toBeVisible();
  await page.evaluate(async () => {
    const dbPath = '/src/data/db.ts', historyPath = '/src/data/lookupHistory.ts', treePath = '/src/shared/tree.ts', controlsPath = '/tests/browser/reviewControls.tsx';
    const { profiles } = await import(dbPath); const profile = await profiles.toCollection().first();
    const { recordTree } = await import(historyPath); const { drawTree } = await import(treePath);
    await recordTree(profile.id, 'Audit saved', drawTree('(SavedRoot (N token))'));
    const container = document.createElement('div'); container.id = 'review'; document.body.appendChild(container);
    Reflect.set(window, 'updateReviewTree', (await import(controlsPath)).mountTree(container, profile.id));
  });
  const control = page.locator('#review');
  await expect(control.getByRole('treeitem', { name: 'SavedRoot', exact: true })).toBeVisible();
  await control.locator('#tree-label').fill('EditedRoot');
  await page.evaluate(() => Reflect.get(window, 'updateReviewTree')('en'));
  await expect(control.getByRole('heading', { name: 'Syntax tree', exact: true })).toBeVisible();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(control.getByRole('treeitem', { name: 'EditedRoot', exact: true })).toBeVisible();
});

test('tree connectors and SVG exports use visible control boundaries', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const color = await page.evaluate(() => {
    const probe = document.createElement('span'); probe.style.color = 'var(--control)'; document.body.appendChild(probe);
    const color = getComputedStyle(probe).color; probe.remove(); return color;
  });
  await expect(page.locator('.tree-board line').first()).toHaveCSS('stroke', color);
  await page.getByRole('button', { name: '导出', exact: true }).click();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click();
  const file = await downloaded;
  expect(await readFile((await file.path())!, 'utf8')).toContain(`stroke="${color}"`);
});

test('Tab leaves the palette list instead of visiting every option', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: '主题配色: 默认', exact: true }).press('Enter');
  await expect(page.getByRole('option', { selected: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('listbox', { name: '主题配色', exact: true })).toBeHidden();
});

test('a changing palette list retains usable keyboard focus', async ({ page }) => {
  await page.goto('/settings');
  await page.evaluate(async () => {
    const container = document.createElement('div'); container.id = 'review'; document.body.appendChild(container);
    const path = '/tests/browser/reviewControls.tsx';
    Reflect.set(window, 'updateReviewPicker', (await import(path)).mountPicker(container));
  });
  const control = page.locator('#review');
  await control.getByRole('button', { name: 'Audit palette: Default', exact: true }).press('End');
  await expect(control.getByRole('option', { name: 'Fern' })).toBeFocused();
  await page.evaluate(() => Reflect.get(window, 'updateReviewPicker')(false, 1));
  await expect(control.getByRole('option', { name: 'Default' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(control).toHaveAttribute('data-choice', 'basic');
  await expect(control.getByRole('listbox')).toBeHidden();
});
