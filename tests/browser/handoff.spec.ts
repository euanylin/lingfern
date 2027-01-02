import { openSnapshot, completeWorkspace, currentSnapshot } from './workspace';
import { expect, test } from '@playwright/test';
import reading from '../fixtures/content/a1-reading.json' with { type: 'json' };

test('feedback opens on demand and retains drafts and new notes through a failed and delayed read', async ({ page }) => {
  const { lesson, id } = await openSnapshot(page, 'a1-reading', true);
  await page.evaluate(async () => {
    const { feedbackNotes } = await import('/src/data/db.ts' as string);
    const where = feedbackNotes.where.bind(feedbackNotes);
    const pending = new Promise<void>(resolve => window.addEventListener('release-note-read', () => resolve(), { once: true }));
    let reads = 0;
    document.documentElement.dataset.noteReads = '0';
    feedbackNotes.where = (key: string) => key !== 'attemptId' ? where(key) : {
      equals: (id: string) => ({ toArray: async () => {
        document.documentElement.dataset.noteReads = String(++reads);
        if (reads === 1) throw new Error('Synthetic read failure');
        const rows = await where(key).equals(id).toArray();
        document.documentElement.dataset.noteSnapshot = 'ready';
        await pending;
        return rows;
      } }),
    };
  });
  await completeWorkspace(page, lesson);
  await expect(page.locator('.ai-handoff')).toHaveCount(2);
  await expect(page.locator('.ai-handoff textarea, .sharing-upload')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-note-reads', '0');
  await page.evaluate(async attemptId => {
    const { feedbackNotes } = await import('/src/data/db.ts' as string);
    await feedbackNotes.add({ id: crypto.randomUUID(), profileId: 'local-guest', attemptId, kind: 'text',
      content: 'Existing synthetic note.', unknownReferences: false, createdAt: new Date().toISOString() });
  }, id + ':' + lesson.materials[0].questions[0].id);
  const panel = page.locator('.ai-handoff').first(), summary = panel.locator(':scope > summary');
  await summary.click();
  const error = panel.locator('.ai-import').getByRole('alert');
  await expect(error).toContainText('暂时无法读取本地记录');
  const pasted = panel.getByLabel('粘贴纯文本反馈');
  await pasted.fill('Additional synthetic note.');
  await panel.getByRole('button', { name: '检查反馈' }).click();
  await summary.click();
  await expect(pasted).toBeHidden();
  await summary.click();
  await expect(pasted).toHaveValue('Additional synthetic note.');
  await expect(page.locator('html')).toHaveAttribute('data-note-reads', '1');
  await error.getByRole('button', { name: '重试' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-note-snapshot', 'ready');
  await panel.getByRole('button', { name: '保存为笔记' }).click();
  await expect(pasted).toHaveValue('');
  await page.evaluate(() => window.dispatchEvent(new Event('release-note-read')));
  await expect(panel.locator('.ai-import .ai-preview')).toHaveText(['Existing synthetic note.', 'Additional synthetic note.']);
  await expect(page.locator('html')).toHaveAttribute('data-note-reads', '2');
  await expect(page.locator('.ai-handoff').last().locator('textarea')).toHaveCount(0);
});

test('the copy result applies only to the current feedback preview', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', error => errors.push(error));
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await completeWorkspace(page, lesson);
  const panel = page.locator('.ai-handoff').first();
  await panel.locator('summary').click();
  const copy = panel.getByRole('button', { name: '复制 Markdown' });
  const notice = panel.getByRole('status').filter({ hasText: /复制/ });
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: () => new Promise<void>(resolve => window.addEventListener('finish-copy', () => resolve(), { once: true })) },
  }));
  await copy.click();
  await panel.getByRole('checkbox', { name: '材料' }).uncheck();
  await page.evaluate(() => window.dispatchEvent(new Event('finish-copy')));
  await expect(panel.getByRole('checkbox', { name: '材料' })).not.toBeChecked();
  await expect(notice).toHaveCount(0);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    get() { throw new DOMException('Access denied', 'SecurityError'); },
  }));
  await copy.click();
  await expect(notice).toHaveText('复制或分享失败，请改为下载文件。');
  await panel.getByRole('radio', { name: '再举一个例子' }).check();
  await expect(notice).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('saved feedback can be selectively exported without contacting an AI site', async ({ page, browserName }) => {
  const external: string[] = [];
  page.on('request', request => { if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url()); });
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await completeWorkspace(page, lesson);
  await page.getByText('询问 AI').first().click();
  await expect(page.getByRole('heading', { name: '上下文阅读视图' })).toBeVisible();
  await page.getByRole('checkbox', { name: '材料' }).uncheck();
  const task = 'Where do we meet?\n1. At the café.\n2. At the library.\n3. At the park.';
  const preview = page.locator('.ai-preview section').filter({ has: page.getByRole('heading', { name: '任务', exact: true }) });
  await expect(preview.locator('p')).toHaveText(task);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载 JSON' }).click();
  const file = await download;
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const context = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { sections: { label: string; text: string }[]; request: string };
  expect(context.sections.map(section => section.label)).not.toContain('材料');
  expect(context.sections.find(section => section.label === '任务')?.text).toBe(task);
  expect(context.sections.map(section => section.label)).toContain('回答');
  expect(context.sections.map(section => section.label)).toContain('已知反馈');
  expect(context.request).toBe('解释我的错误');
  await page.getByRole('radio', { name: '再举一个例子' }).check();
  const markdownDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载 Markdown' }).click();
  const markdownFile = await markdownDownload;
  const markdownStream = await markdownFile.createReadStream();
  const markdownChunks: Buffer[] = [];
  for await (const chunk of markdownStream) markdownChunks.push(Buffer.from(chunk));
  const markdown = Buffer.concat(markdownChunks).toString('utf8');
  expect(markdown).toContain('## 请求\n再举一个例子');
  expect(markdown).toContain('## 任务\n' + task);
  expect(markdown).not.toContain('Meet at the library at ten.');
  // Test the origin's clipboard. WebKit uses a button gesture for writes and a permission for
  // reads.
  await page.context().grantPermissions(browserName === 'webkit' ? ['clipboard-read'] : ['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
  await page.getByRole('button', { name: '复制 Markdown' }).click();
  await expect(page.getByRole('status').filter({ hasText: '已复制。' })).toBeVisible();
  await page.evaluate(() => {
    const target = document.createElement('textarea');
    target.dataset.clipboardProbe = ''; target.setAttribute('aria-hidden', 'true');
    target.style.cssText = 'position:fixed;inset:0;opacity:0;pointer-events:none';
    document.body.appendChild(target); target.focus({ preventScroll: true });
  });
  try {
    await page.keyboard.press('ControlOrMeta+V');
    // Compare only the known fixture; never expose unrelated clipboard contents in failures.
    await expect.poll(async () => await page.locator('[data-clipboard-probe]').inputValue() === markdown).toBe(true);
  } finally { await page.locator('[data-clipboard-probe]').evaluate(target => target.remove()); }
  expect(external).toEqual([]);
});

test('external feedback is reviewed and saved as a note without changing the answer', async ({ page }) => {
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await completeWorkspace(page, lesson);
  const handoff = page.locator('.ai-handoff').first();
  await page.getByText('询问 AI').first().click();
  await handoff.getByLabel('粘贴纯文本反馈').fill('The location clue supports the answer.');
  await page.getByRole('button', { name: '检查反馈' }).click();
  await expect(page.getByRole('paragraph').filter({ hasText: 'The location clue supports the answer.' })).toBeVisible();
  await page.getByRole('button', { name: '保存为笔记' }).click();
  await expect(page.getByRole('status').filter({ hasText: '反馈已保存为笔记。' })).toBeVisible();
  await expect(page.getByRole('paragraph').filter({ hasText: 'The location clue supports the answer.' })).toBeVisible();
  await handoff.getByLabel('选择 JSON 反馈').setInputFiles({ name: 'feedback.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ explanation: 'Check the time phrase.', evidence: [{ blockId: 'unknown', comment: 'Unverified.' }] })) });
  await expect(page.getByText('材料或目标引用不存在，按普通文字保存。')).toBeVisible();
  await page.getByRole('button', { name: '保存为笔记' }).click();
  await expect(page.getByRole('status').filter({ hasText: '反馈已保存为笔记。' })).toBeVisible();
  await page.reload();
  await page.getByText('询问 AI').first().click();
  await expect(page.getByRole('paragraph').filter({ hasText: 'The location clue supports the answer.' })).toBeVisible();
  await expect(page.getByRole('paragraph').filter({ hasText: 'Check the time phrase.' })).toBeVisible();
  await expect(page.getByText('材料或目标引用不存在，按普通文字保存。')).toBeVisible();
  await expect(page.locator('.slot-result')).toHaveText([/✓/, /✓/]);
  expect(await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).attempts.toArray()).map((attempt: {correct:boolean; answer:number}) => ({correct:attempt.correct,answer:attempt.answer})))).toEqual([{correct:true,answer:1},{correct:true,answer:1}]);
});

test('external feedback edits and independently imported JSON preserve the latest plain-text draft', async ({ page }) => {
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await completeWorkspace(page, lesson);
  const handoff = page.locator('.ai-handoff').first();
  await handoff.locator(':scope > summary').click();
  const pasted = handoff.getByLabel('粘贴纯文本反馈');
  const review = handoff.getByRole('button', { name: '检查反馈', exact: true });
  const save = handoff.getByRole('button', { name: '保存为笔记', exact: true });
  await pasted.fill('First synthetic draft.');
  await review.press('Enter');
  await expect(save).toBeVisible();
  await pasted.fill('Edited synthetic draft.');
  await expect(save).toHaveCount(0);
  await handoff.getByLabel('选择 JSON 反馈').setInputFiles({ name: 'feedback.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ explanation: 'Imported synthetic feedback.' })) });
  await save.press('Enter');
  await expect(handoff.getByRole('status')).toContainText('反馈已保存为笔记。');
  await expect(pasted).toHaveValue('Edited synthetic draft.');
  await expect(pasted).toBeFocused();
  await review.press('Enter');
  await page.evaluate(async () => {
    const { feedbackNotes } = await import('/src/data/db.ts' as string);
    const add = feedbackNotes.add.bind(feedbackNotes);
    feedbackNotes.add = async () => {
      feedbackNotes.add = add;
      throw new Error('Synthetic write failure');
    };
  });
  await save.press('Enter');
  await expect(handoff.getByRole('status')).toHaveText('未能保存，请重试。');
  await expect(save).toBeFocused();
  await expect(pasted).toHaveValue('Edited synthetic draft.');
  await save.press('Enter');
  await expect(pasted).toHaveValue('');
  await expect(pasted).toBeFocused();
  const notes = await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).feedbackNotes.toArray()).map((note: { content: string }) => note.content));
  expect(notes).toHaveLength(2);
  expect(notes).toContain('Edited synthetic draft.');
  expect(notes.join(' ')).toContain('Imported synthetic feedback.');
  await expect(page.locator('.slot-result')).toHaveText([/✓/, /✓/]);
});

test('pending feedback saves reject duplicate clicks and preserve the approved draft', async ({ page }) => {
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await completeWorkspace(page, lesson);
  const handoff = page.locator('.ai-handoff').first();
  await handoff.locator(':scope > summary').click();
  const pasted = handoff.getByLabel('粘贴纯文本反馈');
  await pasted.fill('One approved synthetic feedback note.');
  await handoff.getByRole('button', { name: '检查反馈', exact: true }).click();
  await page.evaluate(async () => {
    const { db, feedbackNotes } = await import('/src/data/db.ts' as string);
    const add = feedbackNotes.add.bind(feedbackNotes);
    const pending = new Promise<void>(resolve => window.addEventListener('release-feedback-save', () => resolve(), { once: true }));
    feedbackNotes.add = async (note: unknown) => { await db.constructor.waitFor(pending); return add(note); };
  });
  const save = handoff.getByRole('button', { name: '保存为笔记', exact: true });
  const summary = handoff.locator(':scope > summary');
  await save.evaluate(button => { (button as HTMLButtonElement).focus(); (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click(); });
  try {
    await expect(save).toBeDisabled();
    await expect(pasted).toBeDisabled();
    await expect(handoff.getByRole('button', { name: '检查反馈', exact: true })).toBeDisabled();
    await expect(handoff.getByLabel('选择 JSON 反馈')).toBeDisabled();
    await summary.focus();
  } finally { await page.evaluate(() => window.dispatchEvent(new Event('release-feedback-save'))); }
  await expect(handoff.getByRole('status').filter({ hasText: '反馈已保存为笔记。' })).toBeVisible();
  await expect(pasted).toBeEnabled();
  await expect(summary).toBeFocused();
  expect(await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).feedbackNotes.toArray()).map((note: { content: string }) => note.content))).toEqual(['One approved synthetic feedback note.']);
  await page.reload();
  await page.locator('.ai-handoff').first().locator(':scope > summary').click();
  await expect(page.getByText('One approved synthetic feedback note.', { exact: true })).toHaveCount(1);
  await expect(page.locator('.slot-result')).toHaveText([/✓/, /✓/]);
});

test('pending JSON feedback reads cannot save an older preview and unlock after invalid input', async ({ page }) => {
  const { lesson } = await openSnapshot(page, 'a1-reading', true);
  await completeWorkspace(page, lesson);
  const handoff = page.locator('.ai-handoff').first();
  await handoff.locator(':scope > summary').click();
  const pasted = handoff.getByLabel('粘贴纯文本反馈');
  const review = handoff.getByRole('button', { name: '检查反馈', exact: true });
  const file = handoff.getByLabel('选择 JSON 反馈');
  await pasted.fill('Previous synthetic plain text preview.');
  await review.click();
  await expect(handoff.getByRole('button', { name: '保存为笔记', exact: true })).toBeEnabled();
  await page.evaluate(() => {
    const read = File.prototype.text;
    const pending = new Promise<void>(resolve => window.addEventListener('release-feedback-json', () => resolve(), { once: true }));
    File.prototype.text = async function () {
      if (this.name === 'pending-feedback.json') await pending;
      return read.call(this);
    };
  });
  await file.setInputFiles({ name: 'pending-feedback.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ explanation: 'New synthetic JSON feedback.' })) });
  try {
    await expect(handoff.getByRole('button', { name: '保存为笔记', exact: true })).toHaveCount(0);
    await expect(pasted).toBeDisabled();
    await expect(review).toBeDisabled();
    await expect(file).toBeDisabled();
    expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).feedbackNotes.count())).toBe(0);
  } finally { await page.evaluate(() => window.dispatchEvent(new Event('release-feedback-json'))); }
  await expect(handoff.getByText('New synthetic JSON feedback.', { exact: true })).toBeVisible();
  await expect(pasted).toBeEnabled();
  await handoff.getByRole('button', { name: '保存为笔记', exact: true }).click();
  await expect(handoff.getByRole('status').filter({ hasText: '反馈已保存为笔记。' })).toBeVisible();
  expect(await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).feedbackNotes.toArray()).map((note: { content: string }) => note.content))).toEqual(['New synthetic JSON feedback.']);
  await file.setInputFiles({ name: 'invalid-feedback.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await expect(handoff.getByRole('status').filter({ hasText: '反馈无效或过大' })).toBeVisible();
  await expect(review).toBeEnabled();
  await expect(file).toBeEnabled();
  await pasted.fill('Recovered synthetic feedback after invalid JSON.');
  await review.click();
  await expect(handoff.getByRole('paragraph').filter({ hasText: 'Recovered synthetic feedback after invalid JSON.' })).toBeVisible();
  await expect(page.locator('.slot-result')).toHaveText([/✓/, /✓/]);
});

for (const multiline of [false, true]) test(multiline
  ? 'material excerpt keeps the visible selection across mixed line endings'
  : 'material excerpt is selected from the original text and clearly labelled in export', async ({ page }) => {
  if (multiline) {
    const sample = structuredClone(reading);
    const block = sample.materials[0].blocks[0];
    block.text = 'Sun\r\nMoon\r\nStar\r' + block.text;
    await page.goto('/today');
    const id = await page.evaluate(async input =>
      (await (await import('/src/data/db.ts' as string)).createSession(input)).id, sample);
    await page.goto('/learn/' + id);
  } else await openSnapshot(page, 'a1-reading', true);
  const lesson = await currentSnapshot(page);
  await completeWorkspace(page, lesson);
  const handoff = page.locator('.ai-handoff').first();
  await page.getByText('询问 AI').first().click();
  await handoff.getByText('选取材料节选').click();
  await handoff.locator('.ai-excerpt textarea').evaluate(element => {
    const input = element as HTMLTextAreaElement;
    const start = input.value.indexOf('at the library');
    input.focus();
    input.setSelectionRange(start, start + 'at the library'.length);
    input.dispatchEvent(new Event('select', { bubbles: true }));
  });
  await page.getByRole('button', { name: '使用选中内容' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载 JSON' }).click();
  const file = await download;
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const context = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { sections: { label: string; text: string }[] };
  const material = context.sections.find(section => section.label === '材料')!.text;
  expect(material).toContain('仅含节选\nat the library');
  expect(material).not.toContain('Bring your student card.');
  await page.getByRole('button', { name: '使用完整材料' }).click();
  await expect(page.locator('.ai-preview').first()).toContainText('Bring your student card.');
});
