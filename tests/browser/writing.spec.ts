import { openWritingPanels, replaceWritingText } from './writing-workspace';
import { autoSyncFixture, synced } from './autoSyncFixture';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { paletteIds } from '../../src/shared/palettes';
import { Document, Header, Packer, Paragraph } from 'docx';

const origin = 'http://127.0.0.1:8787';

test.use({ serviceWorkers: 'block' });
test.beforeEach(async ({ context, serviceWorkers }) => {
  // Firefox bypasses offline Service Worker navigation when routing is enabled.
  if (serviceWorkers === 'block') await context.route(/\/api\/writing\/(?:models|generate)$/, route => route.abort());
});

async function toggleDocuments(page: Page) {
  const rail = page.locator('#writing-documents');
  const expanded = await rail.isVisible();
  const item = page.getByRole('button', { name: '文档', exact: true });
  await expect(item).toHaveAttribute('aria-expanded', String(expanded));
  await item.click();
  await expect(rail).toBeVisible({ visible: !expanded });
}

// Discovers the catalogue, so the model picker lists what the key can actually use.
async function stubModels(page: Page, ids = ['synthetic-model', 'second-model']) {
  await page.route('**/api/writing/models', route => route.fulfill({
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ models: ids.map(id => ({ id })) }),
  }));
}

async function pickCatalogModels(assistant: Locator, ...names: string[]) {
  for (const name of names) await assistant.getByRole('checkbox', { name: new RegExp(`^${name}(?:$|\\s)`) }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: names[names.length - 1] }).click();
}

async function addModel(assistant: Locator, name = 'synthetic-model', provider?: 'Anthropic' | 'Google') {
  const add = assistant.getByRole('button', { name: '添加模型', exact: true });
  const picker = assistant.getByRole('button', { name: /^选择模型:/ });
  await expect(add.or(picker)).toBeVisible();
  if (await add.isVisible()) await add.click();
  else {
    await picker.click();
    await assistant.getByRole('option', { name: '添加模型', exact: true }).click();
  }
  const addKey = assistant.locator('.writing-add-credential');
  if (await addKey.isVisible()) await addKey.click();
  if (provider) {
    await assistant.getByRole('button', { name: /^服务商:/ }).click();
    await assistant.getByRole('option', { name: provider, exact: true }).click();
  }
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-' + name);
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await pickCatalogModels(assistant, name);
  await expect(assistant.getByRole('button', { name: '选择模型: ' + name })).toBeVisible();
}


async function holdApiSettingsRead(page: Page) {
  await page.evaluate(async () => {
    const open = indexedDB.open('lingfern');
    const db = await new Promise<IDBDatabase>(resolve => { open.onsuccess = () => resolve(open.result); });
    const store = db.transaction('apiSettings').objectStore('apiSettings');
    let held = true;
    window.addEventListener('release-view', () => { held = false; db.close(); }, { once: true });
    const read = () => { if (held) store.count().onsuccess = read; };
    read();
  });
  return () => page.evaluate(() => window.dispatchEvent(new Event('release-view')));
}

test('local Writing defers session checks until the profile is linked', async ({ page, context }) => {
  const server = autoSyncFixture();
  await server.attach(context);
  await page.goto('/writing');
  await expect(page.locator('.writing-empty-create')).toBeVisible();
  expect(server.calls).not.toContain('/api/session');
  await page.evaluate(async () => {
    const { settings } = await import('/src/data/db.ts' as string);
    await settings.put({ key: 'profile:local-guest:syncAccount', value: JSON.stringify({ accountId: 1, profileId: 'local-guest' }) });
  });
  await synced(page);
  expect(server.calls).toContain('/api/session');
});

for (const width of [390, 656, 1512, 2560]) {
  test(`Writing keeps both panels closed on first visit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto(origin + '/writing');
    await expect(page.locator('.writing-empty-create')).toBeVisible();
    await expect(page.locator('#writing-documents')).toBeHidden();
    await expect(page.locator('#writing-assistant')).toBeHidden();
    await expect(page.locator('.writing-layout')).toHaveAttribute('data-documents', 'false');
    await expect(page.locator('.writing-layout')).toHaveAttribute('data-assistant', 'false');
    const assets = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname));
    expect(assets.filter(path => /catalogue\.json$|^\/api\/session$|\/(?:formats|Assistant|editor|NativeWord)-[^/]+\.js$/.test(path))).toEqual([]);
  });
}

test.describe('installed Writing', () => {
  test.use({ serviceWorkers: 'allow' });
  test('desktop writing edits, restores a previous version and reloads offline', async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 950 });
    await page.goto(origin + '/writing');
    await openWritingPanels(page, 'documents');
    await expect(page.getByRole('heading', { name: '写作' })).toHaveClass('sr-only');
    await expect(page).toHaveTitle('Writing');
    await expect(page.locator('#root > header')).toHaveCount(0);
    await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
    const editor = page.locator('#root .docx-pages');
    await replaceWritingText(page, 'Section');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ControlOrMeta+b');
    await page.keyboard.type('bold');
    await page.keyboard.press('ControlOrMeta+b');
    await expect(editor).toContainText('bold');
    await expect(page.getByText('已保存到本机')).toBeVisible();
    await page.keyboard.insertText(' added');
    await expect(page.getByText('已保存到本机')).toBeVisible();
    await expect(editor).toContainText('added');
    await page.getByRole('button', { name: '版本历史' }).click();
    await expect(page.locator('.writing-history time').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('已保存到本机')).toBeVisible();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 50_000 }).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: '写作' })).toHaveClass('sr-only');
    await expect(page).toHaveTitle('Writing');
    // A reload returns to the rendered editor, which must still hold the saved text.
    const restored = page.locator('#root .docx-pages');
    await expect(restored).toContainText('added');
    await restored.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText('Offline changes');
    await expect(restored).toHaveText('Offline changes');
    await expect(page.locator('#root .writing-footer [data-saved]')).toHaveText('已保存到本机');
    await page.reload();
    await expect(page.locator('#root .docx-pages')).toHaveText('Offline changes');
  });
});

test('mobile dark writing opens a focus-trapped document drawer and preserves edits', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(origin + '/writing');
  await expect(page.locator('.mobile-nav')).toHaveCount(0);
  const toggle = page.getByRole('button', { name: '文档', exact: true });
  await toggleDocuments(page);
  const drawer = page.getByRole('dialog', { name: '文档' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: '新建文档' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(drawer.locator('.writing-documents-trash-link')).toBeFocused();
  const sorter = drawer.getByRole('button', { name: /^排序:/ });
  await expect(sorter.getByText('排序', { exact: true })).toBeHidden();
  await sorter.click();
  await drawer.getByRole('option', { name: '按名称排序' }).click();
  await expect(sorter).toContainText('按名称排序');
  await drawer.getByRole('button', { name: '新建文档' }).click();
  await expect(drawer).toBeHidden();
  await expect(toggle).toBeFocused();
  const source = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Mobile draft');
  await expect(page.getByText('已保存到本机')).toBeVisible();
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  const assistant = page.getByRole('dialog', { name: 'AI 助手' });
  await expect(assistant).toBeVisible();
  await expect(assistant.getByRole('textbox', { name: '你想如何处理？' })).toBeInViewport();
  await expect(assistant.getByRole('button', { name: /^(校对|润色|改写|翻译|续写|调整结构)$/ })).toHaveCount(0);
  const prompt = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await prompt.fill('Keep this prompt');
  await assistant.locator('.writing-attach input').evaluate(input => input.dispatchEvent(new Event('cancel', { bubbles: true })));
  await expect(assistant).toBeVisible();
  await expect(prompt).toHaveValue('Keep this prompt');
  await page.keyboard.press('Escape');
  await expect(assistant).toBeHidden();
  await expect(source).toHaveText('Mobile draft');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('mobile keyboard keeps the assistant composer and short landscape editor usable', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 820 } });
  try {
    await page.goto(origin + '/writing');
    await page.locator('.writing-empty-create').tap();
    await expect(page.locator('.writing-filename')).toHaveCSS('font-size', '16px');
    await page.locator('.writing-editor-toolbar .writing-agent-trigger').tap();
    const shell = page.locator('main.writing-workspace');
    const assistant = page.locator('#writing-assistant');
    const prompt = assistant.locator('textarea');
    await expect(prompt).toHaveCSS('font-size', '16px');
    const actions = assistant.locator('.writing-compose-actions');
    const keyboardViewport = (height?: number) => page.evaluate(height => {
      if (height === undefined) Reflect.deleteProperty(visualViewport!, 'height');
      else Object.defineProperty(visualViewport!, 'height', { value: height, configurable: true });
      visualViewport!.dispatchEvent(new Event('resize'));
    }, height);
    await prompt.tap();
    await prompt.fill('保留这段未发送的文字');
    await keyboardViewport(515);
    await expect(shell).toHaveAttribute('data-writing-keyboard', 'visible');
    await expect.poll(async () => {
      const box = (await actions.boundingBox())!;
      return box.y + box.height <= 515;
    }).toBe(true);
    await expect(assistant.locator('.writing-chat-header')).toBeVisible();

    await prompt.fill('/');
    await expect(assistant.locator('.writing-skill-menu')).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await keyboardViewport(80);
    await expect(shell).toHaveAttribute('data-writing-keyboard', 'compact');
    for (const control of [prompt, actions]) {
      const box = (await control.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(80);
    }
    await expect(prompt).toHaveValue('/');
    await keyboardViewport();
    await expect(shell).not.toHaveAttribute('data-writing-keyboard');
    await expect(assistant.locator('.writing-chat-header')).toBeVisible();
    await assistant.locator('.writing-dismiss').tap();
    await expect(assistant).toBeHidden();

    const editor = page.locator('#root .docx-pages');
    await replaceWritingText(page, '横屏下的草稿');
    await editor.tap({ position: { x: 70, y: 76 } });
    await expect(editor).toBeFocused();
    await keyboardViewport(80);
    await expect(shell).toHaveAttribute('data-writing-keyboard', 'compact');
    await expect(page.locator('.writing-word-surface')).toBeInViewport();
    await expect(page.locator('.writing-editor-toolbar')).toBeHidden();
    await keyboardViewport();
    await expect(page.locator('.writing-editor-toolbar')).toBeVisible();
    await expect(editor).toHaveText('横屏下的草稿');
  } finally { await page.close(); }
});

test('assistant only sends the current document and keeps the next draft while waiting', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  const assistant = page.locator('#writing-assistant');
  const create = page.locator('#writing-documents').getByRole('button', { name: '新建文档' });
  for (const title of ['First', 'Second']) {
    await create.click();
    const filename = page.locator('.writing-filename');
    await expect(filename).toHaveValue('未命名');
    await filename.fill(title);
    await filename.press('Enter');
    await expect(filename).toHaveValue(title);
  }
  await stubModels(page);
  await addModel(assistant);
  const prompt = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await prompt.fill('Summarise');
  const send = assistant.getByRole('button', { name: '发送给服务商' });
  await expect(assistant.locator('.writing-selection')).toBeHidden();
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route('**/api/writing/generate', async route => {
    await pending;
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Done"}}]}\n\ndata: [DONE]\n\n' });
  });
  const request = page.waitForRequest('**/api/writing/generate');
  await send.click();
  const { documents, documentScope } = JSON.parse((await request).postDataJSON().messages.at(-1).content);
  expect(documentScope).toBe('current');
  expect(documents).toEqual([expect.objectContaining({ title: 'Second' })]);
  await expect(prompt).toHaveValue('');
  await prompt.fill('Next question');
  finish();
  await expect(assistant.getByRole('log')).toContainText('Done');
  await expect(prompt).toHaveValue('Next question');
  await page.route('**/api/writing/generate', route => route.fulfill({ status: 429, json: { reason: 'rate' } }));
  await prompt.press('Enter');
  await expect(assistant.getByRole('alert')).toContainText('HTTP 429');
  await expect(prompt).toHaveValue('Next question');
  await page.route('**/api/writing/generate', route => route.fulfill({
    contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Incomplete response"}}]}\n\n',
  }));
  await prompt.press('Enter');
  await expect(assistant.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.error);
  await expect(assistant.getByRole('log')).not.toContainText('Incomplete response');
  await expect(prompt).toHaveValue('Next question');
  const previous = page.waitForRequest('**/api/writing/generate');
  await assistant.getByRole('button', { name: '重新生成' }).click();
  expect(JSON.parse((await previous).postDataJSON().messages.at(-1).content).instruction).toBe('Summarise');
  await expect(prompt).toHaveValue('Next question');
  await expect(assistant.getByRole('button', { name: '重新生成' })).toBeEnabled();
  await page.locator('#writing-documents').getByText('First', { exact: true }).click();
  await expect(page.locator('.writing-filename')).toHaveValue('First');
  // A different document cannot regenerate or include the previous chat.
  await expect(assistant.getByRole('button', { name: '重新生成' })).toHaveCount(0);
  await expect(assistant.getByRole('log')).not.toContainText('Summarise');
  await assistant.getByRole('button', { name: '对话历史' }).click();
  await expect(assistant.locator('.writing-conversations')).toContainText('暂无对话记录');
});

test('streamed edit requires acceptance, then can be undone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  const source = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Original draft');
  await expect(page.getByText('已保存到本机')).toBeVisible();
  await page.route('**/api/writing/generate', async route => {
    const request = route.request().postDataJSON();
    const context = JSON.parse(request.messages.at(-1).content);
    expect(context.documentScope).toBe('current');
    expect(context.requestedSkills.map((skill: { name: string }) => skill.name)).toEqual(['english-text-revision']);
    const proposal = JSON.stringify([{ id: context.documents[0].id, replacement: 'Polished draft' }]);
    await route.fulfill({ headers: { 'Content-Type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: proposal } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await page.getByLabel('你想如何处理？').fill('Polish');
  await page.getByRole('button', { name: '发送给服务商' }).click();
  await expect(page.locator('.writing-proposal')).toContainText('Polished draft');
  await expect(source).toHaveText('Original draft');
  await assistant.getByRole('button', { name: '新建对话' }).click();
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  await assistant.getByRole('button', { name: '对话历史' }).click();
  await assistant.locator('.writing-conversation').filter({ hasText: 'Polish' }).click();
  await page.getByRole('button', { name: '接受', exact: true }).click();
  await expect(source).toHaveText('Polished draft');
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(source).toHaveText('Original draft');
  await page.reload();
  await openWritingPanels(page, 'assistant');
  await assistant.getByRole('button', { name: '对话历史' }).click();
  await assistant.locator('.writing-conversation').filter({ hasText: 'Polish' }).click();
  await expect(assistant.getByRole('log')).toContainText('Polished draft');
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  await expect(source).toHaveText('Original draft');
});

test('Agent applies and undoes a Word text edit while preserving the package and rejecting structural edits', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-file-trigger').click();
  await page.locator('.writing-file-menu input').setInputFiles({ name: 'Word fixture.docx', mimeType: 'application/octet-stream',
    buffer: await Packer.toBuffer(new Document({ sections: [{
      headers: { default: new Header({ children: [new Paragraph('Running header')] }) },
      children: [new Paragraph('Original body')],
    }] })),
  });
  const word = page.locator('.writing-word-surface');
  await expect(word).toContainText('Original body');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  let replacement = 'Revised body';
  await page.route('**/api/writing/generate', route => {
    const { documents } = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    const content = JSON.stringify([{ id: documents[0].id, replacement }]);
    return route.fulfill({ contentType: 'text/event-stream',
      body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const prompt = assistant.getByRole('textbox', { name: '你想如何处理？' });
  const accept = assistant.getByRole('button', { name: '接受', exact: true });
  await prompt.fill('Revise the full document');
  await prompt.press('Enter');
  await accept.click();
  await expect(word).toContainText('Revised body');
  await expect(word).toContainText('Running header');
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(word).toContainText('Original body');

  replacement = '# Added heading\n\nChanged body';
  await prompt.fill('Revise the full document again');
  await prompt.press('Enter');
  await accept.click();
  await expect(assistant.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.wordEditUnsupported);
  await expect(word).toContainText('Original body');
  await expect(accept).toBeVisible();
  await page.reload();
  await expect(word).toContainText('Original body');
});

test('an accepted edit and its undo enter the bound profile sync queue', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.route('**/api/session', route => route.fulfill({ json: { account: null, csrfToken: null, syncAvailable: false, bindings: [] } }));
  await page.goto('/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.evaluate(async () => {
    const { settings, syncClocks } = await import('/src/data/db.ts' as string);
    await syncClocks.put({ profileId: 'local-guest', logicalProfileId: 'shared', deviceId: 'browser-sync', counter: 0 });
    await settings.bulkPut([
      { key: 'profile:local-guest:syncAccount', value: JSON.stringify({ accountId: 1, profileId: 'shared' }) },
      { key: 'profile:local-guest:syncConsent', value: JSON.stringify({ id: crypto.randomUUID(), scope: { accountId: 1, profileId: 'shared', bindingVersion: 's'.repeat(43) } }) },
    ]);
  });
  const queued = () => page.evaluate(async () => {
    const { syncedWriting } = await import('/src/data/writingSync.ts' as string) as typeof import('../../src/data/writingSync');
    return (await syncedWriting('local-guest')).map(head => ({ conflict: head.conflict, markdown: head.version.markdown.trim() }));
  });
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await replaceWritingText(page, 'Original draft');
  await expect.poll(queued).toEqual([{ conflict: false, markdown: 'Original draft' }]);
  await page.route('**/api/writing/generate', route => {
    const { documents } = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    const proposal = JSON.stringify([{ id: documents[0].id, replacement: 'Polished draft' }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: proposal } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await assistant.getByLabel('你想如何处理？').fill('Polish');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  await assistant.getByRole('button', { name: '接受', exact: true }).click();
  await expect.poll(queued).toEqual([{ conflict: false, markdown: 'Polished draft' }]);
  // Seal exactly what a manual upload would send before undo, without contacting GitHub.
  const accepted = await page.evaluate(async () => {
    const { pendingSyncBatch, confirmSyncBatch } = await import('/src/data/sync.ts' as string) as typeof import('../../src/data/sync');
    const batch = await pendingSyncBatch('local-guest');
    if (!batch) throw new Error('No Writing batch');
    const event = batch.batch.events[0];
    if (event.type !== 'writing_version') throw new Error('Not a Writing event');
    await confirmSyncBatch('local-guest', batch.deviceId, batch.batchId, batch.hash);
    return { markdown: event.payload.markdown.trim(), revision: event.payload.revision };
  });
  expect(accepted.markdown).toBe('Polished draft');
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect.poll(queued).toEqual([{ conflict: false, markdown: 'Original draft' }]);
  const undone = await page.evaluate(async () => {
    const { pendingSyncBatch } = await import('/src/data/sync.ts' as string) as typeof import('../../src/data/sync');
    return (await pendingSyncBatch('local-guest'))?.batch.events[0];
  });
  expect(undone).toMatchObject({ type: 'writing_version', payload: { parents: [accepted.revision] } });
});

test('built-in skills route by intent and keep feedback and selected edits within their scope', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'First paragraph');
  await editor.press('End');
  await editor.press('Enter');
  await page.keyboard.insertText('I goes to school.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  const chat = assistant.getByRole('log');
  const preview = assistant.locator('.writing-chat-skills');
  const wire: { instruction: string; documents: { id: string; markdown: string }[]; documentScope: string; requestedSkills: { name: string; content: string }[] }[] = [];
  await page.route('**/api/writing/generate', route => {
    const payload: (typeof wire)[number] = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    wire.push(payload);
    const { instruction, documents } = payload;
    const content = instruction.startsWith('Rewrite') || instruction.includes('Unexpected response')
      ? JSON.stringify([{ id: documents[0].id, replacement: 'I go to school.' }])
      : 'Practice response ' + wire.length;
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const requests = [
    ['Check the grammar', '写作批改', 'english-proofreading'],
    ['Suggest improvements to coherence', '写作建议', 'english-writing-suggestions'],
    ['Help me draft an outline', '写作指导', 'english-writing-guidance'],
    ['按 CEFR 评价这篇文章', '写作评价', 'english-writing-assessment'],
    ['给我一些针对性练习', '学习反馈', 'english-learning-feedback'],
  ] as const;
  for (const [instruction, label, skill] of requests) {
    await composer.fill(instruction);
    await expect(preview).toContainText(label);
    await composer.press('Enter');
    await expect(chat.locator('[data-role=assistant]').last()).toHaveText('Practice response ' + (requests.findIndex(item => item[0] === instruction) + 1));
    expect(wire.at(-1)).toMatchObject({ responseMode: 'chat only' });
    expect(wire.at(-1)?.requestedSkills).toEqual([expect.objectContaining({ name: skill, content: expect.any(String), references: [] })]);
  }
  await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['First paragraph', 'I goes to school.']);
  await composer.fill('Check the grammar. Unexpected response');
  await composer.press('Enter');
  await expect(assistant.getByRole('alert')).toBeVisible();
  await expect(composer).toHaveValue('Check the grammar. Unexpected response');
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);

  await editor.getByText('I goes to school.', { exact: true }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  await expect(assistant.locator('.writing-chat-compose .writing-selection')).toHaveText('已选择 1 行');
  await composer.fill('Rewrite only this paragraph');
  for (const decision of ['拒绝', '接受']) {
    await composer.press('Enter');
    const proposal = assistant.locator('.writing-proposal');
    await expect(proposal).toContainText('I goes to school.');
    await expect(proposal).toContainText('I go to school.');
    await expect(proposal).not.toContainText('First paragraph');
    expect(wire.at(-1)).toMatchObject({
      documentScope: 'selection', documents: [{ markdown: 'I goes to school.' }],
      requestedSkills: [{ name: 'english-text-revision' }],
    });
    await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['First paragraph', 'I goes to school.']);
    await proposal.getByRole('button', { name: decision, exact: true }).click();
    if (decision === '拒绝') await composer.fill('Rewrite only this paragraph');
  }
  await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['First paragraph', 'I go to school.']);
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(editor.locator('.docx-paragraph-fragment')).toHaveText(['First paragraph', 'I goes to school.']);
});

test('a document saved in another tab replaces the rendered text before the next edit', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await replaceWritingText(page, 'First');
  await expect(page.getByText('已保存到本机')).toBeVisible();
  const second = await context.newPage();
  await second.goto(origin + '/writing');
  // The first tab renders the heading inline; it must follow the other tab's save.
  await expect(page.locator('#root .docx-pages')).toHaveText('First');
  const other = second.locator('#root .docx-pages');
  await other.click();
  await second.keyboard.press('ControlOrMeta+a');
  await second.keyboard.insertText('Other tab');
  await expect(second.getByText('已保存到本机')).toBeVisible();
  await expect(page.locator('#root .docx-pages')).toContainText('Other tab');
  await second.close();
});

test('AI uses Markdown source offsets for imported CRLF files', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  await page.getByRole('button', { name: '文件', exact: true }).click();
  await page.getByRole('region', { name: '文件', exact: true }).getByLabel('打开', { exact: true }).setInputFiles({
    name: 'line-endings.md', mimeType: 'text/markdown', buffer: Buffer.from('Title\r\n\r\nSelected tail'),
  });
  // The rendered editor must report the selected word as a Markdown range.
  const source = page.locator('#root .docx-pages');
  await expect(source).toContainText('Selected tail');
  // Whole-editor selection and a word in the second block must both map back to Markdown.
  await source.click();
  await page.keyboard.press('ControlOrMeta+a');
  const selection = page.locator('#writing-assistant .writing-chat-compose .writing-selection');
  await expect(selection).toHaveText('已选择 3 行');
  await page.keyboard.press('ControlOrMeta+End');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
  // Selecting text scopes the assistant to that range on its own.
  await expect(selection).toHaveText('已选择 1 行');
  await page.route('**/api/writing/generate', async route => {
    const request = route.request().postDataJSON();
    const context = JSON.parse(request.messages.at(-1).content);
    expect(context.documents[0].markdown).toBe('tail');
    const proposal = JSON.stringify([{ id: context.documents[0].id, replacement: 'end' }]);
    await route.fulfill({ headers: { 'Content-Type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: proposal } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await page.getByLabel('你想如何处理？').fill('Change the final word');
  await page.getByRole('button', { name: '发送给服务商' }).click();
  await expect(page.locator('.writing-proposal')).toContainText('end');
  await page.getByRole('button', { name: '接受', exact: true }).click();
  // The replacement must land in the second block, leaving the first untouched.
  await expect(source.locator('.docx-paragraph-fragment')).toHaveText(['Title', 'Selected end']);
});


test('the assistant keeps the selected occurrence when regenerating after the selection is cleared', async ({ page }) => {
  await page.goto(origin + '/writing');
  await expect(page.locator('.writing-empty-create')).toBeVisible();
  await expect(page.locator('.writing-chat, .writing-documents-manager')).toHaveCount(0);
  await page.locator('.writing-empty-create').click();
  const source = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'word and word');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.keyboard.press('End');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  const selection = assistant.locator('.writing-chat-compose .writing-selection');
  await expect(selection).toHaveText('已选择 1 行');
  await stubModels(page);
  await addModel(assistant);
  let proposeEdit = false;
  await page.route('**/api/writing/generate', async route => {
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(context.documentScope).toBe('selection');
    const [doc] = context.documents;
    expect(doc.markdown).toBe('word');
    const content = proposeEdit ? JSON.stringify([{ id: doc.id, replacement: 'change' }]) : 'Feedback on the excerpt';
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const prompt = assistant.locator('textarea').filter({ visible: true });
  await prompt.fill('Rewrite the selection');
  await assistant.locator('.writing-dismiss').click();
  await openWritingPanels(page, 'assistant');
  await expect(prompt).toHaveValue('Rewrite the selection');
  await prompt.press('Enter');
  await expect(assistant.getByRole('log')).toContainText('Feedback on the excerpt');
  await source.press('ArrowRight');
  await expect(selection).toBeHidden();
  proposeEdit = true;
  await assistant.getByRole('button', { name: '重新生成' }).click();
  await assistant.getByRole('button', { name: '接受', exact: true }).click();
  await expect(source).toHaveText('word and change');
  await source.click();
  await page.keyboard.press('Home');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(selection).toContainText('请先在文档中选中文字');
  await prompt.fill('Please review');
  await expect(assistant.getByRole('button', { name: '发送给服务商' })).toBeDisabled();
});

test('writing panels and active controls use every existing light and dark palette', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await expect(page.locator('#root .docx-pages')).toBeVisible();
  await page.getByRole('textbox', { name: '你想如何处理？' }).fill('Sample prompt');
  const failures = await page.evaluate(palettes => {
    const root = document.documentElement;
    const main = document.querySelector<HTMLElement>('.writing-main')!;
    const documents = document.querySelector<HTMLElement>('.writing-documents')!;
    const send = document.querySelector<HTMLButtonElement>('.writing-chat-compose button.primary')!;
    const composer = document.querySelector<HTMLTextAreaElement>('.writing-chat-compose textarea')!;
    const swatch = document.createElement('span');
    swatch.style.color = 'var(--ink)';
    swatch.style.backgroundColor = 'var(--bg)';
    swatch.hidden = true;
    document.body.appendChild(swatch);
    const errors: string[] = [];
    for (const palette of palettes) {
      for (const mode of ['light', 'dark']) {
        root.dataset.palette = palette;
        root.dataset.theme = mode;
        const actual = getComputedStyle(main), expected = getComputedStyle(swatch);
        const action = getComputedStyle(send);
        if (actual.color !== expected.color || actual.backgroundColor !== expected.backgroundColor
          || getComputedStyle(documents).backgroundColor !== expected.backgroundColor || action.color === action.backgroundColor
          || getComputedStyle(composer).backgroundColor !== 'rgba(0, 0, 0, 0)') errors.push(palette + '/' + mode);
      }
    }
    swatch.remove();
    return errors;
  }, paletteIds);
  expect(failures).toEqual([]);
});


test('desktop assistant closes from the same header position as mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  const toolbar = page.locator('.writing-editor-toolbar button[aria-controls="writing-assistant"]');
  const header = assistant.locator('.writing-chat-header');
  const close = header.getByRole('button', { name: '关闭', exact: true });
  const menu = header.getByRole('button', { name: '助手设置', exact: true });
  await expect(close).toBeVisible();
  expect((await close.boundingBox())!.x).toBeGreaterThan((await menu.boundingBox())!.x);
  await expect(header.getByRole('button', { name: '新建对话' })).toBeVisible();
  await expect(header.getByRole('button', { name: '对话历史' })).toBeVisible();
  await expect(header.getByRole('heading', { name: 'AI 助手' })).toBeVisible();
  await expect(toolbar).toHaveCount(0);

  await close.click();
  await expect(assistant).toBeHidden();
  await expect(toolbar).toHaveAttribute('aria-expanded', 'false');
  await expect(toolbar).toBeFocused();
  await toolbar.press('Enter');
  await expect(close).toBeFocused();
  await expect(toolbar).toHaveCount(0);
});


test('assistant presents a conversation above its composer and keeps provider controls in settings', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  const panelHeadings = page.locator('.writing-documents-header h2, .writing-chat-header h2');
  await expect(panelHeadings).toHaveCount(2);
  const headings = await panelHeadings.evaluateAll(nodes =>
    nodes.map(node => [node.getBoundingClientRect().top, getComputedStyle(node).font]));
  expect(headings[1]).toEqual(headings[0]);
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await expect(composer).toBeInViewport();
  await expect(assistant.locator('.writing-chat-empty')).toBeVisible();
  await expect(assistant.locator('.writing-chat-empty-quote')).not.toHaveText('');
  // Allow at most two balanced lines.
  const quoteMetrics = await assistant.locator('.writing-chat-empty-quote').evaluate(element => {
    const style = getComputedStyle(element);
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.55;
    return { lines: Math.round(element.getBoundingClientRect().height / lineHeight), breaks: element.querySelectorAll('br').length };
  });
  expect(quoteMetrics.lines).toBeLessThanOrEqual(2);
  expect(quoteMetrics.breaks).toBeLessThanOrEqual(1);
  await expect(assistant.getByLabel('API 密钥')).toBeHidden();
  await composer.fill('What is a concise opening?');
  await composer.press('Enter');
  // Without a model, Send only opens settings; the empty prompt stays until a turn begins.
  await expect(assistant.getByLabel('API 密钥')).toBeVisible();
  await expect(assistant.locator('.writing-chat-empty')).toHaveCount(1);
  await assistant.getByLabel('API 密钥').fill('synthetic-key');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await pickCatalogModels(assistant, 'synthetic-model');
  await expect(composer).toHaveValue('What is a concise opening?');
  await addModel(assistant, 'second-model', 'Anthropic');
  await assistant.getByRole('button', { name: /^选择模型:/ }).click();
  await assistant.getByRole('option', { name: 'synthetic-model', exact: true }).click();
  await expect(assistant.getByRole('button', { name: '选择模型: synthetic-model' })).toBeVisible();
  await page.route('**/api/writing/generate', route => {
    expect(route.request().postDataJSON()).toMatchObject({ provider: 'openai', model: 'synthetic-model', key: 'synthetic-key' });
    return route.fulfill({
      headers: { 'Content-Type': 'text/event-stream' },
      body: 'data: ' + JSON.stringify({ choices: [{ delta: { content: '**A clear opening:** State the research question first.' } }] }) + '\n\ndata: [DONE]\n\n',
    });
  });
  await composer.press('Enter');
  const thread = assistant.getByRole('log');
  await expect(assistant.locator('.writing-chat-empty')).toHaveCount(0);
  await expect(thread.locator('[data-role=user]')).toHaveText('What is a concise opening?');
  await expect(thread.locator('[data-role=assistant] strong')).toHaveText('A clear opening:');
  await expect(composer).toBeInViewport();
  await expect(composer).toHaveValue('');
  await page.reload();
  await expect(assistant.getByRole('button', { name: '选择模型: synthetic-model' })).toBeVisible();
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  // Keys survive a reload because the vault seals them on this device.
  await expect(assistant.locator('.writing-credential')).toHaveCount(2);
  await expect(assistant.locator('.writing-credential').first()).toContainText('····');
  const stored = await page.evaluate(async () => {
    const request = indexedDB.open('lingfern');
    const database = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const read = (store: string) => new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(store);
      const all = transaction.objectStore(store).getAll();
      all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error);
    });
    const result = { records: await read('aiVaultRecords'), secrets: await read('aiVaultSecrets'), device: await read('aiVaultDevice') };
    database.close();
    return JSON.stringify(result);
  });
  // Only ciphertext is stored: the plaintext key never reaches IndexedDB.
  expect(stored).not.toContain('synthetic-key');
  expect(JSON.parse(stored).records).toHaveLength(2);
});

test('adds models with an existing key and removes them independently of the key', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant);
  const openSettings = async () => {
    await assistant.getByRole('button', { name: '助手设置' }).click();
    await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  };
  await openSettings();
  await expect(assistant.getByRole('heading', { name: '选择模型' })).toBeVisible();
  await expect(assistant.getByRole('heading', { name: '已保存的密钥' })).toBeVisible();
  const saved = assistant.locator('.writing-saved-models');
  await expect(saved.locator('li')).toHaveCount(1);
  // Already-saved rows stay checked and disabled; only new IDs join the batch.
  const savedBox = assistant.getByRole('checkbox', { name: /^synthetic-model(?:$|\s)/ });
  await expect(savedBox).toBeChecked();
  await expect(savedBox).toBeDisabled();
  await assistant.getByRole('checkbox', { name: /^second-model(?:$|\s)/ }).check();
  await assistant.getByRole('button', { name: '添加所选模型', exact: true }).click();
  await expect(saved.locator('li')).toHaveCount(2);
  await expect(assistant.getByRole('checkbox', { name: /^second-model(?:$|\s)/ })).toBeDisabled();
  await expect(assistant.getByRole('button', { name: /^(全选|取消选择|添加所选模型)$/ })).toHaveCount(0);
  await saved.getByRole('button', { name: /^移除: second-model/ }).click();
  await expect(saved.locator('li')).toHaveCount(1);
  await expect(saved.locator('[aria-current=true]')).toContainText('synthetic-model');

  // A successful discovery response must not close a manual form the writer is using.
  await page.unroute('**/api/writing/models');
  let finishDiscovery!: () => void;
  const pending = new Promise<void>(resolve => { finishDiscovery = resolve; });
  await page.route('**/api/writing/models', async route => {
    await pending;
    await route.fulfill({ json: { models: [{ id: 'second-model' }] } });
  });
  await assistant.getByRole('button', { name: '获取可用模型', exact: true }).click();
  const manual = assistant.getByRole('textbox', { name: '手动输入模型 ID' });
  await manual.fill('manual-model');
  finishDiscovery();
  await expect(assistant.getByRole('button', { name: '获取可用模型', exact: true })).toBeEnabled();
  await expect(manual).toHaveValue('manual-model');
  await manual.press('Enter');
  await expect(saved.locator('li')).toHaveCount(2);
  await expect(saved.locator('[aria-current=true]')).toContainText('synthetic-model');
  await expect(saved.locator('.writing-saved-model').filter({ hasText: 'manual-model' })).toBeFocused();
  await saved.locator('.writing-saved-model').filter({ hasText: 'manual-model' }).click();
  await expect(assistant.getByRole('button', { name: '选择模型: manual-model' })).toBeVisible();

  await openSettings();
  await saved.getByRole('button', { name: /^移除: synthetic-model/ }).click();
  await expect(saved.locator('li')).toHaveCount(1);
  await saved.getByRole('button', { name: /^移除: manual-model/ }).click();
  await expect(saved).toHaveCount(0);
  await expect(assistant.locator('.writing-credential')).toHaveCount(1);
  await page.reload();
  await expect(assistant.getByRole('button', { name: '添加模型', exact: true })).toBeVisible();
  await openSettings();
  await expect(saved).toHaveCount(0);
  await expect(assistant.locator('.writing-credential')).toHaveCount(1);
});

test('assistant distinguishes the same model on two keys and sends with the chosen key', async ({ page }) => {
  await stubModels(page);
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant);
  await assistant.getByRole('button', { name: /^选择模型:/ }).click();
  await assistant.getByRole('option', { name: '添加模型' }).click();
  await assistant.locator('.writing-add-credential').click();
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-1234');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await assistant.getByRole('checkbox', { name: 'synthetic-model', exact: true }).check();
  await assistant.getByRole('button', { name: '添加所选模型' }).click();
  await assistant.locator('.writing-saved-model').filter({ hasText: '····1234' }).click();
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('Test');
  await page.route('**/api/writing/generate', route => route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Done"}}]}\n\ndata: [DONE]\n\n' }));
  await assistant.getByRole('button', { name: /^选择模型:.*1234/ }).click();
  const release = await holdApiSettingsRead(page);
  await assistant.getByRole('option', { name: /synthetic-model.*····odel/ }).click();
  const send = assistant.getByRole('button', { name: '发送给服务商' });
  await expect(send).toBeDisabled();
  await composer.press('Enter');
  await expect(composer).toHaveValue('Test');
  await release();
  const request = page.waitForRequest('**/api/writing/generate');
  await send.click();
  expect((await request).postDataJSON()).toMatchObject({ model: 'synthetic-model', key: 'synthetic-synthetic-model' });
  await expect(assistant.getByRole('log')).toContainText('Done');
});

test('model settings offer only OpenAI, Anthropic, Google and a custom compatible endpoint', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('Hello');
  await composer.press('Enter');
  const provider = assistant.getByRole('button', { name: /^服务商:/ });
  await expect(provider).toBeVisible();
  await provider.click();
  // DeepSeek is covered by the OpenAI-compatible endpoint, so it is not a provider choice.
  await expect(assistant.getByRole('option')).toHaveText(['OpenAI', 'Anthropic', 'Google', '自定义（OpenAI 兼容）']);
  await expect(assistant.getByRole('option', { name: 'DeepSeek', exact: true })).toHaveCount(0);
  await assistant.getByRole('option', { name: 'Google', exact: true }).click();

  // Custom endpoints require a base URL and still discover models through the worker.
  await provider.click();
  await assistant.getByRole('option', { name: '自定义（OpenAI 兼容）', exact: true }).click();
  const baseUrl = assistant.getByLabel('基础 URL');
  await expect(baseUrl).toBeVisible();
  const addKey = assistant.getByRole('button', { name: '添加密钥', exact: true });
  await assistant.getByLabel('API 密钥').fill('synthetic-custom');
  // An invalid base URL keeps the credential out of the session list.
  await expect(addKey).toBeDisabled();
  await baseUrl.fill('http://api.deepseek.com');
  await expect(addKey).toBeDisabled();
  await baseUrl.fill('https://api.deepseek.com');
  await expect(addKey).toBeEnabled();
  await addKey.click();
  await expect(assistant.locator('.writing-credential')).toHaveCount(1);
  await expect(assistant.locator('.writing-credential')).toContainText('https://api.deepseek.com');
  await expect(assistant.locator('.writing-model-endpoint')).toHaveText('https://api.deepseek.com');
  await pickCatalogModels(assistant, 'second-model');
  await expect(assistant.getByRole('button', { name: '选择模型: second-model' })).toBeVisible();

  // Editing a custom credential can change its base URL; bound models follow the new host.
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  await assistant.getByRole('button', { name: /^编辑密钥:/ }).click();
  const rename = assistant.locator('.writing-credential-rename');
  await rename.getByLabel('基础 URL').fill('https://gateway.example.com/v1');
  await rename.getByRole('button', { name: '保存', exact: true }).click();
  await expect(rename).toHaveCount(0);
  await expect(assistant.locator('.writing-credential')).toContainText('https://gateway.example.com/v1');
  await expect(assistant.locator('.writing-model-endpoint')).toHaveText('https://gateway.example.com/v1');
  await expect(assistant.locator('.writing-saved-model')).toContainText('second-model');

  // Credentials are unlimited and removable without touching the persisted model list.
  // URL editing left Model settings open, so Add key is available without reopening the menu.
  await assistant.locator('.writing-add-credential').click();
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('synthetic-second');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await expect(assistant.locator('.writing-credential')).toHaveCount(2);
  await assistant.locator('.writing-credential').filter({ hasText: 'https://gateway.example.com/v1' }).getByRole('button', { name: /^移除: / }).click();
  await expect(assistant.locator('.writing-credential')).toHaveCount(1);
  await expect(assistant.locator('.writing-saved-model').first()).toBeDisabled();
  await expect(assistant.locator('.writing-saved-model').first()).toContainText('缺少密钥');
  await assistant.getByRole('button', { name: '返回', exact: true }).click();
  await expect(assistant.locator('.writing-add-model')).toBeVisible();
});


test('document manager renames, files, searches and restores documents', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const panel = page.locator('#writing-documents');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await expect(panel.locator('.writing-documents-open')).toHaveCount(1);

  // Rename from the row menu.
  await panel.locator('.writing-documents-more').first().click();
  await panel.getByRole('menuitem', { name: '重命名' }).click();
  const field = panel.getByRole('textbox', { name: '重命名' });
  await field.fill('论文初稿');
  await field.press('Enter');
  await expect(panel.locator('.writing-documents-title')).toHaveText(['论文初稿']);

  // Show the folder leaf while retaining its full path.
  await panel.locator('.writing-documents-more').first().click();
  await panel.getByRole('menuitem', { name: '移动到文件夹' }).click();
  const destination = panel.getByRole('combobox', { name: '移动到文件夹' });
  await destination.fill('研究/文献');
  await destination.press('Enter');
  const folder = panel.locator('.writing-documents-folder').first();
  await expect(folder.locator('span')).toHaveText('文献');
  await expect(panel.locator('.writing-documents-list').first()).toHaveAttribute('aria-label', '研究/文献');
  await expect(folder.locator('small')).toHaveText('1');
  await folder.click();
  await expect(folder).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.locator('.writing-documents-list').first()).toBeHidden();
  await folder.click();

  await panel.locator('.writing-documents-more').first().click();
  await panel.getByRole('menuitem', { name: '移动到文件夹' }).click();
  await destination.fill('文献');
  await panel.getByRole('option', { name: '研究/文献', exact: true }).click();
  await expect(destination).toHaveValue('研究/文献');
  await destination.press('Escape');

  // Search narrows the rail and reports the empty state honestly.
  const search = panel.getByRole('searchbox', { name: '搜索文档' });
  await search.fill('论文');
  await expect(panel.locator('.writing-documents-title')).toHaveText(['论文初稿']);
  await search.fill('不存在的标题');
  await expect(panel.getByText('没有匹配的文档', { exact: true })).toBeVisible();
  await search.fill('');

  // Trash and restore through the dedicated trash view.
  await panel.locator('.writing-documents-more').first().click();
  await panel.getByRole('menuitem', { name: '移到回收站' }).click();
  const trashLink = panel.locator('.writing-documents-trash-link');
  await expect(trashLink).toHaveAttribute('aria-label', '回收站: 1');
  await trashLink.click();
  await expect(panel.getByRole('heading', { name: '回收站' })).toBeVisible();
  await expect(panel.locator('.writing-trash-row')).toHaveCount(1);
  await panel.locator('.writing-trash-row .writing-documents-more').click();
  await panel.getByRole('menuitem', { name: '恢复' }).click();
  await expect(panel.locator('.writing-documents-empty')).toContainText('回收站是空的');
  await panel.getByRole('button', { name: '返回' }).click();
  await expect(panel.locator('.writing-documents-open')).toHaveCount(1);
  await expect(trashLink).toHaveAttribute('aria-label', '回收站: 0');
  await expect(panel.locator('.writing-documents-footer')).toContainText('1 个文档');
  expect(await page.locator('.writing-documents-scroll').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test('separate document, file and history icons keep the desktop bars compact', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const bar = page.locator('.writing-editor-toolbar');
  const file = bar.getByRole('button', { name: '文件', exact: true });
  const history = bar.getByRole('button', { name: '版本历史', exact: true });
  const documents = bar.getByRole('button', { name: '文档', exact: true });
  for (const button of [documents, file, history]) {
    await expect(button).toHaveText('');
    await expect(button.locator('svg')).toBeVisible();
  }
  const footer = page.locator('.writing-footer');
  await openWritingPanels(page, 'documents');
  const railFooter = page.locator('.writing-documents-footer');
  expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(36);
  expect((await footer.boundingBox())!.height).toBeLessThanOrEqual(34);
  expect((await railFooter.boundingBox())!.height).toBe((await footer.boundingBox())!.height);
  await toggleDocuments(page);
  await expect(documents).toBeFocused();
  await toggleDocuments(page);
  const canvas = page.locator('#root .writing-word-surface');
  await expect(canvas).toBeVisible();
  const before = await canvas.boundingBox();
  await file.press('Enter');
  const dropdown = page.locator('.writing-file-menu');
  await expect(dropdown).toBeVisible();
  await expect(dropdown.getByRole('button', { name: '文档', exact: true })).toHaveCount(0);
  await expect(page.locator('dialog:modal')).toHaveCount(0);
  expect(await canvas.boundingBox()).toEqual(before);
  await page.keyboard.press('ArrowDown');
  await expect(dropdown.locator('input[type=file]')).toBeFocused();
  await history.click();
  await expect(dropdown).toBeHidden();
  await expect(page.locator('.writing-history')).toBeVisible();
  await expect(page.locator('dialog:modal')).toHaveCount(0);
  expect(await canvas.boundingBox()).toEqual(before);
  await page.locator('.writing-filename').click();
  await expect(page.locator('.writing-history')).toBeHidden();
  await history.press('Enter');
  await expect(page.locator('.writing-history')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(history).toBeFocused();
});

test('history deletion requires confirmation and survives a reload without editing the document', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Keep this document');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  const toggle = page.locator('.writing-history-trigger');
  await toggle.click();
  const history = page.locator('.writing-history');
  const remove = history.getByRole('button', { name: /^永久删除/ });
  const timestamp = await history.locator('time').innerText();
  page.once('dialog', dialog => dialog.dismiss());
  await remove.click();
  await expect(history.locator('time')).toHaveText(timestamp);
  page.once('dialog', async dialog => {
    const message = dialog.message();
    await dialog.accept();
    expect(message).toContain(timestamp);
    expect(message).toContain('无法撤销');
  });
  await remove.click();
  await expect(history.locator('.writing-history-empty')).toBeVisible();
  await expect(toggle).toBeFocused();
  await page.reload();
  await expect(editor).toHaveText('Keep this document');
  // The editor restores its text before the inert refresh copy of the toolbar is removed.
  await expect(page.locator('#writing-refresh-chrome')).toHaveCount(0);
  await toggle.click();
  await expect(history.locator('.writing-history-empty')).toBeVisible();
});

test('long version history scrolls independently and closes on an outside click', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1024, height: 480 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Version 版本');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  const now = Date.now();
  for (let i = 1; i <= 10; i++) {
    await page.clock.setFixedTime(now + i * 31_000);
    await replaceWritingText(page, 'Version 版本 ' + i);
    await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  }
  await page.locator('.writing-history-trigger').click();
  const history = page.locator('.writing-history');
  const versions = history.locator('.writing-file-row');
  await expect(history).toBeVisible();
  await expect(history.getByText('保存版本')).toHaveCount(0);
  await expect(versions).toHaveCount(11);
  await expect(versions.first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(history.locator('details, summary, pre, small')).toHaveCount(0);
  await expect(versions.locator('svg')).toHaveCount(0);
  const deletes = history.locator('.writing-history-delete');
  await expect(deletes).toHaveCount(11);
  await expect(deletes.first()).toHaveCSS('width', '44px');
  await versions.first().press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(deletes.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(deletes.nth(1)).toBeFocused();
  await history.hover();
  await page.mouse.wheel(0, 650);
  await expect.poll(() => history.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await expect(versions.last()).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.locator('.writing-filename').click();
  await expect(history).toBeHidden();
  await expect(editor).toHaveText('Version 版本 10');
  await page.locator('.writing-history-trigger').click();
  await versions.first().locator('time').click();
  await expect(history).toBeHidden();
  await expect(editor).toHaveText('Version 版本 9');
  await page.reload();
  await expect(editor).toHaveText('Version 版本 9');
  await page.locator('.writing-history-trigger').press('Enter');
  await expect(history).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(versions.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(editor).toHaveText('Version 版本 10');
});

test('File groups document actions and keeps workspace tools out of the document list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(origin + '/writing');
  await toggleDocuments(page);
  const documents = page.getByRole('dialog', { name: '文档', exact: true });
  await expect(documents.getByText('文件', { exact: true })).toHaveCount(0);
  await expect(documents.getByText('写作同步', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await expect(page.getByRole('button', { name: '工作空间设置', exact: true })).toHaveCount(0);
  const file = page.getByRole('button', { name: '文件', exact: true });
  await file.click();
  const menu = page.getByRole('region', { name: '文件', exact: true });
  await expect(menu.getByRole('button', { name: '另存为', exact: true })).toBeDisabled();
  await expect(menu.getByText('写作同步', { exact: true })).toHaveCount(0);
  await menu.getByRole('button', { name: '新建文档', exact: true }).click();
  await expect(menu).toBeHidden();
  await replaceWritingText(page, '# File menu sample');
  await expect(page.getByText('已保存到本机')).toBeVisible();

  await file.click();
  await menu.getByRole('button', { name: '另存为', exact: true }).click();
  const saveAs = page.getByRole('region', { name: '另存为', exact: true });
  const formats = saveAs.locator('.setting-trigger');
  await expect(formats).toHaveAttribute('data-value', 'docx');
  await expect(saveAs.locator('.writing-save-heading small')).toHaveText('未命名.docx');
  const save = saveAs.getByRole('button', { name: '保存', exact: true });
  const fieldBox = (await formats.boundingBox())!;
  expect(fieldBox.height).toBeGreaterThanOrEqual(44);
  expect(await save.boundingBox()).toMatchObject({ x: fieldBox.x, width: fieldBox.width, height: fieldBox.height });
  await formats.click();
  // Assert the offered formats themselves so adding one is a visible, reviewed change.
  await expect.poll(() => saveAs.getByRole('option').evaluateAll(options => options.map(option => option.getAttribute('data-value'))))
    .toEqual(['md', 'txt', 'html', 'json', 'rtf', 'docx', 'doc', 'odt', 'pdf']);
  await saveAs.locator('[role=option][data-value=json]').click();
  await expect(saveAs.locator('.writing-save-heading small')).toHaveText('未命名.json');
  const downloading = page.waitForEvent('download');
  await save.click();
  expect((await downloading).suggestedFilename()).toBe('未命名.json');
  await expect(file).toBeFocused();
});


test('document archive stays available outside File and Settings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(origin + '/writing');
  const file = page.locator('.writing-file-trigger');
  await file.click();
  const menu = page.getByRole('region', { name: '文件', exact: true });
  await menu.getByRole('button', { name: '新建文档', exact: true }).click();
  await expect(menu).toBeHidden();
  await replaceWritingText(page, '# Archive sample');
  await expect(page.getByText('已保存到本机')).toBeVisible();

  await file.click();
  await expect(menu.getByText('工作空间设置')).toHaveCount(0);
  await expect(menu.locator('.writing-file-row')).toHaveCount(3);
  await expect(menu.locator('.writing-file-row').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.keyboard.press('Escape');
  await toggleDocuments(page);
  const archive = page.locator('.writing-archive-trigger');
  await archive.click();
  const workspace = page.locator('.writing-archive-menu');
  await expect(workspace.getByRole('button', { name: '批量下载 ZIP' })).toBeEnabled();
  const backup = page.waitForEvent('download');
  await workspace.getByRole('button', { name: '下载工作空间备份' }).click();
  const copy = await backup;
  expect(copy.suggestedFilename()).toBe('lingfern-writing.json');
  await expect(workspace.getByRole('status')).toContainText('检查下载记录');
  await expect(workspace.getByText('从备份恢复副本', { exact: true })).toBeVisible();
  await workspace.locator('input[type=file]').setInputFiles((await copy.path())!);
  await expect(page.locator('#writing-documents .writing-documents-title')).toHaveCount(2);
  expect(await workspace.evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(workspace.getByText('写作同步', { exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(archive).toBeFocused();

  await page.goto(origin + '/settings');
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
  await expect(page.locator('.writing-workspace')).toHaveCount(0);
  await expect(page.locator('main').getByRole('heading', { name: '写作', exact: true })).toHaveCount(0);
});


test('writing rail widths resize by dragging with a pointer or pressing arrow keys', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  const documents = page.getByRole('separator', { name: '文档栏宽度' });
  const assistant = page.getByRole('separator', { name: '助手栏宽度' });
  await expect(documents).toBeVisible();
  await expect(assistant).toBeVisible();
  await expect(page.getByRole('slider')).toHaveCount(0);

  const start = Number(await documents.getAttribute('aria-valuenow'));
  const box = (await documents.boundingBox())!;
  const barAfter = () => documents.evaluate(element => getComputedStyle(element, '::after').backgroundColor);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // The document divider highlights where a drag can start.
  await expect.poll(barAfter).not.toBe('rgba(0, 0, 0, 0)');
  await assistant.hover();
  const assistantBar = () => assistant.evaluate(element => getComputedStyle(element, '::after').backgroundColor);
  await expect.poll(assistantBar).not.toBe('rgba(0, 0, 0, 0)');
  await expect(assistant).not.toBeFocused();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 8 });
  await expect.poll(barAfter).not.toBe('rgba(0, 0, 0, 0)');
  await page.mouse.up();
  const dragged = Number(await documents.getAttribute('aria-valuenow'));
  expect(dragged).toBeGreaterThan(start);

  // A committed width survives a reload, so the drag reached the stored view.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(documents).toHaveAttribute('aria-valuenow', String(dragged));

  await assistant.focus();
  const assistantStart = Number(await assistant.getAttribute('aria-valuenow'));
  // ArrowLeft moves the divider left, so the rail on the right grows.
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => Number(await assistant.getAttribute('aria-valuenow'))).toBe(assistantStart + 8);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByRole('separator', { name: '助手栏宽度' })).toHaveAttribute('aria-valuenow', '360');
});


test('dragging a divider past its narrowest width closes that panel and the toolbar reopens it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  const documents = page.getByRole('separator', { name: '文档栏宽度' });
  await expect(documents).toBeVisible();

  // Widen first so the previous width can be restored after reopening.
  const startBox = (await documents.boundingBox())!;
  await page.mouse.move(startBox.x + startBox.width / 2, startBox.y + startBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(startBox.x + startBox.width / 2 + 80, startBox.y + startBox.height / 2, { steps: 8 });
  await page.mouse.up();
  const widened = Number(await documents.getAttribute('aria-valuenow'));
  expect(widened).toBeGreaterThan(240);

  const box = (await documents.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 220, box.y + box.height / 2, { steps: 12 });
  await expect(documents).toHaveAttribute('data-closing', 'true');
  await expect.poll(async () => (await page.locator('#writing-documents').evaluate(element => getComputedStyle(element).opacity))).toBe('0.45');
  await page.mouse.up();

  await expect(page.locator('#writing-documents')).toBeHidden();
  await expect(page.locator('.writing-documents-trigger')).toBeFocused();
  await expect(page.getByRole('separator', { name: '文档栏宽度' })).toHaveCount(0);

  await toggleDocuments(page);
  await expect(page.locator('#writing-documents')).toBeVisible();
  await expect(page.getByRole('separator', { name: '文档栏宽度' })).toHaveAttribute('aria-valuenow', String(widened));

  // The assistant closes the same way, including from the keyboard at its narrowest width.
  const assistant = page.getByRole('separator', { name: '助手栏宽度' });
  await assistant.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#writing-assistant')).toBeHidden();
  // Focus returns to the toggle that reopens the closed panel.
  await expect(page.getByRole('button', { name: 'AI 助手', exact: true })).toBeFocused();
});


test('the split browser keeps resizable rails beside an editable document', async ({ page }) => {
  await page.setViewportSize({ width: 656, height: 760 });
  await page.goto(origin + '/writing');
  await expect(page.locator('.mobile-nav')).toHaveCount(0);
  const documents = page.locator('#writing-documents');
  const assistant = page.getByRole('separator', { name: '助手栏宽度' });
  const documentWidth = page.getByRole('separator', { name: '文档栏宽度' });
  await expect(documents).toBeHidden();
  await expect(page.locator('#writing-assistant')).toBeHidden();
  await toggleDocuments(page);
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  await expect(documentWidth).toBeVisible();
  await expect(assistant).toBeVisible();
  await expect(documentWidth).toHaveAttribute('aria-valuemin', '180');
  await expect(assistant).toHaveAttribute('aria-valuemin', '240');
  await documents.getByRole('button', { name: '新建文档' }).click();

  const box = (await assistant.boundingBox())!;
  const start = Number(await assistant.getAttribute('aria-valuenow'));
  const left = await documentWidth.getAttribute('aria-valuenow');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 16, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(assistant).toHaveAttribute('aria-valuenow', String(start - 16));
  await expect(documentWidth).toHaveAttribute('aria-valuenow', left!);

  const editor = page.locator('#root .docx-pages');
  expect((await page.locator('.writing-main').boundingBox())!.width).toBeGreaterThanOrEqual(220);
  await replaceWritingText(page, 'Edited beside the assistant.');
  await expect(page.locator('.writing-footer')).toContainText('已保存到本机');

  await page.reload();
  await expect(documents).toBeVisible();
  await expect(page.locator('#writing-assistant')).toBeVisible();
  await expect(assistant).toHaveAttribute('aria-valuenow', String(start - 16));
  await expect(editor).toHaveText('Edited beside the assistant.');
  await toggleDocuments(page);
  await expect(documents).toBeHidden();
  await assistant.press('End');
  await expect(assistant).toHaveAttribute('aria-valuenow', '436');
  expect((await page.locator('.writing-main').boundingBox())!.width).toBe(220);
});

test('a narrow split switches between resizable rails at their minimum widths', async ({ page }) => {
  await page.setViewportSize({ width: 584, height: 760 });
  await page.goto(origin + '/writing');
  const docs = page.locator('#writing-documents');
  const assistant = page.locator('#writing-assistant');
  const left = page.getByRole('separator', { name: '文档栏宽度' });
  const right = page.getByRole('separator', { name: '助手栏宽度' });
  await expect(assistant).toBeHidden();
  await expect(docs).toBeHidden();
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  await expect(assistant).toBeVisible();
  await right.press('Home');
  await expect(right).toHaveAttribute('aria-valuenow', '240');
  expect((await assistant.boundingBox())!.width).toBe(240);

  await toggleDocuments(page);
  await expect(docs).toBeVisible();
  await expect(assistant).toBeHidden();
  await left.press('Home');
  await expect(left).toHaveAttribute('aria-valuenow', '180');
  expect((await docs.boundingBox())!.width).toBe(180);

  await docs.getByRole('button', { name: '新建文档' }).click();
  const editor = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Editing between panel changes.');
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  await expect(assistant).toBeVisible();
  await expect(docs).toBeHidden();
  await expect(editor).toHaveText('Editing between panel changes.');
  await expect(page.locator('.writing-footer')).toContainText('已保存到本机');
  expect((await page.locator('.writing-main').boundingBox())!.width).toBeGreaterThanOrEqual(220);
});

test('writing uses the full viewport with a single home mark', async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 940 }, { width: 1024, height: 800 }, { width: 584, height: 760 }, { width: 390, height: 820 }]) {
    await page.setViewportSize(viewport);
    await page.goto(origin + '/writing');
    await expect(page.locator('.writing-layout')).toBeVisible();
    await expect(page.locator('#root > header, #root > .mobile-nav')).toHaveCount(0);
    await expect(page.getByRole('link', { name: '今日', exact: true })).toHaveAttribute('href', '/today');
    await expect(page.locator('.writing-head, .writing-create')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '写作' })).toHaveClass('sr-only');
    const edges = await page.evaluate(() => {
      const workspace = document.querySelector('.writing-layout')!.getBoundingClientRect();
      const style = getComputedStyle(document.querySelector('.writing-layout')!);
      return {
        top: Math.round(workspace.top), left: Math.round(workspace.left), right: Math.round(innerWidth - workspace.right),
        bottom: Math.round(innerHeight - workspace.bottom), border: style.borderTopWidth, radius: style.borderTopLeftRadius,
        scrollWidth: document.documentElement.scrollWidth, width: innerWidth,
      };
    });
    expect(edges).toMatchObject({ top: 0, left: 0, right: 0, bottom: 0, border: '0px', radius: '0px', scrollWidth: viewport.width });
  }
});

test('mobile home mark stays clickable while the assistant panel is open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(origin + '/writing');
  const assistant = page.locator('#writing-assistant');
  await page.locator('.writing-editor-toolbar').getByRole('button', { name: 'AI 助手', exact: true }).click();
  await expect(assistant).toBeVisible();
  const logo = page.locator('.writing-home');
  const bounds = (await logo.boundingBox())!;
  expect((await assistant.boundingBox())!.y).toBeGreaterThanOrEqual(bounds.y + bounds.height);
  await expect.poll(() => assistant.evaluate(dialog => dialog instanceof HTMLDialogElement && dialog.open && !dialog.matches(':modal'))).toBe(true);
  await logo.click();
  await expect(page).toHaveURL(/\/today\/?$/);
  await expect(page.getByRole('heading', { name: '今日' })).toBeVisible();
  await expect(page.locator('#root > header .mobile-brand')).toBeVisible();
});

test('an open mobile assistant returns to a visible desktop panel after resizing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(origin + '/writing');
  const assistant = page.locator('#writing-assistant');
  const editorToggle = page.locator('.writing-editor-toolbar').getByRole('button', { name: 'AI 助手', exact: true });
  await editorToggle.click();
  await expect(assistant).toBeVisible();
  await expect(assistant.locator('textarea')).toBeVisible();
  await expect.poll(() => assistant.evaluate(dialog => dialog instanceof HTMLDialogElement && dialog.open && !dialog.matches(':modal'))).toBe(true);

  await page.setViewportSize({ width: 1512, height: 752 });
  await expect(assistant).toBeVisible();
  await expect(assistant.locator('textarea')).toBeVisible();
  // Resizing keeps the dialog outside the modal top layer in the desktop grid.
  await expect.poll(() => assistant.evaluate(dialog => dialog.matches('[open]:not(:modal)'))).toBe(true);
  await assistant.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(assistant).toBeHidden();
  await expect(editorToggle).toBeFocused();
  await editorToggle.press('Enter');
  await expect(assistant.locator('textarea')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 820 });
  await expect(assistant.locator('textarea')).toBeVisible();
  await page.reload();
  await expect(assistant.locator('textarea')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(assistant).toBeHidden();
  await expect(editorToggle).toBeFocused();
  expect(errors).toEqual([]);
});

test('model discovery displays authentication and quota failures separately', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  let status = 401;
  await page.route('**/api/writing/models', route => route.fulfill({
    status, json: { status, reason: status === 401 ? 'auth' : 'quota' },
  }));
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  await assistant.getByLabel('API 密钥').fill('synthetic-diagnostic');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  await expect(assistant.getByRole('alert')).toContainText('HTTP 401');
  await expect(assistant.getByRole('alert')).not.toContainText('余额');
  status = 402;
  await assistant.getByRole('button', { name: '获取可用模型', exact: true }).click();
  await expect(assistant.getByRole('alert')).toContainText('HTTP 402');
  await expect(assistant.getByRole('alert')).toContainText('额度');
});

test.describe('writing key replacement with intercepted provider requests', () => {
  test('a replacement API key keeps the saved model binding across reload', async ({ page }) => {
    await page.goto(origin + '/writing');
    await openWritingPanels(page, 'assistant');
    const assistant = page.locator('#writing-assistant');
    let usedKey = '';
    await page.route('**/api/writing/models', route => {
      usedKey = route.request().postDataJSON().key;
      return route.fulfill({ json: { models: [{ id: 'synthetic-model' }] } });
    });
    await addModel(assistant);
    const openSettings = async () => {
      await assistant.getByRole('button', { name: '助手设置' }).click();
      await assistant.getByRole('menuitem', { name: '模型设置' }).click();
    };
    await openSettings();
    await assistant.getByRole('button', { name: /^编辑密钥:/ }).click();
    const form = assistant.locator('.writing-credential-rename');
    await form.getByLabel('API 密钥').fill('synthetic-replacement');
    await form.getByRole('button', { name: '保存', exact: true }).click();
    await expect(form).toHaveCount(0);
    await expect.poll(() => usedKey).toBe('synthetic-replacement');
    await expect(assistant.locator('.writing-saved-model')).toContainText('····ment');
    await expect(assistant.locator('.writing-credential-open')).not.toContainText('odel');
    // A separate key with a missing encrypted value must not disable this binding.
    await page.evaluate(async () => {
      const open = indexedDB.open('lingfern');
      const db = await new Promise<IDBDatabase>(resolve => { open.onsuccess = () => resolve(open.result); });
      const tx = db.transaction('aiVaultRecords', 'readwrite');
      const now = new Date().toISOString();
      tx.objectStore('aiVaultRecords').add({ id: 'missing-secret', profileId: 'local-guest', provider: 'openai', label: 'Missing', createdAt: now, updatedAt: now });
      await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error); });
      db.close();
    });
    await page.reload();
    await expect(assistant.getByRole('button', { name: '选择模型: synthetic-model' })).toBeVisible();
    usedKey = '';
    await openSettings();
    await assistant.getByRole('button', { name: '获取可用模型', exact: true }).click();
    await expect.poll(() => usedKey).toBe('synthetic-replacement');
  });
});

test('model and extension settings share Writing field sizes and action spacing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await stubModels(page, Array.from({ length: 8 }, (_, i) => 'example-' + i));
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  const rail = page.locator('#writing-assistant');
  const settings = rail.locator('.writing-chat-settings:visible');
  const search = page.locator('.writing-documents-search');
  const surface = await search.evaluate(node => getComputedStyle(node).backgroundColor);
  const reference = await search.evaluate(node =>
    [node.getBoundingClientRect().height, getComputedStyle(node).borderRadius]);
  const checkControls = async () => {
    const controls = settings.locator('button:not(.writing-saved-model, .writing-credential-open), .writing-file, .setting-field, input:not([type=file], [type=checkbox])');
    const sizes = await controls.evaluateAll(nodes => nodes.map(node =>
      [node.getBoundingClientRect().height, getComputedStyle(node).borderRadius]));
    expect(sizes.length).toBeGreaterThan(2);
    for (const size of sizes) expect(size).toEqual(reference);
    for (const field of await settings.locator('input:not([type=file], [type=checkbox], :focus), textarea:not(:focus)').all()) {
      await expect(field).toHaveCSS('background-color', surface);
    }
    for (const row of await settings.locator('.writing-actions').all()) await expect(row).toHaveCSS('gap', '6px');
  };
  await rail.getByRole('button', { name: '添加模型', exact: true }).click();
  await checkControls();
  await rail.getByLabel('API 密钥').fill('synthetic-test');
  await rail.getByRole('button', { name: '添加密钥', exact: true }).click();
  await expect(rail.locator('.writing-model-discover')).toBeFocused();
  await rail.getByRole('checkbox', { name: 'example-0' }).check();
  await checkControls();
  await rail.getByRole('button', { name: '添加所选模型' }).click();
  await expect(rail.locator('.writing-saved-model')).toBeFocused();
  await expect(rail.locator('.writing-saved-model')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  for (const list of await settings.locator('.writing-saved-models, .writing-credentials').all()) {
    await expect(list).toHaveCSS('border-radius', String(reference[1]));
    await expect(list).toHaveCSS('overflow', 'hidden');
  }
  await rail.getByRole('button', { name: /^编辑密钥/ }).click();
  await rail.getByRole('button', { name: '手动输入模型 ID' }).click();
  await checkControls();
  await rail.getByRole('button', { name: '返回', exact: true }).click();
  await rail.getByRole('button', { name: '助手设置' }).click();
  await rail.getByRole('menuitem', { name: '扩展' }).click();
  await rail.getByRole('button', { name: '新建扩展', exact: true }).click();
  await expect(settings.locator('.writing-extension-editor .setting-field')).toBeVisible();
  await checkControls();
  expect((await settings.locator('textarea').boundingBox())!.height).toBeGreaterThanOrEqual(112);
});

test('Writing controls fit compact rows without shrinking the action targets', async ({ page }) => {
  for (const width of [1440, 656, 584]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto(origin + '/writing');
    if (width === 1440) await openWritingPanels(page, 'documents');
    await openWritingPanels(page, 'assistant');
    if (width !== 1440 && await page.locator('#writing-documents').isVisible()) await toggleDocuments(page);
    if (width === 656) {
      const divider = page.getByRole('separator', { name: '助手栏宽度' });
      await divider.press('End');
      await expect(divider).toHaveAttribute('aria-valuenow', '436');
    }
    const composer = page.locator('.writing-chat-compose');
    const actions = composer.locator('.writing-compose-actions');
    const sort = page.locator('.writing-documents-toolrow');
    await expect(actions).toBeVisible();
    const box = (await composer.boundingBox())!;
    const panel = (await page.locator('.writing-chat').boundingBox())!;
    const insets = await composer.evaluate(node => {
      const style = getComputedStyle(node);
      return parseFloat(style.marginLeft) + parseFloat(style.marginRight);
    });
    expect(box.width + insets).toBeCloseTo(panel.width, 0);
    if (width !== 584) expect(box.width).toBeGreaterThan(320);
    expect(box.height).toBeLessThan(panel.width >= 340 ? 108 : 155);
    if (panel.width >= 340) expect((await actions.boundingBox())!.height).toBe(44);
    if (width === 1440) expect((await sort.locator('.setting').boundingBox())!.height).toBe(44);
    for (const control of await actions.locator('button, summary, .writing-attach').all()) {
      const { width, height } = (await control.boundingBox())!;
      expect(width).toBeGreaterThanOrEqual(44);
      expect(height).toBeGreaterThanOrEqual(44);
    }
    await composer.getByRole('textbox').fill('第一行\n第二行\n第三行');
    await expect.poll(async () => (await composer.boundingBox())!.height).toBeGreaterThan(box.height);
  }
});

test('composer controls wrap instead of truncating narrow labels', async ({ page }) => {
  const model = 'synthetic-unaltered-model-identifier-with-a-long-name';
  await page.setViewportSize({ width: 656, height: 760 });
  await stubModels(page, [model]);
  await page.goto(origin + '/writing');
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  const assistant = page.locator('#writing-assistant');
  const divider = page.getByRole('separator', { name: '助手栏宽度' });
  await divider.press('Home');
  await expect(divider).toHaveAttribute('aria-valuenow', '240');
  await divider.press('Shift+ArrowLeft');
  await expect(divider).toHaveAttribute('aria-valuenow', '272');
  await divider.press('Shift+ArrowLeft');
  await expect(divider).toHaveAttribute('aria-valuenow', '304');
  await addModel(assistant, model);

  const picker = assistant.getByRole('button', { name: '选择模型: ' + model }).locator('bdi');
  await expect(picker).toHaveText(model);
  expect(await picker.evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = Array.from(range.getClientRects());
    const bounds = node.closest('button')!.getBoundingClientRect();
    return lines.length > 1 && lines.every(line => line.left >= bounds.left && line.right <= bounds.right);
  })).toBe(true);
});

test('the narrow assistant keeps model settings and backup controls within its panel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 690 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(origin + '/writing');
  const assistant = page.locator('#writing-assistant');
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  await expect(assistant.locator('.writing-selection')).toBeHidden();

  await assistant.getByRole('button', { name: '助手设置' }).click();
  const extensions = assistant.getByRole('menuitem', { name: '扩展', exact: true });
  const extensionsWeight = await extensions.evaluate(el => getComputedStyle(el).fontWeight);
  await extensions.hover();
  await expect(extensions).toHaveCSS('font-weight', extensionsWeight);
  await expect(extensions).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  const keyField = assistant.getByLabel('API 密钥', { exact: true });
  const backup = assistant.locator('.writing-model-sync');
  const passphrase = backup.getByLabel('备份口令');
  const fieldSurface = await keyField.evaluate(input => getComputedStyle(input).backgroundColor);
  const cardSurface = await assistant.locator('.writing-model-form').evaluate(form => getComputedStyle(form).backgroundColor);
  expect(fieldSurface).not.toBe(cardSurface);
  await expect(passphrase).toHaveCSS('background-color', fieldSurface);
  await keyField.click();
  await expect(keyField).not.toHaveCSS('background-color', fieldSurface);
  const focused = await keyField.evaluate(input => getComputedStyle(input).backgroundColor);
  await page.keyboard.press('Shift+Tab');
  await expect(keyField).toHaveCSS('background-color', fieldSurface);
  await page.keyboard.press('Tab');
  await expect(keyField).toBeFocused();
  await expect(keyField).toHaveCSS('background-color', focused);
  await expect(passphrase).toBeVisible();
  expect(await assistant.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await assistant.getByRole('button', { name: '返回', exact: true }).click();
  await expect(assistant.getByRole('textbox', { name: '你想如何处理？' })).toBeFocused();

  await stubModels(page);
  await addModel(assistant);
  const model = assistant.locator('.writing-compose-options .setting-trigger');
  const modelWeight = await model.locator('bdi').evaluate(el => getComputedStyle(el).fontWeight);
  await model.hover();
  await expect(model.locator('bdi')).toHaveCSS('font-weight', modelWeight);
  await model.press('Enter');
  await expect(model).toHaveAttribute('aria-expanded', 'true');
  await expect(model).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const modelCaret = () => model.evaluate(node => getComputedStyle(node, '::after').transform);
  await expect.poll(modelCaret).toMatch(/^matrix\(-0\.707/);
  await page.keyboard.press('Escape');
  await expect(model).toBeFocused();
  await expect.poll(modelCaret).toMatch(/^matrix\(0\.707/);
});

test('assistant previews selected extensions, sends only the intended content and preserves drafts', async ({ page }) => {
  await stubModels(page);
  const requests: unknown[] = [];
  await page.route('**/api/writing/generate', route => {
    requests.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content).requestedSkills);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Done"}}]}\n\ndata: [DONE]\n\n' });
  });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant);
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('Original draft');
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  const file = assistant.locator('.writing-extensions .writing-file input');
  const upload = (name: string, content: string) => file.setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(content) });
  await upload('SKILL.md', 'missing metadata');
  await expect(assistant.getByRole('alert')).toContainText('导入失败');
  await upload('SKILL.md', '---\nname: proofread\ndescription: Check clarity\n---\nCheck punctuation.');
  const skill = assistant.locator('.writing-extensions li').filter({ hasText: 'proofread' });
  await expect(skill).toBeFocused();
  await expect(assistant.getByRole('alert')).toHaveCount(0);
  await expect(skill.getByRole('checkbox')).toHaveCount(0);
  await skill.getByRole('button', { name: '启用' }).click();
  await expect(skill.getByRole('checkbox')).toHaveCount(0);
  await assistant.getByRole('button', { name: '返回', exact: true }).click();
  await composer.fill('Original draft /proofread');
  await expect(assistant.getByRole('option', { name: /proofread$/ }).last().locator('small')).toHaveCount(0);
  await assistant.getByRole('option', { name: /proofread$/ }).last().click();
  const preview = assistant.locator('.writing-chat-skills');
  await expect(preview).toBeVisible();
  await expect(composer).toHaveValue('Original draft');
  expect(requests).toHaveLength(0);
  await composer.press('Enter');
  await expect(assistant.getByRole('log')).toContainText('Done');
  expect(requests).toEqual([[{ name: 'proofread', content: 'Check punctuation.', references: [] }]]);
  await composer.fill('Continue');
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  await skill.getByRole('button', { name: '禁用' }).click();
  await skill.getByRole('button', { name: '启用' }).click();
  await expect(assistant.locator('.writing-selected-skills')).toHaveCount(0);
  await assistant.getByRole('button', { name: '返回', exact: true }).click();
  await assistant.getByRole('button', { name: '重新生成' }).click();
  await expect.poll(() => requests[1]).toEqual(requests[0]);
  await expect(composer).toHaveValue('Continue');
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  await upload('plugin.json', JSON.stringify({ commands: [{ name: 'Append example', prompt: 'Add an example' }] }));
  const plugin = assistant.locator('.writing-extensions li').filter({ hasText: 'plugin.json' });
  await plugin.getByRole('button', { name: '启用' }).click();
  await plugin.getByRole('button', { name: 'Append example' }).click();
  await expect(composer).toHaveValue('Continue\nAdd an example');
  await expect(preview).toHaveCount(0);
  await composer.press('Enter');
  await expect.poll(() => requests[2]).toEqual([]);
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  await assistant.getByRole('button', { name: '按指令匹配技能' }).click();
  await assistant.getByRole('button', { name: '返回', exact: true }).click();
  await composer.fill('Check clarity');
  await expect(preview).toBeVisible();
  await composer.fill('Another task');
  await expect(preview).toHaveCount(0);
  await composer.fill('Another task /学习反馈');
  await composer.press('Enter');
  await composer.pressSequentially(' /proofread');
  await assistant.getByRole('option', { name: /proofread$/ }).last().click();
  await expect(composer).toHaveValue('Another task');
  await expect(preview).toHaveText(['/学习反馈', '/proofread']);
  await composer.press('Enter');
  await expect.poll(() => requests.at(-1)).toEqual([
    expect.objectContaining({ name: 'english-learning-feedback' }),
    { name: 'proofread', content: 'Check punctuation.', references: [] },
  ]);
});

test('extension manager removes and restores built-in packs and members across reloads and retries', async ({ page }) => {
  await stubModels(page);
  const counts: number[] = [];
  await page.route('**/api/writing/generate', route => {
    counts.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content).requestedSkills.length);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Done"}}]}\n\ndata: [DONE]\n\n' });
  });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const rail = page.locator('#writing-assistant');
  await addModel(rail);
  const input = rail.locator('.writing-chat-compose textarea');
  const button = (name: string) => rail.getByRole('button', { name, exact: true });
  const manage = async () => {
    await button('助手设置').click();
    await rail.getByRole('menuitem', { name: '扩展' }).click();
  };
  await input.fill('Check my grammar /写作批改');
  await input.press('Enter');
  await input.press('Enter');
  await expect(rail.getByRole('log')).toContainText('Done');
  const reply = rail.locator('.writing-chat-message[data-role=assistant]').last();
  await reply.dblclick();
  await page.keyboard.press('ControlOrMeta+a');
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString().trim())).toBe('Done');
  await manage();
  await rail.locator('.writing-pack-name').first().click();
  await button('移除 · 写作批改').click();
  await expect(button('恢复 · 写作批改')).toBeVisible();
  await expect(rail.locator('.writing-pack-name').first()).toContainText('5/6');
  await button('返回').click();
  await expect(rail.locator('.writing-selected-skills')).toHaveCount(0);
  await button('重新生成').click();
  await expect.poll(() => counts).toEqual([1, 0]);
  await input.fill('Check my grammar');
  await expect(rail.locator('.writing-matched')).toHaveCount(0);
  await manage();
  await button('恢复 · 写作批改').click();
  await expect(rail.locator('.writing-pack-name').first()).toContainText('6/6');
  await button('移除 · 英语写作技能').click();
  await expect(button('恢复 · 英语写作技能')).toBeVisible();
  await page.reload();
  await input.fill('@');
  await expect(rail.getByRole('option')).toHaveCount(1);
  await expect(rail.getByRole('option')).toContainText('应用语言学研究');
  await input.fill('/');
  await expect(rail.getByRole('option')).toHaveCount(13);
  await input.press('Escape');
  await manage();
  await button('移除 · 应用语言学研究').click();
  await expect(button('恢复 · 应用语言学研究')).toBeVisible();
  await button('返回').click();
  await expect(button('选择技能或技能包')).toBeDisabled();
  await manage();
  for (const name of ['英语写作技能', '应用语言学研究']) {
    await button('恢复 · ' + name).click();
    await expect(button('移除 · ' + name)).toBeVisible();
  }
  await page.reload();
  await button('选择技能或技能包').click();
  await expect(rail.getByRole('option')).toHaveCount(21);
});

test('long assistant model names stay readable in the composer and model list', async ({ page }) => {
  const first = 'deepseek-v3.2-long-context-reasoning-2025-12-01';
  const second = 'deepseek-v3.2-long-context-reasoning-2025-12-19';
  await page.route('**/api/writing/models', route => route.fulfill({ json: {
    models: [first, second].map(id => ({ id, effort: { levels: ['low', 'high'] } })),
  } }));
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  const picker = assistant.locator('.writing-compose-options .setting-trigger');
  await addModel(assistant, first);
  await picker.click();
  await assistant.locator('.writing-effort-heading').click();
  await assistant.getByRole('option', { name: '添加模型', exact: true }).click();
  await pickCatalogModels(assistant, second);
  await expect(picker).toHaveAccessibleName(`选择模型: ${second}`);

  const textFits = (label: Locator) => label.evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const bounds = node.parentElement!.getBoundingClientRect();
    const lines = [...range.getClientRects()];
    return lines.length > 0 && lines.every(line => line.left >= bounds.left - 1 && line.right <= bounds.right + 1);
  });
  await expect.poll(() => textFits(picker.locator('bdi'))).toBe(true);
  await expect(assistant.getByRole('button', { name: '发送给服务商', exact: true })).toBeInViewport();
  await picker.click();
  await assistant.locator('.writing-effort-heading').click();
  const other = assistant.getByRole('option', { name: first, exact: true });
  await expect(other).toBeVisible();
  await expect.poll(() => textFits(other.locator('bdi'))).toBe(true);
  await other.click();
  await expect(picker).toHaveAccessibleName(`选择模型: ${first}`);
  await expect(assistant.getByRole('slider', { name: '思考强度' })).toBeVisible();
  await expect.poll(() => textFits(picker.locator('bdi'))).toBe(true);
});

for (const width of [390, 1440]) test.describe(`model and reasoning at ${width}px`, () => {
  test.use({ viewport: { width, height: 820 }, hasTouch: width === 390, isMobile: width === 390 });
  test('the combined picker keeps reasoning effort in sync with the selected model', async ({ page }) => {
    let levels = ['low', 'medium', 'high', 'deep'];
    const sent: { effort?: string }[] = [];
    await page.route('**/api/writing/models', route => route.fulfill({ json: {
      models: [{ id: 'synthetic-model', ...(levels.length && { effort: { levels, defaultLevel: levels.at(-2) ?? levels[0] } }) }, { id: 'standard-model' }],
    } }));
    await page.route('**/api/writing/generate', route => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Done"}}]}\n\ndata: [DONE]\n\n' });
    });
    await page.goto(origin + '/writing');
    await openWritingPanels(page, 'assistant');
    const assistant = page.locator('#writing-assistant');
    await addModel(assistant);
    const picker = assistant.getByRole('button', { name: /^选择模型:/ });
    const detail = picker.locator('.setting-trigger-detail');
    const slider = assistant.getByRole('slider', { name: '思考强度' });
    const compose = assistant.locator('.writing-chat-compose textarea');
    await expect(slider).toHaveCount(0);
    await expect(detail).toHaveCount(0);
    if (width === 390) await picker.tap();
    else await picker.press('Enter');
    const panel = assistant.getByRole('dialog', { name: '选择模型' });
    const choices = panel.getByRole('button', { name: '选择模型', exact: true });
    await expect(choices).toBeFocused();
    await expect(panel.getByRole('listbox')).toHaveCount(0);
    await choices.press('ArrowDown');
    const current = panel.getByRole('option', { name: 'synthetic-model' });
    await expect(current).toHaveAttribute('aria-selected', 'true');
    await expect(current).toBeFocused();
    await current.press('Escape');
    await expect(choices).toBeFocused();
    // Compare settled geometry across effort changes, after returning from
    // the model list, not while the panel itself is sliding into place.
    await panel.evaluate(el => Promise.allSettled(el.getAnimations({ subtree: true }).map(a => a.finished)));
    await expect(detail).toHaveCount(0);
    await expect(slider).toHaveAttribute('aria-valuetext', '默认 · 高');
    await expect(slider).toHaveValue('2');
    const track = (await slider.boundingBox())!;
    const release = await holdApiSettingsRead(page);
    try {
      if (width === 390) {
        await slider.tap({ position: { x: track.width - 5, y: track.height / 2 } });
        await expect(compose).not.toBeFocused();
      } else {
        await page.keyboard.press('Tab');
        await expect(slider).toBeFocused();
        await slider.press('End');
        await expect(slider).toBeFocused();
      }
      await expect(slider).toHaveAttribute('aria-valuetext', '深度');
      await expect(picker).toHaveAttribute('aria-label', '选择模型: synthetic-model');
    } finally { await release(); }
    await expect(picker).toHaveAccessibleDescription('深度');
    expect(await slider.boundingBox()).toEqual(track);
    await slider.press('Escape');
    await expect(picker).toBeFocused();
    await expect(slider).toBeHidden();
    await page.reload();
    await expect(picker).toHaveAccessibleDescription('深度');
    await compose.fill('First');
    await compose.press('Enter');
    await expect.poll(() => sent[0]?.effort).toBe('deep');
    await expect(assistant.getByRole('log')).toContainText('Done');

    await picker.click();
    await slider.press('Home');
    await expect(slider).toHaveAttribute('aria-valuetext', '低');
    await panel.getByRole('button', { name: '恢复 · 默认' }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', '默认 · 高');
    await expect(slider).toHaveValue('2');
    await expect(detail).toHaveCount(0);
    await slider.press('Escape');
    await expect(detail).toHaveCount(0);
    await compose.fill('Default');
    await compose.press('Enter');
    await expect.poll(() => sent.length).toBe(2);
    expect(sent[1]).not.toHaveProperty('effort');

    await picker.click();
    await choices.click();
    await panel.getByRole('option', { name: '添加模型', exact: true }).click();
    await pickCatalogModels(assistant, 'standard-model');
    await expect(picker).toContainText('standard-model');
    await picker.click();
    await expect(slider).toHaveCount(0);
    await panel.getByRole('option', { name: 'synthetic-model' }).click();
    await expect(slider).toHaveAttribute('aria-valuetext', '默认 · 高');
    await slider.press('End');
    await expect(slider).toHaveAttribute('aria-valuetext', '深度');
    await slider.press('Escape');

    for (levels of [['variable'], []]) {
      await assistant.getByRole('button', { name: '助手设置' }).click();
      const discovery = page.waitForResponse('**/api/writing/models');
      await assistant.getByRole('menuitem', { name: '模型设置' }).click();
      await discovery;
      await assistant.getByRole('button', { name: '返回', exact: true }).click();
      await picker.click();
      if (levels.length) await expect(slider).toHaveAttribute('aria-valuetext', '默认 · variable');
      else await expect(slider).toHaveCount(0);
      await page.keyboard.press('Escape');
    }
    await compose.fill('Second');
    await compose.press('Enter');
    await expect.poll(() => sent.length).toBe(3);
    expect(sent[2]).not.toHaveProperty('effort');
  });
});

test('touching assistant skill choices leaves the message field unfocused', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await openWritingPanels(page, 'assistant');
    const assistant = page.locator('#writing-assistant');
    const input = assistant.getByRole('textbox', { name: '你想如何处理？' });
    const picker = assistant.getByRole('button', { name: '选择技能或技能包', exact: true });
    await picker.tap();
    await expect(input).not.toBeFocused();
    await assistant.locator('.writing-skill-menu').getByRole('option').first().tap();
    const skill = assistant.locator('.writing-selected-skills button');
    await expect(skill).toBeVisible();
    await expect(input).not.toBeFocused();
    await skill.tap();
    await expect(skill).toBeHidden();
    await expect(input).not.toBeFocused();
  } finally { await page.close(); }
});

test('touching Back from assistant settings preserves the prompt and leaves its keyboard closed', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 820 } });
  try {
    await page.goto(origin + '/writing');
    await page.locator('.writing-editor-toolbar .writing-agent-trigger').tap();
    const assistant = page.locator('#writing-assistant');
    const prompt = assistant.locator('.writing-chat-compose textarea');
    const settings = assistant.getByRole('button', { name: '助手设置', exact: true });
    await prompt.fill('保留未发送的文字');
    for (const name of ['模型设置', '扩展']) {
      await settings.tap();
      await assistant.getByRole('menuitem', { name, exact: true }).tap();
      await assistant.getByRole('button', { name: '返回', exact: true }).tap();
      await expect(settings).toBeFocused();
      await expect(prompt).not.toBeFocused();
      await expect(prompt).toHaveValue('保留未发送的文字');
    }
  } finally { await page.close(); }
});

test('slash and at commands preserve prose and send only explicitly chosen skills and packs', async ({ page }) => {
  await stubModels(page);
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant);
  const input = assistant.getByRole('textbox', { name: '你想如何处理？' });
  const menu = assistant.locator('.writing-skill-menu');
  const requests: { instruction: string; requestedSkills: { name: string }[] }[] = [];
  await page.route('**/api/writing/generate', route => {
    requests.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content));
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Done"}}]}\n\ndata: [DONE]\n\n' });
  });
  await expect(input).toHaveAttribute('placeholder', '输入消息');
  const plus = assistant.getByRole('button', { name: '选择技能或技能包', exact: true });
  await expect(assistant.locator('.writing-attach + .writing-skill-picker + .setting')).toHaveCount(1);
  await input.fill('Keep this draft');
  for (const label of ['学习反馈', '英语写作技能']) {
    await plus.click();
    await expect(menu.getByRole('option')).toHaveCount(21);
    const option = menu.getByRole('option', { name: new RegExp(label) }).filter({ has: page.locator('bdi', { hasText: label === '学习反馈' ? '/' : '@' }) });
    if (label === '学习反馈') await expect(option.locator('small')).toHaveText('英语写作技能');
    await option.click();
    await expect(input).toHaveValue('Keep this draft');
    await expect(input).toBeFocused();
    await assistant.locator('.writing-selected-skills button').click();
  }
  await plus.click();
  await plus.press('Escape');
  await expect(menu).toHaveCount(0);
  expect(requests).toHaveLength(0);
  for (const value of ['mail@example.com', 'https://example.com/path', '1/2']) {
    await input.fill(value);
    await expect(menu).toHaveCount(0);
  }
  await input.fill('/');
  await expect(menu.getByRole('option')).toHaveCount(19);
  await input.press('ArrowDown');
  await expect(menu.getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
  await input.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(input).toHaveValue('/');
  for (const [label, count] of [['英语写作技能', 6], ['应用语言学研究', 13]] as const) {
    await input.fill('Review this @');
    await expect(menu.getByRole('option')).toHaveCount(2);
    await menu.getByRole('option', { name: new RegExp(label) }).click();
    await expect(input).toHaveValue('Review this');
    const chip = assistant.locator('.writing-selected-skills button');
    await expect(chip).toHaveCount(1);
    await expect(chip).toHaveText('@' + label);
    await input.press('Enter');
    await expect.poll(() => requests.at(-1)?.requestedSkills.length).toBe(count);
    expect(requests.at(-1)?.instruction).toBe('Review this');
    await expect(assistant.getByRole('log')).toContainText('Done');
    await chip.click();
    await expect(chip).toHaveCount(0);
  }
  expect(requests).toHaveLength(2);
});

test('the research pack sends a scoped audit and supports manually selected manuscript edits', async ({ page }) => {
  await stubModels(page);
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Ten learners completed the task.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  const preview = assistant.locator('.writing-chat-skills');
  await addModel(assistant);
  let payload: { documents: { id: string; markdown: string }[]; documentScope: string; instruction: string; researchWorkspace: string; requestedSkills: { name: string; references: { path: string }[] }[] };
  await page.route('**/api/writing/generate', route => {
    payload = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    const content = payload.instruction.includes('正常报告') ? 'No sources were supplied. Claim support is unverified.'
      : JSON.stringify([{ id: payload.documents[0].id, replacement: 'Ten learners finished the task.' }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  await composer.fill('核对引文。正常报告');
  await expect(preview).toContainText('引文与证据核对');
  await composer.press('Enter');
  await expect(assistant.getByRole('log')).toContainText('Claim support is unverified.');
  expect(payload!).toMatchObject({
    documentScope: 'current', documents: [{ markdown: 'Ten learners completed the task.' }],
    requestedSkills: [{ name: 'citation-auditor', content: expect.stringContaining('source identity'), references: [{ path: 'references/protocol.md' }] }],
    researchWorkspace: expect.stringContaining('Zotero'),
  });
  await composer.fill('按《现代外语》的投稿要求检查研究类稿件。正常报告');
  await composer.press('Enter');
  await expect.poll(() => payload!.instruction).toContain('现代外语');
  expect(payload!).toMatchObject({
    responseMode: 'chat only',
    requestedSkills: [{ name: 'submission-checker', references: [
      { path: 'references/protocol.md' }, { path: 'references/submission-checks.md' },
      { path: 'references/journals/modern-foreign-languages.md', text: expect.stringContaining('research-max-length') },
    ] }],
  });
  await expect(assistant.getByRole('log').getByText('No sources were supplied.', { exact: false })).toHaveCount(2);
  await composer.fill('只审查稿件');
  await composer.press('Enter');
  await expect(assistant.getByRole('alert')).toBeVisible();
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  await expect(editor).toHaveText('Ten learners completed the task.');
  await composer.fill('/language-editor');
  await expect(assistant.getByRole('option', { name: /学术语言编辑/ })).toBeVisible();
  await composer.press('Tab');
  await composer.fill('Please suggest how to revise this section, but don’t rewrite it');
  await composer.press('Enter');
  await expect.poll(() => payload!.instruction).toContain('don’t rewrite');
  expect(payload!).toMatchObject({ responseMode: 'chat only' });
  await expect(assistant.getByRole('alert')).toBeVisible();
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  await expect(editor).toHaveText('Ten learners completed the task.');
  await composer.fill('Please revise this sentence without changing the meaning or count.');
  await expect(preview).toContainText('学术语言编辑');
  await composer.press('Enter');
  await expect(assistant.locator('.writing-proposal')).toContainText('Ten learners finished the task.');
  expect(payload!.requestedSkills.map(skill => skill.name)).toEqual(['language-editor']);
  expect(payload!).not.toHaveProperty('responseMode');
  await expect(editor).toHaveText('Ten learners completed the task.');
  await assistant.getByRole('button', { name: '接受', exact: true }).click();
  await expect(editor).toHaveText('Ten learners finished the task.');
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(editor).toHaveText('Ten learners completed the task.');
});

test('assistant attaches an MCP result to the next message only', async ({ page }) => {
  await stubModels(page);
  const cursors: (string | undefined)[] = [];
  await page.route('**/api/writing/mcp', route => {
    const { method, params } = route.request().postDataJSON().message;
    if (method === 'tools/list') cursors.push(params?.cursor);
    const result = method === 'initialize' ? { protocolVersion: '2025-11-25' }
      : method === 'tools/list' ? params?.cursor === 'second' ? { tools: [{ name: 'Example' }] }
        : { tools: [{ name: 'First tool' }], nextCursor: 'second' }
      : method === 'tools/call' ? { text: 'Synthetic result' } : { resources: [], prompts: [] };
    return route.fulfill({ json: { session: null, message: { result } } });
  });
  const results: (string | undefined)[] = [];
  await page.route('**/api/writing/generate', route => {
    results.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content).externalToolResult);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Done"}}]}\n\ndata: [DONE]\n\n' });
  });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant);
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('First question');
  await composer.press('Enter');
  await expect(assistant.getByRole('log')).toContainText('Done');
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  await assistant.locator('.writing-extensions .writing-file input').setInputFiles({
    name: 'mcp.json', mimeType: 'application/json', buffer: Buffer.from('{"url":"https://approved.example/mcp"}'),
  });
  for (const name of ['启用', '连接', 'tools · Example', '执行所选操作', '将结果附到下次请求']) {
    await assistant.getByRole('button', { name, exact: true }).click();
  }
  expect(cursors).toEqual([undefined, 'second']);
  await assistant.getByRole('button', { name: '重新生成' }).click();
  await expect.poll(() => results.length).toBe(2);
  expect(results).toEqual([undefined, undefined]);
  await expect(assistant.getByRole('button', { name: '移除 · MCP 服务' })).toBeVisible();
  await expect(assistant.getByRole('button', { name: '重新生成' })).toBeVisible();
  await composer.fill('Summarize');
  await composer.press('Enter');
  await expect(assistant.getByRole('button', { name: '移除 · MCP 服务' })).toHaveCount(0);
  await composer.fill('Continue');
  await composer.press('Enter');
  await expect.poll(() => results.length).toBe(4);
  expect(results[2]).toContain('Synthetic result');
  expect(results[3]).toBeUndefined();
});

test('extension import and editing stay readable and usable in the narrow assistant', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.route('**/api/writing/extension', route => route.fulfill({ json: [
    { path: 'test/SKILL.md', text: '---\nname: sample-extension\ndescription: Example instructions\n---\nTest content' },
  ] }));
  await page.goto(origin + '/writing');
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  const assistant = page.locator('#writing-assistant');
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  await expect(assistant.locator('.writing-extension-import')).toHaveCount(0);
  await assistant.getByRole('button', { name: '从公开 GitHub 仓库导入', exact: true }).click();
  await expect(assistant.getByRole('heading', { name: '从公开 GitHub 仓库导入', exact: true })).toBeVisible();
  const imports = assistant.locator('.writing-extension-import form');
  await imports.getByLabel('owner/repository').fill('sample/extensions');
  await imports.getByLabel('Commit SHA').fill('A'.repeat(40));
  await imports.getByPlaceholder('path/to/skill').fill('test/');
  const request = page.waitForRequest('**/api/writing/extension');
  await imports.getByRole('button', { name: '从 GitHub 导入', exact: true }).click();
  expect((await request).postDataJSON()).toEqual({ repository: 'sample/extensions', commit: 'a'.repeat(40), path: 'test' });
  const item = assistant.locator('.writing-list > li').filter({ hasText: 'sample-extension' });
  await expect(item).toBeVisible();
  await item.getByRole('button', { name: '编辑', exact: true }).click();
  const editor = assistant.locator('.writing-extension-editor');
  await expect(editor.getByLabel('名称', { exact: true })).toBeFocused();
  await expect(editor.getByLabel('名称', { exact: true })).toHaveValue('sample-extension');
  await expect(editor.getByLabel('说明', { exact: true })).toHaveValue('Example instructions');
  await editor.getByRole('textbox', { name: '内容', exact: true }).fill('Updated instructions');
  await editor.getByRole('button', { name: '保存', exact: true }).click();
  await expect(editor).toBeHidden();
  await item.getByRole('button', { name: '编辑', exact: true }).click();
  await expect(editor.getByRole('textbox', { name: '内容', exact: true })).toHaveValue('Updated instructions');
  await editor.getByRole('button', { name: '取消' }).click();
  await item.getByRole('button', { name: '移除' }).click();
  await item.getByRole('button', { name: '取消' }).click();
  await item.getByRole('button', { name: '移除' }).click();
  await item.getByRole('button', { name: '确认' }).click();
  await expect(item).toHaveCount(0);
  expect(await assistant.locator('.writing-chat-settings:visible').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test('the assistant mark is one fern frond, animated while empty and while generating', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await openWritingPanels(page, 'assistant');
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  const mark = assistant.locator('.writing-chat-empty .writing-assistant-mark');
  await expect(mark).toHaveAttribute('data-animated', 'true');
  // Stem plus four leaflet pairs: one drawing, split only so the frond can unfurl in order.
  await expect(mark.locator('[data-part]')).toHaveCount(5);
  const empty = await mark.evaluate(element => ({
    sway: getComputedStyle(element).animationName,
    grow: getComputedStyle(element.querySelector('[data-part]')!).animationName,
  }));
  expect(empty.sway).toContain('writing-mark-sway');
  expect(empty.grow).toContain('writing-mark-grow');

  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await addModel(assistant, 'synthetic-model');
  await page.route('**/api/writing/generate', async route => {
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.fulfill({ headers: { 'Content-Type': 'text/event-stream' }, body: 'data: [DONE]\n\n' });
  });
  await page.getByLabel('你想如何处理？').fill('What is a concise opening?');
  await page.getByRole('button', { name: '发送给服务商' }).click();
  const status = assistant.locator('.writing-chat-status');
  await expect(status).toContainText('正在生成');
  const thinking = status.locator('.writing-assistant-mark');
  await expect(thinking).toHaveAttribute('data-thinking', 'true');
  expect(await thinking.evaluate(element => getComputedStyle(element.querySelector('[data-part]')!).animationName)).toContain('writing-mark-wave');
  // One mark shape for the toolbar, the empty thread and the waiting line.
  const shapes = await page.evaluate(() => [...document.querySelectorAll('.writing-assistant-mark path')].length);
  expect(shapes).toBeGreaterThan(0);
});

test('editing a saved key can be cancelled, keeps focus, and names a blank label consistently', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  // With no saved keys yet the new-credential form is already open.
  const openForm = assistant.locator('.writing-add-credential');
  if (await openForm.isVisible()) await openForm.click();
  await assistant.locator('.writing-model-form').getByLabel('API 密钥').fill('sk-first-0001');
  await assistant.locator('.writing-model-form').getByLabel('密钥名称（可选）').fill('First');
  await assistant.getByRole('button', { name: '添加密钥', exact: true }).click();
  const row = assistant.locator('.writing-credential').first();
  const form = assistant.locator('.writing-credential-rename');
  await expect(row).toContainText('First');

  // Escape from the key field leaves the editor instead of trapping the row.
  await assistant.getByRole('button', { name: /^编辑密钥:/ }).first().click();
  await form.getByLabel('API 密钥').focus();
  await page.keyboard.press('Escape');
  await expect(form).toHaveCount(0);
  await expect(row).toContainText('First');
  await expect(assistant.getByRole('button', { name: /^编辑密钥:/ }).first()).toBeFocused();

  // The visible Cancel action does the same, and the row's own actions stay hidden while editing.
  await assistant.getByRole('button', { name: /^编辑密钥:/ }).first().click();
  await expect(row.locator('.writing-credential-open')).toHaveCount(0);
  await expect(row.getByRole('button', { name: /^移除:/ })).toHaveCount(0);
  await form.getByRole('button', { name: '取消', exact: true }).click();
  await expect(form).toHaveCount(0);

  // Use the last four key characters when the label is blank.
  await assistant.getByRole('button', { name: /^编辑密钥:/ }).first().click();
  await form.getByLabel('密钥名称（可选）').fill('');
  await form.getByRole('button', { name: '保存', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(row).toContainText('0001');
  await page.reload();
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  await expect(assistant.locator('.writing-credential').first()).toContainText('0001');
});

test('the model picker and assistant divider keep the composer steady', async ({ page }) => {
  const model = 'deepseek-flash';
  await page.setViewportSize({ width: 1512, height: 755 });
  await page.route('**/api/writing/models', route => route.fulfill({ json: {
    models: [{ id: model, effort: { levels: ['low', 'high'], defaultLevel: 'high' } }],
  } }));
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant, model);
  const picker = assistant.getByRole('button', { name: /^选择模型:/ });
  const slider = assistant.getByRole('slider', { name: '思考强度' });
  const divider = page.getByRole('separator', { name: '助手栏宽度' });
  const input = assistant.locator('.writing-chat-compose textarea');
  await divider.press('Home');
  await expect(divider).toHaveAttribute('aria-valuenow', '260');
  const initial = (await input.boundingBox())!;
  await picker.click();
  await expect(slider).toBeVisible();
  expect(await input.boundingBox()).toEqual(initial);
  const track = await slider.boundingBox();
  await slider.press('Home');
  await expect(picker).toHaveAccessibleDescription('低');
  expect(await slider.boundingBox()).toEqual(track);
  await slider.press('Escape');
  await expect(slider).toBeHidden();
  expect(await input.boundingBox()).toEqual(initial);

  const box = (await divider.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  let previous = initial.width;
  for (const width of [265, 280, 309, 310, 311, 312, 360]) {
    await page.mouse.move(x - (width - 260), y);
    await expect(divider).toHaveAttribute('aria-valuenow', String(width));
    const rect = (await input.boundingBox())!;
    expect(rect.y).toBe(initial.y);
    expect(rect.width).toBeGreaterThan(previous);
    previous = rect.width;
  }
  await page.mouse.up();
  expect((await input.boundingBox())!.y).toBe(initial.y);
});

test('assistant keeps a single composer action row at every width', async ({ page }) => {
  await page.setViewportSize({ width: 656, height: 760 });
  await page.goto(origin + '/writing');
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  const divider = page.getByRole('separator', { name: '助手栏宽度' });
  const actions = page.locator('.writing-compose-actions');
  await divider.press('End');
  const box = (await divider.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await expect(actions).toHaveCSS('flex-wrap', 'nowrap');
  const composerTop = (await page.locator('.writing-chat-compose').boundingBox())!.y;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (const offset of [110, 80, 115]) {
    await page.mouse.move(x + offset, y);
    await expect(actions).toHaveCSS('flex-wrap', 'nowrap');
    expect(Math.abs((await page.locator('.writing-chat-compose').boundingBox())!.y - composerTop)).toBeLessThan(6);
  }
  await page.mouse.up();
  await expect(actions).toHaveCSS('flex-wrap', 'nowrap');
  await divider.press('Home');
  expect((await actions.boundingBox())!.height).toBe(44);
});


test('the recorded quotation keeps its line breaks until the assistant divider is released', async ({ page }) => {
  const source = '词源倒流三峡水，笔阵独扫千人军。';
  const lines = languagePacks['zh-Hans'].writing.chatEmpty;
  await page.addInitScript(value => { Math.random = () => value; }, (lines.indexOf(source) + 0.5) / lines.length);
  await page.setViewportSize({ width: 656, height: 760 });
  await page.goto(origin + '/writing');
  await page.getByRole('button', { name: 'AI 助手', exact: true }).click();
  const divider = page.getByRole('separator', { name: '助手栏宽度' });
  const quote = page.locator('.writing-chat-empty-quote');
  await expect(quote).toHaveText(source);
  await divider.press('End');
  await expect(divider).toHaveAttribute('aria-valuenow', '436');
  await expect(quote.locator('br')).toHaveCount(0);

  const box = (await divider.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(quote).toHaveAttribute('data-resizing', 'true');
  for (const offset of [195, 100, 195]) {
    await page.mouse.move(x + offset, y);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(quote.locator('br')).toHaveCount(0);
    await expect.poll(() => quote.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.mouse.up();
  await expect(quote.locator('br')).toHaveCount(1);
});
