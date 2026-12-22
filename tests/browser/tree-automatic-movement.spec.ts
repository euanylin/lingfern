import { expect, test } from '@playwright/test';

test('a predicate question retains its wh and successive head movements through theory changes', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/trees');
  const input = page.locator('#tree-source');
  const board = page.locator('.tree-board');
  const tips = board.locator('.tree-movement-tip');
  const item = (name: string) => board.getByRole('treeitem', { name, exact: true });
  await input.fill('Who are you');
  await input.press('Enter');
  await expect(item('t₁')).toHaveCount(1);
  await page.locator('.tree-form .setting-trigger').click();
  await page.locator('[role=option][data-value=xbar]').click();
  await expect(item('NP₁')).toHaveCount(1);
  await expect(item('are₂')).toHaveCount(1);
  await expect(item('t₂')).toHaveCount(2);
  await expect(item('TP')).toHaveCount(1);
  await page.locator('.tree-style-trigger').click();
  await page.getByRole('checkbox', { name: '移位箭头' }).check();
  await expect(tips).toHaveCount(3);
  await board.screenshot({ path: info.outputPath('who-are-you.png') });
  await page.locator('.theory-trigger').click();
  const panel = page.locator('.theory-panel');
  await panel.getByRole('button', { name: /^预设/ }).click();
  await page.locator('[role=option][data-value=gb]').click();
  await panel.getByRole('button', { name: '应用到当前树' }).click();
  await expect(item('IP')).toHaveCount(1);
  await expect(tips).toHaveCount(4);
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(item('TP')).toHaveCount(1);
  await expect(tips).toHaveCount(3);
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect(tips).toHaveCount(4);
  await page.reload();
  await expect(item('IP')).toHaveCount(1);
  await expect(tips).toHaveCount(4);
  await page.locator('.tree-save-actions').getByRole('button', { name: '导出', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click();
  const svg = (await import('node:fs')).readFileSync((await (await download).path())!, 'utf8');
  expect(svg.match(/>t₂</gu)).toHaveLength(2);
  expect(svg).toContain('>IP<');
  expect(svg).toContain('>NP₁<');
});

test('movement arrow switch follows the draft without editing the generated tree', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/trees');
  const toggle = page.getByRole('checkbox', { name: '移位箭头' });
  const input = page.locator('#tree-source');
  const tips = page.locator('.tree-board .tree-movement-tip');
  const reference = page.locator('#tree-generated-reference');
  await page.locator('.tree-style-trigger').click();
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  await input.fill('I asked what she bought');
  await input.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'what', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'WHNP₁', exact: true })).toBeVisible();
  await expect(tips).toHaveCount(0);
  await toggle.press('Space');
  await expect(toggle).toBeChecked();
  await expect(tips).toHaveCount(1);
  await expect(reference).toBeVisible();
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(toggle).not.toBeChecked();
  await expect(tips).toHaveCount(0);
  await expect(page.locator('.tree-movement-index')).toHaveCount(2);
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect(tips).toHaveCount(1);
  await page.locator('.theory-trigger').click();
  const theory = page.locator('.theory-panel');
  await theory.getByText('显示', { exact: true }).click();
  const option = theory.getByRole('checkbox', { name: '箭头' });
  await expect(option).toBeChecked();
  await option.uncheck();
  await theory.locator('button.primary').click();
  await expect(toggle).not.toBeChecked();
  await expect(tips).toHaveCount(0);
  await expect(reference).toBeVisible();
  await toggle.check();
  await input.fill('the book I read was written by Mary');
  await input.press('Enter');
  await expect(tips).toHaveCount(2);
  await page.reload();
  await page.locator('.tree-style-trigger').click();
  await expect(toggle).toBeChecked();
  await expect(tips).toHaveCount(2);
  await expect(reference).toBeVisible();
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('arrows.png') });
  await input.fill('[S [NP Kim] [VP sleeps]]');
  await input.press('Enter');
  await expect(toggle).toHaveCount(0);
  await expect(tips).toHaveCount(0);
  await input.fill('[S who₁ [VP [V saw] t₁]]');
  await input.press('Enter');
  await expect(toggle).toBeChecked();
  await expect(tips).toHaveCount(1);
  await input.fill('[S Mary₁ [VP left₁]]');
  await input.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'left₁' })).toBeVisible();
  // Matching lexical subscripts alone don't specify an arrow direction.
  await expect(tips).toHaveCount(0);
  await input.fill('[S Mary_1 [VP left_1 ->1]]');
  await input.press('Enter');
  await expect(tips).toHaveCount(1);
  await toggle.uncheck();
  await expect(tips).toHaveCount(0);
  await toggle.check();
  await expect(tips).toHaveCount(1);
});

for (const width of [390, 1120]) test(`generates movement without manual linking at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  for (const [sentence, filler] of [
    ['the man who caught the ball is my uncle', 'WHNP₁'],
    ['the birds that grew tired fell', 'WHNP₁'],
    ['who wrote this letter', 'WHNP₁'],
    ['who do you think wrote the letter', 'WHNP₁'],
    ['what did Mary say John thought Bill bought', 'WHNP₁'],
    ['I know where she lives', 'WHADVP₁'],
    ['I asked to whom she spoke', 'WHPP₁'],
    ['the chair was sat on', 'NP₁'],
    ['which student won the prize', 'WHNP₁'],
    ['what has she written', 'WHNP₁'],
    ['who did you talk to', 'WHNP₁'],
    ['to whom did you speak', 'WHPP₁'],
    ['where did he put the book', 'WHADVP₁'],
    ['the city was founded', 'NP₁'],
    ['the students were given a test', 'NP₁'],
  ]) {
    await source.fill(sentence);
    await source.press('Enter');
    await expect(page.getByRole('treeitem', { name: sentence.split(' ').at(-1)!, exact: true })).toHaveCount(1);
    await expect(page.getByRole('treeitem', { name: filler, exact: true })).toHaveCount(1);
    await expect(page.getByRole('treeitem', { name: 't₁', exact: true })).toHaveCount(1);
    await expect(page.locator('.tree-board svg path')).toHaveCount(0);
    await expect(page.locator('.tree-actions').getByRole('button', { name: '移位', exact: true })).toHaveAttribute('aria-pressed', 'false');
  }
  if (width === 1120) {
    const toggle = page.getByRole('checkbox', { name: '移位箭头' });
    await page.locator('.tree-style-trigger').click();
    await toggle.check();
    for (const form of ['xbar', 'bare', 'ast', 'feature', 'ccg', 'dependency']) {
      await page.locator('.tree-form .setting-trigger').click();
      await page.locator(`[role=option][data-value=${form}]`).click();
      await expect(page.locator('.tree-form .setting-trigger')).toHaveAttribute('data-value', form);
      if (form === 'dependency' || form === 'ccg') await expect(toggle).toHaveCount(0);
      else await expect(toggle).toBeChecked();
      const traces = page.locator('.tree-board .tree-node').filter({ hasText: /^t[₁-₉]/u });
      await expect(page.locator('.tree-board .tree-movement-tip'), form).toHaveCount(await traces.count());
      if (form === 'ccg' || form === 'dependency') await expect(page.locator('.tree-board')).not.toContainText('t₁');
      else await expect(page.locator('.tree-board')).toContainText('t₁');
    }
  }
});

test('distinguishes coindexing from a licensed movement and preserves explicit drawing instructions', async ({ page }) => {
  await page.goto('http://127.0.0.1:8787/library/trees');
  const input=page.locator('#tree-source');
  const board=page.locator('.tree-board');
  const toggle=page.getByRole('checkbox',{name:'移位箭头'});
  await page.locator('.tree-style-trigger').click();
  await toggle.check();
  for (const [label,source,count] of [
    ['Kim','[S [TP [DP₁ Kim] [VP left]] [TP [DP Jo] [VP saw t₁]]]',0],
    ['Pat','[S [DP_i Pat] [VP [V saw] ⟨Jo⟩_i]]',0],
    ['Lee','[S [DP₁ Lee] [VP [V saw <-3] t₁]]',1],
    ['which','[CP [DP_i which] [TP [VP t_i] [CC and] [VP [V read] t_i]]]',2],
  ] as const) {
    await input.fill(source);
    await input.press('Enter');
    await expect(board.getByRole('treeitem',{name:label,exact:true})).toHaveCount(1);
    await expect(toggle).toHaveCount(count ? 1 : 0);
    await expect(board.locator('.tree-movement-line')).toHaveCount(count);
    await expect(board.locator('.tree-movement-tip')).toHaveCount(count);
  }
});

test('shows both passive WH steps and lets an author undo a letter-indexed movement', async ({ page }, info) => {
  await page.goto('http://127.0.0.1:8787/library/trees');
  const source=page.locator('#tree-source');
  const board=page.locator('.tree-board');
  const tips=board.locator('.tree-movement-tip');
  const item=(name:string)=>board.getByRole('treeitem',{name,exact:true});
  await source.fill('Who has been invited?');
  await source.press('Enter');
  await expect(item('WHNP₁')).toHaveCount(1);
  await expect(item('t₁')).toHaveCount(2);
  await page.locator('.tree-style-trigger').click();
  await page.getByRole('checkbox',{name:'移位箭头'}).check();
  await expect(tips).toHaveCount(2);
  await board.screenshot({path:info.outputPath('passive-chain.png')});
  await source.fill('What did John buy and Mary sell?');
  await source.press('Enter');
  await expect(item('sell')).toBeVisible();
  await expect(item('WHNP₁')).toHaveCount(1);
  await expect(item('t₁')).toHaveCount(2);
  await expect(tips).toHaveCount(2);
  await board.screenshot({path:info.outputPath('shared-object.png')});
  await source.fill('[S [NPᵢ [NNP Kim]] [VP [VBD arrived] ⟨Kim⟩ᵢ]]');
  await source.press('Enter');
  await expect(board.locator('.tree-movement-index')).toHaveText(['i','i']);
  await expect(tips).toHaveCount(1);
  await board.locator('.tree-node').filter({hasText:'⟨Kim⟩'}).click();
  await page.getByRole('button',{name:'取消移位',exact:true}).click();
  await expect(tips).toHaveCount(0);
  await expect(item('Kim')).toHaveCount(1);
  await expect(board.locator('.tree-movement-index')).toHaveCount(0);
  await page.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(tips).toHaveCount(1);
});

test('separates relative and passive movement through named save and SVG export', async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 900 });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  const arrows = page.locator('.tree-board svg path');
  await source.fill('I asked what she bought');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'what', exact: true })).toHaveCount(1);
  await expect(page.getByRole('treeitem', { name: 'WHNP₁', exact: true })).toHaveCount(1);
  await expect(arrows).toHaveCount(0);
  await source.fill('the letter from Mary was written by John');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'NP₁', exact: true })).toHaveCount(1);
  await expect(page.getByRole('treeitem', { name: 'Mary₁', exact: true })).toHaveCount(0);
  await source.fill('the book which John read was written by Mary');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'NP₂', exact: true })).toHaveCount(1);
  await expect(page.getByRole('treeitem', { name: 'WHNP₁', exact: true })).toHaveCount(1);
  await expect(arrows).toHaveCount(0);
  await source.fill('the book I read was written by Mary');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'I', exact: true })).toHaveCount(1);
  for (const name of ['NP₁','NP₂','t₁','t₂']) await expect(page.getByRole('treeitem', { name, exact: true })).toHaveCount(1);
  await expect(arrows).toHaveCount(0);
  await page.locator('.tree-save-actions').getByRole('button', { name: '保存', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('shared-chain');
  await dialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.goto('/library/trees?q=shared-chain');
  for (const name of ['NP₁','NP₂','t₁','t₂']) await expect(page.getByRole('treeitem', { name, exact: true })).toHaveCount(1);
  await expect(arrows).toHaveCount(0);
  await page.locator('.tree-save-actions').getByRole('button', { name: '导出', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: '保存', exact: true }).click();
  const file = await download;
  const svg = (await import('node:fs')).readFileSync((await file.path())!, 'utf8');
  expect(svg).not.toContain('<path');
  for (const name of ['NP₁','NP₂','t₁','t₂']) expect(svg).toContain('>'+name+'<');
});

test('unlinks a whole automatic WH phrase and restores edits through history and a named save', async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 900 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => { Reflect.set(window, 'copiedTree', text); } },
    });
  });
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const copy = async () => {
    await page.getByRole('button', { name: '复制文本', exact: true }).click();
    return page.evaluate(() => Reflect.get(window, 'copiedTree') as string);
  };
  await source.fill('Which book did Mary read');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'Which', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'WHNP₁', exact: true })).toBeVisible();
  const trace = page.getByRole('treeitem', { name: 't₁', exact: true });
  await expect(trace).toBeVisible();
  await trace.press('6');
  await expect(page.getByRole('treeitem', { name: 'Which', exact: true })).toBeVisible();
  const restored = await copy();
  expect(restored).toContain('[VP [VB read] [WHNP [WDT Which] [NOM [NN book]]]]');
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(trace).toBeVisible();
  await page.getByRole('button', { name: '重做', exact: true }).click();
  expect(await copy()).toBe(restored);
  const type = page.locator('.tree-form .setting-trigger');
  await type.click();
  await page.locator('[role=option][data-value=xbar]').click();
  await expect(type).toHaveAttribute('data-value', 'xbar');
  await expect(page.locator('.tree-page > p[role="status"]')).toHaveCount(0);
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  expect(await copy()).toBe(restored);
  await page.locator('.tree-save-actions').getByRole('button', { name: '保存', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('unlinked-wh-phrase');
  await dialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.goto('/library/trees?q=unlinked-wh-phrase');
  await expect(page.getByRole('treeitem', { name: 'Which', exact: true })).toBeVisible();
  expect(await copy()).toBe(restored);
});
