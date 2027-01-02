import { tabKey } from './keyboard';
import { expectImeKey } from './ime';
import { failNextDocumentWrite, openWritingPanels, pickCatalogModel, replaceWritingText } from './writing-workspace';
import { checkAssistantMenus, expandChanges } from './assistant-controls';
import { expectPickerAlignment, selectPicker } from './picker';
import { autoSyncFixture, synced } from './autoSyncFixture';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { paletteIds } from '../../src/shared/palettes';
import { Document, Header, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { strFromU8, unzipSync } from 'fflate';
import { readFile } from 'node:fs/promises';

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

async function openModelSettings(assistant: Locator) {
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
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
  await pickCatalogModel(assistant, name);
}


async function holdStoreRead(page: Page, name: 'apiSettings' | 'settings' | 'writingVersions' | 'writingDocuments', mode: IDBTransactionMode = 'readonly') {
  await page.evaluate(async ({ name, mode }) => {
    const open = indexedDB.open('lingfern');
    const db = await new Promise<IDBDatabase>(resolve => { open.onsuccess = () => resolve(open.result); });
    const store = db.transaction(name, mode).objectStore(name);
    let held = true;
    window.addEventListener('release-view', () => { held = false; db.close(); }, { once: true });
    const read = () => { if (held) store.count().onsuccess = read; };
    read();
  }, { name, mode });
  return () => page.evaluate(() => window.dispatchEvent(new Event('release-view')));
}

test('a pending new document cannot send input to the previous one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  await openWritingPanels(page, 'documents', 'assistant');
  const composer = page.locator('#writing-assistant .writing-chat-compose textarea');
  await expect(composer).toBeEditable();
  const title = page.locator('#root .writing-filename');
  const id = await title.getAttribute('data-title-id');
  await replaceWritingText(page, 'First document');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  const sheet = page.locator('#root .docx-pages');
  const next = page.locator('#writing-documents .writing-new');
  const release = await holdStoreRead(page, 'writingDocuments');
  try {
    await next.click();
    const box = (await sheet.locator('.docx-page').first().boundingBox())!;
    await page.mouse.click(box.x + 90, box.y + 90);
    await expect(sheet).not.toBeFocused();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText('Wrong document');
    await expect(sheet).toHaveText('First document');
    await expect(next).toBeDisabled();
    await expect(composer).not.toBeEditable();
  } finally { await release(); }
  await expect(next).toBeEnabled();
  await expect(composer).toBeEditable();
  await expect(title).not.toHaveAttribute('data-title-id', id!);
  await expect(sheet).toHaveText('');
  await replaceWritingText(page, 'Second document');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.locator('[data-document-id="' + id + '"] .writing-documents-open').click();
  await expect(sheet).toHaveText('First document');
});

test('a failed document creation returns control to the previous editor', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 850 });
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  await openWritingPanels(page, 'documents');
  const title = page.locator('#root .writing-filename');
  const id = await title.getAttribute('data-title-id');
  await replaceWritingText(page, 'First draft');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await failNextDocumentWrite(page);
  const next = page.locator('#writing-documents .writing-new');
  await next.click();
  await expect(page.locator('.writing-main [role="alert"]')).toBeVisible();
  await expect(title).toHaveAttribute('data-title-id', id!);
  await expect(page.locator('#root .docx-pages')).toHaveText('First draft');
  await replaceWritingText(page, 'Revised draft');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await next.click();
  await expect(page.locator('#root .docx-pages')).toHaveText('');
});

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
    await expect(page).toHaveTitle('Lingfern');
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
    await expect(page).toHaveTitle('Lingfern');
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
  const release = await holdStoreRead(page, 'writingDocuments');
  try {
    await drawer.getByRole('button', { name: '新建文档' }).click();
    await expect(page.locator('#root .writing-main')).toHaveJSProperty('inert', true);
  } finally { await release(); }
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
  await expect(page.getByRole('button', { name: 'AI 助手', exact: true })).toBeFocused();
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
    await expectImeKey(prompt, 'Escape');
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

test('the initial caret in an empty draft keeps retry available after a failed request', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  const editor = Promise.withResolvers<void>();
  await page.route('**/assets/NativeWord-*.js', async route => {
    await editor.promise;
    await route.continue();
  });
  await page.locator('.writing-empty-create').click();
  await expect(page.locator('.writing-filename')).toHaveValue('未命名');
  await page.route('**/api/writing/generate', route => route.fulfill({ status: 429, json: { reason: 'rate' } }));
  const prompt = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await prompt.fill('Next question');
  const retry = assistant.getByRole('button', { name: '重试', exact: true });
  try {
    await prompt.press('Enter');
    await expect(retry).toBeEnabled();
    await expect(page.locator('.docx-page')).toHaveCount(0);
  } finally { editor.resolve(); }
  await expect(page.locator('.docx-page').first()).toBeVisible();
  await prompt.click();
  await expect(retry).toBeEnabled();
  const sent = page.waitForRequest('**/api/writing/generate');
  await retry.click();
  expect(JSON.parse((await sent).postDataJSON().messages.at(-1).content)).toMatchObject({
    instruction: 'Next question', documentScope: 'current', cursor: { paragraph: 1, offset: 0 },
  });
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
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n' });
  });
  const request = page.waitForRequest('**/api/writing/generate');
  await send.click();
  const { documents, documentScope } = JSON.parse((await request).postDataJSON().messages.at(-1).content);
  expect(documentScope).toBe('current');
  expect(documents).toEqual([expect.objectContaining({ title: 'Second' })]);
  await expect(prompt).toHaveValue('');
  await prompt.fill('Next question');
  finish();
  await expect(assistant.getByRole('log')).toContainText('Noted');
  await expect(prompt).toHaveValue('Next question');
  await page.route('**/api/writing/generate', route => route.fulfill({ status: 429, json: { reason: 'rate' } }));
  await prompt.press('Enter');
  await expect(assistant.getByRole('alert')).toContainText('HTTP 429');
  await expect(prompt).toHaveValue('Next question');
  await page.route('**/api/writing/generate', route => route.fulfill({
    contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Incomplete response"}}]}\n\n',
  }));
  await prompt.press('Enter');
  await expect(assistant.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].structure.incompleteReply);
  await expect(assistant.getByRole('log')).not.toContainText('Incomplete response');
  await expect(prompt).toHaveValue('Next question');
  await expect(assistant.getByRole('button', { name: '重试', exact: true })).toBeEnabled();
  await expect(assistant.locator('[data-role=assistant]').getByRole('button',{name:'重新生成'})).toBeVisible();
  const previous = page.waitForRequest('**/api/writing/generate');
  await assistant.getByRole('button', { name: '重新生成' }).click();
  expect(JSON.parse((await previous).postDataJSON().messages.at(-1).content).instruction).toBe('Summarise');
  await expect(prompt).toHaveValue('Next question');
  await expect(assistant.getByRole('button', { name: '重新生成' })).toBeEnabled();
  await assistant.locator('.writing-attach input').setInputFiles({name:'second-only.txt',mimeType:'text/plain',buffer:Buffer.from('Second file only')});
  await expect(assistant.locator('.writing-attachment-chip')).toContainText('second-only.txt');
  await page.locator('#writing-documents').getByText('First', { exact: true }).click();
  await expect(page.locator('.writing-filename')).toHaveValue('First');
  await expect(assistant.locator('.writing-attachment-chip')).toHaveCount(0);
  // A different document cannot regenerate or include the previous chat.
  await expect(assistant.getByRole('button', { name: '重新生成' })).toHaveCount(0);
  await expect(assistant.getByRole('log')).not.toContainText('Summarise');
  await assistant.getByRole('button', { name: '对话历史' }).click();
  await expect(assistant.locator('.writing-conversations')).toContainText('暂无对话记录');
});

test('assistant reads a tall answer from the start, preserves a reader’s position and protects a new draft on stop',async({page})=>{
  await page.setViewportSize({width:1440,height:760});
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async(text:string)=>{window.sessionStorage.setItem('mock-clipboard',text);}}});
  });
  await page.goto(origin+'/writing');
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), log=panel.getByRole('log');
  const input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page); await addModel(panel);
  const held: Route[]=[];
  await page.route('**/api/writing/generate',route=>{held.push(route);});
  const send=async(text:string,count:number)=>{
    await input.fill(text); await input.press('Enter');
    await expect.poll(()=>held.length).toBe(count);
  };
  const reply=(index:number,answer:string)=>held[index].fulfill({contentType:'text/event-stream',
    body:'data: '+JSON.stringify({delta:{text:JSON.stringify({intent:'answer',answer})}})+'\n\ndata: [DONE]\n\n'});
  const answer='**First line**\n\n'+'A paragraph about relative clauses.\n\n'.repeat(40)+'Last line.';
  await send('Explain relative clauses.',1); await reply(0,answer);
  await expect(log.locator('strong')).toBeInViewport();
  const jump=panel.getByRole('button',{name:'回到最新消息'});
  await jump.click();
  await expect(jump).toHaveCount(0);
  const copy=log.getByRole('button',{name:'复制回复'});
  await expect(copy).toBeInViewport(); await copy.click();
  expect(await page.evaluate(()=>sessionStorage.getItem('mock-clipboard'))).toBe(answer);
  await expect(copy.locator('svg')).toHaveCSS('animation-name','writing-action-in');
  await send('Can you elaborate?',2);
  await log.evaluate(el=>{el.scrollTop=128;});
  await expect(jump).toBeVisible();
  await reply(1,'Follow-up answer.');
  await expect(log).toContainText('Follow-up answer.');
  expect(await log.evaluate(el=>el.scrollTop)).toBeCloseTo(128,0);
  await send('What about noun clauses?',3);
  await input.fill('Separate draft');
  await panel.getByRole('button',{name:'停止',exact:true}).click();
  await expect(log).toContainText('已停止');
  await expect(log).toContainText('What about noun clauses?');
  await expect(input).toHaveValue('Separate draft');
  await expect(panel.getByRole('button',{name:'重试',exact:true})).toHaveCount(0);
  await reply(2,'Cancelled reply.').catch(()=>{});
  await expect(log).not.toContainText('Cancelled reply.');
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

test('a Mermaid drawing stays in the chat instead of replacing the document', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await replaceWritingText(page, 'Original draft');
  await expect(page.getByText('已保存到本机')).toBeVisible();
  await page.route('**/api/writing/generate', route => {
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    const content = JSON.stringify([{ id: context.documents[0].id, replacement: '```mermaid\ngraph LR\n  A-->B\n```' }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('画一个流程图');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  await expect(assistant.locator('.writing-chat-markdown svg')).toBeVisible();
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  await expect(page.locator('.docx-pages')).toContainText('Original draft');
  await expect(page.getByText('无法无损打开此文档')).toHaveCount(0);
});

test('an SVG drawing stays in the chat instead of replacing the document', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await replaceWritingText(page, 'Original draft');
  await expect(page.getByText('已保存到本机')).toBeVisible();
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><rect width="120" height="60" fill="#def"/><text x="8" y="36">SVG</text></svg>';
  await page.route('**/api/writing/generate', route => {
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    const content = JSON.stringify([{ id: context.documents[0].id, replacement: svg }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('绘制一个 svg');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  await expect(assistant.locator('.writing-chat-markdown svg')).toBeVisible();
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  await expect(page.locator('.docx-pages')).toContainText('Original draft');
  await expect(page.getByText('无法无损打开此文档')).toHaveCount(0);
});

test('the assistant changes the document font without rewriting the words', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents', 'assistant');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await replaceWritingText(page, 'Original draft');
  await expect(page.getByText('已保存到本机')).toBeVisible();
  await page.route('**/api/writing/generate', route => {
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(context.formatRequest).toBe(true);
    expect(context.documentScope).toBe('current');
    const content = JSON.stringify([{ id: context.documents[0].id, format: { font: 'Times New Roman', size: 18 } }]);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\ndata: [DONE]\n\n' });
  });
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await assistant.getByRole('textbox', { name: '你想如何处理？' }).fill('换字体为 Times New Roman');
  await assistant.getByRole('button', { name: '发送给服务商' }).click();
  await expect(assistant.locator('.writing-proposal')).toContainText('Times New Roman');
  await assistant.getByRole('button', { name: '接受', exact: true }).click();
  const pageText = page.locator('.docx-pages');
  await expect(pageText).toContainText('Original draft');
  await expect.poll(() => pageText.evaluate(root => {
    const node = root.querySelector('span') ?? root;
    return getComputedStyle(node).fontFamily;
  })).toMatch(/Times New Roman/i);
});

test('assistant repairs unchanged layout replies, styles title and body independently and undoes the saved package',async({page})=>{
  await page.setViewportSize({width:1440,height:920});
  await page.goto(origin+'/writing');
  const run=(text:string,marks={})=>new TextRun({text,font:'Times New Roman',size:18,...marks});
  const original=await Packer.toBuffer(new Document({sections:[{
    headers:{default:new Header({children:[new Paragraph('Unrequested header')]})},
    children:[
      new Paragraph({heading:HeadingLevel.HEADING_1,children:[run('The Harbour Lamp')]}),
      new Paragraph({children:[run('Rain over '),run('water.',{italics:true})]}),
      new Paragraph({children:[run('Light',{bold:true}),run(' on the shore.')]}),
    ],
  }]}));
  await page.locator('.writing-file-trigger').click();
  await page.locator('.writing-file-menu input').setInputFiles({name:'Story.docx',mimeType:'application/octet-stream',buffer:original});
  const editor=page.locator('#root .docx-pages');
  await expect(editor).toContainText('The Harbour Lamp');
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page); await addModel(panel);
  const saved=()=>page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>(resolve=>{const req=indexedDB.open('lingfern');req.onsuccess=()=>resolve(req.result);});
    const request=db.transaction('writingDocuments').objectStore('writingDocuments').getAll();
    db.close();
    return new Promise<string>(resolve=>{request.onsuccess=()=>resolve(request.result[0]?.docx);});
  });
  const sent:object[]=[];
  await page.route('**/api/writing/generate',route=>{
    const context=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    sent.push(context);
    const proposal=sent.length===5 ? {wordPatches:[{target:'header1.1',before:'Unrequested header',after:'New heading'}]}
      : sent.length===1 ? {format:{font:'Times New Roman',size:9}} : sent.length===3
      ? {replacement:context.documents[0].markdown}
      : {format:{paragraphs:[
        {from:1,align:'center',size:16,spaceAfter:12},
        {from:2,to:3,lineSpacing:1.5,firstLineIndent:18},
      ]}};
    const text=JSON.stringify({intent:'edit',proposals:[{id:'current',...proposal}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  for (const [i,message] of ['按照最最标准的格式调整一下','格式哪里可以优化的，处理一下'].entries()) {
    const replies=panel.locator('.writing-chat-message[data-role=assistant]');
    const count=await replies.count();
    await input.fill(message);
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
    await expect(replies).toHaveCount(count+1);
    await expect(replies.last().locator('.writing-receipt summary')).toHaveText('已应用');
    await expect(replies.last().getByRole('button',{name:'撤销',exact:true})).toBeEnabled();
    expect(sent[i*2]).toMatchObject({formatOnly:true,wordFormat:{size:9,font:'Times New Roman',italic:'mixed'},
      wordLayout:{count:3,paragraphs:[{style:'Heading1',text:'The Harbour Lamp'},{text:'Rain over water.'},{text:'Light on the shore.'}]}});
    expect(sent[i*2+1]).toMatchObject({repair:{code:'WRITING_STYLE'}});
    expect(JSON.stringify(sent)).not.toContain('Unrequested header');
    const files=unzipSync(Buffer.from(await saved(),'base64'));
    expect(files['word/header1.xml']).toEqual(unzipSync(original)['word/header1.xml']);
    const xml=strFromU8(files['word/document.xml']);
    expect(xml).toContain('w:jc w:val="center"');
    expect(xml.match(/w:line="360"/g)).toHaveLength(2);
    expect(xml.match(/w:firstLine="360"/g)).toHaveLength(2);
    expect(xml).toMatch(/<w:i[ />]/);
    expect(xml).toMatch(/<w:b[ />]/);
    await expect(editor).toContainText('Rain over water.');
    if (i===0) {
      await panel.getByRole('button',{name:'撤销',exact:true}).click();
      await expect.poll(saved).toBe(original.toString('base64'));
    }
  }
  const revised=await saved();
  await input.fill('将页眉改为 New heading');
  await input.press('Enter');
  await expect(editor).toContainText('New heading');
  expect(sent[4]).toMatchObject({wordLayout:{parts:[{target:'header1.1',text:'Unrequested header'}]}});
  expect(unzipSync(Buffer.from(await saved(),'base64'))['word/document.xml'])
    .toEqual(unzipSync(Buffer.from(revised,'base64'))['word/document.xml']);
  await panel.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(editor).toContainText('Unrequested header');
  await expect.poll(saved).toBe(revised);
  await page.reload();
  await expect(editor).toContainText('Light on the shore.');
  expect(await saved()).toBe(revised);
});

test('assistant keeps review, undo and recovery actions with their own turns in a narrow panel',async({page},info)=>{
  await page.setViewportSize({width:1440,height:940});
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'The lights goes out.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  await stubModels(page);await addModel(panel);
  const input=panel.locator('.writing-chat-compose textarea');
  const button=(name:string)=>panel.getByRole('button',{name,exact:true});
  const responses=[
    {intent:'suggest',proposals:[{id:'current',patches:[{before:'goes',after:'go'}]}]},
    {intent:'edit',proposals:[{id:'current',format:{paragraphs:[{from:1,lineSpacing:1.5,spaceAfter:6,firstLineIndent:18}]}}]},
    undefined,
    {intent:'answer',answer:'行距是 1.5 倍。'},
  ];
  await page.route('**/api/writing/generate',route=>{
    const result=responses.shift();
    const frame=result ? {delta:{text:JSON.stringify(result)}} : {error:'PROVIDER_INTERRUPTED'};
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify(frame)+'\n\ndata: [DONE]\n\n'});
  });
  const send=async(text:string)=>{
    await input.fill(text); await expect(button('发送给服务商')).toBeEnabled();await input.press('Enter');
  };
  const capture=async(name:string)=>{
    for (const width of [260,320,480]) {
      await page.locator('.writing-layout').evaluate((node,width)=>(node as HTMLElement).style.setProperty('--writing-right',width+'px'),width);
      await expect.poll(()=>panel.evaluate(node=>Math.round(node.getBoundingClientRect().width))).toBe(width);
      const log=panel.getByRole('log');
      expect(await log.evaluate(root=>root.scrollWidth<=root.clientWidth+1 &&
        [...root.querySelectorAll<HTMLElement>('.writing-actions button,.writing-receipt button,summary')].every(button=>{
          const rect=button.getBoundingClientRect(), bounds=root.getBoundingClientRect();
          return rect.width>0 && rect.height>=35 && rect.left>=bounds.left-1 && rect.right<=bounds.right+1;
        }))).toBe(true);
      if (process.env.WRITING_UI_CAPTURE && width===320) await panel.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'});
    }
  };
  await send('给我修改建议');
  await expect(panel.locator('.writing-proposal')).toContainText('The lights go out.');
  await expect(panel.locator('.writing-proposals')).toHaveCSS('transition-property',/opacity/);
  await capture('suggestion');
  await button('接受').click();
  await expect(page.locator('#root .docx-pages')).toContainText('The lights go out.');
  await expect(button('撤销')).toHaveCount(1);
  await send('将行距设为 1.5 倍，首行缩进 18 磅，段后 6 磅');
  await expect(panel.locator('.writing-chat-message[data-role=assistant]')).toHaveCount(2);
  await expect(panel.locator('.writing-receipt')).toContainText('已应用');
  await expect(panel.locator('.writing-receipt-detail')).toHaveCount(0);
  await expandChanges(panel.locator('.writing-receipt'));
  await expect(panel.locator('.writing-receipt-detail')).toContainText('1.5');
  await capture('applied');
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await send('现在的行距是多少？');
  await expect(button('重试')).toBeEnabled();
  await expect(panel.locator('.writing-feedback')).toHaveCSS('transition-duration','0s');
  await capture('retry');
  await button('修改请求').click();await expect(input).toBeFocused();
  await expect(panel.locator('.writing-chat-compose')).toHaveCSS('outline-style','none');
  await expect(panel.locator('.writing-chat-compose')).toHaveCSS('border-color','rgba(0, 0, 0, 0)');
  await expect(input).toHaveValue('现在的行距是多少？');
  await button('重试').click();
  await expect(panel.getByRole('log')).toContainText('行距是 1.5 倍。');
  await expect(button('撤销')).toHaveCount(1);
  await button('撤销').click();
  await expect(button('撤销')).toHaveCount(0);
  await expect(page.locator('#root .docx-pages')).toContainText('The lights go out.');
  expect(responses).toHaveLength(0);
});

test('reads formatting and applies unique patches only to the current Word selection', async ({page}) => {
  await page.setViewportSize({width:1440,height:920});
  await page.goto(origin + '/writing');
  await page.locator('.writing-file-trigger').click();
  const selected='Nina has a idea.';
  await page.locator('.writing-file-menu input').setInputFiles({
    name:'Sample.docx',mimeType:'application/octet-stream',
    buffer: await Packer.toBuffer(new Document({sections:[{
      headers:{default:new Header({children:[new Paragraph('Unselected header')]})},
      children:[new Paragraph('Other paragraph'),new Paragraph(selected),new Paragraph({children:[new TextRun({text:selected,font:'Courier New',size:30})]})],
    }]})),
  });
  const editor=page.locator('#root .docx-pages');
  await expect(editor).toContainText(selected);
  await openWritingPanels(page,'assistant');
  const assistant=page.locator('#writing-assistant');
  await stubModels(page);await addModel(assistant);
  await editor.getByText('Nina',{exact:false}).last().click();
  await page.keyboard.press('End');await page.keyboard.press('Shift+Home');
  await expect(assistant.locator('.writing-selection')).toHaveText('已选择 1 行');
  const payloads: {documentScope:string;responseMode?:string;documents:{markdown:string}[];wordFormat?:{font:string;size:number}}[]=[];
  await page.route('**/api/writing/generate',route=>{
    const context=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    payloads.push(context);
    const content=context.documentScope==='current'?'There are two fonts.':payloads.length===1?'The font is Courier New, 15 pt.':JSON.stringify({
      id:'current',patches:[{before:payloads.length===2?'missing':'a idea',after:'an idea'}],
    });
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:content}})+'\n\ndata: [DONE]\n\n'});
  });
  const prompt=assistant.getByRole('textbox',{name:'你想如何处理？'});
  await prompt.fill('What font and font size is this?');await prompt.press('Enter');
  await expect(assistant.getByRole('log')).toContainText('The font is Courier New');
  expect(payloads[0]).toMatchObject({documentScope:'selection',documents:[{markdown:selected}],wordFormat:{font:'Courier New',size:15}});
  expect(JSON.stringify(payloads[0])).not.toMatch(/Unselected header|Other paragraph|originalDocx/);
  await prompt.fill('Fix the grammar');await prompt.press('Enter');
  await expect(assistant.locator('.writing-proposal')).toContainText('Nina has an idea.');
  expect(payloads).toHaveLength(3);
  expect(payloads[2]).toMatchObject({repair:{code:'WRITING_PATCH'},documentScope:'selection',documents:[{markdown:selected}]});
  await expect(editor).toContainText('Nina has a idea.');
  await assistant.getByRole('button',{name:'接受',exact:true}).click();
  await expect(editor).toContainText('Nina has an idea.');
  await expect(editor.locator('.docx-paragraph-fragment').filter({hasText:'Nina'})).toHaveText([selected,'Nina has an idea.']);
  await expect(editor).toContainText('Other paragraph');
  await expect(editor).toContainText('Unselected header');
  await assistant.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(editor.locator('.docx-paragraph-fragment').filter({hasText:'Nina'})).toHaveText([selected,selected]);
  await editor.getByText('Nina',{exact:false}).last().click();
  await page.keyboard.press('End');await page.keyboard.press('Shift+Home');
  await assistant.getByRole('button',{name:'取消选择',exact:true}).click();
  await expect(assistant.locator('.writing-selection')).toHaveCount(0);
  await expect(prompt).toBeFocused();
  await prompt.fill('What font is in this document?');await prompt.press('Enter');
  await expect(assistant.getByRole('log')).toContainText('There are two fonts.');
  expect(payloads.at(-1)?.documentScope).toBe('current');
});

test('assistant formatting stays on the submitted occurrence, survives reload and can be undone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let preview: (()=>Promise<void>) | undefined;
  await page.route('**/assets/WritingDiff-*.js', route => { preview = () => route.continue(); },{times:1});
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'word and word');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.keyboard.press('End');
  for(let i=0;i<4;i++) await page.keyboard.press('Shift+ArrowLeft');
  await openWritingPanels(page,'assistant');
  const assistant = page.locator('#writing-assistant');
  await expect(assistant.locator('.writing-selection')).toHaveText('已选择 1 行');
  await stubModels(page);
  await addModel(assistant);
  await page.route('**/api/writing/generate', route => {
    const payload = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(payload.documentScope).toBe('selection');
    expect(payload.documents[0].markdown).toBe('word');
    const content = JSON.stringify({id:'current',format:{font:'Courier New',size:18,bold:true}});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:content}})+'\n\ndata: [DONE]\n\n'});
  });
  const prompt = assistant.getByRole('textbox',{name:'你想如何处理？'});
  const editor = page.locator('#root .docx-pages');
  const accept = assistant.getByRole('button',{name:'接受',exact:true});
  const fonts = () => editor.locator('.docx-paragraph-fragment span').evaluateAll(nodes => {
    const runs = nodes.filter(n => n.childElementCount === 0);
    return {
      all: runs.map(n => n.textContent).join(''),
      changed: runs.filter(n => getComputedStyle(n).fontFamily.includes('Courier New')).map(n => n.textContent).join(''),
      original: runs.filter(n => !getComputedStyle(n).fontFamily.includes('Courier New')).map(n => n.textContent).join(''),
    };
  });
  const formatted = { all:'word and word', changed:'word', original:'word and ' };
  for (const undo of [true,false]) {
    await prompt.fill('Change the font to Courier New, 18 pt and bold');
    await prompt.press('Enter');
    if (undo) {
      await expect.poll(()=>!!preview).toBe(true);
      await expect(accept).toHaveCount(0);
      await preview!();
    }
    await expect(accept).toBeVisible();
    await editor.press('Home');
    for(let i=0;i<4;i++)await page.keyboard.press('Shift+ArrowRight');
    await accept.click();
    await expect.poll(fonts).toEqual(formatted);
    if (undo) {
      await assistant.getByRole('button',{name:'撤销',exact:true}).click();
      await expect.poll(fonts).toEqual({all:'word and word', changed:'', original:'word and word'});
      await editor.press('End');
      for(let i=0;i<4;i++) await page.keyboard.press('Shift+ArrowLeft');
      await expect(assistant.locator('.writing-selection')).toHaveText('已选择 1 行');
    }
  }
  await page.reload();
  await expect.poll(fonts).toEqual(formatted);
});

test('stale assistant formatting never overwrites later text or creates a sibling proposal', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'First draft');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await page.route('**/api/writing/generate', route => {
    const content = JSON.stringify([{id:'current',format:{font:'Courier New'}},{id:'new',title:'Sibling',replacement:'Extra copy'}]);
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:content}})+'\n\ndata: [DONE]\n\n'});
  });
  const prompt = assistant.getByRole('textbox',{name:'你想如何处理？'});
  await prompt.fill('Change the font, then create another file');
  await prompt.press('Enter');
  await expect(assistant.locator('.writing-proposal')).toHaveCount(2);
  await replaceWritingText(page,'Newer draft');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await assistant.getByRole('button',{name:'全部接受'}).click();
  await expect(assistant.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.stale);
  await expect(page.locator('#root .docx-pages')).toHaveText('Newer draft');
  await page.reload();
  await openWritingPanels(page,'documents');
  await expect(page.locator('#writing-documents .writing-documents-open')).toHaveCount(1);
  await expect(page.locator('#root .docx-pages')).toHaveText('Newer draft');
});

test('the assistant can fill a cleared Word page, expand a selected passage and undo each change',async ({page})=>{
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'Temporary text');
  const editor = page.locator('#root .docx-pages');
  await editor.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('ControlOrMeta+s');
  await expect(editor).not.toContainText('Temporary text');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(page.locator('.writing-word-editor:not([inert])')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  const scopes: [string,string][] = [];
  await page.route('**/api/writing/generate',route=>{
    const context = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    scopes.push([context.documentScope,context.documents[0].markdown]);
    const replacement = scopes.length === 1 ? '# Heading\n\nSelected passage.\n\nLast paragraph.'
      : 'Replacement one.\n\nReplacement two.';
    const content = JSON.stringify([{id:'current',replacement}]);
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:content}})+'\n\ndata: [DONE]\n\n'});
  });
  const send = async (text:string) => {
    const prompt = assistant.getByRole('textbox',{name:'你想如何处理？'});
    await prompt.fill(text);
    await prompt.press('Enter');
    await assistant.getByRole('button',{name:'接受',exact:true}).click();
    await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  };
  await send('Fill this page');
  const paragraphs = editor.locator('.docx-paragraph-fragment');
  await expect(paragraphs).toHaveText(['Heading','Selected passage.','Last paragraph.']);
  const undo = assistant.getByRole('button',{name:'撤销',exact:true});
  await undo.click();
  await expect(editor).not.toContainText('Selected passage.');
  await expect(page.locator('.writing-word-editor:not([inert])')).toBeVisible();
  scopes.length = 0;
  await send('Fill this page again');
  await editor.getByText('Selected passage.',{exact:true}).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Shift+Home');
  await expect(assistant.locator('.writing-selection')).toHaveText('已选择 1 行');
  await send('Expand the selected text');
  expect(scopes).toEqual([['current',''],['selection','Selected passage.']]);
  await expect(paragraphs).toHaveText(['Heading','Replacement one.','Replacement two.','Last paragraph.']);
  await undo.click();
  await expect(paragraphs).toHaveText(['Heading','Selected passage.','Last paragraph.']);
});

test('an empty saved Word draft accepts a long proposal, keeps its layout and reopens after undo', async ({page}) => {
  await page.setViewportSize({width:1512,height:748});
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto(origin+'/writing');
  const original = await Packer.toBuffer(new Document({sections:[{
    headers:{default:new Header({children:[new Paragraph('Keep this header')]})},
    properties:{page:{margin:{left:1700,right:1400}}},
    children:[new Paragraph({alignment:'center',children:[new TextRun({font:'Times New Roman',size:16,text:''})]})],
  }]}));
  await page.locator('.writing-file-trigger').click();
  await page.locator('.writing-file-menu input').setInputFiles({name:'Sample.docx',mimeType:'application/octet-stream',buffer:original});
  const word = page.locator('.writing-word-surface');
  await expect(word).toContainText('Keep this header');
  await openWritingPanels(page,'assistant');
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  const replacement = '# What the Tide Left Behind\n\nWhen Ines Valdez returned to Port Sorel, the tide was low.\n\n'
    + Array.from({length:26},(_,i)=>'Passage '+(i+1)+'. A **small boat** was waiting at the dock. '+ 'The wind had changed. '.repeat(8).trim()).join('\n\n')
    + '\n\nThe *last* line.\n尾声。';
  await page.route('**/api/writing/generate',route=>{
    const { documents } = JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(documents[0].markdown).toBe('');
    const content = JSON.stringify([{id:documents[0].id,replacement}]);
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n'});
  });
  const send = async () => {
    const prompt = assistant.getByRole('textbox',{name:'你想如何处理？'});
    await prompt.fill('Write a story in this document');
    await prompt.press('Enter');
    const proposal = assistant.locator('.writing-proposal');
    await expect(proposal).toContainText('尾声。');
    await expect(proposal.locator('.writing-diff > div > strong')).toHaveText(['修改后']);
    const rendered = proposal.locator('.writing-proposal-text');
    await expect(rendered.locator('h1')).toHaveText('What the Tide Left Behind');
    await expect(rendered.locator('strong').first()).toHaveText('small boat');
    await expect(rendered.locator('em')).toHaveText('last');
    await expect(rendered).not.toContainText('# What');
    await expect(rendered).not.toContainText('**small boat**');
    expect(await proposal.locator('.writing-diff').evaluate(el =>
      el.querySelector('.writing-proposal-text')!.clientWidth >= el.clientWidth - 16 && el.scrollWidth <= el.clientWidth)).toBe(true);
    await proposal.getByRole('button',{name:'接受',exact:true}).click();
    await expect(proposal).toHaveCount(0);
    await expect(assistant.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.writing-word-editor:not([inert])')).toBeVisible();
    await expect(word).toContainText('When Ines Valdez');
  };
  const current = () => page.evaluate(async()=>{
    const db = await new Promise<IDBDatabase>(resolve=>{const open=indexedDB.open('lingfern');open.onsuccess=()=>resolve(open.result);});
    try {
      return await new Promise<{docx:string;originalDocx?:string;markdown:string}>(resolve=>{
        const rows=db.transaction('writingDocuments').objectStore('writingDocuments').getAll();
        rows.onsuccess=()=>resolve(rows.result[0]);
      });
    } finally {db.close();}
  });
  await send();
  await assistant.locator('.writing-chat-message details summary').click();
  await expect(assistant.locator('.writing-chat-message details h1')).toHaveText('What the Tide Left Behind');
  const saved = await current();
  expect(saved.markdown).toBe(replacement);
  expect(saved.originalDocx).toBe(original.toString('base64'));
  const files = unzipSync(Buffer.from(saved.docx,'base64'));
  const xml = strFromU8(files['word/document.xml']);
  expect(xml).toContain('Heading1');
  expect(xml).toContain('尾声。');
  expect(xml).toContain('w:left="1700"');
  expect(xml).toContain('w:val="16"');
  for (const [path,bytes] of Object.entries(unzipSync(original))) {
    if (path!=='word/document.xml' && !path.endsWith('/')) expect(files[path],path).toEqual(bytes);
  }
  await assistant.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(word).not.toContainText('When Ines Valdez');
  await expect.poll(async()=>(await current()).docx).toBe(original.toString('base64'));
  await send();
  await page.reload();
  await expect(page.locator('.writing-word-editor:not([inert])')).toBeVisible();
  await expect(word).toContainText('When Ines Valdez');
  await expect(word).toContainText('Keep this header');
});

test('Agent applies and undoes Word text and paragraph edits without losing the header', async ({ page },info) => {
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
  await expect(assistant.locator('.writing-diff mark')).toHaveText(['Original','Revised']);
  await accept.click();
  await expect(word).toContainText('Revised body');
  await expect(word).toContainText('Running header');
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(word).toContainText('Original body');

  replacement = '# Added heading\n\nChanged **body**\n\n- One\n- Two\n\n| A | B |\n| --- | --- |\n| X | Y |\n\n[Source](https://example.org/)';
  await prompt.fill('Revise the full document again');
  await prompt.press('Enter');
  await expect(assistant.locator('.writing-diff h1')).toHaveText('Added heading');
  const preview = assistant.locator('.writing-diff .writing-proposal-text').last();
  await expect(preview.locator('strong')).toHaveText('body');
  await expect(preview.locator('li')).toHaveText(['One','Two']);
  await expect(preview.locator('td')).toHaveText(['X','Y']);
  await expect(preview.getByRole('link',{name:'Source'})).toHaveAttribute('rel','noopener noreferrer');
  await expect(word).toContainText('Original body');
  await accept.click();
  await expect(word).toContainText('Added heading');
  await expect(word).toContainText('Changed body');
  await expect(word).toContainText('Running header');
  await expect(accept).toHaveCount(0);
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(word).toContainText('Original body');
  // An unsupported reflow must neither replace the package nor strand the proposed text.
  replacement = '> Quoted body with `code`';
  await prompt.fill('Rewrite as a block quote');
  await prompt.press('Enter');
  await expect(assistant.locator('.writing-diff blockquote code')).toHaveText('code');
  await accept.click();
  await expect(assistant.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.wordEditUnsupported);
  await expect(accept).toBeVisible();
  await expect(word).toContainText('Original body');
  const settings = await page.context().newPage();
  try {
    await settings.goto(origin + '/settings');
    await selectPicker(settings, languagePacks['zh-Hans'].app.language, 'en');
    await expect(assistant.getByRole('alert')).toHaveText(languagePacks.en.writing.wordEditUnsupported);
  } finally { await settings.close(); }
  const download = page.waitForEvent('download');
  await assistant.getByRole('button', { name: languagePacks.en.writing.export + ' Markdown' }).click();
  const path = info.outputPath('proposal.md');
  await (await download).saveAs(path);
  expect(await readFile(path,'utf8')).toBe(replacement);
  await assistant.getByRole('button', { name: languagePacks.en.writing.reject, exact: true }).click();
  await expect(assistant.getByRole('alert')).toHaveCount(0);
  await page.reload();
  await expect(word).toContainText('Original body');
  await expect(word).toContainText('Running header');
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
    ['Check the grammar', 'Proofreading', 'english-proofreading'],
    ['Suggest improvements to coherence', 'Writing suggestions', 'english-writing-suggestions'],
    ['Help me draft an outline', 'Writing guidance', 'english-writing-guidance'],
    ['按 CEFR 评价这篇文章', 'Writing assessment', 'english-writing-assessment'],
    ['给我一些针对性练习', 'Learning feedback', 'english-learning-feedback'],
  ] as const;
  for (const [instruction, label, skill] of requests) {
    await composer.fill(instruction);
    await expect(preview).toContainText(label);
    await composer.press('Enter');
    await expect(chat.locator('[data-role=assistant]').last()).toHaveText('Practice response ' + (requests.findIndex(item => item[0] === instruction) + 1));
    expect(wire.at(-1)).toMatchObject({module:'writing',instruction});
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

for (const sample of [
  {
    name: 'the last word in a repeated paragraph with a link',
    source: 'Roses are red\n\n[Roses](https://example.com) are red',
    before: ['Roses are red', 'Roses are red'], word: 'red', tail: '', replacement: 'blue',
    after: ['Roses are red', 'Roses are blue'], saved: 'Roses are red\n\n[Roses](https://example.com) are blue',
  },
  {
    name: 'a selection starting inside bold and ending inside italic text',
    source: 'A **fox** the *dog* ran.',
    before: ['A fox the dog ran.'], word: 'x the d', tail: 'og ran.', replacement: '猫',
    after: ['A fo猫og ran.'], saved: 'A **fo**猫*og* ran.',
  },
  {
    name: 'a partial link label followed by ordinary text',
    source: 'A [fox](https://example.org) ran.',
    before: ['A fox ran.'], word: 'x r', tail: 'an.', replacement: 'X R',
    after: ['A foX Ran.'], saved: 'A [fo](https://example.org)X Ran.',
  },
  {
    name: 'a bold replacement beside existing bold text',
    source: '**Sky**red',
    before: ['Skyred'], word: 'red', tail: '', replacement: '**blue**',
    after: ['Skyblue'], saved: '**Skyblue**',
  },
  {
    name: 'a deletion inside nested emphasis',
    source: 'Hello **I *love* you**.',
    before: ['Hello I love you.'], word: 'love', tail: ' you.', replacement: '',
    after: ['Hello I  you.'], saved: 'Hello **I  you**.',
  },
  {
    name: 'a decimal that would become a numbered list',
    source: '1.2 million',
    before: ['1.2 million'], word: '2', tail: ' million', replacement: '',
    after: ['1. million'], saved: '1\\. million',
  },
  {
    name: 'a heading marker inside a quotation',
    source: '> #old title',
    before: ['#old title'], word: 'old', tail: ' title', replacement: '',
    after: ['# title'], saved: '> \\# title',
  },
  {
    name: 'a formatted link following an exclamation mark',
    source: 'Read!old today.',
    before: ['Read!old today.'], word: 'old', tail: ' today.', replacement: '**[more](https://example.org)**',
    after: ['Read!more today.'], saved: 'Read&#33;[**more**](https://example.org) today.',
  },
  {
    name: 'a literal multiplication sign before a bold unit',
    source: '尺寸为旧值**像素**。',
    before: ['尺寸为旧值像素。'], word: '旧值', tail: '像素。', replacement: '5*10',
    after: ['尺寸为5*10像素。'], saved: '尺寸为5&#42;10**像素**。',
  },
  {
    name: 'adjacent inline code after nested emphasis',
    source: 'Use *~~old~~*`Code` now.',
    before: ['Use oldCode now.'], word: 'old', tail: 'Code now.', replacement: '`new`',
    after: ['Use newCode now.'], saved: 'Use `newCode` now.',
  },
]) test('Word selection preserves Markdown around ' + sample.name, async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(origin + '/writing');
  const file = page.locator('.writing-file-trigger'), menu = page.locator('.writing-file-menu');
  await file.click();
  await menu.locator('input').setInputFiles({
    name: 'Selection.md', mimeType: 'text/markdown', buffer: Buffer.from(sample.source),
  });
  const editor = page.locator('#root .docx-pages'), paragraphs = editor.locator('.docx-paragraph-fragment');
  await expect(paragraphs).toHaveText(sample.before);
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(assistant);
  await editor.click();
  await page.keyboard.press('ControlOrMeta+End');
  for (let i = 0; i < sample.tail.length; i++) await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < sample.word.length; i++) await page.keyboard.press('Shift+ArrowLeft');
  await expect(assistant.locator('.writing-selection')).toHaveText('已选择 1 行');

  const requests: unknown[] = [];
  await page.route('**/api/writing/generate', route => {
    requests.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content));
    const text = JSON.stringify({ intent: 'suggest', proposals: [{ id: 'current', replacement: sample.replacement }] });
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ delta: { text } }) + '\n\ndata: [DONE]\n\n' });
  });
  const prompt = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await prompt.fill(sample.replacement ? 'Change the selected word to blue.' : 'Delete only the selected word.');
  await prompt.press('Enter');
  const accept = assistant.getByRole('button', { name: '接受', exact: true });
  await expect(accept).toBeEnabled();
  expect(requests).toMatchObject([{ documentScope: 'selection', documents: [{ markdown: sample.word }] }]);
  await expect(paragraphs).toHaveText(sample.before);
  await accept.click();
  await expect(paragraphs).toHaveText(sample.after);

  // Check the stored delimiters, link target and spaces that text matching alone cannot verify.
  await file.click();
  await menu.getByRole('button', { name: '另存为', exact: true }).click();
  await menu.locator('.setting-trigger').click();
  await menu.locator('[role=option][data-value=md]').click();
  const download = page.waitForEvent('download');
  await menu.getByRole('button', { name: '保存', exact: true }).click();
  const path = info.outputPath('Selection.md');
  await (await download).saveAs(path);
  expect(await readFile(path, 'utf8')).toBe(sample.saved);
  await assistant.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(paragraphs).toHaveText(sample.before);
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
  await pickCatalogModel(assistant, 'synthetic-model');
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
  await openModelSettings(assistant);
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
  await openModelSettings(assistant);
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

  await openModelSettings(assistant);
  await saved.getByRole('button', { name: /^移除: synthetic-model/ }).click();
  await expect(saved.locator('li')).toHaveCount(1);
  await saved.getByRole('button', { name: /^移除: manual-model/ }).click();
  await expect(saved).toHaveCount(0);
  await expect(assistant.locator('.writing-credential')).toHaveCount(1);
  await page.reload();
  await expect(assistant.getByRole('button', { name: '添加模型', exact: true })).toBeVisible();
  await openModelSettings(assistant);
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
  await page.route('**/api/writing/generate', route => route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n' }));
  await assistant.getByRole('button', { name: /^选择模型:.*1234/ }).click();
  const release = await holdStoreRead(page,'apiSettings');
  await assistant.getByRole('option', { name: /synthetic-model.*····odel/ }).click();
  const send = assistant.getByRole('button', { name: '发送给服务商' });
  await expect(send).toBeDisabled();
  await composer.press('Enter');
  await expect(composer).toHaveValue('Test');
  await release();
  const request = page.waitForRequest('**/api/writing/generate');
  await send.click();
  expect((await request).postDataJSON()).toMatchObject({ model: 'synthetic-model', key: 'synthetic-synthetic-model' });
  await expect(assistant.getByRole('log')).toContainText('Noted');
});

async function writingConversation(page: Page) {
  await stubModels(page);
  await page.goto('/writing');
  await openWritingPanels(page, 'assistant');
  const panel = page.locator('#writing-assistant');
  await addModel(panel);
  const input = panel.locator('.writing-chat-compose textarea');
  const send = async (text: string) => {
    const pending = Promise.withResolvers<Route>();
    await page.route('**/api/writing/generate', route => pending.resolve(route), { times: 1 });
    await input.fill(text);
    await input.press('Enter');
    return pending.promise;
  };
  const reply = (route: Route, answer: string) => route.fulfill({ contentType: 'text/event-stream',
    body: 'data: ' + JSON.stringify({ delta: { text: JSON.stringify({ intent: 'answer', answer }) } }) + '\n\ndata: [DONE]\n\n' });
  await reply(await send('First question'), 'First answer');
  await expect(panel.getByRole('log')).toContainText('First answer');
  await expect(panel.getByRole('button', { name: '新建对话' })).toBeEnabled();
  const other = await page.context().newPage();
  await stubModels(other);
  await other.goto('/writing');
  await openWritingPanels(other, 'assistant');
  const history = other.locator('#writing-assistant');
  await history.getByRole('button', { name: '对话历史' }).click();
  await expect(history.locator('.writing-conversation')).toContainText('First answer');
  return { panel, input, send, reply, other, history };
}

test('a late writing reply cannot restore a conversation deleted in another tab', async ({ page }) => {
  const { panel, input, send, reply, other, history } = await writingConversation(page);
  const pending = await send('Follow-up question');
  await input.fill('Unsent text');
  await history.locator('.writing-conversation-row button[aria-haspopup=dialog]').click();
  await other.locator('dialog[open] .offline-remove-confirm').click();
  await expect(history.locator('.writing-conversation')).toHaveCount(0);
  await reply(pending, 'Delayed answer');
  await expect(panel.getByRole('log')).toContainText('Delayed answer');
  await expect(panel.getByRole('button', { name: '新建对话' })).toBeEnabled();
  await other.reload();
  await openWritingPanels(other, 'assistant');
  await history.getByRole('button', { name: '对话历史' }).click();
  await expect(history.locator('.writing-conversations')).toBeVisible();
  await expect(history.locator('.writing-conversation')).toHaveCount(0);
  await expect(panel.getByRole('alert')).toContainText('这里的新内容不会保存');
  await expect(input).toHaveValue('Unsent text');
  await panel.getByRole('button', { name: '新建对话' }).click();
  await expect(input).toHaveValue('Unsent text');
  await expect(panel.getByRole('log')).not.toContainText('First answer');
  const next = await send('Independent question');
  expect(next.request().postData()).not.toContain('First question');
  await reply(next, 'Independent answer');
  await expect(history.locator('.writing-conversation')).toHaveCount(1);
  await expect(history.locator('.writing-conversation')).toContainText('Independent answer');
});

test('writing history uses the saved conversation when another tab has a slower clock', async ({ page }) => {
  const { other, history } = await writingConversation(page);
  await history.locator('.writing-conversation').click();
  await history.getByRole('button', { name: '对话历史' }).click();
  const row = history.locator('.writing-conversation');
  await expect(row).toHaveAttribute('aria-current', 'true');
  await page.evaluate(async () => {
    const { readChats, saveChat } = await import('/src/data/assistantChats.ts' as string);
    const scope = { profileId: 'local-guest', area: 'writing' };
    const [first] = await readChats(scope);
    await saveChat(scope, { ...first, updated: first.updated - 1, messages: [
      ...first.messages, { role: 'user', content: 'Another question' }, { role: 'assistant', content: 'Most recent reply' },
    ] }, first);
  });
  await expect(row).toContainText('Most recent reply');
  await expect(row).not.toHaveAttribute('aria-current');
  await row.click();
  await expect(other.getByRole('log')).toContainText('Most recent reply');
});

test('an old writing deletion and follow-up cannot target a newer conversation', async ({ page }) => {
  const { send, reply, other, history } = await writingConversation(page);
  await history.locator('.writing-conversation').click();
  await expect(history.getByRole('log')).toContainText('First answer');
  await history.getByRole('button', { name: '对话历史' }).click();
  await history.locator('.writing-conversation-row button[aria-haspopup=dialog]').click();
  await reply(await send('Newer question'), 'Newer answer');
  await expect(history.locator('.writing-conversation')).toContainText('Newer answer');
  const dialog = other.locator('dialog.practice-restart-dialog[open]');
  await dialog.locator('.offline-remove-confirm').click();
  await expect(dialog.getByRole('alert')).toContainText('这段对话已在别处更改或删除');
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toHaveCount(0);
  await history.getByRole('button', { name: '返回' }).click();
  const input = history.locator('.writing-chat-compose textarea');
  const requests: string[] = [];
  await other.route('**/api/writing/generate', route => {
    requests.push(route.request().postData()!);
    return reply(route, 'Newest answer');
  });
  await input.fill('Keep this draft');
  await input.press('Enter');
  await expect(history.getByRole('alert')).toContainText('这段对话已在别处更改或删除');
  expect(requests).toHaveLength(0);
  await history.getByRole('button', { name: '对话历史' }).click();
  await history.locator('.writing-conversation').click();
  await expect(input).toHaveValue('Keep this draft');
  await input.press('Enter');
  await expect(history.getByRole('log')).toContainText('Newest answer');
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('Newer answer');
});

test('a model switch in another tab stops the old turn without closing or editing its successor',async({page,context})=>{
  await stubModels(page);
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'Original text.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  await addModel(panel);
  await openModelSettings(panel);
  await pickCatalogModel(panel,'second-model');
  const compose=panel.locator('.writing-chat-compose textarea');
  const picker=panel.getByRole('button',{name:/^选择模型:/});
  await expect(picker).toContainText('second-model');
  const other=await context.newPage();
  await stubModels(other);
  await other.goto(origin+'/writing');
  await openWritingPanels(other,'assistant');
  const second=other.locator('#writing-assistant');
  const routes:Route[]=[];
  await page.route('**/api/writing/generate',route=>{routes.push(route);});
  const finish = (route:Route,answer:object) => route.fulfill({contentType:'text/event-stream',
    body:'data: '+JSON.stringify({delta:{text:JSON.stringify(answer)}})+'\n\ndata: [DONE]\n\n'});
  await compose.fill('Fix my sentence.');
  await compose.press('Enter');
  await expect.poll(()=>routes.length).toBe(1);
  expect(routes[0].request().postDataJSON().model).toBe('second-model');
  await compose.fill('A new question');
  await second.getByRole('button',{name:/^选择模型: second-model/}).click();
  await second.getByRole('option',{name:/^synthetic-model/}).click();
  await expect(picker).toContainText('synthetic-model');
  await expect(compose).toHaveValue('A new question');
  await compose.press('Enter');
  await expect.poll(()=>routes.length).toBe(2);
  expect(routes[1].request().postDataJSON()).toMatchObject({model:'synthetic-model',key:'synthetic-synthetic-model'});
  await finish(routes[0],{intent:'edit',proposals:[{id:'current',replacement:'Late edit.'}]}).catch(()=>{});
  await expect(panel.getByRole('button',{name:languagePacks['zh-Hans'].writing.stop})).toBeVisible();
  await finish(routes[1],{intent:'answer',answer:'Current answer.'});
  await expect(panel.getByRole('log')).toContainText('Current answer.');
  await expect(panel.getByRole('log')).not.toContainText('Late edit.');
  await expect(page.locator('#root .docx-pages')).toContainText('Original text.');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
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
  await expectImeKey(baseUrl, 'Escape');
  await baseUrl.fill('http://api.deepseek.com');
  await expect(addKey).toBeDisabled();
  await baseUrl.fill('https://api.deepseek.com');
  await expect(addKey).toBeEnabled();
  await addKey.click();
  await expect(assistant.locator('.writing-credential')).toHaveCount(1);
  await expect(assistant.locator('.writing-credential')).toContainText('https://api.deepseek.com');
  await expect(assistant.locator('.writing-model-endpoint')).toHaveText('https://api.deepseek.com');
  await pickCatalogModel(assistant, 'second-model');
  await expect(assistant.getByRole('button', { name: '选择模型: second-model' })).toBeVisible();

  // Bound models follow the new host when a credential URL changes.
  await openModelSettings(assistant);
  await assistant.getByRole('button', { name: /^编辑密钥:/ }).click();
  const rename = assistant.locator('.writing-credential-rename');
  await expectImeKey(rename.getByLabel('基础 URL'), 'Escape');
  await rename.getByLabel('基础 URL').fill('https://gateway.example.com/v1');
  await rename.getByRole('button', { name: '保存', exact: true }).click();
  await expect(rename.getByRole('alert')).toContainText('gateway.example.com');
  await rename.getByRole('button',{name:/确认/}).click();
  await expect(rename).toHaveCount(0);
  await expect(assistant.locator('.writing-credential')).toContainText('https://gateway.example.com/v1');
  await expect(assistant.locator('.writing-model-endpoint')).toHaveText('https://gateway.example.com/v1');
  await expect(assistant.locator('.writing-saved-model')).toContainText('second-model');

  // Removing a key must preserve the model list. URL editing leaves Add key available.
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

test('slow version history respects switching menus, dismissing and returning to the document', async ({ page }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page, 'Keep these edits');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  const toggle = page.locator('.writing-history-trigger');
  const history = page.locator('.writing-history');
  const file = page.locator('.writing-file-trigger');
  const menu = page.locator('.writing-file-menu');
  const title = page.locator('.writing-filename');

  for (const action of ['file', 'escape', 'toggle', 'title']) {
    const release = await holdStoreRead(page, 'writingVersions', 'readwrite');
    try {
      await toggle.press('Enter');
      await expect(toggle).toHaveAttribute('aria-busy', 'true');
      if (action === 'file') {
        await file.click();
        await expect(menu).toBeVisible();
      } else if (action === 'escape') await page.keyboard.press('Escape');
      else if (action === 'toggle') await toggle.press('Enter');
      else await title.click();
    } finally {
      await release();
    }
    // Wait behind queued history reads before checking the final focus and menu.
    await page.evaluate(async () => {
      const { db } = await import('/src/data/db.ts' as string);
      await db.transaction('rw', 'writingVersions', () => db.table('writingVersions').count());
    });
    if (action === 'file') {
      await expect(menu).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(file).toBeFocused();
    } else await expect(action === 'title' ? title : toggle).toBeFocused();
    await expect(history).toBeHidden();
  }
  await toggle.press('Enter');
  await expect(history.locator('time')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(history.locator('.writing-file-row')).toBeFocused();
});

test('dismissing File and archive while saving keeps the mobile drawer open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const release = await holdStoreRead(page, 'writingVersions');
  const file = page.locator('.writing-file-trigger');
  const archive = page.locator('.writing-archive-trigger');
  try {
    await replaceWritingText(page, 'Save once while menus change');
    await file.click();
    await expect(file).toHaveAttribute('aria-busy', 'true');
    await toggleDocuments(page);
    await archive.press('Enter');
    await expect(archive).toHaveAttribute('aria-busy', 'true');
    await page.keyboard.press('Escape');
  } finally {
    await release();
  }
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await expect(page.locator('.writing-archive-menu, .writing-file-menu')).toHaveCount(0);
  await expect(archive).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#writing-documents')).toBeHidden();
  await page.reload();
  await expect(page.locator('#root .docx-pages')).toHaveText('Save once while menus change');
});

test('a background backup leaves Escape with the visible writing drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  await toggleDocuments(page);
  await page.locator('.writing-archive-trigger').click();
  const menu = page.locator('.writing-archive-menu');
  const assistant = page.locator('#writing-assistant');
  const release = await holdStoreRead(page, 'writingVersions', 'readwrite');
  const download = page.waitForEvent('download');
  try {
    await menu.getByRole('button', { name: '下载工作空间备份' }).click();
    await expect(menu).toHaveAttribute('aria-busy', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#writing-documents')).toBeHidden();
    await page.locator('.writing-editor-toolbar .writing-agent-trigger').click();
    await expect(assistant).toBeVisible();
  } finally {
    await release();
  }
  await download;
  await expect(menu).toHaveAttribute('aria-busy', 'false');
  await page.keyboard.press('Escape');
  await expect(assistant).toBeHidden();
  await toggleDocuments(page);
  await expect(menu.getByRole('status')).toContainText('检查下载记录');
  await page.keyboard.press('Escape');
  await expect(page.locator('.writing-archive-trigger')).toBeFocused();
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
    expect(message).not.toContain('关联对话');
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
  await versions.first().press(tabKey(browserName));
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
  const restore = workspace.locator('input[type=file]');
  await restore.evaluate(input => input.dispatchEvent(new Event('cancel', { bubbles: true })));
  await expect(page.locator('#writing-documents:not([inert])')).toBeVisible();
  await expect(workspace).toBeVisible();
  await restore.setInputFiles((await copy.path())!);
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
  await openModelSettings(assistant);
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
    await assistant.locator('.writing-attach input').setInputFiles({name:'old-key.txt',mimeType:'text/plain',buffer:Buffer.from('Previous recipient')});
    await expect(assistant.locator('.writing-attachment-chip')).toContainText('old-key.txt');
    await openModelSettings(assistant);
    await assistant.getByRole('button', { name: /^编辑密钥:/ }).click();
    const form = assistant.locator('.writing-credential-rename');
    await form.getByLabel('API 密钥').fill('synthetic-replacement');
    await form.getByRole('button', { name: '保存', exact: true }).click();
    await expect(form).toHaveCount(0);
    await expect.poll(() => usedKey).toBe('synthetic-replacement');
    await expect(assistant.locator('.writing-saved-model')).toContainText('····ment');
    await expect(assistant.locator('.writing-credential-open')).not.toContainText('odel');
    await assistant.getByRole('button', { name: '返回', exact: true }).click();
    await expect(assistant.locator('.writing-attachment-chip')).toHaveCount(0);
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
    await openModelSettings(assistant);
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
    const sizes = await controls.filter({visible:true}).evaluateAll(nodes => nodes.map(node =>
      [node.getBoundingClientRect().height, getComputedStyle(node).borderRadius]));
    expect(sizes.length).toBeGreaterThan(2);
    for (const size of sizes) expect(size).toEqual(reference);
    for (const field of await settings.locator('input:not([type=file], [type=checkbox], :focus), textarea:not(:focus)').all()) {
      await expect(field).toHaveCSS('background-color', surface);
    }
    for (const row of await settings.locator('.writing-actions').all()) await expect(row).toHaveCSS('gap', '6px');
  };
  await rail.getByRole('button', { name: '添加模型', exact: true }).click();
  await expect(rail.getByRole('button',{name:/^API: Chat Completions/})).toBeVisible();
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
  const extensionType = settings.locator('.writing-extension-editor .setting-trigger');
  await extensionType.click();
  await expect(settings.getByRole('listbox')).toHaveCSS('opacity', '1');
  await expectPickerAlignment(extensionType, 'end');
  await page.keyboard.press('Escape');
  await expect(extensionType).toBeFocused();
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
  await expect(passphrase).toBeHidden();
  await backup.locator('summary').click();
  await expect(backup.getByRole('button', { name: '备份到 GitHub', exact: true })).toBeVisible();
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
  const options = assistant.getByRole('listbox', { name: '选择模型' });
  await expect(options).toBeVisible();
  await expect(options.getByRole('option', { selected: true })).toContainText('synthetic-model');
  await expect.poll(() => model.evaluate(node => getComputedStyle(node, '::after').content)).toBe('none');
  await page.keyboard.press('Escape');
  await expect(model).toBeFocused();
  await expect(model).toHaveAttribute('aria-expanded', 'false');
  await expect(options).toBeHidden();
});

test('retry follows the selected guidance across unrelated extension updates', async ({ page }) => {
  await stubModels(page);
  await page.route('**/api/writing/generate', route => route.fulfill({ status: 429, json: { reason: 'rate' } }));
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant);
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('Describe the main idea with clarity');
  await composer.press('Enter');
  const retry = assistant.getByRole('button', { name: '重试', exact: true });
  await expect(retry).toBeEnabled();
  async function extensions() {
    await assistant.getByRole('button', { name: '助手设置' }).click();
    await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  }
  const back = assistant.getByRole('button', { name: '返回', exact: true });
  await extensions();
  await assistant.locator('.writing-extensions .writing-file input').setInputFiles({
    name: 'SKILL.md', mimeType: 'text/plain',
    buffer: Buffer.from('---\nname: proofread\ndescription: Check clarity\n---\nCheck punctuation.'),
  });
  const skill = assistant.locator('.writing-extensions li').filter({ hasText: 'proofread' });
  await skill.getByRole('button', { name: '启用' }).click();
  await expect(skill.getByRole('button', { name: '禁用' })).toBeVisible();
  await back.click();
  await expect(retry).toBeEnabled();
  for (const enabled of [true, false]) {
    await extensions();
    await assistant.getByRole('button', { name: '按指令匹配技能' }).click();
    await back.click();
    await expect(retry).toHaveCount(enabled ? 0 : 1);
  }
  await composer.fill('Describe the main idea with clarity /proofread');
  await assistant.getByRole('option', { name: /proofread$/ }).last().click();
  await expect(composer).toHaveValue('Describe the main idea with clarity');
  await expect(retry).toHaveCount(0);
});

test('assistant previews selected extensions, sends only the intended content and preserves drafts', async ({ page }) => {
  await stubModels(page);
  const requests: unknown[] = [];
  await page.route('**/api/writing/generate', route => {
    requests.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content).requestedSkills);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n' });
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
  await expect(assistant.getByRole('log')).toContainText('Noted');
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
  await expect(preview).toHaveText(['/Learning feedback', '/proofread']);
  await composer.press('Enter');
  await expect.poll(() => requests.at(-1)).toEqual([
    expect.objectContaining({ name: 'english-learning-feedback' }),
    { name: 'proofread', content: 'Check punctuation.', references: [] },
  ]);
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  await skill.getByRole('button', { name: '编辑', exact: true }).click();
  const editor = assistant.locator('.writing-extension-editor');
  await editor.locator('.setting-trigger').click();
  await page.getByRole('option', { name: 'MCP 服务', exact: true }).click();
  await editor.getByRole('textbox', { name: '内容', exact: true }).fill('{"url":"https://approved.example/private-tool"}');
  await editor.getByRole('button', { name: '保存', exact: true }).click();
  await expect(skill.locator('.writing-extension-heading')).toContainText('MCP 服务');
  await assistant.getByRole('button', { name: '返回', exact: true }).click();
  const next = page.waitForRequest('**/api/writing/generate');
  await assistant.getByRole('button', { name: '重新生成' }).click();
  const body = (await next).postDataJSON();
  expect(JSON.stringify(body)).not.toContain('private-tool');
  expect(JSON.parse(body.messages.at(-1).content).requestedSkills).toEqual([expect.objectContaining({ name: 'english-learning-feedback' })]);
});

test('extension manager removes and restores built-in packs and members across reloads and retries', async ({ page }) => {
  await stubModels(page);
  const counts: number[] = [];
  await page.route('**/api/writing/generate', route => {
    counts.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content).requestedSkills.length);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n' });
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
  await expect(rail.getByRole('log')).toContainText('Noted');
  const reply = rail.locator('.writing-chat-message[data-role=assistant]').last();
  await reply.dblclick();
  await page.keyboard.press('ControlOrMeta+a');
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString().trim())).toBe('Noted');
  await manage();
  await rail.locator('.writing-pack-name').first().click();
  await button('移除 · Proofreading').click();
  await expect(button('恢复 · Proofreading')).toBeVisible();
  await expect(rail.locator('.writing-pack-name').first()).toContainText('5/6');
  await button('返回').click();
  await expect(rail.locator('.writing-selected-skills')).toHaveCount(0);
  await button('重新生成').click();
  await expect.poll(() => counts).toEqual([1, 0]);
  await input.fill('Check my grammar');
  await expect(rail.locator('.writing-matched')).toHaveCount(0);
  await manage();
  await button('恢复 · Proofreading').click();
  await expect(rail.locator('.writing-pack-name').first()).toContainText('6/6');
  await button('移除 · English writing skills').click();
  await expect(button('恢复 · English writing skills')).toBeVisible();
  await page.reload();
  await input.fill('@');
  await expect(rail.getByRole('option')).toHaveCount(1);
  await expect(rail.getByRole('option')).toContainText('Applied linguistics research');
  await input.fill('/');
  await expect(rail.getByRole('option')).toHaveCount(13);
  await input.press('Escape');
  await manage();
  await button('移除 · Applied linguistics research').click();
  await expect(button('恢复 · Applied linguistics research')).toBeVisible();
  await button('返回').click();
  await expect(button('选择技能或技能包')).toBeDisabled();
  await manage();
  for (const name of ['English writing skills', 'Applied linguistics research']) {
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
  await pickCatalogModel(assistant, second);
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
  test('the combined picker keeps reasoning effort in sync with the selected model', async ({ page, browserName }) => {
    let levels = ['low', 'medium', 'high', 'deep'];
    const sent: { effort?: string }[] = [];
    await page.route('**/api/writing/models', route => route.fulfill({ json: {
      models: [{ id: 'synthetic-model', ...(levels.length && { effort: { levels, defaultLevel: levels.at(-2) ?? levels[0] } }) }, { id: 'standard-model' }],
    } }));
    await page.route('**/api/writing/generate', route => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n' });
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
    const release = await holdStoreRead(page,'apiSettings');
    try {
      if (width === 390) {
        await slider.tap({ position: { x: track.width - 5, y: track.height / 2 } });
        await expect(compose).not.toBeFocused();
      } else {
        await page.keyboard.press(tabKey(browserName));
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
    await expect(assistant.getByRole('log')).toContainText('Noted');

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
    await pickCatalogModel(assistant, 'standard-model');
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
  const requests: { instruction: string; requestedSkills: { name: string }[]; availableSkills:string[]; packs:string[] }[] = [];
  await page.route('**/api/writing/generate', route => {
    requests.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content));
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n' });
  });
  await expect(input).toHaveAttribute('placeholder', '输入消息');
  const plus = assistant.getByRole('button', { name: '选择技能或技能包', exact: true });
  await expect(assistant.locator('.writing-attach + .writing-skill-picker + .setting')).toHaveCount(1);
  await input.fill('Keep this draft');
  for (const label of ['Learning feedback', 'English writing skills']) {
    await plus.click();
    await expect(menu.getByRole('option')).toHaveCount(21);
    const option = menu.getByRole('option', { name: new RegExp(label) }).filter({ has: page.locator('bdi', { hasText: label === 'Learning feedback' ? '/' : '@' }) });
    if (label === 'Learning feedback') await expect(option.locator('small')).toHaveText('English writing skills');
    await option.click();
    await expect(input).toHaveValue('Keep this draft');
    await expect(input).toBeFocused();
    await assistant.locator('.writing-selected-skills button').click();
  }
  await plus.click();
  await plus.press('Escape');
  await expect(menu).toHaveCount(0);
  for (const trigger of [input, plus]) {
    await input.fill(trigger === input ? 'Keep this draft /' : 'Keep this draft');
    if (trigger === plus) await plus.click();
    await trigger.press('ArrowDown');
    await page.keyboard.down('Enter');
    try {
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('Keep this draft');
      await page.keyboard.down('Enter');
    } finally { await page.keyboard.up('Enter'); }
    await expect(input).toHaveValue('Keep this draft');
    await assistant.locator('.writing-selected-skills button').click();
  }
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
  for (const [label, pack, first] of [['English writing skills','writing','english-proofreading'], ['Applied linguistics research','apling','apling']] as const) {
    await input.fill('Review this @');
    await expect(menu.getByRole('option')).toHaveCount(2);
    await menu.getByRole('option', { name: new RegExp(label) }).click();
    await expect(input).toHaveValue('Review this');
    const chip = assistant.locator('.writing-selected-skills button');
    await expect(chip).toHaveCount(1);
    await expect(chip).toHaveText('@' + label);
    await input.press('Enter');
    await expect.poll(() => requests.at(-1)?.packs).toEqual([pack]);
    expect(requests.at(-1)?.requestedSkills.map(skill=>skill.name)).toEqual([first]);
    expect(requests.at(-1)?.availableSkills).toHaveLength(18);
    expect(requests.at(-1)?.availableSkills).not.toContain(first);
    expect(requests.at(-1)?.instruction).toBe('Review this');
    await expect(assistant.getByRole('log')).toContainText('Noted');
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
  await expect(preview).toContainText('Citation Audit');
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
    module:'writing',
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
  await expect(assistant.getByRole('option', { name: /Academic Language Editing/ })).toBeVisible();
  await composer.press('Tab');
  await composer.fill('Please suggest how to revise this section, but don’t rewrite it');
  await composer.press('Enter');
  await expect.poll(() => payload!.instruction).toContain('don’t rewrite');
  expect(payload!).toMatchObject({ responseMode: 'chat only' });
  await expect(assistant.getByRole('alert')).toBeVisible();
  await expect(assistant.locator('.writing-proposal')).toHaveCount(0);
  await expect(editor).toHaveText('Ten learners completed the task.');
  await composer.fill('Please revise this sentence without changing the meaning or count.');
  await expect(preview).toContainText('Academic Language Editing');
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

async function stubWritingMcp(page: Page) {
  const cursors: (string | undefined)[] = [];
  const calls: string[] = [];
  await page.route('**/api/writing/mcp', route => {
    const { method, params, id } = route.request().postDataJSON().message;
    if (method==='server/discover') return route.fulfill({status:409,json:{error:'MCP_LEGACY'}});
    if (method === 'tools/list') cursors.push(params?.cursor);
    if (method === 'tools/call') calls.push(params.name);
    const result = method === 'initialize' ? { protocolVersion: '2025-11-25',capabilities:{tools:{}} }
      : method === 'tools/list' ? params?.cursor === 'second' ? { tools: [{ name: 'Example' }] }
        : { tools: [{ name: 'First tool' }], nextCursor: 'second' }
      : method === 'tools/call' ? {content:[{type:'text',text:'Synthetic result'}]} : { resources: [], prompts: [] };
    return route.fulfill({ json: {session:null,message:id?{jsonrpc:'2.0',id,result}:null} });
  });
  return { cursors, calls };
}

async function openWritingMcp(assistant: Locator) {
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '扩展', exact: true }).click();
  await assistant.locator('.writing-extensions .writing-file input').setInputFiles({
    name: 'mcp.json', mimeType: 'application/json', buffer: Buffer.from('{"url":"https://approved.example/mcp"}'),
  });
}

test('assistant attaches an MCP result to the next message only', async ({ page }) => {
  await stubModels(page);
  const { cursors, calls } = await stubWritingMcp(page);
  const results: (string | undefined)[] = [];
  await page.route('**/api/writing/generate', route => {
    results.push(JSON.parse(route.request().postDataJSON().messages.at(-1).content).externalToolResult);
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n' });
  });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await addModel(assistant);
  const composer = assistant.getByRole('textbox', { name: '你想如何处理？' });
  await composer.fill('First question');
  await composer.press('Enter');
  await expect(assistant.getByRole('log')).toContainText('Noted');
  await openWritingMcp(assistant);
  for (const name of ['启用', '连接', 'tools · Example', '执行所选操作', '将结果附到下次请求']) {
    await assistant.getByRole('button', { name, exact: true }).click();
  }
  expect(cursors).toEqual([undefined, 'second']);
  expect(calls).toEqual(['Example']);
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
  const fern = await mark.locator('path').evaluateAll(paths => paths.map(path => path.getAttribute('d')));

  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await addModel(assistant, 'synthetic-model');
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route('**/api/writing/generate', async route => {
    await pending;
    await route.fulfill({ headers: { 'Content-Type': 'text/event-stream' }, body: 'data: [DONE]\n\n' });
  });
  await page.getByLabel('你想如何处理？').fill('What is a concise opening?');
  await page.getByRole('button', { name: '发送给服务商' }).click();
  const status = assistant.locator('.writing-chat-status');
  await expect(status).toContainText('正在生成');
  const thinking = status.locator('.writing-assistant-mark');
  await expect(thinking).toHaveAttribute('data-thinking', 'true');
  try {
    expect(await thinking.locator('path').evaluateAll(paths => paths.map(path => path.getAttribute('d')))).toEqual(fern);
    await expect(thinking).toHaveCSS('animation-name', 'writing-mark-breathe');
    const stop=page.locator('.writing-stop svg');
    await expect(stop).toHaveCSS('animation-name','writing-action-in');
    await expect(thinking.locator('[data-part="0"]')).toHaveCSS('animation-name', 'none');
    const frames = await thinking.evaluate(element => {
      const animations = element.getAnimations({ subtree: true });
      const parts = [...element.querySelectorAll('[data-part]')];
      const period = Number(animations[0].effect!.getTiming().duration);
      return [0, .3, .6, 1].map(fraction => {
        for (const animation of animations) {
          animation.pause();
          animation.currentTime = period * fraction;
        }
        return parts.map(part => {
          const style = getComputedStyle(part);
          return { opacity: style.opacity, scale: new DOMMatrixReadOnly(style.transform).a };
        });
      });
    });
    expect(frames.flat().every(part => part.opacity === '1')).toBe(true);
    expect(frames[1][1].scale).toBeLessThan(frames[1][4].scale);
    expect(frames[2][1].scale).toBeGreaterThan(frames[2][4].scale);
    expect(frames[3]).toEqual(frames[0]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(stop).toHaveCSS('animation-name','none');
    await expect.poll(() => thinking.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
    await expect(thinking).toBeVisible();
  } finally { finish(); }
  await expect(thinking).toHaveCount(0);
});

test('editing a saved key can be cancelled, keeps focus, and names a blank label consistently', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  await stubModels(page);
  const assistant = page.locator('#writing-assistant');
  await openModelSettings(assistant);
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
  await openModelSettings(assistant);
  await expect(assistant.locator('.writing-credential').first()).toContainText('0001');
});

test('assistant menus reverse on repeat clicks and honour reduced motion', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  await checkAssistantMenus(page.locator('#writing-assistant'));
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
  await page.mouse.down();
  await page.mouse.move(x + 60, y);
  await expect(divider).toHaveAttribute('data-closing', 'true');
  await divider.dispatchEvent('pointercancel', { pointerId: 1 });
  await page.mouse.up();
  await expect(divider).toHaveAttribute('aria-valuenow', '360');
  await expect(assistant).toBeVisible();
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

test('all assistant composers preserve the prompt and explain truncated replies without retrying', async ({ page }) => {
  await stubModels(page);
  const requests: string[] = [];
  await page.route(/\/api\/(?:ai\/(?:growth|tree)|writing\/generate)$/, route => {
    requests.push(new URL(route.request().url()).pathname);
    const event = { choices: [{ delta: { content: 'Partial answer' }, finish_reason: 'length' }] };
    return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(event) + '\n\ndata: [DONE]\n\n' });
  });
  const check = async (panel: Locator) => {
    const input = panel.locator('.writing-chat-compose textarea');
    const send = panel.getByRole('button', { name: '发送给服务商' });
    await input.fill('请介绍当前内容');
    await expect(send).toBeEnabled();
    await expect(send).toHaveCSS('background-clip', 'padding-box');
    expect(await send.evaluate((el: HTMLButtonElement) => [el.clientWidth, el.clientHeight, el.offsetWidth, el.offsetHeight])).toEqual([32,32,44,44]);
    await send.click({ position: { x: 3, y: 22 } });
    await expect(panel.getByRole('alert')).toContainText('长度上限');
    await expect(input).toHaveValue('请介绍当前内容');
    await expect(panel).not.toContainText('Partial answer');
    const retry=panel.getByRole('button',{name:'重试',exact:true});
    await expect(retry).toBeEnabled();
    await panel.getByRole('button',{name:'修改请求',exact:true}).click();
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS('box-shadow','none');
    await input.fill('下一条草稿');
    await expect(retry).toHaveCount(0);
  };
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const writing = page.locator('#writing-assistant');
  await addModel(writing);
  await check(writing);
  await expect(writing.getByRole('log')).toContainText('请介绍当前内容');
  for (const mode of ['句法树', '形态树']) {
    await page.goto(origin + '/library/trees');
    const trigger = page.locator('.structure-mode h1 button');
    await expect(trigger).toBeEnabled();
    if (await trigger.getAttribute('aria-label') !== mode) {
      await trigger.click();
      await page.locator('.structure-mode').getByRole('option', { name: mode, exact: true }).click();
    }
    await page.locator('.writing-agent-trigger').click();
    await check(page.locator('.structure-agent'));
  }
  await page.goto(origin + '/settings/growth');
  await page.locator('[data-tab=create]').click();
  await check(page.locator('.growth-create'));
  expect(requests).toEqual(['/api/writing/generate', '/api/ai/tree', '/api/ai/tree', '/api/ai/growth']);
});

test('one model reads Writing, a tree and a companion without carrying files between tools',async({page})=>{
  await page.setViewportSize({width:1460,height:900});
  const sent:{path:string;wire:string}[]=[];
  await stubModels(page);
  await page.route(/\/api\/(?:ai\/(?:growth|tree)|writing\/generate)$/,async route=>{
    const path=new URL(route.request().url()).pathname;
    const {model,key,messages,attachments}=route.request().postDataJSON();
    const wire=JSON.stringify([messages,attachments]);
    expect(model).toBe('synthetic-model');
    expect(key).toBe('synthetic-synthetic-model');
    expect(wire).not.toContain(key);
    sent.push({path,wire});
    const input=messages.at(-1).content;
    let content='Read the draft.';
    if(path.endsWith('/tree')){
      expect(JSON.parse(input).task).toBe('auto');
      content=JSON.stringify({answer:'Read the tree.',edits:[{op:'remove',id:'n2'}]});
    }else if(path.endsWith('/growth')){
      expect(input).toContain('For discussion');
      content=JSON.stringify({answer:'Read the **artwork**.'});
    }else expect(JSON.parse(input).module).toBe('writing');
    await route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:content}})+'\n\ndata: [DONE]\n\n'});
  });
  const send=async(input:Locator,text:string)=>{await input.fill(text);await input.press('Enter');};
  await page.goto(origin+'/writing');
  await page.locator('.writing-file-trigger').click();
  await page.locator('.writing-file-menu input').setInputFiles({name:'example.md',mimeType:'text/markdown',buffer:Buffer.from('DRAFT-ONLY')});
  await expect(page.locator('#root .docx-pages')).toContainText('DRAFT-ONLY');
  await openWritingPanels(page,'assistant');
  const writing=page.locator('#writing-assistant');
  await addModel(writing);
  await writing.locator('.writing-attach input').setInputFiles({name:'ref.txt',mimeType:'text/plain',buffer:Buffer.from('REF-ONLY')});
  await expect(writing.locator('.writing-attachment-chip')).toHaveCount(1);
  await send(writing.getByRole('textbox',{name:'你想如何处理？'}),'读取文件和附件');
  await expect(writing.getByRole('log')).toContainText('Read the draft.');
  await expect(writing.getByRole('button',{name:'复制回复'})).toBeVisible();

  await page.goto(origin+'/library/trees');
  const node=page.locator('.tree-board [data-tree-node=n2]');
  await send(page.locator('#tree-source'),'[S NP VP]');
  await expect(node).toContainText('NP');
  await page.getByRole('button',{name:'AI 助手',exact:true}).click();
  const tree=page.locator('.structure-agent');
  await expect(tree.locator('.writing-compose-options .setting-trigger')).toContainText('synthetic-model');
  await send(tree.locator('textarea'),'请读取这个树文件 TREE-ONLY');
  await expect(tree).toContainText('Read the tree.');
  await expect(tree.getByRole('button',{name:'复制回复'})).toBeVisible();
  await expect(node).toContainText('NP');

  await page.goto(origin+'/settings/growth');
  const studio=page.locator('.growth-studio');
  await studio.locator('[data-tab="importTab"]').click();
  const {template}=await import('../../src/growth/instructions');
  await studio.getByLabel('粘贴 JSON 或 SVG').fill(JSON.stringify({...template,name:'ART-ONLY'}));
  await studio.getByRole('button',{name:'校验并预览'}).click();
  await expect(studio.locator('.growth-title')).toHaveText('ART-ONLY');
  await studio.locator('[data-tab="create"]').click();
  const creator=studio.locator('.growth-create');
  await expect(creator.locator('.writing-compose-options .setting-trigger')).toContainText('synthetic-model');
  await send(creator.locator('textarea'),'这份作品用了哪些配色？');
  await expect(creator.getByRole('log')).toContainText('Read the artwork.');
  await expect(creator.getByRole('log').locator('strong')).toHaveText('artwork');
  expect(sent.map(item=>item.path)).toEqual(['/api/writing/generate','/api/ai/tree','/api/ai/growth']);
  expect(sent[0].wire).toContain('DRAFT-ONLY');
  expect(sent[0].wire).toContain('REF-ONLY');
  expect(sent[1].wire).toContain('TREE-ONLY');
  expect(sent[1].wire).not.toMatch(/DRAFT-ONLY|REF-ONLY/);
  expect(sent[2].wire).toContain('ART-ONLY');
  expect(sent[2].wire).not.toMatch(/DRAFT-ONLY|REF-ONLY|TREE-ONLY/);
});

for (const target of ['new','current','first']) test('assistant shows the saved story before confirming a generation in '+target, async ({page}) => {
  await page.goto(origin+'/writing');
  if (target !== 'first') {
    await page.locator('.writing-empty-create').click();
    await expect(page.locator('.writing-word-editor:not([inert])')).toBeVisible();
  }
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page); await addModel(panel);
  const replacement='The **last train** left at *midnight*.';
  const formatted=target!=='new';
  let calls=0;
  await page.route('**/api/writing/generate',route=>{
    calls++;
    const id=target==='current'?'current':'new';
    const proposal=formatted ? {id,replacement,format:{font:'Times New Roman',size:9}} : {id,title:'Last train',replacement};
    const text=JSON.stringify({intent:id==='current'?'edit':'generate',proposals:[proposal]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  await input.fill(formatted?'随便写一个英文小说，字体 Times New Roman，小五字号，适当使用粗体和斜体':'新建文档，写一个英文小说');
  await input.press('Enter');
  await expect(panel.getByRole('log')).toContainText('已应用');
  const editor=page.locator('#root .docx-pages');
  expect(await editor.textContent()).toContain('The last train left at midnight.');
  expect(calls).toBe(1);
  if (formatted) {
    const styles=()=>editor.locator('.docx-paragraph-fragment span').evaluateAll(nodes=>{
      const runs=nodes.filter(node=>!node.childElementCount && node.textContent);
      const withStyle=(match:(style:CSSStyleDeclaration)=>boolean)=>runs.filter(node=>match(getComputedStyle(node))).map(node=>node.textContent).join('');
      const zoom=Number(document.querySelector('.writing-zoom-host')?.textContent?.match(/(\d+)%/)?.[1])/100;
      return {
        bold:withStyle(s=>s.fontWeight==='700'), italic:withStyle(s=>s.fontStyle==='italic'),
        body:withStyle(s=>s.fontFamily.includes('Times New Roman')),
        points:[...new Set(runs.map(node=>Math.round(parseFloat(getComputedStyle(node).fontSize)*72/96/zoom*100)/100))],
      };
    });
    const expected={bold:'last train',italic:'midnight',body:'The last train left at midnight.',points:[9]};
    await expect.poll(styles).toEqual(expected);
    await page.reload();
    await expect(editor).toContainText('The last train left at midnight.');
    await expect.poll(styles).toEqual(expected);
    await openWritingPanels(page,'assistant');
    await panel.getByRole('button',{name:'对话历史'}).click();
    await expect(panel.locator('.writing-conversation')).toContainText('随便写一个英文小说');
  } else {
    await expect(page.locator('.writing-document-name textarea')).toHaveValue('Last train');
    await panel.getByRole('button',{name:'撤销',exact:true}).click();
    await expect(page.locator('.writing-document-name textarea')).toHaveValue('未命名');
    await expect(editor).toHaveText('');
  }
});

test('accepting a new document preview keeps just its request and receipt in the new chat', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const panel = page.locator('#writing-assistant'), input = panel.locator('.writing-chat-compose textarea');
  await stubModels(page);
  await addModel(panel);
  let calls = 0;
  await page.route('**/api/writing/generate', route => {
    const text = ++calls === 1 ? 'Earlier reply' : JSON.stringify({
      intent: 'suggest', proposals: [{ id: 'new', title: 'Letter', replacement: 'A new letter.' }],
    });
    return route.fulfill({ contentType: 'text/event-stream',
      body: 'data: ' + JSON.stringify({ delta: { text } }) + '\n\ndata: [DONE]\n\n' });
  });
  await input.fill('Earlier question');
  await input.press('Enter');
  await expect(panel.getByRole('log')).toContainText('Earlier reply');
  const request = '新建文档，写一封英文信';
  await input.fill(request);
  await input.press('Enter');
  await panel.getByRole('button', { name: '接受', exact: true }).click();
  await expect(page.locator('#root .docx-pages')).toContainText('A new letter.');
  await expect(panel.getByRole('log')).toContainText('已应用');
  await expect(panel.getByRole('log')).toContainText(request);
  await expect(panel.getByRole('log')).not.toContainText('Earlier');
  await expect(panel.getByRole('button', { name: '新建对话' })).toBeEnabled();
  await page.reload();
  await openWritingPanels(page, 'assistant');
  await panel.getByRole('button', { name: '对话历史' }).click();
  await panel.locator('.writing-conversation').filter({ hasText: request }).click();
  await expect(panel.getByRole('log')).toContainText('已应用');
  await expect(panel.getByRole('log')).not.toContainText('Earlier');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
});

test('a formatted story fills the existing blank Word page, survives reload and keeps its inline marks',async({page})=>{
  await page.goto(origin+'/writing');
  const original = await Packer.toBuffer(new Document({sections:[{
    headers:{default:new Header({children:[new Paragraph('Notebook')]})},
    children:[new Paragraph({children:[new TextRun({text:'',font:'Times New Roman',size:16})]})],
  }]}));
  await page.locator('#root .writing-file-trigger').click();
  await page.locator('#root .writing-file-menu input[type=file]').setInputFiles({
    name:'未命名.docx', mimeType:'application/octet-stream', buffer:original,
  });
  const editor=page.locator('#root .writing-word-editor:not([inert]) .docx-pages');
  await expect(editor).toBeEditable();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page); await addModel(panel);
  const replacement=[
    '# The Clock Tower', 'The **last train** left at *midnight*.', '***',
    '> She paid $5 for a map and $10 for the key.\n>\n> *No returns.*',
    ...Array.from({length:32},(_,i)=>'Entry '+(i+1)+'. The clock struck twice. Nobody asked **why**.'),
    '---', 'The platform fell silent.',
  ].join('\n\n');
  let calls=0;
  await page.route('**/api/writing/generate',route=>{
    const snapshot=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(snapshot.documentScope).toBe('current');
    expect(snapshot.documents[0].markdown.trim()).toBe('');
    calls++;
    const args=JSON.stringify({intent:'generate',proposals:[
      {id:'current',replacement},{id:'current',format:{fontFamily:'Times New Roman',fontSize:'小五'}},
    ]});
    const delta={tool_calls:[{index:0,function:{name:'writing_action',arguments:args}}]};
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({choices:[{delta,finish_reason:'tool_calls'}]})+'\n\n'});
  });
  await input.fill('随便写一个什么英文小说，字体times new roman，小五字号，适当使用粗体和斜体');
  await input.press('Enter');
  await expect(panel.getByRole('log')).toContainText('已应用');
  expect(calls).toBe(1);
  await expect(editor).toContainText('The platform fell silent.');
  await page.reload();
  await expect(editor).toContainText('The last train left at midnight.');
  await expect(editor).toContainText('She paid $5 for a map and $10 for the key.');
  await expect(editor).toContainText('No returns.');
  const rows=await page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>(resolve=>{const req=indexedDB.open('lingfern');req.onsuccess=()=>resolve(req.result);});
    const request=db.transaction('writingDocuments').objectStore('writingDocuments').getAll();
    db.close();
    return new Promise<{docx:string;originalDocx:string}[]>(resolve=>{request.onsuccess=()=>resolve(request.result);});
  });
  expect(rows).toHaveLength(1);
  expect(rows[0].originalDocx).toBe(original.toString('base64'));
  const files=unzipSync(Buffer.from(rows[0].docx,'base64'));
  expect(files['word/header1.xml']).toEqual(unzipSync(original)['word/header1.xml']);
  const xml=strFromU8(files['word/document.xml']);
  expect(xml).toContain('Times New Roman');
  expect(xml).toContain('w:sz w:val="18"');
  expect(xml.match(/w:pStyle w:val="LingfernSceneBreak"/g)).toHaveLength(2);
  expect(xml.match(/w:pStyle w:val="LingfernQuote"/g)).toHaveLength(2);
  expect(xml).toContain('The platform fell silent.');
  expect(strFromU8(files['word/styles.xml'])).toContain('LingfernQuote');
  expect(xml).toMatch(/<w:b[ />]/);
  expect(xml).toMatch(/<w:i[ />]/);
});

test('long revisions scroll continuously without text leaking below the decision bar',async({page},info)=>{
  await page.setViewportSize({width:1512,height:748});
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto(origin+'/writing');
  const paragraphs=Array.from({length:18},(_,i)=>'Section '+(i+1)+'. The early tide reached the harbour. The lamp was still burning on the pier. The keeper waited for the ship.');
  const text='First draft.\n\n'+paragraphs.join('\n\n')+'\n\nOld ending.';
  await page.locator('.writing-file-trigger').click();
  await page.locator('.writing-file-menu input').setInputFiles({name:'Harbour.md',mimeType:'text/markdown',buffer:Buffer.from(text)});
  await expect(page.locator('#root .docx-pages')).toContainText('First draft.');
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), log=panel.getByRole('log');
  await stubModels(page); await addModel(panel);
  await page.route('**/api/writing/generate',route=>{
    const replacement=text.replace('First','Second').replace('Old','New');
    const reply=JSON.stringify({intent:'suggest',proposals:[{id:'current',replacement}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text:reply}})+'\n\ndata: [DONE]\n\n'});
  });
  const input=panel.locator('.writing-chat-compose textarea');
  await input.fill('给我修改建议');
  await input.press('Enter');
  const card=panel.locator('.writing-proposal'), bar=card.locator('.writing-actions');
  await expect(card.locator('.writing-proposal-text').first().locator('p').first()).toBeInViewport();
  const jump=panel.getByRole('button',{name:'回到最新消息'});
  await expect(jump).toBeVisible();
  for(const width of [340,240,500]){
    if (width===500) await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
    await page.locator('.writing-layout').evaluate((node,w)=>(node as HTMLElement).style.setProperty('--writing-right',w+'px'),width);
    await expect.poll(()=>panel.evaluate(node=>Math.round(node.getBoundingClientRect().width))).toBe(width);
    const height=await log.evaluate(node=>node.clientHeight);
    const controls=panel.locator('.writing-chat-controls');
    const toolbarPositions=()=>controls.evaluate(node=>[...node.querySelectorAll('button:not(.writing-jump)')]
      .map(button=>button.getBoundingClientRect().left));
    const positions=await toolbarPositions();
    for(const part of [.25,.8]){
      await log.evaluate((node,p)=>{node.scrollTop=(node.scrollHeight-node.clientHeight)*p;},part);
      await expect(bar).toBeInViewport({ratio:1});
      expect(await log.evaluate(node=>{
        const footer=node.querySelector('.writing-proposal > .writing-actions')!;
        const top=node.getBoundingClientRect().top;
        const labels=node.querySelectorAll('.writing-diff > div > strong');
        return Math.abs(node.getBoundingClientRect().bottom-footer.getBoundingClientRect().bottom)<1 &&
          [...labels].some(el=>Math.abs(el.getBoundingClientRect().top-top)<1) &&
          [...node.querySelectorAll('.writing-proposal-text')].every(el=>el.scrollHeight<=el.clientHeight+1) &&
          node.scrollWidth<=node.clientWidth+1;
      })).toBe(true);
      // Computed radii alone miss the square background behind a sticky footer.
      if (part===.8) {
        const box=(await bar.boundingBox())!;
        const shot=await page.screenshot({scale:'css',clip:{x:box.x-4,y:box.y-8,width:box.width+8,height:box.height+8}});
        const corners=await bar.evaluate(async (node,encoded)=>{
          const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))]));
          const ctx=document.createElement('canvas').getContext('2d')!;
          const {width,height}=image;
          ctx.canvas.width=width;ctx.canvas.height=height;
          ctx.drawImage(image,0,0);
          const color=(x:number,y:number)=>Array.from(ctx.getImageData(x,y,1,1).data);
          const inset=4+Math.round(parseFloat(getComputedStyle(node).paddingInlineStart));
          return {outside:color(0,height-3),fill:color(width>>1,height-3),
            outer:[color(5,height-3),color(width-6,height-3)],
            inner:[color(inset+1,6),color(width-inset-2,6)]};
        },shot.toString('base64'));
        expect(corners.fill).not.toEqual(corners.outside);
        expect(corners.outer).toEqual([corners.outside,corners.outside]);
        expect(corners.inner).toEqual([corners.fill,corners.fill]);
      }
      if (process.env.WRITING_UI_CAPTURE) await panel.screenshot({path:info.outputPath('review-'+width+'-'+part+'.png'),animations:'disabled'});
    }
    await jump.click();
    await expect(jump).toHaveCount(0);
    expect(await toolbarPositions()).toEqual(positions);
    expect(await log.evaluate(node=>node.clientHeight)).toBe(height);
    await expect(card.locator('.writing-proposal-text').last().locator('p').last()).toBeInViewport({ratio:1});
    await log.evaluate(node=>{node.scrollTop=0;});
    await expect(jump).toBeVisible();
  }
  await expect(card.locator('mark')).toHaveText(['First','Old','Second','New']);
  await bar.getByRole('button',{name:'拒绝'}).click();
  await expect(card).toHaveCount(0);
  await expect(page.locator('#root .docx-pages')).toContainText('First draft.');

  // Rejected and historical proposals have no receipt. The disclosure must
  // still stay under the pointer when a full-width preview opens below it.
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'no-preference'});
  await page.locator('.writing-layout').evaluate(node=>(node as HTMLElement).style.setProperty('--writing-right','280px'));
  await expect.poll(()=>panel.evaluate(node=>Math.round(node.getBoundingClientRect().width))).toBe(280);
  const history=log.locator('.writing-chat-message > details');
  const summary=history.locator('summary');
  await expect(summary).toHaveText('查看更改');
  await expect(summary.locator('svg')).toHaveCount(1);
  expect(await summary.evaluate(node=>getComputedStyle(node,'::after').content)).toBe('none');
  const position=()=>summary.evaluate(node=>{
    const box=node.getBoundingClientRect(), icon=node.querySelector('svg')!.getBoundingClientRect();
    return [box.x,box.y,box.width,icon.x+icon.width/2].map(Math.round);
  });
  await summary.hover();
  const closed=await position();
  await summary.click();
  await expect(history).toHaveAttribute('open');
  await expect(history).not.toHaveAttribute('data-expanded');
  await expect.poll(position).toEqual(closed);
  await expect(summary.locator('svg')).toHaveCSS('transform','matrix(0, 1, -1, 0, 0, 0)');
  await expect(history.locator('p').first()).toBeInViewport({ratio:1});
  await expect(jump).toBeVisible();
  await expect(jump).toHaveCSS('transition-property',/opacity/);
  if(process.env.WRITING_UI_CAPTURE)await panel.screenshot({path:info.outputPath('history-open.png')});
  await page.mouse.down();await page.mouse.up();
  await expect(history).not.toHaveAttribute('open');
  await expect.poll(position).toEqual(closed);
  await expect(jump).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await summary.press('Enter');
  await expect(history).toHaveAttribute('open');
  expect(await history.evaluate(node=>node.getAnimations({subtree:true}).length)).toBe(0);
  await summary.press('Enter');
  await expect(history).not.toHaveAttribute('open');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('.writing-layout').evaluate(node=>(node as HTMLElement).style.setProperty('--writing-right','500px'));
  await input.fill('给我修改建议');
  await input.press('Enter');
  await bar.getByRole('button',{name:'接受'}).click();
  const receipt=panel.locator('.writing-receipt');
  await expect(receipt).toBeVisible();
  await receipt.evaluate(async node=>{await Promise.allSettled(node.getAnimations().map(a=>a.finished));});
  const frames=await receipt.evaluate(async node=>{
    const log=node.closest('[role=log]')!, summary=node.querySelector('summary')!;
    summary.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
    await new Promise(requestAnimationFrame);
    const animation=node.getAnimations().find(a=>a.id==='chat-change')!;
    animation.pause();
    const frames=[0,.25,.5,.75,.99].map(progress=>{
      animation.currentTime=progress*Number(animation.effect!.getTiming().duration);
      return {y:summary.getBoundingClientRect().top, height:node.clientHeight, scroll:log.scrollTop};
    });
    animation.finish();
    return frames;
  });
  expect(frames[0].height).toBeGreaterThan(1000);
  expect(new Set(frames.map(f=>f.height)).size).toBe(1);
  expect(new Set(frames.map(f=>f.scroll)).size).toBe(1);
  for (let i=1;i<frames.length;i++) expect(frames[i].y).toBeLessThan(frames[i-1].y);
  await expect(receipt.locator('summary')).toBeInViewport({ratio:1});
  await expect(receipt.locator('mark')).toHaveText(['First','Old','Second','New']);
  await receipt.locator('summary').click();
  await expect(receipt.locator('details')).not.toHaveAttribute('open');
  await expect(receipt.locator('.writing-receipt-detail')).toHaveCount(0);
});

test('long formatted proposals keep recovery controls above the composer on failed write-back',async({page})=>{
  await page.setViewportSize({width:1512,height:748});
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  const editor=page.locator('#root .writing-word-editor:not([inert]) .docx-pages');
  await expect(editor).toBeEditable();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page); await addModel(panel);
  const replacement='# A long draft\n\n'+'The **platform** was empty.\n\n'.repeat(40)+'<!-- keep this note -->';
  await page.route('**/api/writing/generate',route=>{
    const text=JSON.stringify({intent:'edit',proposals:[{id:'current',replacement,format:{font:'Times New Roman',size:9}}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  await input.fill('写一篇有标题的英文小说，小五字号，保留注释');
  await input.press('Enter');
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel.getByRole('alert')).toBeInViewport();
  await expect(editor).toHaveText('');
  const actions=panel.locator('.writing-proposal > .writing-actions');
  await expect(actions).toBeInViewport({ratio:1});
  const thread=panel.getByRole('log');
  await thread.evaluate(node=>{node.scrollTop=0;});
  await expect(actions).toBeInViewport({ratio:1});
  expect(await actions.evaluate(node=>node.getBoundingClientRect().bottom <= document.querySelector('#writing-assistant .writing-chat-compose')!.getBoundingClientRect().top)).toBe(true);
  const download=page.waitForEvent('download');
  await actions.getByRole('button',{name:'下载 Markdown'}).click();
  const chunks:Buffer[]=[];
  for await(const chunk of await (await download).createReadStream()) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString()).toBe(replacement);
  await actions.getByRole('button',{name:'拒绝'}).click();
  await expect(panel.getByRole('alert')).toHaveCount(0);
  await expect(editor).toHaveText('');
});

test('a single repair can fill a blank page and undo restores the blank document',async({page})=>{
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  const editor=page.locator('#root .writing-word-editor:not([inert]) .docx-pages');
  await expect(editor).toBeEditable();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page); await addModel(panel);
  const repairs:(string|undefined)[]=[];
  await page.route('**/api/writing/generate',route=>{
    const context=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    repairs.push(context.repair?.code);
    const text=JSON.stringify({intent:'edit',proposals:[{
      id:'current',patches:[{before:'',after:'At **noon**, the clocks ran *backwards*.'}],format:{font:'Times New Roman',size:'9 pt'},
    }]});
    const event=repairs.length===1
      ? {choices:[{delta:{tool_calls:[{function:{name:'writing_action',arguments:text.slice(0,-4)}}]},finish_reason:'tool_calls'}]}
      : {delta:{text}};
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify(event)+'\n\ndata: [DONE]\n\n'});
  });
  await input.fill('写一个英文故事开头，小五字号');
  await input.press('Enter');
  await expect(panel.getByRole('log')).toContainText('已应用');
  expect(repairs).toEqual([undefined,'INVALID_TOOL']);
  await expect(editor).toContainText('At noon, the clocks ran backwards.');
  await panel.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(editor).toHaveText('');
  await page.reload();
  await expect(editor).toHaveText('');
});

test('assistant never confirms invisible content or style alone on a blank page',async({page})=>{
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  await expect(page.locator('.writing-word-editor:not([inert])')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page); await addModel(panel);
  const repairs:(string | undefined)[]=[];
  await page.route('**/api/writing/generate',route=>{
    const snapshot=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    expect(snapshot.documents[0].markdown).toBe('');
    repairs.push(snapshot.repair?.code);
    const fields=repairs.length===1 ? {replacement:'\u200b'} : {format:{font:'Arial'}};
    const text=JSON.stringify({intent:'edit',proposals:[{id:'current',...fields}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  await input.fill('写一段英文');
  await input.press('Enter');
  await expect(panel.locator('[data-role=assistant]')).toHaveText(languagePacks['zh-Hans'].structure.noChange);
  await input.fill('用 Arial 写一段英文');
  await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
  await input.press('Enter');
  await expect(panel.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.draftRejected);
  expect(repairs).toEqual([undefined,undefined,'WRITING_PATCH']);
  await expect(panel.getByRole('log')).not.toContainText('已应用');
  await expect(panel.getByRole('button',{name:'撤销',exact:true})).toHaveCount(0);
  await expect(input).toHaveValue('用 Arial 写一段英文');
  await page.reload();
  await expect(page.locator('#root .docx-pages')).toHaveText('');
});

test('questions and requests for suggestions cannot silently change a document',async({page})=>{
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'Keep this wording.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  const input=panel.locator('.writing-chat-compose textarea');
  const editor=page.locator('#root .docx-pages');
  await stubModels(page);
  await addModel(panel);
  const sent:Record<string,unknown>[]=[];
  await page.route('**/api/writing/generate',route=>{
    const task=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    sent.push(task);
    const text=JSON.stringify(task.instruction==='Please do not edit this essay.' ? {intent:'undo'}
      : task.instruction==='用第一个' ? {intent:'accept',choice:1}
      : {intent:'edit',proposals:[{id:'current',replacement:sent.length===7 ? 'Another wording.' : 'Suggested wording.'}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  const send=async(value:string)=>{
    await input.fill(value);
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
  };
  await send('这是什么字体？');
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(input).toHaveValue('这是什么字体？');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  await expect(editor).toContainText('Keep this wording.');
  expect(sent).toHaveLength(1);
  expect(sent[0].responseMode).toBe('chat only');
  await send('Only suggest a change.');
  await expect(panel.locator('.writing-proposal')).toBeVisible();
  await expect(editor).toContainText('Keep this wording.');
  expect(sent[1].suggestionsOnly).toBe(true);
  await panel.getByRole('button',{name:'接受',exact:true}).click();
  await expect(editor).toContainText('Suggested wording.');
  await panel.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(editor).toContainText('Keep this wording.');
  await send('只改格式，不要改正文');
  await expect(panel.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.editRejected);
  await expect(input).toHaveValue('只改格式，不要改正文');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  await expect(editor).toContainText('Keep this wording.');
  expect(sent[2].formatOnly).toBe(true);
  await send('请只给我建议');
  await expect(input).toHaveValue('请只给我建议');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  await expect(editor).toContainText('Keep this wording.');
  expect(sent[3].responseMode).toBe('chat only');
  await send('可以帮我修改吗？');
  await expect(editor).toContainText('Suggested wording.');
  expect(sent[4].responseMode).toBeUndefined();
  await expect(panel.getByRole('button',{name:'撤销',exact:true})).toBeEnabled();
  await send('Please do not edit this essay.');
  await expect(input).toHaveValue('Please do not edit this essay.');
  await expect(panel.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.editRejected);
  await expect(editor).toContainText('Suggested wording.');
  expect(sent).toHaveLength(6);
  expect(sent[5]).toMatchObject({canUndo:true,responseMode:'chat only'});
  // The provider ignored the suggestion scope and proposed one direct edit.
  await send('给出两个更自然的表达，先保留原文');
  await expect(panel.locator('.writing-proposal')).toHaveCount(1);
  await expect(editor).toContainText('Suggested wording.');
  expect(sent[6].suggestionsOnly).toBe(true);
  await send('用第一个');
  await expect(editor).toContainText('Another wording.');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  expect(sent[7].suggestionsOnly).toBeUndefined();
  for (const text of ['请把第二段改为 1.5 倍行距。', 'Format the document.', 'タイトルを中央揃えにしてください。']) {
    await send(text);
    await expect(input).toHaveValue(text);
    await expect(panel.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.editRejected);
    expect(sent.at(-1)).toMatchObject({instruction:text, formatOnly:true, formatRequest:true});
    await expect(panel.locator('.writing-proposal')).toHaveCount(0);
    await expect(editor).toContainText('Another wording.');
  }
  for (const text of [
    '请只做评审，重点检查逻辑。', 'Only review the argument.', 'Do not edit the draft in place.',
    '先别动正文。', 'Do not edit the draft yet.', '请不要对当前文档进行任何修改。', 'Do not edit the open document.',
    '请别动原文，给我修改建议。', 'Explain this sentence: “Read the draft and fix the grammar.”',
  ]) {
    await send(text);
    await expect(input).toHaveValue(text);
    await expect(panel.getByRole('alert')).toHaveText(languagePacks['zh-Hans'].writing.editRejected);
    expect(sent.at(-1)).toMatchObject({instruction:text, responseMode:'chat only'});
    await expect(panel.locator('.writing-proposal')).toHaveCount(0);
    await expect(editor).toContainText('Another wording.');
  }
});

test('assistant applies scoped tool patches, continues with a pending suggestion and rejects an unconfirmed status',async({page})=>{
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  const editor=page.locator('#root .docx-pages');
  await replaceWritingText(page,'I goes home. She have tea.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page);await addModel(panel);
  const sent:{instruction:string;documents:{markdown:string}[];pending?:{choice:number;after:string}[];canUndo:boolean}[]=[];
  const longEdit = 'On Sundays, '.repeat(120) + 'after the final train, I go';
  const planned:unknown[]=[
    {intent:'edit',proposals:[{id:'current',patches:[{before:'I goes',after:'I go'},{before:'She have',after:'She has'}]}]},
    {intent:'undo'},
    {intent:'suggest',proposals:[{id:'current',patches:[{before:'I goes',after:longEdit}]}]},
    {intent:'accept',choice:1},
    {intent:'answer',answer:'I have updated the document.'},
    {intent:'answer',answer:'I have updated the document.'},
  ];
  await page.route('**/api/writing/generate',route=>{
    const body = route.request().postDataJSON();
    sent.push(JSON.parse(body.messages.at(-1).content));
    const args=JSON.stringify(planned.shift());
    const frames=[{choices:[{delta:{tool_calls:[{index:0,function:{name:'writing_action',arguments:args.slice(0,9)}}]}}]},
      {choices:[{delta:{tool_calls:[{index:0,function:{arguments:args.slice(9)}}]},finish_reason:'tool_calls'}]}];
    return route.fulfill({contentType:'text/event-stream',body:frames.map(event=>'data: '+JSON.stringify(event)+'\n\n').join('')+'data: [DONE]\n\n'});
  });
  const ask=async(text:string)=>{
    await input.fill(text);
    const send=panel.getByRole('button',{name:'发送给服务商'});
    await expect(send).toBeEnabled();await input.press('Enter');
  };
  await ask('这里动词不太对，帮我处理一下');
  await expect(editor).toContainText('I go home. She has tea.');
  await expect(panel.getByRole('log')).toContainText('已应用');
  const summary=panel.locator('.writing-receipt summary');
  await summary.press('Enter');
  await expect(panel.locator('.writing-receipt mark')).toHaveText(['goes','have','go','has']);
  await summary.press('Enter');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  await ask('恢复之前的');
  await expect(editor).toContainText('I goes home. She have tea.');
  expect(sent[1].canUndo).toBe(true);
  expect(sent[1].documents[0].markdown).toContain('She has tea.');
  await ask('Only suggest a change to the first sentence.');
  await expect(panel.locator('.writing-proposal')).toBeVisible();
  await expect(editor).toContainText('I goes home.');
  await ask('按你刚才说的来。');
  await expect(editor).toContainText('I go home. She have tea.');
  expect(sent[3].pending?.[0].choice).toBe(1);
  expect(sent[3].pending?.[0].after).toHaveLength(1200);
  await expect(panel.getByRole('log')).toContainText('after the final train, I go');
  await ask('What else do you notice?');
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel.getByRole('log')).not.toContainText('I have updated');
  await expect(panel.getByRole('log')).not.toContainText('patches');
  await expect(editor).toContainText('I go home. She have tea.');
  expect(planned).toHaveLength(0);
});

test('assistant keeps two rewrites mutually exclusive, applies the second and clears a declined suggestion',async({page})=>{
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  const editor=page.locator('#root .docx-pages');
  await replaceWritingText(page,'This is really very long.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page);await addModel(panel);
  const pending:{choice:number;after:string}[][]=[];
  const proposal=(before:string,after:string)=>({id:'current',patches:[{before,after}]});
  const steps=[
    {intent:'suggest',proposals:[proposal('really very long','long'),proposal('really very long','too wordy')]},
    {intent:'accept',choice:2},
    {intent:'suggest',proposals:[proposal('too wordy','verbose')]},
    {intent:'reject'},
    {intent:'answer',answer:'The current wording is “too wordy”.'},
  ];
  await page.route('**/api/writing/generate',route=>{
    const body=route.request().postDataJSON();
    const current=JSON.parse(body.messages.at(-1).content);
    pending.push(current.pending??[]);
    const text=JSON.stringify(steps.shift());
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  const ask=async(text:string)=>{
    await input.fill(text);
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
  };
  await ask('太啰嗦了，给我两种写法。');
  await expect(panel.locator('.writing-proposal')).toHaveCount(2);
  await expect(editor).toContainText('really very long');
  await ask('第二种');
  await expect(editor).toContainText('This is too wordy.');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  expect(pending[1].map(p=>p.choice)).toEqual([1,2]);
  await ask('Another option?');
  await expect(panel.locator('.writing-proposal')).toHaveCount(1);
  await ask('算了，保留原样。');
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  await ask('What does it say now?');
  await expect(panel.getByRole('log')).toContainText('The current wording');
  await expect(editor).toContainText('This is too wordy.');
  expect(pending[4]).toEqual([]);
  expect(steps).toHaveLength(0);
});

test('repeated writing patches and already applied Word styles leave the last real undo intact',async({page})=>{
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'Soft rain.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant'), input=panel.locator('.writing-chat-compose textarea');
  await stubModels(page);await addModel(panel);
  const seen:boolean[]=[];
  await page.route('**/api/writing/generate',route=>{
    const current=JSON.parse(route.request().postDataJSON().messages.at(-1).content);
    seen.push(current.wordFormat?.bold);
    const proposal=seen.length===4 ? {replacement:'__Soft rain.__'} :
      seen.length===3 ? {replacement:current.documents[0].markdown} : {format:{bold:true}};
    const text=JSON.stringify({intent:'edit',proposals:[{id:'current',...proposal}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  const replies=panel.locator('.writing-chat-message[data-role=assistant]');
  const ask=async(text:string,expected:string)=>{
    const count=await replies.count();
    await input.fill(text);
    await expect(panel.getByRole('button',{name:'发送给服务商'})).toBeEnabled();
    await input.press('Enter');
    await expect(replies).toHaveCount(count+1);
    await expect(expected===applied ? replies.last().locator('.writing-receipt summary') : replies.last()).toHaveText(expected);
    await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  };
  const {applied,noChange}=languagePacks['zh-Hans'].structure;
  const formatting=()=>page.locator('#root .docx-pages .docx-paragraph-fragment span').evaluateAll(nodes=>{
    const runs=nodes.filter(node=>!node.childElementCount && node.textContent);
    return {text:runs.map(node=>node.textContent).join(''),weights:[...new Set(runs.map(node=>getComputedStyle(node).fontWeight))]};
  });
  await ask('Bold, please.',applied);
  await expect.poll(formatting).toEqual({text:'Soft rain.',weights:['700']});
  await ask('保持这个粗体。',noChange);
  await ask('这一句就照原样。',noChange);
  await ask('换一种等价的加粗标记。',noChange);
  expect(seen.slice(1)).toEqual([true,true,true]);
  const settings=await page.context().newPage();
  try {
    await settings.goto(origin+'/settings');
    await settings.locator('.settings-language .setting-trigger').click();
    await settings.locator('[role=option][data-value=en]').click();
    await expect(replies.first().locator('.writing-receipt summary')).toHaveText(languagePacks.en.structure.applied);
    await expect(replies).toHaveCount(4);
  }finally{await settings.close();}
  const undo=panel.getByRole('button',{name:languagePacks.en.writing.undo,exact:true});
  await undo.click();
  await expect(undo).toHaveCount(0);
  await expect.poll(formatting).toEqual({text:'Soft rain.',weights:['400']});
});

test('all built-in writing and research skills send without extra text on a document',async({page})=>{
  test.setTimeout(90000);
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  const sample='Ten learners completed the task.';
  await replaceWritingText(page,sample);
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(panel);
  const input=panel.locator('.writing-chat-compose textarea'), submit=panel.getByRole('button',{name:'发送给服务商'});
  const requests:{requestedSkills:{name:string;content:string}[];instruction:string;responseMode?:string}[]=[];
  await page.route('**/api/writing/generate',route=>{
    const {messages}=route.request().postDataJSON();
    expect(JSON.stringify(messages)).not.toContain('synthetic-synthetic-model');
    requests.push(JSON.parse(messages.at(-1).content));
    const text=JSON.stringify({intent:'answer',answer:'Feedback '+requests.length});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  for(let i=0;i<19;i++) {
    await input.fill('/');
    const options=panel.locator('.writing-skill-menu [role=option]');
    await expect(options).toHaveCount(19);
    const label=await options.nth(i).locator('span').innerText();
    expect(label).toMatch(/^[A-Za-z -]+$/);
    await options.nth(i).click();
    await expect(panel.locator('.writing-selected-skills span')).toHaveText(label);
    await expect(input).toHaveValue('');
    await expect(input).not.toHaveAttribute('required');
    await expect(submit).toBeEnabled();
    expect(requests).toHaveLength(i);
    if(i%2) await input.press('Enter'); else await submit.click();
    const chat=panel.getByRole('log');
    await expect(chat.locator('[data-role=assistant]').last()).toHaveText('Feedback '+(i+1));
    await expect(chat.locator('[data-role=user]').last()).toHaveText(label);
    await expect(panel.locator('.writing-selected-skills')).toHaveCount(0);
    await expect(submit).toBeDisabled();
    expect(requests).toHaveLength(i+1);
    const data=requests[i];
    expect(data).toMatchObject({module:'writing',skillOnly:true,documentScope:'current',documents:[{markdown:sample}]});
    expect(data.instruction).toMatch(/[A-Za-z]/);
    expect(data.requestedSkills).toHaveLength(1);
    const skill=data.requestedSkills[0];
    expect(skill.content).not.toMatch(/\p{Script=Han}/u);
    const editing=['english-text-revision','language-editor'].includes(skill.name);
    expect(data.responseMode).toBe(editing ? undefined : 'chat only');
  }
  expect(new Set(requests.map(data=>data.requestedSkills[0].name)).size).toBe(19);
  await expect(page.locator('#root .docx-pages')).toContainText(sample);
});

for (const scope of ['selection', 'none']) {
  test(`a skill stays read-only with offered tools and respects the document scope (${scope})`, async ({ page }) => {
    await stubModels(page);
    const { calls } = await stubWritingMcp(page);
    await page.goto(origin + '/writing');
    const sample = 'Alpha beta';
    if (scope === 'selection') {
      await page.locator('.writing-empty-create').click();
      await replaceWritingText(page, sample);
      await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
    }
    await openWritingPanels(page, 'assistant');
    const panel = page.locator('#writing-assistant');
    const send = panel.getByRole('button', { name: '发送给服务商' });
    await addModel(panel);
    await panel.locator('.writing-skill-picker').click();
    await panel.getByText('Text revision', { exact: true }).click();
    const editor = page.locator('#root .docx-pages');
    const selection = panel.locator('.writing-selection');
    if (scope === 'selection') {
      await expect(send).toBeEnabled();
      await editor.click();
      await page.keyboard.press('ControlOrMeta+End');
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('Shift+ArrowLeft');
      await expect(selection).toHaveText('请先在文档中选中文字');
    }
    await expect(send).toBeDisabled();

    const requests: boolean[] = [];
    await page.route('**/api/writing/generate', route => {
      const { messages, mcpPlan } = route.request().postDataJSON();
      const turn = JSON.parse(messages.at(-1).content);
      expect(turn).toMatchObject({ skillOnly: true, responseMode: 'chat only', documentScope: scope });
      if (scope === 'selection') expect(turn.documents[0].markdown).toBe('beta');
      else expect(turn.documents).toEqual([]);
      requests.push(!!mcpPlan);
      const text = JSON.stringify(mcpPlan ? { calls: [] } : { intent: 'answer', answer: 'Reviewed.' });
      return route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify({ delta: { text } }) + '\n\ndata: [DONE]\n\n' });
    });
    await openWritingMcp(panel);
    for (const name of ['启用', '连接', '供下次请求选择 · 2']) await panel.getByRole('button', { name, exact: true }).click();
    if (scope === 'selection') {
      await expect(selection).toHaveText('请先在文档中选中文字');
      await expect(send).toBeDisabled();
      await editor.click();
      await page.keyboard.press('ControlOrMeta+End');
      for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
      await expect(selection).toHaveText('已选择 1 行');
    }
    await expect(send).toBeEnabled();
    expect(requests).toEqual([]);
    await send.click();
    await expect(panel.getByRole('log')).toContainText('Reviewed.');
    expect(requests).toEqual([true, false]);
    expect(calls).toEqual([]);
    if (scope === 'selection') await expect(editor).toContainText(sample);
    else await expect(page.locator('.writing-empty-create')).toBeVisible();
  });
}

test('a skill alone waits for material and an attachment-only request stays read-only',async({page})=>{
  await stubModels(page);
  await page.goto(origin+'/writing');
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  await addModel(panel);
  const input=panel.locator('.writing-chat-compose textarea'), submit=panel.getByRole('button',{name:'发送给服务商'});
  let calls=0;
  await page.route('**/api/writing/generate',route=>{
    calls++;
    const {messages,attachments}=route.request().postDataJSON();
    const turn=JSON.parse(messages.at(-1).content);
    expect(turn).toMatchObject({skillOnly:true,responseMode:'chat only',documentScope:'none',documents:[],
      requestedSkills:[{name:'english-text-revision'}]});
    expect(attachments).toEqual([expect.objectContaining({name:'example.txt',text:'An excerpt.'})]);
    const text=calls===1 ? JSON.stringify({intent:'generate',proposals:[{id:'new',replacement:'Unexpected file'}]}) : 'A suggested revision';
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({delta:{text}})+'\n\ndata: [DONE]\n\n'});
  });
  await panel.locator('.writing-skill-picker').click();
  await panel.getByText('Text revision',{exact:true}).click();
  await expect(input).toHaveValue('');
  await expect(submit).toBeDisabled();
  await panel.locator('.writing-attach input').setInputFiles({name:'example.txt',mimeType:'text/plain',buffer:Buffer.from('An excerpt.')});
  await expect(submit).toBeEnabled();
  expect(calls).toBe(0);
  await submit.click();
  await expect(panel.getByRole('alert')).toBeVisible();
  await expect(panel.locator('.writing-proposal')).toHaveCount(0);
  await expect(panel.locator('.writing-attachment-chip')).toHaveCount(1);
  await expect(panel.locator('.writing-selected-skills')).toBeVisible();
  await expect(submit).toBeEnabled();
  await input.press('Enter');
  await expect(panel.getByRole('log')).toContainText('A suggested revision');
  await expect(panel.locator('.writing-attachment-chip')).toHaveCount(0);
  await expect(panel.getByRole('button',{name:'重新生成'})).toHaveCount(0);
  await expect(page.locator('.writing-empty-create')).toBeVisible();
  expect(calls).toBe(2);
});

test('fast mode is optional in the shared API picker even for a model without effort levels',async({page})=>{
  await page.route('**/api/writing/models',route=>route.fulfill({json:{models:[
    {id:'synthetic-model',fast:'priority'},{id:'plain',effort:{levels:['low','high']}},
  ]}}));
  const sent:Record<string,unknown>[]=[];
  await page.route('**/api/writing/generate',route=>{
    sent.push(route.request().postDataJSON());
    return route.fulfill({contentType:'text/event-stream',body:'data: {"choices":[{"delta":{"content":"Noted"}}]}\n\ndata: [DONE]\n\n'});
  });
  await page.goto(origin+'/writing');
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  await addModel(panel);
  const picker=panel.locator('.writing-compose-options .setting-trigger');
  const bolt=panel.getByRole('button',{name:'快速模式'});
  await picker.click();
  await expect(bolt).toHaveAttribute('aria-pressed','false');
  await expect(panel.locator('.writing-effort-slider')).toHaveCount(0);
  await bolt.click();
  await expect(bolt).toHaveAttribute('aria-pressed','true');
  await bolt.press('Escape');
  const composer=panel.locator('.writing-chat-compose textarea');
  await composer.fill('Check fast mode?');
  await composer.press('Enter');
  await expect.poll(()=>sent[0]?.fast).toBe('priority');
  await expect(panel.getByRole('log')).toContainText('Noted');
  await picker.click();
  await bolt.click();
  await bolt.press('Escape');
  await composer.fill('Check normal mode?');
  await composer.press('Enter');
  await expect.poll(()=>sent.length).toBe(2);
  expect(sent[1]).not.toHaveProperty('fast');
});

test('Writing sends a verified body caret and isolates chat when the model changes',async({page})=>{
  await page.setViewportSize({width:1440,height:920});
  await page.goto(origin+'/writing');
  await page.locator('.writing-empty-create').click();
  await replaceWritingText(page,'First body sentence.');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  await stubModels(page);
  await addModel(panel);
  await addModel(panel,'second-model');
  const payloads:{model:string;messages:{content:string}[]}[]=[];
  await page.route('**/api/writing/generate',route=>{
    payloads.push(route.request().postDataJSON());
    return route.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({
      delta:{text:'Fixture reply '+payloads.length},
    })+'\n\ndata: [DONE]\n\n'});
  });
  await page.locator('#root .docx-pages').getByText('First body sentence.',{exact:false}).first().click();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(panel.locator('.writing-selection')).toHaveCount(0);
  const prompt=panel.locator('.writing-chat-compose textarea');
  await prompt.fill('Where is the cursor in private-turn-X?');
  await prompt.press('Enter');
  await expect(panel.getByRole('log')).toContainText('Fixture reply 1');
  expect(JSON.parse(payloads[0].messages.at(-1)!.content)).toMatchObject({
    documentScope:'current',cursor:{paragraph:1,offset:2},
  });
  await panel.getByRole('button',{name:/^选择模型: second-model/}).click();
  await panel.getByRole('option',{name:/synthetic-model/}).click();
  await expect(panel.getByRole('button',{name:/^选择模型: synthetic-model/})).toBeVisible();
  await prompt.fill('Which sentence is visible?');
  await prompt.press('Enter');
  await expect(panel.getByRole('log')).toContainText('Fixture reply 2');
  expect(payloads.map(row=>row.model)).toEqual(['second-model','synthetic-model']);
  expect(JSON.stringify(payloads[1])).not.toMatch(/private-turn-X|Fixture reply 1/);
});

test('a slow chat save preserves the next Enter and commits both turns in order',async({page})=>{
  await stubModels(page);
  const requests:string[][]=[];
  await page.route('**/api/writing/generate',route=>{
    const {messages}=route.request().postDataJSON();
    requests.push(messages.map(({content}:{content:string})=>content));
    return route.fulfill({contentType:'text/event-stream',body:
      'data: '+JSON.stringify({delta:{text:'Reply '+requests.length}})+'\n\ndata: [DONE]\n\n'});
  });
  await page.goto('/writing');
  await openWritingPanels(page,'assistant');
  const panel=page.locator('#writing-assistant');
  await addModel(panel);
  const prompt=panel.getByRole('textbox',{name:'你想如何处理？'});
  const release=await holdStoreRead(page,'settings');
  try {
    for(const i of [1,2]) {
      await prompt.fill('Question '+i);
      await prompt.press('Enter');
      await expect(panel.getByRole('log')).toContainText('Reply '+i);
    }
    expect(requests).toHaveLength(2);
    expect(requests[1].slice(0,-1)).toEqual(['Question 1','Reply 1']);
  } finally {await release();}
  await expect.poll(()=>page.evaluate(async()=>{
    const {settings}=await import('/src/data/db.ts' as string);
    const row=(await settings.toArray()).find((item:{key:string})=>item.key.includes(':assistant:writing:'));
    return row && JSON.parse(row.value).messages.map((line:{content:string})=>line.content);
  })).toEqual(['Question 1','Reply 1','Question 2','Reply 2']);
});
