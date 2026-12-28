import { expect, test } from '@playwright/test';

for (const locale of ['zh-CN', 'de', 'ar']) test(`tree settings and editing groups fill their rows in ${locale}`, async ({ browser }) => {
  const page = await browser.newPage({ locale, reducedMotion: 'reduce', viewport: { width: 315, height: 680 } });
  try {
    await page.goto('/library/trees');
    const source = page.locator('#tree-source:enabled');
    await source.fill('He killed the girl with the gun');
    await source.press('Enter');
    const candidate = page.locator('.structure-candidate .button');
    await expect(candidate).toContainText('with the gun');
    for (const [width, height] of [[315,680], [390,844], [568,320], [768,1024], [915,412], [1440,900]]) {
      await page.setViewportSize({ width, height });
      const layout = await page.locator('.tree-page').evaluate(root => {
        const frame = root.getBoundingClientRect();
        const rows = new Map<number, DOMRect[]>();
        for (const control of root.querySelectorAll('.structure-mode button,.tree-toolbar button')) {
          const box = control.getBoundingClientRect();
          const center = Math.round(box.y + box.height / 2);
          const row = rows.get(center) ?? [];
          row.push(box);
          rows.set(center, row);
        }
        const groups = [...rows.values()].map(row => row.sort((a,b) => a.left - b.left));
        return {
          counts: groups.map(row => row.length),
          fits: groups.flat().every(box => box.width >= 44 && box.height >= 44 && box.left >= frame.left - 1 && box.right <= frame.right + 1),
          aligned: groups.slice(1).every(row => Math.abs(row[0].left - frame.left) < 1 && Math.abs(row.at(-1)!.right - frame.right) < 1),
          gaps: groups.every(row => row.slice(1).every((box,i) => Math.abs(box.left - row[i].right - 8) < 1)),
        };
      });
      expect(layout, String(width)).toMatchObject({ fits:true, aligned:true, gaps:true });
      if (width === 315) {
        expect(layout.counts.slice(-5)).toEqual([3,1,3,3,4]);
        if (locale === 'zh-CN') expect(layout.counts).toEqual([2,3,1,3,3,4]);
      }
    }
    await page.setViewportSize({ width: 315, height: 680 });
    const longLabel = await candidate.evaluate(button => {
      const text = button.querySelector('bdi')!;
      const original = text.textContent;
      const height = button.clientHeight;
      text.textContent = original!.repeat(20);
      const stable = button.clientHeight === height && button.scrollWidth <= button.clientWidth + 1;
      text.textContent = original;
      return stable;
    });
    expect(longLabel).toBe(true);
    await candidate.click();
    await expect(page.locator('.structure-candidate [role=listbox]')).toBeInViewport({ratio:1});
    await page.keyboard.press('Escape');
    await expect(candidate).toBeFocused();
  } finally { await page.close(); }
});

test('both tree modes keep editing, movement and utility buttons in the same order', async ({ page }) => {
  await page.setViewportSize({ width: 315, height: 740 });
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const title = page.locator('.structure-mode h1 button');
  const form = page.locator('.tree-form .setting-trigger');
  await expect(form).toHaveText('成分树');
  await expect(page.locator('.structure-options button')).toHaveText([/^理论/, /^算法/, '样式']);
  for (const mode of ['句法树', '形态树']) {
    if (mode === '形态树') {
      await title.click();
      await page.getByRole('option', { name: mode, exact: true }).click();
      await expect(form).toHaveCount(0);
      await expect(page.locator('.structure-options button')).toHaveText([/^理论/]);
    }
    await expect(title).toHaveAccessibleName(mode);
    const rows = await page.locator('.tree-toolbar button').evaluateAll(buttons => {
      const groups = new Map<number, string[]>();
      for (const button of buttons) {
        const top = Math.round(button.getBoundingClientRect().top);
        const row = groups.get(top) ?? [];
        row.push(button.getAttribute('aria-label') ?? button.textContent!);
        groups.set(top, row);
      }
      return [...groups.values()];
    });
    expect(rows).toEqual([
      ['添加子节点', '添加同级', '删除节点'],
      mode === '句法树' ? ['左移', '右移', '移位'] : ['左移', '右移'],
      ['撤销', '重做', '快捷键', '清空'],
    ]);
    const utilities = page.locator('.tree-history button');
    await expect(utilities.locator('svg[aria-hidden=true]')).toHaveCount(4);
    const widths = await utilities.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().width));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(1);
    const shortcuts = page.getByRole('button', { name: '快捷键', exact: true });
    await expect(shortcuts).toHaveText('');
    await expect(shortcuts).toHaveAttribute('title', '快捷键');
    await shortcuts.click();
    await expect(page.getByRole('dialog', { name: '快捷键' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(shortcuts).toBeFocused();
  }
});

test('the docked AI controls stay in view beside the full-width symbol and source rows', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 748 });
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  await page.locator('.writing-agent-trigger').click();
  const divider = page.locator('.structure-workspace .writing-resizer');
  const agent = page.locator('.structure-agent');
  await expect(agent.locator('.writing-compose-actions .writing-add-model')).toBeVisible();
  await agent.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  const controls = () => Promise.all(['.writing-dismiss', '.writing-chat-compose'].map(selector => agent.locator(selector).boundingBox()));
  const original = await controls();
  await page.evaluate(() => scrollTo(0,document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  expect(await controls()).toEqual(original);
  await divider.hover();
  for (const key of ['Enter', 'Home', 'End']) {
    await divider.press(key);
    const [handle, panel, symbols, source, style] = await Promise.all([divider, agent,
      page.locator('.tree-symbols'), page.locator('#tree-source'), page.locator('.tree-style-trigger')].map(item => item.boundingBox()));
    expect(panel!.x + panel!.width).toBe(await page.evaluate(() => document.documentElement.clientWidth));
    expect(panel).toMatchObject({ y:0, height:748 });
    expect(handle).toMatchObject({ y:panel!.y, height:panel!.height });
    expect(handle!.x + handle!.width / 2).toBe(panel!.x);
    expect(symbols!.x + symbols!.width).toBeLessThanOrEqual(handle!.x);
    expect(style!.x + style!.width).toBeLessThanOrEqual(handle!.x);
    expect(source!.x).toBe(symbols!.x);
    expect(source!.width).toBe(symbols!.width);
  }
});

// Long interface labels must not turn the wrapped action row back into a long row plus one stray button.
for (const [locale, width, rows] of [['de-DE', 390, 2], ['ru-RU', 390, 2], ['de-DE', 1120, 1]] as const) test(`${locale} keeps ${rows} balanced action row(s) at ${width}px`, async ({ browser }) => {
  const context = await browser.newContext({ locale, viewport: { width, height: 900 } });
  const page = await context.newPage();
  try {
    await page.goto('/library/trees');
    const source = page.locator('#tree-source');
    await expect(source).toBeEnabled();
    await source.fill('the cat sat on the mat');
    await source.press('Enter');
    await source.click();
    const info = await page.evaluate(() => {
      const rowsOf = (root: Element) => {
        const tops = new Map<number, number>();
        for (const button of root.querySelectorAll('button')) {
          const top = Math.round(button.getBoundingClientRect().top);
          tops.set(top, (tops.get(top) ?? 0) + 1);
        }
        return [...tops.values()];
      };
      const buttons = [...document.querySelectorAll('.tree-actions:not(.tree-save-actions) button')];
      const symbols = document.querySelector('.tree-symbols')!;
      const symbolButtons = [...symbols.querySelectorAll('button')];
      return {
        rows: rowsOf(document.querySelector('.tree-actions:not(.tree-save-actions)')!),
        symbolRows: rowsOf(symbols),
        symbolWidths: [...new Set(symbolButtons.map(button => Math.round(button.getBoundingClientRect().width)))],
        widths: [...new Set(buttons.map(button => Math.round(button.getBoundingClientRect().width)))],
        labelOverflow: [...buttons, ...symbolButtons].filter(button => button.scrollWidth > button.clientWidth + 1).length,
        pageOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
      };
    });
    expect(info.rows).toHaveLength(rows);
    if (rows > 1) {
      expect(Math.max(...info.rows) - Math.min(...info.rows)).toBeLessThanOrEqual(1);
    }
    // The symbol row balances as 5 + 4 when narrow and stays in one row when wide.
    const symbolsBalanced = width > 620 ? info.symbolRows.length === 1 : info.symbolRows.join() === '5,4';
    expect(symbolsBalanced, `${locale}/${width} symbols ${info.symbolRows}`).toBe(true);
    expect(info.labelOverflow).toBe(0);
    expect(info.pageOverflow).toBe(true);
  } finally { await context.close(); }
});

for (const width of [320, 390, 640, 1120]) test(`copy/save/export and left/right stay grouped at ${width}px`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { Reflect.set(window, 'copiedTree', text); } } }));
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  await page.locator('#tree-source').fill('(Root (N token))');
  await page.locator('#tree-source').press('Enter');
  await expect(page.locator('.tree-board').getByRole('treeitem', { name: 'token', exact: true })).toBeVisible();
  const output = page.locator('.tree-save-actions');
  await expect(output.getByRole('button')).toHaveText(['复制文本', '保存', '导出']);
  const tops = await output.getByRole('button').evaluateAll(buttons => buttons.map(button => Math.round(button.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  // Read both positions in one frame. Removing the example hint can scroll the page.
  const directions = page.getByRole('button', { name: /^(左移|右移)$/ });
  await expect(directions).toHaveText(['左移', '右移']);
  const [left, right] = await directions.evaluateAll(buttons => buttons.map(button => {
    const { x, y } = button.getBoundingClientRect();
    return { x, y };
  }));
  expect(left.y).toBe(right.y);
  expect(right.x).toBeGreaterThan(left.x);
  const overflow = await page.locator('.tree-actions button').evaluateAll(buttons => buttons.some(button => button.scrollWidth > button.clientWidth + 1 || button.getBoundingClientRect().height < 44));
  expect(overflow).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await output.getByRole('button', { name: '复制文本', exact: true }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'copiedTree'))).toContain('token');
  await output.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('action-rows.png'), fullPage: true });
});

for (const width of [320, 390, 1120]) test(`movement toggle keeps its size and unlink shares its row at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  const placement = await page.locator('.tree-page').evaluate(root => {
    const frame = root.querySelector('.tree-frame')!.getBoundingClientRect();
    return { frameTop: frame.top, frameBottom: frame.bottom, editsBottom: root.querySelector('.tree-actions:not(.tree-save-actions)')!.getBoundingClientRect().bottom, symbolsBottom: root.querySelector('.tree-symbols')!.getBoundingClientRect().bottom, outputsTop: root.querySelector('.tree-save-actions')!.getBoundingClientRect().top };
  });
  const toolbarRows = await page.locator('.tree-toolbar').evaluate(root => {
    const history = root.querySelector('.tree-history')!.getBoundingClientRect();
    const edits = root.querySelector('.tree-actions')!.getBoundingClientRect();
    return { historyCenter: (history.top + history.bottom) / 2, historyTop: history.top, editBottom: edits.bottom, editCenter: (edits.top + edits.bottom) / 2 };
  });
  if (width === 1120) expect(toolbarRows.editCenter).toBeCloseTo(toolbarRows.historyCenter, 1);
  else expect(toolbarRows.historyTop).toBeGreaterThanOrEqual(toolbarRows.editBottom);
  expect(placement.editsBottom).toBeLessThanOrEqual(placement.frameTop);
  expect(placement.symbolsBottom).toBeGreaterThan(placement.frameBottom);
  expect(placement.outputsTop).toBeGreaterThanOrEqual(placement.frameBottom);
  const toolbarGaps = () => page.locator('.tree-toolbar').evaluate(root => {
    const rows = new Map<number, DOMRect[]>();
    for (const control of root.querySelectorAll('button')) {
      const box = control.getBoundingClientRect();
      const center = Math.round(box.top + box.height / 2);
      const row = rows.get(center) ?? [];
      row.push(box);
      rows.set(center, row);
    }
    return [...rows.values()].flatMap(row => {
      row.sort((a, b) => a.left - b.left);
      return row.slice(1).map((box, index) => box.left - row[index].right);
    });
  });
  const primaryControls = await page.locator('.tree-history button').evaluateAll(buttons =>
    buttons.map(button => {
      const box = button.getBoundingClientRect();
      return { center: Math.round(box.top + box.height / 2), height: box.height, left: box.left, right: box.right };
    }));
  expect(primaryControls).toHaveLength(4);
  expect(new Set(primaryControls.map(control => control.center)).size).toBe(1);
  expect(primaryControls.every(control => control.height >= 44 && control.left >= 0 && control.right <= width)).toBe(true);
  const clippedLabels = await page.locator('.tree-form .setting-trigger').evaluateAll(buttons =>
    buttons.filter(button => {
      const text = document.createRange();
      text.selectNodeContents(button.querySelector('bdi') ?? button);
      const bounds = button.getBoundingClientRect();
      return [...text.getClientRects()].some(rect => rect.left < bounds.left - 1 || rect.right > bounds.right + 1
        || rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1);
    }).length);
  expect(clippedLabels).toBe(0);
  const iconColors = await page.locator('.tree-history button svg').evaluateAll(icons => icons.map(icon => getComputedStyle(icon).stroke));
  expect(iconColors).toHaveLength(4);
  expect(new Set(iconColors).size).toBe(1);
  const normalGaps = await toolbarGaps();
  expect(normalGaps).toHaveLength(width === 1120 ? 9 : 7);
  for (const gap of normalGaps) expect(gap).toBeCloseTo(8, 1);
  await source.fill('(Root (A_1) (t_1))');
  await source.press('Enter');
  await page.getByRole('treeitem', { name: 'A₁', exact: true }).click();
  const toggle = page.getByRole('button', { name: '移位', exact: true });
  const unlink = page.getByRole('button', { name: '取消移位', exact: true });
  await toggle.scrollIntoViewIfNeeded();
  const dimensions = () => toggle.evaluate(button => ({ width: getComputedStyle(button).width, height: getComputedStyle(button).height }));
  const before = await dimensions();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(await dimensions()).toEqual(before);
  const a = (await toggle.boundingBox())!, b = (await unlink.boundingBox())!;
  expect(a.y).toBe(b.y);
  const positions = await page.locator('.tree-movement-actions button').evaluateAll(buttons => buttons.map(button => ({ top: button.getBoundingClientRect().top, width: button.getBoundingClientRect().width })));
  expect(positions).toHaveLength(4);
  expect(new Set(positions.map(position => position.top)).size).toBe(1);
  const indexedGaps = await toolbarGaps();
  expect(indexedGaps).toHaveLength(normalGaps.length + 1);
  for (const gap of indexedGaps) expect(gap).toBeCloseTo(8, 1);
  const checkEdges = async () => {
    const edges = await page.locator('.tree-actions:not(.tree-save-actions)').evaluate(root => {
      const first = root.querySelector('button')!.getBoundingClientRect();
      const third = root.querySelectorAll('.tree-node-actions > button')[2].getBoundingClientRect();
      const buttons = [...root.querySelectorAll('.tree-movement-actions button')];
      return { left: first.left, right: third.right, rowLeft: buttons[0].getBoundingClientRect().left, rowRight: buttons.at(-1)!.getBoundingClientRect().right, fonts: buttons.map(button => getComputedStyle(button).fontSize), widths: buttons.map(button => button.getBoundingClientRect().width) };
    });
    expect(edges.rowLeft).toBeCloseTo(edges.left, 1);
    expect(edges.rowRight).toBeCloseTo(edges.right, 1);
    return edges;
  };
  if (width < 620) {
    expect(new Set(positions.map(position => position.width)).size).toBeGreaterThan(1);
    expect((await checkEdges()).fonts).toEqual(['13px', '13px', '13px', '13px']);
  }
  expect(b.x).toBeGreaterThan(a.x);
  expect(a.height).toBeGreaterThanOrEqual(44);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  expect(await dimensions()).toEqual(before);
  await unlink.click();
  await expect(page.locator('.tree-movement-actions button')).toHaveCount(3);
  if (width < 620) {
    const normal = await checkEdges();
    expect(normal.fonts).toEqual(['14px', '14px', '14px']);
    expect(Math.max(...normal.widths) - Math.min(...normal.widths)).toBeLessThan(1);
  }
  expect(await page.locator('.tree-actions button').evaluateAll(buttons => buttons.some(button => button.scrollWidth > button.clientWidth + 1))).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('indexed French actions retain their text and touch targets across breakpoints', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'fr', viewport: { width: 1280, height: 800 } });
  try {
    await page.goto('/library/trees');
    const source = page.locator('#tree-source');
    await expect(source).toBeEnabled();
    await source.fill('[Root A_1 t_1]');
    await source.press('Enter');
    await page.getByRole('treeitem', { name: 'A₁', exact: true }).click();
    await expect(page.locator('.tree-movement-actions button')).toHaveCount(4);
    await source.fill('A sentence with several words to wrap on a narrow screen. '.repeat(2));
    for (const width of [320, 621, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const clipped = await page.locator('.tree-toolbar .tree-actions button').evaluateAll(buttons => buttons.filter(button => {
        const box = button.getBoundingClientRect(), range = document.createRange();
        range.selectNodeContents(button);
        return box.width < 44 || box.height < 44 || box.left < 0 || box.right > innerWidth ||
          [...range.getClientRects()].some(r => r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1);
      }).map(button => button.textContent));
      expect(clipped, String(width)).toEqual([]);
      await expect.poll(() => source.evaluate(field => Math.min(field.scrollHeight, parseFloat(getComputedStyle(field).maxHeight)) - field.clientHeight)).toBeLessThan(2);
    }
  } finally { await page.close(); }
});
