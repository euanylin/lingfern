import { expect, test } from '@playwright/test';
import { initialDisplay } from '../../src/shared/tree-theory';

for (const viewport of [{ width: 1120, height: 900 }, { width: 390, height: 320 }]) test(`node menu movement actions at ${viewport.width}x${viewport.height}`, async ({ page }) => {
  await page.setViewportSize(viewport);
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('(Root (A₁) (t₁) (B) (C))');
  await source.press('Enter');
  const a = page.getByRole('treeitem', { name: 'A₁', exact: true });
  const openNodeMenu = async (name: string) => {
    const node = page.getByRole('treeitem', { name, exact: true });
    await node.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    // Settle queued native scroll events before opening a scroll-dismissed menu.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const box = (await node.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  };
  const firstPosition = page.evaluate(() => new Promise<number[]>(resolve => {
    const observer = new MutationObserver(() => {
      const rect = document.querySelector('.tree-node-menu')?.getBoundingClientRect();
      if (rect) { observer.disconnect(); resolve([rect.x, rect.y]); }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }));
  await openNodeMenu('A₁');
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: '添加子节点', exact: true })).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: '删除节点', exact: true })).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: '右移', exact: true })).toBeFocused();
  await expect(menu.locator('button')).toHaveText(['添加子节点', '添加同级', '左移', '右移', '移位', '取消移位', '删除节点']);
  const move = menu.getByRole('menuitemcheckbox', { name: '移位', exact: true });
  await expect(move).toHaveAttribute('aria-checked', 'false');
  const box = (await menu.boundingBox())!;
  expect(await firstPosition).toEqual([box.x, box.y]);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  await move.focus();
  await move.press('Enter');
  await expect(menu).toHaveCount(0);
  const toolbar = page.locator('.tree-actions').getByRole('button', { name: '移位', exact: true });
  await expect(toolbar).toHaveAttribute('aria-pressed', 'true');
  await openNodeMenu('A₁');
  await expect(move).toHaveAttribute('aria-checked', 'true');
  await move.click();
  await expect(toolbar).toHaveAttribute('aria-pressed', 'false');
  await openNodeMenu('C');
  await expect(menu.getByRole('menuitem', { name: '取消移位', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await openNodeMenu('A₁');
  await menu.getByRole('menuitem', { name: '取消移位', exact: true }).click();
  await expect(page.getByRole('treeitem', { name: 'A', exact: true })).toHaveCount(1);
  await expect(page.getByRole('treeitem', { name: 'B', exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(a).toHaveCount(1);
  await expect(page.getByRole('treeitem',{name:'t₁',exact:true})).toHaveCount(1);
});

test('touch opens the node menu only after a stationary long press', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'zh-CN', hasTouch: true, viewport: { width: 390, height: 800 } });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  try {
    await page.goto('/library/trees');
    const source = page.locator('#tree-source');
    await expect(source).toBeEnabled();
    await source.fill('(Root (A₁) (t₁) (B) (C))');
    await source.press('Enter');
    const point = async (name: string) => {
      const node = page.getByRole('treeitem', { name, exact: true });
      await node.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const box = (await node.boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const start = async (name: string) => {
      const position = await point(name);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...position }] });
      return position;
    };
    const end = () => session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const tapPoint = await point('A₁');
    await page.touchscreen.tap(tapPoint.x, tapPoint.y);
    await page.waitForTimeout(650);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await start('A₁');
    await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await page.waitForTimeout(650);
    await expect(page.getByRole('menu')).toHaveCount(0);
    const position = await start('A₁');
    const scroll = await page.evaluate(() => scrollY);
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: position.x, y: position.y - 80 }] });
    await page.waitForTimeout(650);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await end();
    expect(await page.evaluate(() => scrollY)).toBe(scroll);
    const x = (await page.locator('.tree-scroll').boundingBox())!.x + 8;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y: position.y }] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x, y: position.y - 80 }] });
    await end();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scroll);
    const multi = await start('A₁');
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...multi }, { id: 2, x: multi.x + 60, y: multi.y + 30 }] });
    await page.waitForTimeout(650);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await end();
    await start('A₁');
    await expect(page.getByRole('menu', { name: 'A₁', exact: true })).toBeVisible();
    await end();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('menuitem', { name: '取消移位', exact: true })).toBeVisible();
    await page.getByRole('menuitemcheckbox', { name: '移位', exact: true }).tap();
    await expect(page.locator('.tree-actions').getByRole('button', { name: '移位', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await start('C');
    await expect(page.getByRole('menu', { name: 'C', exact: true })).toBeVisible();
    await end();
    await expect(page.getByRole('menuitemcheckbox', { name: '移位', exact: true })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByRole('menuitem', { name: '取消移位', exact: true })).toHaveCount(0);
    await page.getByRole('menuitemcheckbox', { name: '移位', exact: true }).tap();
    await expect(page.locator('.tree-actions').getByRole('button', { name: '移位', exact: true })).toHaveAttribute('aria-pressed', 'false');
  } finally { await context.close(); }
});

test('tree shortcuts follow menu order and leave text entry alone', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const label = page.locator('#tree-label');
  const board = page.locator('.tree-scroll');
  const nodes = page.getByRole('treeitem');
  const node = (name: string) => page.getByRole('treeitem', { name, exact: true });
  const help = page.getByRole('dialog', { name: '快捷键' });

  await source.fill('(Root (A₁) (t₁) (B) (C))');
  await source.press('Enter');
  await source.press('8');
  await expect(source).toHaveValue('(Root (A₁) (t₁) (B) (C))8');
  await expect(help).toHaveCount(0);

  const traceIsLeft = () => nodes.evaluateAll(elements => {
    const left = (label: string) => (elements.find(element => element.getAttribute('aria-label') === label) as HTMLElement).offsetLeft;
    return left('t₁') < left('A₁');
  });
  await node('t₁').click();
  await page.keyboard.press('3');
  await expect.poll(traceIsLeft).toBe(true);
  await page.keyboard.press('4');
  await expect.poll(traceIsLeft).toBe(false);
  await page.keyboard.press('5');
  const mode = page.locator('.tree-actions').getByRole('button', { name: '移位', exact: true });
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('6');
  await expect(nodes).toHaveText(['Root', 'A', 'B', 'C']);
  await page.keyboard.press('5');
  await expect(mode).toHaveAttribute('aria-pressed', 'false');

  await board.focus();
  await board.dispatchEvent('keydown', { key: '7', bubbles: true, isComposing: true });
  await expect(node('B')).toHaveCount(1);
  await page.keyboard.press('2');
  await expect(label).toBeFocused();
  await expect(nodes).toHaveCount(5);
  await label.press('7');
  await expect(label).toHaveValue(/7/);
  await expect(nodes).toHaveCount(5);
  await board.focus();
  await page.keyboard.press('7');
  await expect(nodes).toHaveCount(4);

  await node('C').click();
  await page.keyboard.press('1');
  await expect(nodes).toHaveCount(5);
  await board.press('9');
  await expect(nodes).toHaveCount(4);
  await board.press('0');
  await expect(nodes).toHaveCount(5);
  await node('A').dblclick();
  const inline = page.getByRole('textbox', { name: 'A', exact: true });
  await expect(inline).toBeFocused();
  for (const digit of ['8', '9', '0']) await inline.press(digit);
  await expect(inline).toHaveValue('890');
  await expect(help).toHaveCount(0);
  await inline.press('Escape');

  await board.focus();
  await board.press('8');
  await expect(help.locator('kbd')).toHaveText(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);
  await expect(help.locator('dd')).toHaveText(['添加子节点', '添加同级', '左移', '右移', '移位', '取消移位', '删除节点', '快捷键', '撤销', '重做']);
  await page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
  await expect(board).toBeFocused();
  await page.getByRole('button', { name: '全屏', exact: true }).click();
  await page.keyboard.press('8');
  await expect(help).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
  await expect(page.locator('.tree-frame')).toHaveAttribute('data-expanded', '');
});

test('releasing a held 8 closes help and tapping 8 toggles it', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const fullscreen = page.getByRole('button', { name: '全屏', exact: true });
  const help = page.getByRole('dialog', { name: '快捷键' });
  await fullscreen.click();
  await page.keyboard.down('8');
  await expect(help).toBeVisible();
  // Cross the hold threshold without relying on OS key repeat.
  await page.waitForTimeout(550);
  await page.keyboard.down('8');
  await expect(help).toBeVisible();
  await page.keyboard.up('8');
  await expect(help).toHaveCount(0);
  await expect(page.locator('.tree-frame')).toHaveAttribute('data-expanded', '');

  await page.keyboard.press('8');
  await expect(help).toBeVisible();
  await page.keyboard.press('8');
  await expect(help).toHaveCount(0);
  await expect(page.getByRole('button', { name: '退出全屏', exact: true })).toBeFocused();
  await expect(page.locator('.tree-frame')).toHaveAttribute('data-expanded', '');
});

test('editor history, motion and Escape respect the active surface', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const board = page.locator('.tree-scroll');
  const mode = page.locator('.tree-actions').getByRole('button', { name: '移位', exact: true });
  const exportButton = page.locator('.tree-save-actions').getByRole('button', { name: '导出' });
  await expect(source).toBeEnabled();
  await source.fill('(Root (A₁) (t₁))');
  await source.press('Enter');
  await page.getByRole('treeitem', { name: 'A₁', exact: true }).click();
  await page.keyboard.press('6');
  await expect(page.locator('#tree-label')).toHaveValue('A');
  await page.locator('.desktop-nav a').first().press('Control+z');
  await expect(page.getByRole('treeitem', { name: 'A', exact: true })).toBeVisible();
  await board.press('Control+z');
  await expect(page.locator('#tree-label')).toHaveValue('A₁');
  await mode.click();
  await exportButton.click();
  const dialog = page.getByRole('dialog', { name: '导出' });
  await dialog.click({ position: { x: 10, y: 10 } });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(exportButton).toBeFocused();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tree-frame')).toHaveCSS('animation-name', 'none');
});

test('cancelling an inline rename preserves redo and returns focus to the node', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  const reference = page.locator('#tree-generated-reference');
  const exampleWord = page.getByRole('treeitem', { name: 'uncle', exact: true });
  await expect(reference).toBeVisible();
  await exampleWord.dblclick();
  await page.locator('.tree-node-edit').fill('relative');
  await page.locator('.tree-node-edit').press('Escape');
  await expect(exampleWord).toBeFocused();
  await expect(reference).toBeVisible();
  await expect(page.getByRole('button', { name: '撤销', exact: true })).toBeDisabled();
  await page.reload();
  await expect(reference).toBeVisible();
  await expect(exampleWord).toBeVisible();
  await source.fill('(Root (A) (B))');
  await source.press('Enter');
  const node = page.getByRole('treeitem', { name: 'A', exact: true });
  await node.click();
  const label = page.locator('#tree-label');
  await label.fill('Renamed');
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await node.dblclick();
  const inline = page.locator('.tree-node-edit');
  await inline.fill('Temporary');
  await inline.press('Escape');
  await expect(node).toBeFocused();
  await expect(label).toHaveValue('A');
  await node.press('Control+Shift+z');
  await expect(page.getByRole('treeitem', { name: 'Renamed' })).toBeVisible();
});

test('keyboard rename history restores the committed label after clearing the field', async ({ page }) => {
  await page.goto('/library/trees');
  const label = page.locator('#tree-label');
  const node = (name: string) => page.getByRole('treeitem', { name, exact: true });
  const generated = page.locator('#tree-generated-reference');
  await node('uncle').click();
  await label.press('End');
  await label.press('Space');
  await expect(label).toHaveValue('uncle ');
  await expect(generated).toBeVisible();
  await expect(page.getByRole('button', { name: '撤销', exact: true })).toBeDisabled();

  await label.press('ControlOrMeta+a');
  await label.press('Backspace');
  await label.pressSequentially('new name');
  await expect(node('new name')).toHaveAttribute('aria-selected', 'true');
  await label.press('Control+z');
  await expect(node('uncle')).toHaveAttribute('aria-selected', 'true');
  await expect(label).toHaveValue('uncle');
  await expect(generated).toBeVisible();

  await node('uncle').press('Enter');
  const inline = page.locator('.tree-node-edit');
  await inline.press('Backspace');
  await inline.pressSequentially('temp');
  await inline.press('Escape');
  await expect(node('uncle')).toBeFocused();
  await expect(label).toHaveValue('uncle');
  await page.keyboard.press('Control+Shift+z');
  await expect(node('new name')).toHaveAttribute('aria-selected', 'true');
  await expect(label).toHaveValue('new name');
});

test('renaming then selecting another node keeps the active label in sync', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('[Root First Last]');
  await source.press('Enter');
  const node = (name: string) => page.getByRole('treeitem', { name, exact: true });
  await node('First').dblclick();
  await page.locator('.tree-node-edit').fill('Renamed');
  await node('Last').click();
  await expect(page.locator('#tree-label')).toHaveValue('Last');
  await expect(node('Renamed')).toBeVisible();
  await node('Last').dblclick();
  await page.locator('.tree-symbols button').last().focus();
  await page.keyboard.press('Tab');
  await expect(source).toBeFocused();
  await expect(page.locator('.tree-node-edit')).toHaveCount(0);
});

test('short-screen help scrolls by keyboard and a resized node menu restores its invoker', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 320 });
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const node = page.getByRole('treeitem').first();
  await node.press('Shift+F10');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.setViewportSize({ width: 389, height: 320 });
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(node).toBeFocused();
  await page.keyboard.press('8');
  const help = page.locator('.tree-shortcuts-dialog');
  await expect(help.getByRole('button')).toBeFocused();
  await page.keyboard.press('Tab');
  const list = help.locator('dl');
  await expect(list).toBeFocused();
  await page.keyboard.press('End');
  await expect.poll(() => list.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(2);
  await page.keyboard.press('8');
  await expect(node).toBeFocused();
});

test('tree navigation exposes only visible levels and distinguishes identical leaves', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill(JSON.stringify({
    root: 'root',
    analysis: { mode: 'syntax', language: 'en', original: 'sample', convention: 'standard',
      display: { ...initialDisplay, unary: false, intermediate: false } },
    nodes: [
      { id: 'root', label: 'Root', children: ['a', 'bar'] },
      { id: 'a', label: 'Branch', children: ['hidden', 'x'] },
      { id: 'bar', label: 'V′', children: ['y', 'b'] },
      { id: 'hidden', label: 'Unary', children: ['first'] },
      { id: 'b', label: 'Branch', children: ['second', 'z'] },
      { id: 'first', label: 'word', children: [] },
      { id: 'second', label: 'word', children: [] },
      ...['x', 'y', 'z'].map(id => ({ id, label: id, children: [] })),
    ],
  }));
  await source.press('Enter');
  const nodes = page.getByRole('treeitem');
  const item = (name: string) => page.getByRole('treeitem', { name, exact: true });
  const root = item('Root'), left = item('Branch').first(), right = item('Branch').last();
  const first = item('word').first(), second = item('word').last();
  await expect(root).toHaveAttribute('aria-level', '1');
  await expect(nodes).toHaveCount(8);
  await expect(item('Unary')).toHaveCount(0);
  await expect(item('V′')).toHaveCount(0);
  await expect(left).toHaveAttribute('aria-expanded', 'true');
  await expect(right).toHaveAttribute('aria-posinset', '3');
  await expect(right).toHaveAttribute('aria-setsize', '3');
  await expect(first).toHaveAttribute('aria-level', '3');
  await expect(first).toHaveAttribute('aria-posinset', '1');
  await expect(first).toHaveAttribute('aria-setsize', '2');
  await expect(first).not.toHaveAttribute('aria-expanded');
  await expect(first).toHaveAccessibleDescription('Branch · 1/2');
  await expect(second).toHaveAccessibleDescription('Branch · 2/2');

  await root.press('ArrowRight');
  await expect(left).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(first).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(first).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(item('x')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(item('y')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(root).toBeFocused();
  await page.keyboard.press('End');
  await expect(item('z')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(second).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(right).toBeFocused();
  await page.keyboard.press('Home');
  await expect(root).toBeFocused();
  await root.dispatchEvent('keydown', { key: 'ArrowDown', bubbles: true, isComposing: true });
  await expect(root).toBeFocused();
  await expect(root).toHaveAttribute('aria-selected', 'true');
});

test('tree navigation follows displayed dependency order and exposes arc labels', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill(JSON.stringify({
    root: 'head', kind: 'dependency', nodes: [
      { id: 'head', label: 'saw', order: 2, children: ['object', 'subject'] },
      { id: 'object', label: 'Kim', order: 3, role: 'obj', children: [] },
      { id: 'subject', label: 'Kim', order: 1, role: 'nsubj', children: [] },
    ],
  }));
  await source.press('Enter');
  const head = page.getByRole('treeitem', { name: 'saw', exact: true });
  const names = page.getByRole('treeitem', { name: 'Kim', exact: true });
  await expect(names.first()).toHaveAccessibleDescription('saw · nsubj · 1/2');
  await expect(names.last()).toHaveAccessibleDescription('saw · obj · 2/2');
  await head.press('ArrowRight');
  await expect(names.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(names.last()).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(head).toBeFocused();
});

test('tree navigation keeps a movement origin selected and reveals zoomed destinations', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('(Root (A) (B) (C) (D) (E) (F) (G) (H))');
  await source.press('Enter');
  const item = (name: string) => page.getByRole('treeitem', { name, exact: true });
  const canvas = page.locator('.tree-scroll');
  await item('A').click();
  await item('A').press('5');
  await canvas.press('+');
  await canvas.press('+');
  await expect(canvas).toHaveAttribute('data-sideways', '');
  await item('A').press('End');
  await expect(item('H')).toBeFocused();
  await expect(item('H')).toBeInViewport({ ratio: 0.99 });
  await expect(item('A')).toHaveAttribute('aria-selected', 'true');
  await expect(canvas).toHaveJSProperty('scrollLeft', 0);
  await page.keyboard.press('Enter');
  await expect(item('t₁')).toBeVisible();
  await expect(item('A₁')).toHaveAttribute('aria-selected', 'true');
});

test('node shortcuts act on the keyboard-focused node after Tab and Undo', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('[Root A B]');
  await source.press('Enter');
  const node = (name: string) => page.getByRole('treeitem', { name, exact: true });
  await node('A').click();
  await page.keyboard.press('Tab');
  await expect(node('B')).toBeFocused();
  await page.keyboard.press('7');
  await expect(node('B')).toHaveCount(0);
  await expect(node('A')).toBeVisible();
  await node('A').press('9');
  await expect(node('A')).toBeFocused();
  await expect(node('B')).toBeVisible();
  await page.keyboard.press('7');
  await expect(page.getByRole('treeitem')).toHaveText(['Root', 'B']);
});

test('repeated lexical subscripts alone cannot authorize cancelling a movement',async({page})=>{
  await page.goto('/library/trees');
  const source=page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('(Root (A₁) (B₁) (C))');
  await source.press('Enter');
  const a=page.getByRole('treeitem',{name:'A₁',exact:true});
  await a.click({button:'right'});
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menuitem',{name:'取消移位',exact:true})).toHaveCount(0);
  await page.keyboard.press('Escape');
  await a.click();
  await page.keyboard.press('6');
  await expect(page.getByRole('treeitem')).toHaveText(['Root','A₁','B₁','C']);
  await expect(page.locator('.tree-movement-index')).toHaveCount(0);
});
