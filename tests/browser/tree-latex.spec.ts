import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { languagePacks } from '../../src/locales';
import { latexExamples } from '../fixtures/tree-latex';

const compileTimeout = 60_000;
const textTimeout = 15_000;

// Leave the UI timeout unchanged until the exported file is ready.
async function checkDownloadedTex(info: TestInfo, name: string, searchable: string) {
  if (process.env.LINGFERN_TEX_TEST !== '1') return;
  info.setTimeout(info.timeout + compileTimeout + textTimeout);
  await checkTex(info, name, searchable);
}

async function checkTex(info: TestInfo, name: string, searchable = '') {
  const run = promisify(execFile);
  await Promise.all(['pdflatex', 'xelatex', 'lualatex'].map(async engine => {
    const cwd = info.outputPath(engine);
    await mkdir(cwd, { recursive: true });
    await run(engine, ['-no-shell-escape', '-file-line-error', '-interaction=nonstopmode', '-halt-on-error', info.outputPath(name + '.tex')],
      { cwd, timeout: compileTimeout });
    const log = await readFile(info.outputPath(engine, name + '.log'), 'utf8');
    expect(log, engine + ' ' + name).not.toMatch(/Missing character:|Font .* not loadable|Overfull \\[hv]box/);
    expect(log).toMatch(/Output written on .*\.pdf \(1 page/);
    if (searchable) {
      const { stdout } = await run('pdftotext', ['-enc', 'UTF-8', '-raw', name + '.pdf', '-'], { cwd, timeout: textTimeout });
      for (const char of searchable) expect(stdout, engine + ' ' + name).toContain(char);
    }
  }));
}

// Replay the two extra documents LaTeXiT creates without the tree preamble.
// Display measures in an lrbox. The macOS text service wraps the full input.
async function checkLatexitHosts(info: TestInfo, name: string, doc: string) {
  const run = promisify(execFile);
  const body = doc.split('\\begin{document}')[1].split('\\end{document}')[0];
  const cwd = info.outputPath('latexit');
  await mkdir(cwd, { recursive: true });
  const service = ['\\documentclass{article}', '\\usepackage[usenames]{color}', '\\usepackage{amssymb,amsmath}',
    '\\pagestyle{empty}', '\\begin{document}', doc, '\\end{document}'].join('\n');
  const baseline = ['\\documentclass{article}', '\\newsavebox{\\latexitbox}', '\\begin{lrbox}{\\latexitbox}',
    '$\\displaystyle ' + body + '$', '\\end{lrbox}', '\\pagestyle{empty}\\begin{document}OK\\end{document}'].join('\n');
  for (const [kind, source] of [['baseline', baseline], ['service', service], ['editor', doc]]) {
    const job = 'latexit-' + kind + '-' + name;
    await writeFile(info.outputPath('latexit', job + '.tex'), source);
    await run('pdflatex', ['-no-shell-escape', '-interaction=nonstopmode', '-halt-on-error', job + '.tex'], { cwd, timeout: compileTimeout });
    const log = await readFile(info.outputPath('latexit', job + '.log'), 'utf8');
    expect(log, job).not.toMatch(/Missing character:|Overfull \\[hv]box/);
    expect(log, job).toMatch(/Output written on .*\.pdf \(1 page/);
    const { stdout } = await run('pdftotext', ['-raw', job + '.pdf', '-'], { cwd, timeout: textTimeout });
    if (kind === 'baseline') expect(stdout.trim()).toBe('OK');
    else {
      expect(stdout.trim().length, job).toBeGreaterThan(0);
      expect(stdout, job).not.toMatch(/documentclass|standalone|usepackage/);
      if (name === 'syntax-zh') expect(stdout, job).toContain('小明');
    }
  }
}

// ctexart owns the CJK environment and the LuaTeX-ja font interface. Assert
// that the host's Chinese prose still uses the same family after the tree.
function chinesePaper(doc: string) {
  const contents = doc.split('\n').slice(3).join('\n')
    .replace('\\begin{document}', '\\begin{document}\n\\edef\\LFbefore{\\CJKrmdefault}\\noindent 示例正文。\\par\\noindent')
    .replace('\\end{document}', '\\par\\noindent 正文结束。\n\\edef\\LFafter{\\CJKrmdefault}\\ifx\\LFbefore\\LFafter\\else\\errmessage{CJK font changed}\\fi\n\\end{document}');
  return ['\\RequirePackage{iftex}', '\\ifPDFTeX', '\\documentclass[UTF8,fontset=none]{ctexart}',
    '\\renewcommand{\\CJKrmdefault}{gbsn}', '\\else', '\\documentclass[UTF8,fontset=fandol]{ctexart}', '\\fi',
    '\\usepackage{amsmath,amssymb,xcolor,graphicx,tikz}', contents].join('\n');
}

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

async function expectAboveDownload(button: Locator) {
  await expect.poll(() => button.evaluate(el => {
    const actions = el.parentElement!;
    const download = actions.querySelector('button[type=submit]')!.getBoundingClientRect();
    const full = el.getBoundingClientRect();
    return full.left <= download.left && full.right >= download.right &&
      Math.abs(download.top - full.bottom - parseFloat(getComputedStyle(actions).rowGap)) < 1;
  })).toBe(true);
}

async function copyFullLatex(page: Page) {
  const button = page.getByRole('button', { name: '复制完整文档', exact: true });
  await expectAboveDownload(button);
  await button.click();
  await expect(button.getByRole('status')).toHaveText('已复制');
  return page.evaluate(() => sessionStorage.getItem('test-clipboard')!);
}

test('full LaTeX copy ignores the filename and matches the download with the snippet wrapped once', async ({ page }, info) => {
  await mockClipboard(page);
  await page.goto('/library/trees');
  const input = page.locator('#tree-source');
  await input.fill('[S [NP Kim] [VP sleeps]]');
  await input.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'sleeps' })).toBeVisible();
  const dialog = await selectLatex(page);
  const copy = dialog.getByRole('button', { name: '复制树图代码' });
  await dialog.getByRole('textbox').fill('bad/name');
  await expect(dialog.locator('.tree-latex-hint')).toContainText('XeLaTeX');
  await dialog.getByRole('button', { name: '复制导言区' }).click();
  const preamble = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(preamble).toBe('\\usepackage{forest}\n\\useforestlibrary*{linguistics}');
  await copy.click();
  await expect(dialog.getByRole('status')).toHaveText('已复制');
  const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(snippet).toMatch(/^\\ifdefined\\latexitbox\\else\n\\begin\{forest\}[\s\S]*Kim[\s\S]*sleeps[\s\S]*\\end\{forest\}\n\\fi$/);
  const full = await copyFullLatex(page);
  const download = dialog.getByRole('button', { name: '下载' });
  await download.click();
  await expect(dialog.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  await dialog.getByRole('textbox').fill('Example.TEX');
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toBe('Example.tex');
  const tex = await readFile(await file.path(), 'utf8');
  expect(full).toBe(tex);
  await writeFile(info.outputPath('copied.tex'), full);
  expect(tex).toContain(preamble + '\n\\begin{document}');
  expect(tex).toContain('\\begin{document}\n' + snippet + '\n\\end{document}');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: '复制文本', exact: true }).click();
  expect(await page.evaluate(() => sessionStorage.getItem('test-clipboard'))).toBe('[S [NP Kim] [VP sleeps]]');
  await checkDownloadedTex(info, 'copied', 'Kim');
});

test('copy failure leaves export usable, and the legacy clipboard works inside the dialog', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const dialog = await selectLatex(page);
  const copy = dialog.getByRole('button', { name: '复制完整文档' });
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw Error('denied'); } } });
  });
  await copy.click();
  await expect(dialog.getByRole('alert')).toHaveText('无法复制，请重试。');
  await expectAboveDownload(copy);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = command => {
      const field = document.activeElement;
      return command === 'copy' && field instanceof HTMLTextAreaElement && !!field.closest('dialog') &&
        field.value.startsWith('% !TEX program = xelatex') && field.value.includes('\\end{document}') && field.selectionEnd === field.value.length;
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
    const full = await copyFullLatex(page);
    await dialog.getByRole('button', { name: '复制导言区' }).click();
    // The CJK selection layer waits for offline font loading before copying.
    await expect(dialog.getByRole('button', { name: '复制导言区' }).getByRole('status')).toHaveText('已复制');
    const preamble = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
    expect(preamble).toContain('\\usepackage{CJKutf8}');
    expect(preamble).not.toMatch(/documentclass|\\begin\{document\}|语言学/);
    await dialog.getByRole('button', { name: '复制树图代码' }).click();
    const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
    expect(snippet).toContain('\\depedge{2}{3}{obj}');
    const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '下载' }).click()]);
    await file.saveAs(info.outputPath('dependency.tex'));
    const doc = await readFile(await file.path(), 'utf8');
    expect(full).toBe(doc);
    expect(doc).toMatch(/^% !TEX program = xelatex\n% !TEX encoding = UTF-8\n/);
    expect(doc).toContain(preamble + '\n\\begin{document}\n' + snippet);
    expect(doc).toContain('\\usepackage{xeCJK}');
    expect(doc).toContain('\\ifdefined\\latexitbox\\else');
    expect(doc).toContain('/CIDToGIDMap /Identity');
    // Keep the hidden glyph inside a tight crop.
    expect(doc).toContain('3 Tr 0.8 0 0 .74 0.1 .25 Tm <5979>');
    expect(doc).toContain('\\LFservice\n\\ifdefined\\pdfobj');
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
      const full = dialog.getByRole('button', { name: pack.treeDiagram.copyFullLatex, exact: true });
      await expect(full).toBeVisible();
      await expectAboveDownload(full);
      await expect(copy).toBeVisible();
      await expect(dialog.getByRole('button', { name: pack.treeDiagram.copyPreamble, exact: true })).toBeVisible();
      expect(pack.treeDiagram.latexHint).toContain('XeLaTeX');
      expect(pack.treeDiagram.latexHint).not.toMatch(/TeXShop|LaTeXiT/i);
      await expect(dialog.getByText(pack.treeDiagram.latexHint)).toBeVisible();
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
      await full.tap();
      await expect(full.getByRole('status')).toHaveText(pack.treeDiagram.latexCopied);
      expect(await page.evaluate(() => sessionStorage.getItem('test-clipboard'))).toContain('\\end{document}');
      await copy.tap();
      await expect(dialog.getByRole('status')).toHaveText(pack.treeDiagram.latexCopied);
      expect(await page.evaluate(() => sessionStorage.getItem('test-clipboard'))).toMatch(/^\\ifdefined\\latexitbox\\else\n\\begin\{forest\}[\s\S]*ungrammatically\\\\/);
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
  await hidden.getByRole('button', { name: '复制树图代码' }).click();
  const plain = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(plain).toContain('DP\\textsubscript{1}');
  expect(plain).not.toContain('\\draw');
  const [plainFile] = await Promise.all([page.waitForEvent('download'), hidden.getByRole('button', { name: '下载' }).click()]);
  expect(await readFile(await plainFile.path(), 'utf8')).toContain('\\begin{document}\n' + plain + '\n\\end{document}');
  await toggle.check();
  await expect(page.locator('.tree-board .tree-movement-line')).toHaveCount(2);
  const dialog = await selectLatex(page);
  await dialog.getByRole('button', { name: '复制树图代码' }).click();
  const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(snippet?.match(/\\draw\[->/g)).toHaveLength(2);
  expect(snippet).toContain('\\begin{tikzpicture}');
  expect(snippet).not.toContain('lf-base');
  expect(snippet).not.toContain('documentclass');
  const full = await copyFullLatex(page);
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '下载' }).click()]);
  await file.saveAs(info.outputPath('mixed.tex'));
  const doc = await readFile(await file.path(), 'utf8');
  expect(full).toBe(doc);
  expect(doc).toContain('\\begin{document}\n' + snippet + '\n\\end{document}');
  for (const font of ['HaranoAjiMincho', 'UnBatang', 'FandolSong', 'Amiri', 'Shobhika', 'Libertinus']) expect(doc).toContain(font);
  expect(doc).not.toContain(tree.analysis.original);
});

test('all analysis languages share a portable preamble, even offline with mixed scripts and rare characters', async ({ page }, info) => {
  await mockClipboard(page);
  await page.goto('http://127.0.0.1:8787/today');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.context().setOffline(true);
  await page.goto('http://127.0.0.1:8787/library/trees');
  const rare = '丆丠鿰鿿𠀀𠀁𠮷𪚥';
  const labels = [...Object.values(latexExamples).map(([sentence]) => sentence),
    '語言學 龘 粵 佢', [...rare].join(' '), '뷁 가 ｶﾀｶﾅ', 't͡ʃ ᵻ ɲ ˥˧', 'אָבְדָה کتاب‌هایم ۲۰۲۶', 'தமிழ் किताबों',
    '〖樹〗﹏〻－', 'Ħ ŋ ĸ ǃ', '์'];
  const nodes = labels.map((label, i) => ({ id: 'n' + i, label, children: [] }));
  const input = page.locator('#tree-source');
  await input.fill(JSON.stringify({ root: 'root', nodes: [{ id:'root', label:'S', children: nodes.map(n => n.id) }, ...nodes] }));
  await input.press('Enter');
  await expect(page.locator('.tree-board')).toContainText(labels.at(-1)!);
  const dialog = await selectLatex(page);
  await dialog.getByRole('button', { name: '复制导言区' }).click();
  await expect(dialog.getByRole('status')).toHaveText('已复制');
  const preamble = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  expect(preamble).toContain('/ActualText');
  expect(preamble).not.toContain('\\RequireTUTeX');
  expect(await page.evaluate(() => [...document.fonts].filter(face => face.family.includes('Fern Tree Export')
    && face.status === 'loaded').length)).toBe(7);
  await dialog.getByRole('button', { name: '复制树图代码' }).click();
  const snippet = await page.evaluate(() => sessionStorage.getItem('test-clipboard'));
  const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: '下载' }).click()]);
  await file.saveAs(info.outputPath('languages.tex'));
  const doc = await readFile(await file.path(), 'utf8');
  expect(doc).toContain(preamble + '\n\\begin{document}\n' + snippet + '\n\\end{document}');
  for (const char of rare) expect(doc).toContain('}{' + char + '}');
  // A loaded font must supply distinct shapes for the edge cases in both blocks.
  const bitmaps = [...doc.matchAll(/\\LFmask\{(?:4e06|4e20|9ff0|9fff|d8[0-9a-f]{6})\}.*?\{%\n([0-9a-f\n]+)\}/g)].map(match => match[1]);
  expect(new Set(bitmaps).size).toBeGreaterThanOrEqual([...rare].length);
  expect(doc).toContain('책을');
  await checkDownloadedTex(info, 'languages', rare + '뷁');
});

// Opt in on a machine with a full TeX Live installation. Only compile the
// fixed synthetic boards below, never a contributor's files or browser state.
test('TeX Live compiles downloads for every analysis language in all three engines', async ({ browser }, info) => {
  test.skip(process.env.LINGFERN_TEX_TEST !== '1', 'Set LINGFERN_TEX_TEST=1 on a TeX Live host.');
  test.setTimeout(15 * 60_000);
  const { drawTree } = await import('../../src/shared/tree');
  const { defaultTreeStyle, initialDisplay } = await import('../../src/shared/tree-theory');
  for (const [language, [sentence, word]] of Object.entries(latexExamples)) {
    // Keep draft state and long-running download queues independent across languages.
    const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce', acceptDownloads: true });
    page.setDefaultTimeout(20_000);
    try {
      await page.goto('http://127.0.0.1:8787/library/trees');
      const input = page.locator('#tree-source');
      const [a,b,c] = sentence.split(' ');
      const syntax = drawTree('[S [NP ' + a + '] [VP [V ' + b + '] [NP ' + c + ']]]');
      const dependency = drawTree('1 ' + a + ' 2 subj\n2 ' + b + ' 0 root\n3 ' + c + ' 2 obj', 'dependency');
      dependency.nodes[0].role = b;
      const styled = structuredClone(syntax);
      styled.analysis = { mode:'syntax', language, original:sentence, convention:'standard',
        display:{...initialDisplay, style:{...defaultTreeStyle, color:true, font:'monospace'}} };
      const morphology = { root:'n', nodes:[{id:'n', label:'stem', children:[]}],
        analysis:{mode:'morphology', language, original:'stem', convention:'standard'} };
      for (const [kind, tree] of Object.entries({syntax, dependency, styled, morphology})) {
        const name = kind + '-' + language;
        await test.step(name, async () => {
          const json = JSON.stringify(tree);
          await input.fill(json);
          await input.press('Enter');
          await expect(input).not.toHaveValue(json);
          await expect(page.locator('.tree-board')).toContainText(kind === 'morphology' ? 'stem' : a);
          if (kind === 'morphology') {
            await input.fill(word);
            await input.press('Enter');
            await expect(page.locator('.tree-board')).toContainText(word, { ignoreCase:true });
          }
          const dialog = await selectLatex(page);
          const [file] = await Promise.all([page.waitForEvent('download', { timeout: 15_000 }), dialog.getByRole('button', { name: '下载' }).click()]);
          await expect(dialog).toHaveCount(0);
          const source = info.outputPath(name + '.tex');
          await file.saveAs(source);
          const doc = await readFile(source, 'utf8');
          expect(doc).not.toContain('\\RequireTUTeX');
          expect(doc).toContain('\\begin{' + (kind === 'styled' ? 'tikzpicture' : kind === 'dependency' ? 'dependency' : 'forest') + '}');
          await checkTex(info, name);
          await checkLatexitHosts(info, name, doc);
          if (kind === 'styled' || ['zh', 'ja', 'ko'].includes(language)) {
            await writeFile(info.outputPath('ctex-' + name + '.tex'), chinesePaper(doc));
            await checkTex(info, 'ctex-' + name);
          }
          if (kind === 'syntax') {
            // Some papers load T1 and Forest first, while LaTeXiT supplies its
            // own article class, colour package and maths preamble.
            const host = ['zh', 'hi', 'ta', 'ar', 'he', 'ur', 'fa', 'th'].includes(language)
              ? '\\usepackage[usenames]{color}\n\\usepackage{amssymb,amsmath}\n\\usepackage[utf8]{inputenc}'
              : '\\usepackage[T1]{fontenc}\n\\usepackage{lmodern,forest,tikz}\n\\usepackage[english]{babel}';
            const hosted = '\\documentclass{article}\n' + host + '\n' + doc.split('\n').slice(3).join('\n');
            await writeFile(info.outputPath('host-' + language + '.tex'), hosted);
            await checkTex(info, 'host-' + language);
          }
        });
      }
    } finally {
      await page.close();
    }
  }
});

test('a deep projection downloads and copies the same non-recursive TikZ source', async ({ page }, info) => {
  await mockClipboard(page);
  await page.goto('http://127.0.0.1:8787/library/trees');
  const input = page.locator('#tree-source');
  await input.fill('[XP '.repeat(600) + 'lexeme' + ']'.repeat(600));
  await input.press('Enter');
  await expect(page.locator('.tree-node')).toHaveCount(601);
  const dialog = await selectLatex(page);
  await dialog.getByRole('button', { name: '复制树图代码' }).click();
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
