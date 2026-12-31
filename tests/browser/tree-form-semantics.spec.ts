import { expect, test } from '@playwright/test';
import { exampleSentence, exampleTree, labelLines, treeViews } from '../../src/shared/tree';
import { displaySyntax } from '../../src/shared/theory-view';

for (const width of [390, 1120]) test(`keeps checked analyses across all tree views at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  const cases = width === 390
    ? [exampleSentence]
    : [exampleSentence, 'what did you see', 'the book which I read is old', 'how old is she'];
  for (const sentence of cases) {
    if (await page.locator('.tree-form .setting-trigger').getAttribute('data-value') !== 'constituency') {
      await page.locator('.tree-form .setting-trigger').click();
      await page.locator('[role=option][data-value=constituency]').click();
    }
    await source.fill(sentence);
    await source.press('Enter');
    for (const form of treeViews) {
      if (await page.locator('.tree-form .setting-trigger').getAttribute('data-value') !== form) {
        await page.locator('.tree-form .setting-trigger').click();
        await page.locator(`[role=option][data-value=${form}]`).click();
      }
      await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value', form);
      await expect(page.getByRole('alert')).toHaveCount(0);
      if (sentence === exampleSentence) {
        const nodes = displaySyntax(exampleTree(form),true).nodes;
        const board = page.getByRole('tree');
        await expect(board.getByRole('treeitem')).toHaveText(nodes.map(node => labelLines(node.label).join('')));
        await expect(board.locator(form === 'dependency' ? '.tree-arrow' : 'svg line')).toHaveCount(nodes.length - 1);
        if (form === 'ccg' || form === 'dependency') {
          await page.locator('.tree-scroll').press('8');
          const help = page.locator('.tree-shortcuts-dialog');
          const keys = form === 'ccg' ? '12347890' : '123457890';
          await expect(help.locator('kbd')).toHaveText([...keys]);
          await page.keyboard.press('Escape');
          await expect(help).toHaveCount(0);
        }
        const ids = nodes.filter(node => form === 'dependency' || !node.children.length).map(node => node.id);
        const leaves = await board.getByRole('treeitem').evaluateAll((items, ids) => items
          .filter(item => ids.includes(item.getAttribute('data-tree-node') ?? ''))
          .map(item => { const { left, right } = item.getBoundingClientRect(); return { left, right }; }), ids);
        expect(leaves.every((leaf, index) => !index || leaves[index - 1].right <= leaf.left), form).toBe(true);
      }
      const heads = form === 'xbar' || form === 'bare';
      const expected = form === 'dependency' || form === 'ccg' ? 0 : heads ? sentence === 'how old is she' ? 3 : 2 : 1;
      await expect(page.getByRole('treeitem', { name: /^t[₀-₉]+(?: |$)/u }), `${sentence} ${form}`).toHaveCount(expected);
      if (form !== 'dependency') await expect(page.locator('.tree-board svg path')).toHaveCount(0);
      if (form === 'ccg') {
        await expect(page.getByRole('treeitem', { name: '?', exact: true })).toHaveCount(0);
        await expect(page.getByRole('treeitem', { name: 'S', exact: true }).first()).toBeVisible();
        await expect(page.locator('#tree-generated-note')).toHaveCount(0);
      }
      if (form === 'dependency' && sentence === 'how old is she') {
        await expect(page.locator('.tree-edge-label').filter({ hasText: /^cop$/u })).toHaveCount(1);
        await expect(page.locator('.tree-edge-label').filter({ hasText: /^nsubj$/u })).toHaveCount(1);
      }
    }
  }
});
