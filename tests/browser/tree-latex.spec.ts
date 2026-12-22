import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { languagePacks } from '../../src/locales';

async function selectLatex(page: Page) {
  const dialog = page.locator('.backup-export-dialog');
  await page.locator('.tree-save-actions button').last().click();
  await dialog.locator('.tree-format-suffix').click();
  await dialog.getByRole('option', { name: 'LaTeX', exact: true }).click();
  await expect(dialog.locator('.tree-format-suffix')).toHaveText('.tex');
  return dialog;
}

async function mockClipboard(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (text: string) => { sessionStorage.setItem('test-clipboard', text); },
    } });
  });
}

test('copy exports a snippet independently of file naming and download wraps it once', async ({ page }) => {
  await mockClipboard(page);
  await page.goto('/library/trees');
  const input = page.locator('#tree-source');
  await input.fill('[S [NP Kim] [VP sleeps]]');
  await input.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'sleeps' })).toBeVisible();
  const dialog = await selectLatex(page);
  const copy = dialog.getByRole('button', { name: '复制 LaTeX 代码' });
  await dialog.getByRole('textbox').fill('bad/name');
  await copy.click();
  await expect(dialog.getByRole('status')).toHaveText('已复制');
  const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(snippet).toMatch(/^\\begin\{forest\}[\s\S]*Kim[\s\S]*sleeps[\s\S]*\\end\{forest\}$/);
  const download = dialog.getByRole('button', { name: '下载' });
  await download.click();
  await expect(dialog.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  await dialog.getByRole('textbox').fill('Example.TEX');
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toBe('Example.tex');
  const tex = await readFile(await file.path(), 'utf8');
  expect(tex).toContain('\\usepackage[linguistics]{forest}');
  expect(tex).toContain('\\begin{document}\n' + snippet + '\n\\end{document}');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: '复制文本', exact: true }).click();
  expect(await page.evaluate(() => sessionStorage.getItem('test-clipboard'))).toBe('[S [NP Kim] [VP sleeps]]');
});

test('copy failure leaves export usable, and the legacy clipboard works inside the dialog', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const dialog = await selectLatex(page);
  const copy = dialog.getByRole('button', { name: '复制 LaTeX 代码' });
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw Error('denied'); } } });
  });
  await copy.click();
  await expect(dialog.getByRole('alert')).toHaveText('无法复制，请重试。');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = command => {
      const field = document.activeElement;
      return command === 'copy' && field instanceof HTMLTextAreaElement && !!field.closest('dialog') &&
        field.value.startsWith('\\begin{forest}') && field.selectionEnd === field.value.length;
    };
  });
  await copy.click();
  await expect(copy).toBeFocused();
  await expect(dialog.getByRole('status')).toHaveText('已复制');
  await dialog.locator('.tree-format-suffix').click();
  await dialog.getByRole('option', { name: 'JSON' }).click();
  await expect(copy).toHaveCount(0);
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: '保存' })).toBeVisible();
});

test('built app copies and downloads dependency code while offline', async ({ browser }, info) => {
  const page = await browser.newPage({ baseURL: 'http://127.0.0.1:8787', locale: 'zh-CN', reducedMotion: 'reduce' });
  try {
    await mockClipboard(page);
    await page.goto('/today');
    await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.context().setOffline(true);
    await page.goto('/library/trees');
    const input = page.locator('#tree-source');
    await input.fill('1 她 2 nsubj\n2 喜欢 0 root\n3 语言学 2 obj');
    await input.press('Enter');
    await expect(page.getByRole('treeitem', { name: '语言学' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: '移位箭头' })).toHaveCount(0);
    const dialog = await selectLatex(page);
    await dialog.getByRole('button', { name: '复制 LaTeX 代码' }).click();
    const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
    expect(snippet).toContain('\\depedge{2}{3}{obj}');
    const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '下载' }).click()]);
    await file.saveAs(info.outputPath('dependency.tex'));
    const doc = await readFile(await file.path(), 'utf8');
    expect(doc).toContain('\\usepackage{xeCJK}');
    expect(doc).toContain('\\usepackage{tikz-dependency}');
    expect(doc).toContain(snippet);
  } finally { await page.close(); }
});

test('all languages fit the LaTeX actions at touch width and copy morphology', async ({ browser }, info) => {
  test.setTimeout(120000);
  for (const [locale, pack] of Object.entries(languagePacks)) {
    const page = await browser.newPage({ locale, viewport: { width: 320, height: 670 }, hasTouch: true,
      colorScheme: ['zh-Hans', 'de', 'ar'].includes(locale) ? 'dark' : 'light', reducedMotion: 'reduce' });
    try {
      await mockClipboard(page);
      await page.goto('/library/trees');
      await page.locator('.tree-style-trigger').tap();
      const toggle = page.getByRole('checkbox', { name: pack.treeDiagram.movementArrows });
      await toggle.tap();
      await expect(toggle).toBeChecked();
      const heading = page.locator('.tree-style');
      expect(await heading.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        el.querySelector('.tree-style-checks .theory-check')!.getBoundingClientRect().height >= 44), locale).toBe(true);
      if (['zh-Hans', 'ar', 'de', 'en'].includes(locale)) await heading.screenshot({ path: info.outputPath('switch-' + locale + '.png') });
      const mode = page.locator('.structure-mode h1 button');
      await mode.tap();
      await page.locator('.structure-mode').getByRole('option', { name: pack.structure.morphology, exact: true }).tap();
      await expect(page.locator('#tree-source')).toHaveValue('ungrammatically');
      await expect(toggle).toHaveCount(0);
      const dialog = await selectLatex(page);
      const copy = dialog.getByRole('button', { name: pack.treeDiagram.copyLatex, exact: true });
      await expect(copy).toBeVisible();
      await expect(dialog.getByRole('button', { name: pack.treeDiagram.downloadTex, exact: true })).toBeVisible();
      expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && Array.from(el.querySelectorAll('.offline-remove-dialog-actions button')).every(b =>
        b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height >= 44)), locale).toBe(true);
      const actions = dialog.locator('.offline-remove-dialog-actions');
      expect(await actions.evaluate(el => {
        const [cancel, download] = el.querySelectorAll('button:not(.tree-copy-latex)');
        return cancel.getBoundingClientRect().top === download.getBoundingClientRect().top &&
          [cancel, download].every(button => {
            const range = document.createRange();
            range.selectNodeContents(button);
            return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size === 1;
          });
      }), locale).toBe(true);
      if (['zh-Hans', 'ar', 'de', 'en'].includes(locale)) await dialog.screenshot({ path: info.outputPath(locale + '.png') });
      await copy.tap();
      await expect(dialog.getByRole('status')).toHaveText(pack.treeDiagram.latexCopied);
      expect(await page.evaluate(() => sessionStorage.getItem('test-clipboard'))).toMatch(/^\\begin\{forest\}[\s\S]*ungrammatically\\\\/);
    } finally { await page.close(); }
  }
});

test('built exports preserve visible movement chains and mixed scripts in both the snippet and document', async ({ page }, info) => {
  await mockClipboard(page);
  await page.goto('http://127.0.0.1:8787/library/trees');
  const input = page.locator('#tree-source');
  const tree = {
    root: 'a', nodes: [
      { id: 'a', label: 'CP', children: ['b', 'c'] },
      { id: 'b', label: 'DP₁', children: ['d', 'e'] },
      { id: 'c', label: 'TP', children: ['f', 'g'] },
      { id: 'd', label: '哪本|どの|어느', children: [] },
      { id: 'e', label: '书|книга|كِتابٌ|किताब', children: [] },
      { id: 'f', label: 't₁', children: [] },
      { id: 'g', label: 'VP', children: ['h', 'i'] },
      { id: 'h', label: 'read', children: [] },
      { id: 'i', label: 't₁', children: [] },
    ],
    analysis: { original: 'synthetic source only', language: 'en', mode: 'syntax', convention: 'standard',
      display: { indices: true, arrows: true, copies: true, empty: true, unary: true, intermediate: true, heads: false, prime: 'prime' } },
  };
  await input.fill(JSON.stringify(tree));
  await input.press('Enter');
  await expect(page.locator('.tree-board')).toContainText('哪本');
  await page.locator('.tree-style-trigger').click();
  const toggle = page.getByRole('checkbox', { name: '移位箭头' });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(page.locator('.tree-board .tree-movement-line')).toHaveCount(0);
  const hidden = await selectLatex(page);
  await hidden.getByRole('button', { name: '复制 LaTeX 代码' }).click();
  const plain = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(plain).toContain('DP\\textsubscript{1}');
  expect(plain).not.toContain('\\draw');
  const [plainFile] = await Promise.all([page.waitForEvent('download'), hidden.getByRole('button', { name: '下载' }).click()]);
  expect(await readFile(await plainFile.path(), 'utf8')).toContain('\\begin{document}\n' + plain + '\n\\end{document}');
  await toggle.check();
  await expect(page.locator('.tree-board .tree-movement-line')).toHaveCount(2);
  const dialog = await selectLatex(page);
  await dialog.getByRole('button', { name: '复制 LaTeX 代码' }).click();
  const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(snippet?.match(/\\draw\[->/g)).toHaveLength(2);
  expect(snippet).toContain('\\begin{tikzpicture}');
  expect(snippet).not.toContain('lf-base');
  expect(snippet).not.toContain('documentclass');
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '下载' }).click()]);
  await file.saveAs(info.outputPath('mixed.tex'));
  const doc = await readFile(await file.path(), 'utf8');
  expect(doc).toContain('\\begin{document}\n' + snippet + '\n\\end{document}');
  for (const font of ['HaranoAjiMincho', 'UnBatang', 'FandolSong', 'Amiri', 'Shobhika', 'Libertinus']) expect(doc).toContain(font);
  expect(doc).not.toContain(tree.analysis.original);
});

test('a deep projection downloads and copies the same non-recursive TikZ source', async ({ page }, info) => {
  await mockClipboard(page);
  await page.goto('http://127.0.0.1:8787/library/trees');
  const input = page.locator('#tree-source');
  await input.fill('[XP '.repeat(600) + 'lexeme' + ']'.repeat(600));
  await input.press('Enter');
  await expect(page.locator('.tree-node')).toHaveCount(601);
  const dialog = await selectLatex(page);
  await dialog.getByRole('button', { name: '复制 LaTeX 代码' }).click();
  const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(snippet).toContain('\\begin{tikzpicture}');
  expect(snippet?.match(/\{XP\}/g)).toHaveLength(600);
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '下载' }).click()]);
  await file.saveAs(info.outputPath('deep.tex'));
  const doc = await readFile(await file.path(), 'utf8');
  expect(doc).toContain('\\usepackage{tikz}');
  expect(doc).toContain(snippet);
});

test('movement paths keep a visible crossing gap in the editor, comparison and exported tree', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library/trees');
  const input = page.locator('#tree-source');
  await expect(input).toBeEnabled();
  const model = await page.evaluate(async () => {
    const { drawTree } = await import('/src/shared/tree.ts' as string);
    const { initialDisplay } = await import('/src/shared/tree-theory.ts' as string);
    const tree = drawTree('[CP [DP₁ [D Which] [N book]] [TP [DP₂ [D the] [N student]] [VP t₁ [V read] t₂]]]');
    return { ...tree, analysis: { mode: 'syntax', original: 'synthetic', convention: 'standard', language: 'en',
      display: { ...initialDisplay, arrows: true } } };
  });
  await input.fill(JSON.stringify(model));
  await input.press('Enter');
  const board = page.locator('.tree-board');
  await expect(board.locator('.tree-arrow')).toHaveCount(2);
  const paths = board.locator('path:not(.tree-arrow)');
  await expect(paths).toHaveCount(2);
  const strokes = await paths.evaluateAll(items => items.map(item => item.getAttribute('d')!));
  expect(strokes.map(path => path.match(/M /g)?.length)).toEqual([1, 2]);
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ colorScheme: width === 360 ? 'dark' : 'light' });
    await board.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(board).toBeInViewport({ ratio: .98 });
    await board.screenshot({ path: info.outputPath('board-' + width + '.png') });
    await page.locator('.theory-trigger').click();
    await page.locator('.theory-comparison > button').click();
    const preview = page.locator('.theory-graph').first();
    await expect(preview).toBeVisible();
    const gaps = await preview.locator('path').evaluateAll(items => items.filter(item => (item.getAttribute('d')?.match(/M /g)?.length ?? 0) > 1).length);
    expect(gaps).toBe(1);
    await preview.screenshot({ path: info.outputPath('preview-' + width + '.png') });
    await page.keyboard.press('Escape');
  }
  const dialog = await selectLatex(page);
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '下载' }).click()]);
  await file.saveAs(info.outputPath('crossing.tex'));
  const doc = await readFile(await file.path(), 'utf8');
  expect(doc).not.toContain('lf-base');
  expect(doc.match(/\\draw\[->/g)).toHaveLength(2);
  expect(doc.match(/\\draw\[-,/g)?.length).toBeGreaterThan(0);
  await page.locator('.tree-save-actions button').last().click();
  const [svg] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '保存' }).click()]);
  const xml = await readFile(await svg.path(), 'utf8');
  for (const stroke of strokes) expect(xml).toContain(stroke);
});
