import { expect, test } from '@playwright/test';

test('pastes an external CCG derivation and retains it when a later import fails', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const form = page.locator('.tree-form .setting-trigger');
  await expect(source).toBeEnabled();
  await source.fill(String.raw`ID=example.1 PARSER=GOLD NUMPARSE=1
(<T S[dcl] 1 2> (<L NP PRP PRP She NP>) (<L S[dcl]\NP VBD VBD left S[dcl]\NP>) )`);
  await source.press('Enter');
  const word = page.getByRole('treeitem', { name: String.raw`left S[dcl]\NP`, exact: true });
  await expect(word).toBeVisible();
  await expect(form).toHaveAttribute('data-value', 'ccg');
  await expect(page.locator('#tree-generated-note')).toHaveCount(0);
  await source.fill('(<T S[dcl] 0 2> (<L NP PRP PRP They NP>) )');
  await source.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(word).toBeVisible();
  await expect(form).toHaveAttribute('data-value', 'ccg');
});

test('retains a copied derivation but accepts a new ordinary bracket tree', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => { Reflect.set(window, 'ccgCopy', text); } },
    });
  });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const form = page.locator('.tree-form .setting-trigger');
  await source.fill('(<T S 1 2> (<L NP PRP PRP We NP>) (<L S\\NP VBP VBP agree S\\NP>) )');
  await source.press('Enter');
  await expect(form).toHaveAttribute('data-value', 'ccg');
  await page.getByRole('button', { name: '复制文本' }).click();
  await page.waitForFunction(() => Reflect.get(window, 'ccgCopy'));
  const brackets = await page.evaluate(() => Reflect.get(window, 'ccgCopy') as string);
  expect(brackets).toContain('agree|');
  await source.fill(brackets);
  await source.press('Enter');
  await expect(page.locator('.tree-board')).not.toHaveAttribute('aria-busy', 'true');
  await expect(form).toHaveAttribute('data-value', 'ccg');
  await expect(page.getByRole('treeitem')).toHaveCount(3);
  await source.fill('[NP [NN "word|meaning"]]');
  await source.press('Enter');
  await expect(form).toHaveAttribute('data-value', 'constituency');
  await expect(page.getByRole('treeitem', { name: 'word meaning', exact: true })).toBeVisible();
});

test('copies and redraws a single lexical CCG node containing an email address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await source.fill('(<L NP NNP NNP alice@example.org NP>)');
  await source.press('Enter');
  const word = page.getByRole('treeitem', { name: 'alice@example.org NP', exact: true });
  await expect(word).toBeVisible();
  await page.getByRole('button', { name: '复制文本' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('alice@example.org');
  await expect(page.getByText('已复制。')).toHaveCount(0);
  await source.fill(await page.evaluate(() => navigator.clipboard.readText()));
  await source.press('Enter');
  await expect(word).toBeVisible();
  await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value', 'ccg');
  await expect(page.getByRole('treeitem')).toHaveCount(1);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
