import { expect, test } from '@playwright/test';

for (const touch of [false, true]) test(`movement mode moves the subtree and leaves a trace with ${touch ? 'touch' : 'mouse'}`, async ({ browser }, info) => {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: touch ? 390 : 1120, height: 900 }, hasTouch: touch, colorScheme: touch ? 'dark' : 'light' });
  await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { Reflect.set(window, 'copiedMovementTree', text); } } }));
  const page = await context.newPage();
  try {
    await page.goto('/library/trees');
    const source = page.locator('#tree-source');
    await expect(source).toBeEnabled();
    await source.fill('(Root (A) (B) (C))');
    await source.press('Enter');
    const mode = page.getByRole('button', { name: '移位', exact: true });
    await mode.click();
    await expect(mode).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.tree-move-picker')).toHaveCount(0);
    const expectCopiedTree = async (text: string) => {
      await page.getByRole('button', { name: '复制文本', exact: true }).click();
      await expect.poll(() => page.evaluate(() => Reflect.get(window, 'copiedMovementTree'))).toBe(text);
    };
    const drag = async (from: string, to: string, cancel = false) => {
      const first = page.getByRole('treeitem', { name: from, exact: true });
      await first.scrollIntoViewIfNeeded();
      const a = (await first.boundingBox())!;
      const b = (await page.getByRole('treeitem', { name: to, exact: true }).boundingBox())!;
      const x = a.x + a.width / 2, y = a.y + a.height / 2;
      const endX = b.x + b.width / 2, endY = b.y + b.height / 2;
      if (touch) {
        const session = await context.newCDPSession(page);
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: endX, y: endY }] });
        await session.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] });
        await session.detach();
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(endX, endY, { steps: 8 });
        if (cancel) await page.keyboard.press('Escape');
        await page.mouse.up();
      }
    };
    if (touch) {
      const point = async (name: string, id: number) => {
        const box = (await page.getByRole('treeitem', { name, exact: true }).boundingBox())!;
        return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
      };
      const a = await point('A', 1), b = await point('B', 2), c = await point('C', 2);
      const pinch = await context.newCDPSession(page);
      const zoom = page.locator('.tree-zoom-level');
      const before = await zoom.textContent();
      await pinch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
      await pinch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a, b] });
      await pinch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [a, c] });
      await pinch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await pinch.detach();
      await expect(zoom).not.toHaveText(before!);
      await expect(page.getByRole('treeitem')).toHaveText(['Root', 'A', 'B', 'C']);
      await zoom.click();
    }
    await drag('A', 'B', true);
    await expect(page.getByRole('treeitem', { name: 'A', exact: true })).toHaveCount(1);
    if (!touch) await mode.click();
    await drag('A', 'B');
    await expect(page.getByRole('treeitem', { name: 'A₁', exact: true })).toBeVisible();
    await expect(page.getByRole('treeitem', { name: 't₁', exact: true })).toBeVisible();
    const marks = page.locator('.tree-movement-index');
    await expect(marks).toHaveCount(2);
    for (const name of ['A₁', 't₁']) {
      const node = page.getByRole('treeitem', { name, exact: true });
      await expect(node.locator('.tree-movement-index')).toHaveText('₁');
      const base = await node.evaluate(el=>getComputedStyle(el).color);
      await expect(node.locator('.tree-movement-index')).not.toHaveCSS('color',base);
    }
    await expect(mode).toHaveAttribute('aria-pressed', 'true');
    await expectCopiedTree('[Root t_1 [B A_1] C]');
    await expect(page.locator('.tree-board svg path')).toHaveCount(0);
    await expect(page.locator('.tree-board svg line')).toHaveCount(4);
    await page.getByRole('button', { name: '撤销', exact: true }).click();
    await expect(page.getByRole('treeitem', { name: 'A', exact: true })).toHaveCount(1);
    await page.getByRole('button', { name: '重做', exact: true }).click();
    await expect(page.getByRole('treeitem', { name: 'A₁', exact: true })).toHaveCount(1);
    const toggle = page.getByRole('checkbox', { name: '移位箭头' });
    await page.locator('.tree-style-trigger').click();
    await toggle.check();
    await expect(page.locator('.tree-board .tree-movement-tip')).toHaveCount(1);
    await expect(mode).toHaveAttribute('aria-pressed', 'true');
    await expectCopiedTree('[Root t_1 ->2 [B A_1] C]');
    await page.getByRole('button', { name: '取消移位', exact: true }).click();
    await expect(page.getByRole('treeitem', { name: 'B', exact: true })).toHaveCount(1);
    await expect(marks).toHaveCount(0);
    await expect(page.locator('.tree-board .tree-movement-tip')).toHaveCount(0);
    await expect(toggle).toHaveCount(0);
    await page.locator('.tree-style-trigger').click();
    // A drop onto the source itself must not create another movement or change the hierarchy.
    await drag('A', 'A');
    await expect(page.getByRole('treeitem', { name: 'A', exact: true })).toHaveCount(1);
    await mode.click();
    await expect(mode).toHaveAttribute('aria-pressed', 'false');
    if (touch) {
      await drag('A', 'C', true);
      await expectCopiedTree('[Root "A" "B" "C"]');
      await drag('A', 'C');
    } else {
      await page.getByRole('treeitem', { name: 'A', exact: true }).dragTo(page.getByRole('treeitem', { name: 'C', exact: true }));
    }
    await expectCopiedTree('[Root "B" "C" "A"]');
    if (touch) {
      await source.fill('(Root (A) (B (D)) (C))');
      await source.press('Enter');
      await drag('D', 'C');
      await expectCopiedTree('[Root "A" "B" [C D]]');
    }
    await page.screenshot({ path: info.outputPath('movement-mode.png'), fullPage: true });
    const dependency = '1 Cats 3 nsubj\n2 often 3 advmod\n3 play 0 root';
    await source.fill(dependency);
    await source.press('Enter');
    await drag('Cats', 'often');
    await expectCopiedTree('1 often 3 advmod\n2 Cats 3 nsubj\n3 play 0 root');
    const wordOrder = () => page.getByRole('treeitem').evaluateAll(items => items
      .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
      .map(item => item.textContent));
    expect(await wordOrder()).toEqual(['often', 'Cats', 'play']);
    await page.getByRole('treeitem', { name: 'often', exact: true }).click();
    await page.getByRole('button', { name: '添加同级', exact: true }).click();
    await expectCopiedTree('1 often 4 advmod\n2 X 4 dep\n3 Cats 4 nsubj\n4 play 0 root');
    expect(await wordOrder()).toEqual(['often', 'X', 'Cats', 'play']);
    await page.getByRole('button', { name: '撤销', exact: true }).click();
    await expectCopiedTree('1 often 3 advmod\n2 Cats 3 nsubj\n3 play 0 root');
    await page.getByRole('button', { name: '撤销', exact: true }).click();
    await expectCopiedTree(dependency);
  } finally { await context.close(); }
});

test('movement mode supports keyboard targets and Escape', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('(Root (A) (B))');
  await source.press('Enter');
  await page.getByRole('treeitem', { name: 'A', exact: true }).click();
  const mode = page.getByRole('button', { name: '移位', exact: true });
  await mode.click();
  await page.getByRole('treeitem', { name: 'B', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('treeitem', { name: 't₁', exact: true })).toHaveCount(1);
  await expect(page.locator('#tree-label')).toHaveValue('A₁');
  await page.keyboard.press('Escape');
  await expect(mode).toHaveAttribute('aria-pressed', 'false');
  await mode.click();
  await page.locator('.tree-clear').click();
  await expect(mode).toBeDisabled();
  await page.getByRole('button', { name: '添加子节点', exact: true }).click();
  await expect(mode).toBeEnabled();
  await expect(mode).toHaveAttribute('aria-pressed', 'false');
});

test('highlights the matching indices in a multiline label and its trace', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('["S" "who₁₂|Wh" t₁₂ CO₂]');
  await source.press('Enter');
  const board = page.getByRole('tree');
  await expect(board.locator('.tree-movement-index')).toHaveText(['₁₂', '₁₂']);
  await expect(board.getByRole('treeitem', { name: 'who₁₂ Wh', exact: true })).toBeVisible();
  await expect(board.getByRole('treeitem', { name: 'CO₂', exact: true }).locator('.tree-movement-index')).toHaveCount(0);
});

test('distinguishes lexical subscripts from generated movement indices', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  const board = page.getByRole('tree');
  const node = (name: string) => board.getByRole('treeitem', { name, exact: true });
  await source.fill('They measured CO₂ and H₂.');
  await source.press('Enter');
  await expect(node('H₂')).toBeVisible();
  await node('CO₂').click();
  await expect(board.locator('.tree-movement-index')).toHaveCount(0);
  await page.locator('.tree-style-trigger').click();
  const arrows = page.getByRole('checkbox', { name: '移位箭头' });
  await expect(arrows).toHaveCount(0);
  await expect(board.locator('.tree-movement-line')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '取消移位', exact: true })).toHaveCount(0);
  await source.fill('The model₃ we bought arrived.');
  await source.press('Enter');
  await expect(node('model₃')).toBeVisible();
  await arrows.check();
  await expect(node('NP₁').locator('.tree-movement-index')).toHaveText('₁');
  await expect(node('t₁').locator('.tree-movement-index')).toHaveText('₁');
  await expect(board.locator('.tree-movement-line')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })))).toBe(true);
  await page.reload();
  await expect(node('model₃')).toBeVisible();
  await expect(node('NP₁').locator('.tree-movement-index')).toHaveText('₁');
  await node('t₁').click();
  await page.getByRole('button', { name: '取消移位', exact: true }).click();
  await expect(node('model₃')).toBeVisible();
  await expect(board.locator('.tree-movement-index')).toHaveCount(0);
});

test('successive keyboard moves survive reload and can return to an intermediate trace', async ({ page }) => {
  await page.route(/\/src\/data\/treeDraft\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}
      const write = saveTreeDraft;
      saveTreeDraft = async (...args) => {
        if (window.holdRedo) {
          window.holdRedo = false;
          await new Promise(resolve => window.finishRedo = resolve);
        }
        return write(...args);
      };` });
  });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('[CP [TP [VP [NP the cat]]]]');
  await source.press('Enter');
  const node = (name: string) => page.getByRole('treeitem', { name, exact: true });
  await page.locator('.tree-actions').getByRole('button', { name: '移位', exact: true }).click();
  await node('NP').press('Space');
  await node('TP').press('Enter');
  await node('CP').press('Enter');
  await expect(node('t₁')).toHaveCount(2);
  await page.keyboard.press('6');
  await expect(page.getByRole('alert')).toContainText('多个语迹');
  await expect(node('t₁')).toHaveCount(2);
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(node('t₁')).toHaveCount(1);
  await page.evaluate(() => Reflect.set(window, 'holdRedo', true));
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect(node('t₁')).toHaveCount(2);
  const readyToLeave = () => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  expect(await readyToLeave()).toBe(false);
  await page.evaluate(() => Reflect.get(window, 'finishRedo')());
  await expect.poll(readyToLeave).toBe(true);
  await page.reload();
  await expect(node('t₁')).toHaveCount(2);
  const [lower, higher] = await node('t₁').evaluateAll(nodes => nodes.map(n => ({ id: n.getAttribute('data-tree-node'), y: n.getBoundingClientRect().y })).sort((a,b) => b.y - a.y));
  await page.locator('[data-tree-node="' + higher.id + '"]').click();
  await page.keyboard.press('6');
  await expect(node('t₁')).toHaveCount(1);
  await expect(page.locator('[data-tree-node="' + lower.id + '"]')).toBeVisible();
  await expect(page.locator('#tree-label')).toHaveValue('NP₁');
  await node('NP₁').click();
  await page.keyboard.press('6');
  await expect(node('t₁')).toHaveCount(0);
  await expect(node('NP')).toBeVisible();
});
