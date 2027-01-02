import { tabKey } from './keyboard';
import { expectImeKey } from './ime';
import { failNextDocumentWrite, openWritingPanels, replaceWritingText } from './writing-workspace';
import { expect, test, type Locator } from '@playwright/test';
import { languagePacks } from '../../src/locales';
import { type Locale } from '../../src/shared/locale';
import { paletteIds } from '../../src/shared/palettes';

const origin = 'http://127.0.0.1:8787';

async function holdMenuTrigger(trigger: Locator, first: Locator) {
  const { keyboard } = trigger.page();
  await trigger.focus();
  await keyboard.down('Enter');
  try {
    await expect(first).toBeFocused();
    // Catch accidental activation without creating, exporting or restoring a document.
    await first.evaluate(button => button.addEventListener('click', event => {
      event.stopPropagation();
      button.setAttribute('data-clicked', '');
    }, { once: true }));
    await keyboard.down('Enter');
    await expect(first).not.toHaveAttribute('data-clicked', '');
    await expect(first).toBeFocused();
  } finally { await keyboard.up('Enter'); }
  await keyboard.press('Escape');
  await expect(trigger).toBeFocused();
}

test('writing menus reference only mounted panels', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  await openWritingPanels(page, 'documents');
  for (const kind of ['archive', 'file', 'history']) {
    const trigger = page.locator(`.writing-${kind}-trigger`);
    const id = `writing-${kind}-menu`;
    await expect(trigger).toBeVisible();
    await expect(trigger).not.toHaveAttribute('aria-controls');
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-controls', id);
    await expect(page.locator('#' + id)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).not.toHaveAttribute('aria-controls');
    await expect(trigger).toBeFocused();
    if (kind !== 'history') await holdMenuTrigger(trigger, page.locator('#' + id).locator('button:enabled').first());
  }
});

test('both title fields keep whole graphemes and preserve text after the caret', async ({ page }) => {
  await page.goto('/writing');
  await page.locator('.writing-empty-create').click();
  const title = page.locator('#root .writing-filename');
  const prefix = 'x'.repeat(157);
  await title.selectText();
  await page.keyboard.insertText(prefix + 'ab' + 'e\u0301');
  await expect(title).toHaveValue(prefix + 'ab');
  await title.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(157, 157));
  await page.keyboard.insertText('1👩‍💻');
  await expect(title).toHaveValue(prefix + '1ab');
  await page.keyboard.insertText('\u0301');
  await expect(title).toHaveValue(prefix + '1ab');
  await title.press('Enter');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await expect(rail.locator('.writing-documents-title')).toHaveText(prefix + '1ab');
  await rail.locator('.writing-documents-more').click();
  await rail.getByRole('menuitem', { name: '重命名' }).click();
  const rename = rail.getByRole('textbox', { name: '重命名' });
  await rename.selectText();
  await page.keyboard.insertText(prefix + '🇧🇷');
  await expect(rename).toHaveValue(prefix);
  await page.keyboard.insertText('𠀀a');
  await expect(rename).toHaveValue(prefix + '𠀀a');
  await rename.press('Enter');
  await expect(title).toHaveValue(prefix + '𠀀a');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await page.reload();
  await expect(title).toHaveValue(prefix + '𠀀a');
});

async function createDoc(rail: import('@playwright/test').Locator, title: string) {
  const before = await rail.locator('.writing-documents-open').count();
  await rail.getByRole('button', { name: '新建文档' }).click();
  await expect(rail.locator('.writing-documents-open')).toHaveCount(before + 1);
  await rail.locator('.writing-documents-more').first().click();
  await rail.getByRole('menuitem', { name: '重命名' }).click();
  await rail.getByRole('textbox', { name: '重命名' }).fill(title);
  await rail.getByRole('textbox', { name: '重命名' }).press('Enter');
  await expect(rail.locator('.writing-documents-title').first()).toHaveText(title);
  await expect(rail.locator('.writing-documents-title')).toContainText([title]);
}

test('a restored tab keeps its document when another tab selects and renames a different one', async ({ page, context }) => {
  await page.goto('/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, 'First document');
  await createDoc(rail, 'Second document');
  const other = await context.newPage();
  try {
    await other.goto('/writing');
    const title = other.locator('.writing-filename');
    await expect(title).toHaveValue('Second document');
    await openWritingPanels(other, 'documents');
    await rail.locator('.writing-documents-open').filter({ hasText: 'First document' }).click();
    const first = page.locator('.writing-filename');
    await expect(first).toHaveValue('First document');
    await first.fill('Renamed first document');
    await first.press('Enter');
    await expect(other.locator('#writing-documents .writing-documents-title')).toContainText(['Renamed first document']);
    await expect(title).toHaveValue('Second document');
    await other.reload();
    await expect(title).toHaveValue('Renamed first document');
  } finally { await other.close(); }
});

async function openModelSettings(page: import('@playwright/test').Page) {
  await openWritingPanels(page, 'assistant');
  const assistant = page.locator('#writing-assistant');
  await assistant.getByRole('button', { name: '助手设置' }).click();
  await assistant.getByRole('menuitem', { name: '模型设置' }).click();
  await expect(assistant.getByRole('button', { name: '添加密钥', exact: true })).toBeVisible();
}

// Computed rectangles catch collisions that reading CSS alone misses.
async function overlaps(page: import('@playwright/test').Page, scope: string) {
  return page.evaluate(target => {
    const root = document.querySelector(target);
    if (!root) return [];
    const nodes = [...root.querySelectorAll<HTMLElement>('button, input, select, summary, [role=menuitem], textarea')];
    const boxes = nodes.map(element => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ element, rect }) => rect.width > 0 && rect.height > 0 && !element.closest('[role=menu]')
        && getComputedStyle(element).visibility !== 'hidden');
    const found: string[] = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.element.contains(b.element) || b.element.contains(a.element)) continue;
        const width = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
        const height = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
        if (width > 1 && height > 1) found.push(`${name(a.element)} × ${name(b.element)} (${Math.round(width)}×${Math.round(height)}px)`);
      }
    }
    return found;
    function name(element: HTMLElement) {
      return `${element.tagName.toLowerCase()}.${element.className.toString().split(' ').filter(Boolean).join('.')}[${(element.getAttribute('aria-label') || element.textContent || '').trim().slice(0, 18)}]`;
    }
  }, scope);
}

for (const hasTouch of [false, true]) {
  test('document and editor footers stay aligned with ' + (hasTouch ? 'touch' : 'mouse') + ' input', async ({ browser }) => {
    const context = await browser.newContext({ hasTouch, locale: 'zh-CN', colorScheme: hasTouch ? 'light' : 'dark' });
    try {
      const page = await context.newPage();
      await page.goto(origin + '/writing');
      for (const editing of [false, true]) {
        if (editing) {
          await page.locator('.writing-empty-create').click();
          await expect(page.locator('#root .docx-pages')).toBeVisible();
        }
        for (const [width, height] of [[320, 568], [390, 844], [640, 320], [736, 752], [767, 520], [768, 520], [1024, 768], [1440, 900]]) {
          await page.setViewportSize({ width, height });
          await openWritingPanels(page, 'documents');
          await expect.poll(() => page.evaluate(() => {
            const rail = document.querySelector('.writing-documents-footer')!.getBoundingClientRect();
            const editor = document.querySelector('.writing-main .writing-footer')!.getBoundingClientRect();
            return Math.max(Math.abs(rail.top - editor.top), Math.abs(rail.bottom - editor.bottom), Math.abs(rail.bottom - innerHeight));
          }), { message: [width, height, editing].join('/') }).toBeLessThanOrEqual(0.5);
        }
      }
    } finally { await context.close(); }
  });
}

test('model settings, document rail and file menu keep every control clear of its neighbours', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await page.locator('#writing-documents .writing-documents-more').first().click();
  expect(await overlaps(page, '#writing-documents')).toEqual([]);
  await page.keyboard.press('Escape');

  await openModelSettings(page);
  expect(await overlaps(page, '#writing-assistant')).toEqual([]);
  const agent=page.locator('#writing-assistant .agent-settings');
  await agent.locator('summary').click();
  await expect(agent).not.toHaveAttribute('data-expanded');
  await expect(agent.getByRole('button',{name:'复制接入提示词'})).toBeVisible();
  const form = page.locator('#writing-assistant .writing-model-form');
  const protocol = form.getByRole('button', {name:'API: Chat Completions'});
  await protocol.scrollIntoViewIfNeeded();
  const before = await form.boundingBox();
  await protocol.click();
  await form.getByRole('option', {name:'Responses'}).click();
  await expect(form.getByRole('listbox', {includeHidden:true})).toHaveCount(0);
  await expect(form.getByRole('button', {name:'API: Responses'})).toBeFocused();
  expect(await form.boundingBox()).toEqual(before);
  expect(await overlaps(page, '#writing-assistant')).toEqual([]);
  await page.locator('.writing-chat-title button').click();

  await page.locator('.writing-file-trigger').click();
  expect(await overlaps(page, '.writing-file-menu')).toEqual([]);
});


test('the document menu becomes inert on exit and can reopen during the fade', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await openWritingPanels(page, 'documents');
  const more = page.locator('.writing-documents-more').first();
  const menu = page.locator('.writing-documents-menu');
  await more.click();
  await expect(menu).toHaveCSS('opacity', '1');
  const exiting = await more.evaluate(async button => {
    const menu = document.querySelector<HTMLElement>('.writing-documents-menu')!;
    (button as HTMLButtonElement).click();
    await Promise.resolve();
    const fade = menu.getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === 'opacity')!;
    fade.pause();
    fade.currentTime = Number(fade.effect!.getTiming().duration) / 2;
    return { inert: menu.inert, opacity: Number(getComputedStyle(menu).opacity) };
  });
  expect(exiting.inert).toBe(true);
  expect(exiting.opacity).toBeGreaterThan(0);
  expect(exiting.opacity).toBeLessThan(1);
  await more.click();
  await expect(menu).toHaveCSS('opacity', '1');
  await expect(menu).toHaveJSProperty('inert', false);
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(more).toBeFocused();
});

test('composer focus leaves its surface unchanged and only recolors the attachment icon', async ({ page, browserName }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'assistant');
  const compose = page.locator('.writing-chat-compose');
  const attach = compose.locator('.writing-attach');
  const icon = attach.locator('svg');
  const appearance = () => compose.evaluate(form => [form, form.querySelector('.writing-attach')!].map(node => {
    const { border, outline, backgroundColor, boxShadow, transform } = getComputedStyle(node);
    const { width, height } = node.getBoundingClientRect();
    return { border, outline, backgroundColor, boxShadow, transform, width, height };
  }));
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.mouse.move(1, 1);
    await compose.locator('.writing-skill-picker').focus();
    const rest = await appearance();
    expect(rest[1]).toMatchObject({ backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none', transform: 'none' });
    const normal = await icon.evaluate(el => getComputedStyle(el).color);
    await compose.locator('textarea').click();
    await expect(compose.locator('.writing-skill-picker svg')).toHaveCSS('color', normal);
    await expect(icon).toHaveCSS('color', normal);
    expect(await appearance()).toEqual(rest);
    await page.keyboard.press(tabKey(browserName));
    await expect(attach.locator('input')).toBeFocused();
    await expect(icon).not.toHaveCSS('color', normal);
    expect(await appearance()).toEqual(rest);
    await compose.locator('textarea').click();
    await expect(icon).toHaveCSS('color', normal);
    await attach.hover();
    await expect(icon).not.toHaveCSS('color', normal);
    expect(await appearance()).toEqual(rest);
  }
});

test('Writing keeps selections inside editable content and out of the surrounding controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await replaceWritingText(page, 'Synthetic editable draft');
  await openWritingPanels(page, 'documents', 'assistant');
  const composer = page.locator('.writing-chat-compose textarea');
  await expect(page.locator('.writing-chat-empty-quote')).toBeVisible();
  const title = page.locator('.writing-filename');
  await title.fill('Synthetic title');
  await title.press('Enter');
  await page.locator('.writing-file-trigger').focus();
  await page.keyboard.press('ControlOrMeta+a');
  // WebKit includes the paragraph boundary in Selection.toString(). Check clipboard text separately.
  const selection = () => page.evaluate(() => window.getSelection()?.toString().replace(/\n$/, ''));
  await expect.poll(selection).toBe('Synthetic editable draft');
  for (const control of ['.writing-documents-total', '.writing-footer', '.writing-chat-empty-quote', '.writing-filename', '.writing-chat-compose textarea']) {
    const node = page.locator('#root ' + control);
    await expect(node).toHaveCSS('user-select', 'none');
  }
  await editor.click();
  await editor.press('ControlOrMeta+a');
  expect(await selection()).toBe('Synthetic editable draft');
  const copied = await editor.evaluate(node => {
    const event = new ClipboardEvent('copy', { clipboardData: new DataTransfer(), bubbles: true, cancelable: true });
    node.dispatchEvent(event);
    return event.clipboardData?.getData('text/plain');
  });
  expect(copied).toBe('Synthetic editable draft');
  for (const field of [title, composer]) {
    await field.click();
    await field.fill('Select text');
    await field.press('ControlOrMeta+a');
    expect(await field.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe('Select text');
  }
});

test('Writing home, documents and file scale only their icons on hover and press', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(origin + '/writing');
  for (const selector of ['.writing-home', '.writing-documents-trigger', '.writing-file-trigger']) {
    const control = page.locator(selector);
    const icon = control.locator('svg');
    await expect(control).toBeEnabled();
    const bounds = await control.boundingBox();
    await control.hover();
    await expect(icon).toHaveCSS('scale', '1.06');
    await page.mouse.down();
    await expect(icon).toHaveCSS('scale', '0.94');
    expect(await control.boundingBox()).toEqual(bounds);
    await page.mouse.move(1, 1);
    await page.mouse.up();
    await expect(icon).toHaveCSS('scale', 'none');
  }
});

test('mobile and desktop Writing controls share feedback and release it after touch', async ({ browser }) => {
  const read = async (hasTouch: boolean) => {
    const p = await browser.newPage({ hasTouch, locale: 'zh-CN', colorScheme: 'dark', reducedMotion: 'reduce',
      viewport: { width: hasTouch ? 390 : 1440, height: 820 } });
    try {
      await p.goto(origin + '/writing');
      await p.locator('.writing-empty-create').click();
      await expect(p.locator('#root .docx-pages')).toBeVisible();
      const states: string[][] = [];
      for (const [panel, controls] of [
        ['editor', ['.writing-home', '.writing-file-trigger', '.writing-history-trigger', '.writing-documents-trigger']],
        ['documents', ['.writing-documents-trash-link', '.writing-new']],
        ['assistant', ['.writing-attach', '.writing-skill-picker']],
      ] as const) {
        if (panel !== 'editor') await openWritingPanels(p, panel);
        for (const selector of controls) {
          const control = p.locator('#root ' + selector).first();
          const style = () => control.evaluate(el => {
            const { backgroundColor, transform } = getComputedStyle(el);
            const icon = el.querySelector('svg') ?? el;
            return [getComputedStyle(icon).color, backgroundColor, transform];
          });
          await p.mouse.move(1, 1);
          const rest = await style();
          const touch = { pointerType: 'touch', isPrimary: true, pointerId: 10 };
          if (hasTouch) await control.dispatchEvent('pointerdown', touch);
          else await control.hover();
          const pressed = await style();
          states.push(rest, pressed);
          expect(pressed, selector).not.toEqual(rest);
          if (hasTouch) await control.dispatchEvent('pointerup', touch);
          else await p.mouse.move(1, 1);
          await expect.poll(style, { message: selector }).toEqual(rest);
        }
      }
      if (hasTouch) {
        const input = p.locator('.writing-chat-compose textarea');
        await input.tap();
        await expect(input).toBeFocused();
        await p.locator('.writing-skill-picker').tap();
        await expect(p.locator('.writing-skill-menu')).toBeVisible();
        await p.locator('.writing-skill-picker').tap();
        await expect(p.locator('.writing-skill-menu')).toBeHidden();
      }
      return states;
    } finally { await p.close(); }
  };
  expect(await read(true)).toEqual(await read(false));
});

test('the trash control changes only its ink on hover and keyboard focus', async ({ page, browserName }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const trash = page.locator('#writing-documents .writing-documents-trash-link');
  const style = () => trash.evaluate(el => {
    const { color, backgroundColor, transform } = getComputedStyle(el);
    return { color, backgroundColor, transform };
  });
  const rest = await style();
  expect(rest).toMatchObject({ backgroundColor: 'rgba(0, 0, 0, 0)', transform: 'none' });
  await trash.hover();
  await expect.poll(async () => (await style()).color).not.toBe(rest.color);
  expect(await style()).toMatchObject({ backgroundColor: rest.backgroundColor, transform: rest.transform });
  await page.mouse.move(500, 120);
  await page.locator('#writing-documents .writing-documents-selectall').focus();
  await page.keyboard.press(tabKey(browserName));
  await expect(trash).toBeFocused();
  await expect.poll(async () => (await style()).color).not.toBe(rest.color);
  expect(await style()).toMatchObject({ backgroundColor: rest.backgroundColor, transform: rest.transform });
});

test('document search highlights the whole bar and selection actions share a row', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, '示例');
  const search = rail.locator('.writing-documents-search');
  const field = search.getByRole('searchbox');
  const rest = await search.evaluate(el => getComputedStyle(el).backgroundColor);
  await field.click();
  await expect(search).not.toHaveCSS('background-color', rest);
  await expect(field).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const all = rail.getByRole('button', { name: '全选', exact: true });
  const clear = rail.getByRole('button', { name: '取消选择', exact: true });
  await all.click();
  await page.mouse.move(500, 300);
  const batch = rail.locator('.writing-batch');
  await expect(batch).toHaveCSS('border-width', '0px');
  await expect(batch.getByRole('button')).toHaveCount(3);
  const style = (button: import('@playwright/test').Locator) => button.evaluate(el => {
    const { fontSize, fontWeight, padding, backgroundColor, color } = getComputedStyle(el);
    return { fontSize, fontWeight, padding, backgroundColor, color, top: el.getBoundingClientRect().top };
  });
  expect(await style(clear)).toEqual(await style(all));
  expect((await clear.boundingBox())!.x).toBeGreaterThan((await all.boundingBox())!.x);
  await clear.press('Enter');
  await expect(all).toBeFocused();
  await expect(clear).toBeHidden();
  await expect(batch).toBeHidden();
  await openModelSettings(page);
  await expect(page.locator('.writing-model-form')).toHaveCSS('border-width', '0px');
});

test('multi-selection supports whole-row clicks, modifier keys and batch trash', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  const rows = rail.locator('.writing-documents-open');
  await createDoc(rail, '甲');
  await createDoc(rail, '乙');
  await createDoc(rail, '丙');
  await expect(rows).toHaveCount(3);
  const titles = () => rail.locator('.writing-documents-title').allTextContents();

  // A regular click opens a document until selection is active.
  await rows.nth(2).click();
  await expect(rows.nth(2)).toHaveAttribute('aria-current', 'true');
  const boxes = rail.locator('.writing-row-select');
  const checks = rail.getByRole('checkbox');
  await expect(checks).toHaveCount(3);
  for (const key of ['Control+a', 'Meta+a']) {
    await checks.first().press(key);
    await expect(rail.getByRole('checkbox', { checked: true })).toHaveCount(3);
    await checks.first().press('Escape');
    await expect(rail.getByRole('checkbox', { checked: true })).toHaveCount(0);
  }
  const titleStart = () => rows.first().locator('.writing-documents-title').evaluate(title =>
    title.getBoundingClientRect().left - title.closest('.writing-documents-row')!.getBoundingClientRect().left);
  const start = await titleStart();
  await rows.first().hover();
  expect(await titleStart()).toBe(start);
  await rows.first().focus();
  await page.keyboard.down('Space');
  try {
    await expect(checks.first()).toBeChecked();
    await page.keyboard.down('Space');
  } finally { await page.keyboard.up('Space'); }
  await expect(checks.first()).toBeChecked();
  await rows.first().press('Space');
  await expect(checks.first()).not.toBeChecked();
  await checks.first().press('Space');
  await expect(checks.first()).toBeChecked();
  expect(await titleStart()).toBe(start);
  expect(await boxes.evaluateAll(nodes => nodes.every(node => {
    const row = node.parentElement!.getBoundingClientRect(), box = node.getBoundingClientRect();
    return box.height >= 44 && Math.abs(box.top + box.bottom - row.top - row.bottom) < 2;
  }))).toBe(true);
  await rows.nth(1).click();
  await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(rows.nth(2)).toHaveAttribute('aria-current', 'true');
  await rows.nth(1).press('Enter');
  await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await rail.getByRole('button', { name: '取消选择' }).click();

  // Cmd-click gathers rows without opening them.
  await rows.nth(0).click({ modifiers: ['Meta'] });
  await rows.nth(2).click({ modifiers: ['Meta'] });
  await expect(rail.getByText('已选择 2 项')).toBeVisible();

  // Shift-click extends from the anchor across every visible row in between.
  await rail.getByRole('button', { name: '取消选择' }).click();
  await rows.nth(0).click({ modifiers: ['Meta'] });
  await checks.nth(2).click({ modifiers: ['Shift'] });
  await expect(rail.getByText('已选择 3 项')).toBeVisible();

  // Batch trash asks for confirmation and reports success honestly.
  await rail.getByRole('button', { name: '移到回收站' }).last().click();
  await expect(rail.getByText('把 3 项移到回收站？')).toBeVisible();
  await rail.getByRole('button', { name: '确认', exact: true }).click();
  await expect(rail.locator('.writing-documents-trash-link')).toHaveAttribute('aria-label', '回收站: 3');
  expect(await titles()).not.toContain('甲');
  await rail.locator('.writing-documents-trash-link').click();
  const trashed = rail.locator('.writing-trash-row').first();
  const title = trashed.locator('.writing-documents-title');
  const checkbox = trashed.getByRole('checkbox');
  await holdMenuTrigger(trashed.locator('.writing-documents-more'), trashed.getByRole('menuitem').first());
  await expect(checkbox).toBeVisible();
  const trashTitle = (await title.boundingBox())!;
  await title.click();
  await expect(checkbox).toBeChecked();
  expect((await title.boundingBox())!.x).toBe(trashTitle.x);
  await checkbox.press('Space');
  await expect(checkbox).not.toBeChecked();
  await checkbox.press('ControlOrMeta+a');
  await expect(rail.getByRole('checkbox', { checked: true })).toHaveCount(3);
  await rail.getByRole('button', { name: '返回', exact: true }).click();

  // Escape clears a selection instead of leaving it active.
  await createDoc(rail, '丁');
  await rows.first().click({ modifiers: ['Meta'] });
  await expect(rail.getByText('已选择 1 项')).toBeVisible();
  await rail.locator('.writing-documents-open').first().press('Escape');
  await expect(rail.getByText(/已选择/)).toHaveCount(0);
});

test('document search accepts pasted text across equations, lists and images', async ({ page }) => {
  await page.goto(origin + '/writing');
  await page.locator('.writing-file-trigger').click();
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';
  await page.locator('.writing-file-menu input[type=file]').setInputFiles(['x', 'y'].map(name => ({
    name: name + '.md', mimeType: 'text/markdown',
    buffer: Buffer.from(`See $$${name}^2$$ today\n\nStart ![${name}](data:image/png;base64,${png}) end.\n\n$$${name}^3$$\n2) Numbered\n\n- One\n- Two\n  A. First ${name}\n  B. Second` +
      `\n\nTitle\tOverview\n\n| Code | Meaning |\n| --- | --- |\n| \`cat ${name} | sort\` | Sorted |`),
  })));
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  const field = rail.getByRole('searchbox');
  const titles = rail.locator('.writing-documents-title');
  await expect(titles).toHaveCount(2);
  await field.fill('Start \n\ny end.');
  await expect(titles).toHaveText('y');
  await field.fill('$$\nx^3\n$$\n\nNumbered');
  await expect(titles).toHaveText('x');
  await field.fill('First y\nSecond');
  await expect(titles).toHaveText('y');
  await field.fill('See\n\n$$\nx^2\n$$\n\ntoday');
  await expect(titles).toHaveText('x');
  await field.fill('Title\tOverview\nCode\nMeaning\ncat y | sort\nSorted');
  await expect(titles).toHaveText('y');
  await field.fill('cat x | sort\tSorted');
  await expect(titles).toHaveText('x');
  await field.press('Escape');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('');
  await expect(titles).toHaveCount(2);
  await field.fill('$$');
  await field.press('End');
  await field.press('Enter');
  await page.keyboard.insertText('y^2\n$$');
  await expect(field).toHaveValue('$$\ny^2\n$$');
  await expect(titles).toHaveText('y');
  await rail.getByRole('button', { name: '清除搜索' }).click();
  await expect(field).toBeFocused();
  await expect(titles).toHaveCount(2);
});

test('select-all respects the active search and batch export ships only the selection', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, '报告一');
  await createDoc(rail, '报告二');
  await createDoc(rail, '笔记');

  const search = rail.getByRole('searchbox', { name: '搜索文档' });
  await search.fill('报告');
  await expect(rail.locator('.writing-documents-open')).toHaveCount(2);
  await search.press('End');
  await search.press('ControlOrMeta+a');
  expect(await search.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, 2]);
  await expect(rail.getByRole('checkbox', { checked: true })).toHaveCount(0);
  const first = rail.getByRole('checkbox').first();
  await first.press('ControlOrMeta+a');
  await expect(rail.getByRole('checkbox', { checked: true })).toHaveCount(2);
  await first.press('Escape');
  await rail.getByRole('button', { name: '全选' }).click();
  await expect(rail.getByText('已选择 2 项')).toBeVisible();

  const download = page.waitForEvent('download');
  await rail.getByRole('button', { name: '批量下载' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('lingfern-writing.zip');
  const stream = await file.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  // ZIP entry names are UTF-8, so decode the archive as UTF-8 rather than latin1.
  const zip = Buffer.concat(chunks).toString('utf8');
  expect(zip).toContain('报告一');
  expect(zip).toContain('报告二');
  expect(zip).not.toContain('笔记');

  // A selection never survives a filter that hides the row.
  await rail.getByRole('searchbox', { name: '搜索文档' }).fill('笔记');
  await expect(rail.getByText(/已选择/)).toHaveCount(0);
  await rail.getByRole('searchbox', { name: '搜索文档' }).clear();
  await page.locator('.writing-file-trigger').click();
  await page.locator('#writing-file-menu input[type=file]').setInputFiles({
    name: file.suggestedFilename(), mimeType: 'application/zip', buffer: Buffer.concat(chunks),
  });
  await expect(page.locator('#writing-file-menu')).toBeHidden();
  await expect(rail.locator('.writing-documents-title')).toHaveCount(5);
  for (const title of ['报告一', '报告二']) await expect(rail.getByText(title, { exact: true })).toHaveCount(2);
});

async function nestedDocument(page: import('@playwright/test').Page) {
  await page.setViewportSize({ width: 920, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, 'Field notes');
  await rail.locator('.writing-documents-more').click();
  await rail.getByRole('menuitem', { name: '移动到文件夹' }).click();
  const input = rail.getByRole('combobox', { name: '移动到文件夹' });
  await input.fill('a/b/c/d/e/f/g/h/i/j/k/Articles');
  await input.press('Enter');
  await expect(rail.locator('.writing-documents-folder')).toHaveText('Articles1');
  return rail;
}

test('deep folders keep the document and menu reachable in a narrow rail', async ({ page }) => {
  const rail = await nestedDocument(page);
  const list = rail.locator('.writing-documents-scroll');
  const open = rail.locator('.writing-documents-open');
  for (const dir of ['ltr', 'rtl']) {
    await rail.evaluate((el, value) => el.setAttribute('dir', value), dir);
    expect(await list.evaluate(el => el.scrollWidth - el.clientWidth), dir).toBeLessThanOrEqual(1);
    expect((await open.boundingBox())!.width, dir).toBeGreaterThanOrEqual(44);
    await open.focus();
    await page.keyboard.press('Tab');
    await expect(rail.locator('.writing-documents-more')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(rail.getByRole('menuitem').first()).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(rail.locator('.writing-documents-more')).toBeFocused();
  }
});

test('search results collapse independently of the document folders', async ({ page }) => {
  const rail = await nestedDocument(page);
  const folder = rail.locator('.writing-documents-folder');
  const search = rail.getByRole('searchbox');
  await folder.click();
  await search.fill('Field');
  await expect(folder).toHaveAttribute('aria-expanded', 'true');
  await folder.press('Enter');
  await expect(folder).toHaveAttribute('aria-expanded', 'false', { timeout: 2000 });
  await expect(rail.locator('.writing-documents-open')).toHaveCount(0);
  await search.fill('notes');
  await expect(rail.locator('.writing-documents-open')).toBeVisible();
  await search.clear();
  await expect(folder).toHaveAttribute('aria-expanded', 'false');
});

test('collapsed folders stay out of selection and keyboard navigation', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, 'Hidden');
  await rail.locator('.writing-documents-more').click();
  await rail.getByRole('menuitem', { name: '移动到文件夹' }).click();
  const folder = rail.getByRole('combobox', { name: '移动到文件夹' });
  await folder.fill('Notes');
  await folder.press('Enter');
  await expect(rail.locator('.writing-documents-folder')).toBeVisible();
  await createDoc(rail, 'Visible');
  await rail.getByRole('button', { name: '全选' }).click();
  await expect(rail.getByText('已选择 2 项')).toBeVisible();
  await rail.locator('.writing-documents-folder').click();
  await expect(rail.getByText('已选择 1 项')).toBeVisible();
  await rail.getByRole('button', { name: '全选' }).click();
  await expect(rail.getByText('已选择 1 项')).toBeVisible();
  const row = rail.locator('.writing-documents-open');
  await row.press('End');
  await expect(row).toBeFocused();
  await rail.locator('.writing-documents-folder').click();
  await expect(rail.getByRole('checkbox', { name: /Hidden/ })).not.toBeChecked();
});

test('mobile move browses existing folders without focusing the path field', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 1280, height: 844 } });
  try {
    await page.goto(origin + '/writing');
    await openWritingPanels(page, 'documents');
    const rail = page.locator('#writing-documents');
    const field = rail.getByRole('combobox', { name: '移动到文件夹' });
    const move = async (title: string) => {
      await rail.locator('.writing-documents-row').filter({ hasText: title }).locator('.writing-documents-more').tap();
      await rail.getByRole('menuitem', { name: '移动到文件夹' }).tap();
    };
    await createDoc(rail, 'Existing folder fixture');
    await openWritingPanels(page, 'documents');
    await move('Existing folder fixture');
    await expect(field).not.toBeFocused();
    await field.tap();
    await field.fill('Notes');
    await field.press('Enter');
    await createDoc(rail, 'Move fixture');
    await page.setViewportSize({ width: 390, height: 844 });
    await openWritingPanels(page, 'documents');
    await move('Move fixture');
    await expect(field).not.toBeFocused();
    await rail.getByRole('button', { name: '移动到文件夹', exact: true }).tap();
    await expect(field).not.toBeFocused();
    await rail.getByRole('option', { name: 'Notes', exact: true }).tap();
    await expect(field).toHaveValue('Notes');
    await expect(field).not.toBeFocused();
    await rail.locator('.writing-documents-move button[type=submit]').tap();
    await expect(rail.getByRole('list', { name: 'Notes', exact: true })).toContainText('Move fixture');
  } finally { await page.close(); }
});

for (const fixture of [{
  name: 'Research.txt', mimeType: 'text/plain', label: 'punctuation',
  text: 'A double-blind trial on 2026-12-29 measured 3.14 g. Contact test@example.org. A & B.',
  terms: ['double-blind', '2026-12-29', '3.14', 'test@example.org', 'A & B', 'double\\-blind'],
  absent: 'no match',
}, {
  name: 'Research.md', mimeType: 'text/markdown', label: 'code and emphasis',
  text: 'Compute `x*y*z` today. A **bold and *italic*** statement. Read [the result](https://example.org/p) here. '
    + 'Compare **this *term* again** today. ' + 'ordinary text '.repeat(700) + 'p_*<u>one</u>* here. **End**\n\n'
    + 'Compare [the examples][ref] today.\n\n' + 'A **short** paragraph in a scholarly draft. '.repeat(210)
    + 'A **truly _great_** item.\n\n[ref]: https://example.org',
  terms: ['Compute x*y*z today', 'bold and italic statement', 'Read the result here', 'https://example.org/p',
    'Compare this term again today', 'p_*one* here', 'here. End', 'the examples today', 'truly great item'],
  absent: 'Compute xyz today',
}, {
  name: 'Research.md', mimeType: 'text/markdown', label: 'dates inside numbered items',
  text: '1. 7. Januar\n2. 8. Februar',
  terms: ['7. Januar\n8. Februar', '1. 7. Januar\n2. 8. Februar'],
  absent: 'Januar\nFebruar',
}]) {
  test(`document and trash search find imported ${fixture.label} and retain Markdown searches`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 940 });
    await page.goto('/writing');
    await openWritingPanels(page, 'documents');
    const rail = page.locator('#writing-documents');
    await page.locator('.writing-file-trigger').click();
    await page.locator('#writing-file-menu input[type=file]').setInputFiles({
      name: fixture.name, mimeType: fixture.mimeType, buffer: Buffer.from(fixture.text),
    });
    const search = rail.getByRole('searchbox');
    for (const deleted of [false, true]) {
      const row = rail.locator(deleted ? '.writing-trash-row' : '.writing-documents-row');
      await expect(row).toContainText('Research');
      await search.fill(fixture.absent);
      await expect(row).toHaveCount(0);
      for (const term of fixture.terms) {
        await search.fill(term);
        await expect(row).toContainText('Research');
      }
      if (!deleted) {
        await rail.locator('.writing-documents-more').click();
        await rail.getByRole('menuitem', { name: '移到回收站' }).click();
        await rail.locator('.writing-documents-trash-link').click();
      }
    }
  });
}

test('a pending folder move never follows a document into or out of the trash', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto('/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await rail.getByRole('button', { name: '新建文档' }).click();
  const more = rail.locator('.writing-documents-more').first();
  const move = rail.locator('.writing-documents-move');
  await more.click();
  await rail.getByRole('menuitem', { name: '移动到文件夹' }).click();
  await expect(move).toBeVisible();
  await more.click();
  await rail.getByRole('menuitem', { name: '移到回收站' }).click();
  await rail.locator('.writing-documents-trash-link').click();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(1);
  await expect(move).toHaveCount(0);
  await more.click();
  await rail.getByRole('menuitem', { name: '恢复' }).click();
  await rail.getByRole('button', { name: '返回' }).click();
  await expect(more).toBeVisible();
  await expect(move).toHaveCount(0);
});

test('trash view restores a document into the folder it came from', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await rail.getByRole('button', { name: '新建文档' }).click();
  await rail.locator('.writing-documents-more').first().click();
  await rail.getByRole('menuitem', { name: '重命名' }).click();
  await rail.getByRole('textbox', { name: '重命名' }).fill('文献笔记');
  await rail.getByRole('textbox', { name: '重命名' }).press('Enter');
  await expect(rail.locator('.writing-documents-title')).toHaveText(['文献笔记']);

  await rail.locator('.writing-documents-more').first().click();
  await rail.getByRole('menuitem', { name: '移动到文件夹' }).click();
  await rail.getByRole('combobox', { name: '移动到文件夹' }).fill('研究/文献');
  await rail.getByRole('combobox', { name: '移动到文件夹' }).press('Enter');
  await expect(rail.locator('.writing-documents-folder')).toContainText('文献');

  // Move to trash from the row menu, then enter the trash view from the footer.
  await rail.locator('.writing-documents-more').first().click();
  await rail.getByRole('menuitem', { name: '移到回收站' }).click();
  const trashLink = rail.locator('.writing-documents-trash-link');
  await expect(trashLink).toHaveAttribute('aria-label', '回收站: 1');
  await trashLink.click();
  await expect(rail.getByRole('heading', { name: '回收站' })).toBeVisible();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(1);
  // The trashed row still shows the folder it will return to.
  await expect(rail.locator('.writing-trash-row')).toContainText('研究/文献');

  await expect(page.locator('#root .writing-empty-create')).toBeVisible();
  await page.reload();
  const snapshot = await page.evaluate(() => sessionStorage.getItem('lingfern-writing-refresh-v2'));
  expect(snapshot).toContain('writing-documents-meta');
  expect(snapshot).not.toContain('研究/文献');
  expect(snapshot).not.toContain('文献笔记');
  await openWritingPanels(page, 'documents');
  await trashLink.click();
  await expect(rail.locator('.writing-trash-row')).toContainText('研究/文献');

  await rail.getByRole('button', { name: '全选' }).click();
  const downloading = page.waitForEvent('download');
  await rail.getByRole('button', { name: '批量下载' }).click();
  const download = await downloading;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString('utf8')).toContain('研究/文献/文献笔记.md');

  await rail.locator('.writing-trash-row .writing-documents-more').click();
  await rail.getByRole('menuitem', { name: '恢复' }).click();
  await expect(rail.locator('.writing-documents-empty')).toContainText('回收站是空的');
  await expect(trashLink).toHaveCount(0);
  await rail.getByRole('button', { name: '返回' }).click();
  await expect(rail.locator('.writing-documents-folder')).toContainText('文献');
  await expect(rail.locator('.writing-documents-title')).toHaveText(['文献笔记']);
  await expect(rail.locator('.writing-documents-footer')).toContainText('1 个文档');
});

test('writing discards saved controls containing a private trash folder', async ({ page }) => {
  await page.goto(origin + '/writing');
  await expect(page.locator('#root .writing-empty-create')).toBeVisible();
  await page.addInitScript(() => {
    const key = 'lingfern-writing-refresh-v2';
    const saved = JSON.parse(sessionStorage.getItem(key)!);
    const folder = ['bdi', {}, ['Synthetic private/folder'], 0, {}];
    saved.rails = [{ documents: true, x: 0, width: 300, children: [
      ['span', { class: 'writing-documents-meta' }, [folder, '2026-01-01'], 0, {}],
    ] }];
    sessionStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await expect(page.locator('#root .writing-empty-create')).toBeVisible();
  expect(await page.pageErrors()).toEqual([]);
  expect(await page.evaluate(() => sessionStorage.getItem('lingfern-writing-refresh-v2'))).toBeNull();
});

test('a change in another tab invalidates an open empty-trash confirmation', async ({ page, context }) => {
  const rail = page.locator('#writing-documents');
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await createDoc(rail, 'First');
  await createDoc(rail, 'Second');
  const peer = await context.newPage();
  await peer.goto(origin + '/writing');
  await openWritingPanels(peer, 'documents');
  const other = peer.locator('#writing-documents');
  const trash = async (title: string) => {
    await other.locator('.writing-documents-row').filter({ hasText: title }).locator('.writing-documents-more').click();
    await other.getByRole('menuitem', { name: '移到回收站' }).click();
  };
  await trash('First');
  const link = rail.locator('.writing-documents-trash-link');
  await expect(link).toHaveAttribute('aria-label', '回收站: 1');
  await link.click();
  await rail.getByRole('button', { name: '清空回收站' }).click();
  await expect(rail.locator('.writing-trash-confirm')).toBeVisible();
  await trash('Second');
  await expect(rail.locator('.writing-trash-row')).toHaveCount(2);
  await expect(rail.locator('.writing-trash-confirm')).toHaveCount(0);
});

test('trash deletes a single document permanently and can be emptied, without touching live documents', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, '保留');
  await createDoc(rail, '甲');
  await createDoc(rail, '乙');

  const rowLayout = () => rail.locator('.writing-documents-row').first().evaluate(row => {
    const bounds = row.getBoundingClientRect();
    return [bounds.height, ...[...row.children].map(node => node.getBoundingClientRect().left - bounds.left)];
  });
  const originalLayout = await rowLayout();
  for (const [index, name] of ['甲', '乙'].entries()) {
    await rail.locator('.writing-documents-row').filter({ hasText: name }).locator('.writing-documents-more').click();
    await rail.getByRole('menuitem', { name: '移到回收站' }).click();
    await expect(rail.locator('.writing-documents-trash-link')).toHaveAttribute('aria-label', `回收站: ${index + 1}`);
  }

  await rail.locator('.writing-documents-trash-link').click();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(2);
  expect(await rowLayout()).toEqual(originalLayout);
  await expect(rail.locator('.writing-documents-total')).toHaveText('2 个文档');

  const search = rail.getByRole('searchbox');
  await search.fill('乙');
  await expect(rail.locator('.writing-documents-title')).toHaveText(['乙']);
  await expect(rail.getByRole('button', { name: '清空回收站' })).toBeDisabled();
  await rail.getByRole('button', { name: '全选' }).click();
  await expect(rail.getByText('已选择 1 项')).toBeVisible();
  await rail.getByRole('button', { name: '永久删除' }).click();
  await expect(rail.locator('.writing-batch-confirm')).toContainText('历史版本和关联对话');
  await rail.locator('.writing-batch-confirm').getByRole('button', { name: '取消' }).click();
  await rail.getByRole('button', { name: '取消选择' }).click();
  await search.clear();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(2);

  // A single permanent delete asks first and only removes that row.
  const more = rail.locator('.writing-trash-row .writing-documents-more').first();
  await more.press('Enter');
  await expect(rail.getByRole('menuitem')).toHaveText(['恢复', '下载', '永久删除']);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(rail.locator('.writing-trash-confirm')).toContainText('此操作无法撤销');
  await expect(rail.locator('.writing-trash-confirm')).toContainText('历史版本和关联对话');
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await more.click();
  await rail.getByRole('menuitem', { name: '永久删除' }).click();
  await expect(rail.locator('.writing-trash-row').first().locator('.writing-trash-confirm')).toContainText('此操作无法撤销');
  await rail.locator('.writing-trash-row').first().locator('.writing-trash-confirm').getByRole('button', { name: '永久删除' }).click();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(1);

  // Cancelling the bulk confirmation changes nothing.
  await rail.getByRole('button', { name: '清空回收站' }).click();
  await expect(rail.locator('.writing-trash-confirm')).toContainText('历史版本和关联对话');
  await rail.locator('.writing-trash-confirm').first().getByRole('button', { name: '取消' }).click();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(1);

  await rail.getByRole('button', { name: '清空回收站' }).click();
  await rail.locator('.writing-trash-confirm').first().getByRole('button', { name: '永久删除' }).click();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(0);
  await expect(rail.locator('.writing-documents-empty')).toContainText('回收站是空的');
  await expect(rail.getByRole('button', { name: '清空回收站' })).toBeDisabled();

  // The live document survived both purges.
  await rail.getByRole('button', { name: '返回' }).click();
  await expect(rail.locator('.writing-documents-title')).toHaveText(['保留']);
  await expect(rail.locator('.writing-documents-footer')).toContainText('1 个文档');
});

test('writing rail labels meet AA contrast in every palette and both display modes', async ({ page }) => {
  // Allow the surface transition to settle for each palette and mode.
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await page.locator('#writing-documents').getByRole('button', { name: '新建文档' }).click();
  await page.locator('#writing-documents .writing-documents-more').first().click();
  await page.keyboard.press('Escape');

  const failures: string[] = [];
  // Measure the resting label colors.
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (const palette of paletteIds) {
    for (const theme of ['light', 'dark'] as const) {
      const ratios = await page.evaluate(async ({ palette, theme }) => {
        const root = document.documentElement;
        root.dataset.palette = palette;
        root.dataset.theme = theme;
        // Rows fade their background over 140ms, so wait past the transition before measuring.
        await new Promise(resolve => setTimeout(resolve, 320));
        const parse = (value: string) => {
          const numbers = value.match(/[\d.]+/g)?.map(Number) ?? [];
          // color-mix() serialises as color(srgb r g b / a) with 0–1 components, not 0–255 bytes.
          const scale = /^color\(/i.test(value) ? 255 : 1;
          return { r: (numbers[0] ?? 0) * scale, g: (numbers[1] ?? 0) * scale, b: (numbers[2] ?? 0) * scale, a: numbers[3] ?? 1 };
        };
        const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
          const channel = (value: number) => { const v = value / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
          return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
        };
        const contrast = (foreground: string, background: string) => {
          const a = luminance(parse(foreground)), b = luminance(parse(background));
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        };
        const surface = (element: Element | null) => {
          for (let node = element; node; node = node.parentElement) {
            const value = parse(getComputedStyle(node).backgroundColor);
            if (value.a > .95) return `${value.r}, ${value.g}, ${value.b}`;
          }
          return getComputedStyle(root).backgroundColor;
        };
        const meta = document.querySelector('.writing-documents-meta');
        const folder = document.querySelector('.writing-documents-folder');
        const total = document.querySelector('.writing-documents-total');
        const search = document.querySelector('.writing-documents-search > [role=searchbox]')!;
        const measure = (element: Element | null) => element
          ? Number(contrast(getComputedStyle(element).color, surface(element.parentElement)).toFixed(2)) : 0;
        const placeholder = contrast(getComputedStyle(search, '::placeholder').color, surface(search.parentElement));
        return { meta: measure(meta), folder: measure(folder), total: measure(total), placeholder };
      }, { palette, theme });
      for (const [label, ratio] of Object.entries(ratios)) if (ratio && ratio < 4.5) failures.push(`${palette}/${theme} ${label} ${ratio}:1`);
    }
  }
  await page.evaluate(() => { delete document.documentElement.dataset.theme; document.documentElement.dataset.palette = 'basic'; });
  expect(failures).toEqual([]);
});

test('batch trash reports a partial storage failure without replaying the failed deletion', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, '甲');
  await createDoc(rail, '乙');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await failNextDocumentWrite(page);
  await rail.getByRole('button', { name: '全选' }).click();
  await rail.getByRole('button', { name: '移到回收站' }).click();
  await rail.getByRole('button', { name: '确认', exact: true }).click();
  await expect(rail.getByText('完成 1 项，失败 1 项。')).toBeVisible();
  await expect(rail.locator('.writing-documents-open')).toHaveCount(1);
  await expect(rail.locator('.writing-documents-trash-link')).toHaveAttribute('aria-label', '回收站: 1');
  await rail.locator('.writing-documents-open').click();
  await page.locator('.writing-home').click();
  await expect(page).toHaveURL(origin + '/today');
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  await expect(rail.locator('.writing-documents-open')).toHaveCount(1);
  await expect(rail.locator('.writing-documents-trash-link')).toHaveAttribute('aria-label', '回收站: 1');
});

test('a failed restore stays in the trash until explicitly requested again', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, '保留');
  await createDoc(rail, '待还原');
  await rail.locator('.writing-documents-more').first().click();
  await rail.getByRole('menuitem', { name: '移到回收站' }).click();
  await rail.locator('.writing-documents-trash-link').click();
  const restore = async () => {
    await rail.locator('.writing-trash-row .writing-documents-more').click();
    await rail.getByRole('menuitem', { name: '恢复' }).click();
  };
  await failNextDocumentWrite(page);
  await restore();
  await expect(page.locator('.writing-main > [role=alert]')).toBeVisible();
  await rail.getByRole('button', { name: '返回', exact: true }).click();
  await page.locator('.writing-history-trigger').click();
  await expect(page.locator('#writing-history-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(rail.locator('.writing-documents-title')).toHaveText(['保留']);
  await rail.locator('.writing-documents-trash-link').click();
  await restore();
  await expect(rail.locator('.writing-trash-row')).toHaveCount(0);
});

test('a pending trash write locks only its own title and row actions', async ({ page }) => {
  await page.goto(origin + '/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, '保留');
  await createDoc(rail, '待删除');
  await page.evaluate(() => {
    let held = true;
    window.addEventListener('finish-trash', () => { held = false; }, { once: true });
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (this.name === 'writingDocuments' && value.deleted) {
        IDBObjectStore.prototype.put = put;
        // Keep this transaction open until the controls have been checked.
        const hold = () => { if (held) this.get(0).onsuccess = hold; };
        hold();
      }
      return put.call(this, value, ...args);
    };
  });
  const actions = (title: string) => rail.locator('.writing-documents-row').filter({ hasText: title }).locator('.writing-documents-more');
  await actions('待删除').click();
  await rail.getByRole('menuitem', { name: '移到回收站' }).click();
  const title = page.locator('.writing-filename');
  try {
    await expect(title).toBeDisabled();
    await expect(actions('待删除')).toBeDisabled();
    await expect(actions('保留')).toBeEnabled();
  } finally { await page.evaluate(() => window.dispatchEvent(new Event('finish-trash'))); }
  await expect(title).toHaveValue('保留');
  await expect(title).toBeEnabled();
  await expect(rail.locator('.writing-documents-trash-link')).toHaveAttribute('aria-label', '回收站: 1');
});

test('a conflicting rename does not block saving or switching another document', async ({ page }) => {
  await page.goto('/writing');
  await openWritingPanels(page, 'documents');
  const rail = page.locator('#writing-documents');
  await createDoc(rail, 'First');
  await createDoc(rail, 'Second');
  // Simulate a competing commit before the live query receives its new revision.
  await page.evaluate(async () => {
    const { db } = await import('/src/data/db.ts' as string) as typeof import('../../src/data/db');
    const row = await db.table('writingDocuments').filter(item => item.title === 'First').first();
    await new Promise<void>((resolve, reject) => {
      const tx = db.backendDB().transaction('writingDocuments', 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      tx.objectStore('writingDocuments').put({ ...row, revision: crypto.randomUUID(), title: 'Peer' });
    });
  });
  await rail.locator('.writing-documents-row').filter({ hasText: 'First' }).locator('.writing-documents-more').click();
  await rail.getByRole('menuitem', { name: '重命名' }).click();
  const rename = rail.getByRole('textbox', { name: '重命名' });
  await rename.fill('Local');
  await rename.press('Enter');
  await replaceWritingText(page, 'Keep the second body');
  await expect(page.locator('.writing-footer [data-saved]')).toBeVisible();
  await openWritingPanels(page, 'assistant');
  const composer = page.locator('#writing-assistant .writing-chat-compose');
  await composer.locator('textarea').fill('Explain the selected wording.');
  await expect(composer.locator('button[type="submit"]')).toBeEnabled();
  await openWritingPanels(page, 'documents');
  await rail.locator('.writing-documents-open').filter({ hasNotText: 'Second' }).click();
  await expect(page.locator('.writing-filename')).toHaveValue('Local');
  await expect(page.locator('.writing-main > [role=alert]')).toContainText('另一标签页已修改文档');
  await rail.locator('.writing-documents-open').filter({ hasText: 'Second' }).click();
  await expect(page.locator('#root .docx-pages')).toContainText('Keep the second body');
});

async function controlsOutside(panel: import('@playwright/test').Locator, selector: string) {
  return panel.evaluate((root, selector) => {
    const bounds = root.getBoundingClientRect();
    return [...root.querySelectorAll<HTMLElement>(selector)].flatMap(control => {
      const box = control.getBoundingClientRect();
      if (!box.width || !box.height) return [];
      const outside = box.left < bounds.left - 1 || box.right > bounds.right + 1;
      const textOverflows = control.matches('button, summary, h2, h3') && control.scrollWidth > control.clientWidth + 1;
      return outside || textOverflows ? [{
        control: control.getAttribute('aria-label') || control.textContent || control.className,
        outside, textOverflows,
      }] : [];
    });
  }, selector);
}

for (const locale of Object.keys(languagePacks) as Locale[]) {
  test(`${locale} Writing controls fit at the minimum sidebar widths`, async ({ browser }) => {
    const page = await browser.newPage({ locale, viewport: { width: 656, height: 760 } });
    const t = languagePacks[locale].writing;
    const controls = 'button, summary, h2, h3, input:not([type=file]), textarea, .writing-documents-search';
    try {
      await page.goto(origin + '/writing');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      const file = page.locator('.writing-file-trigger');
      await expect(file).toHaveAccessibleName(t.file);
      await expect(file).toHaveText('');
      const toggle = page.getByRole('button', { name: t.documents, exact: true });
      await toggle.click();
      const rail = page.locator('#writing-documents');
      await rail.getByRole('button', { name: t.newDocument }).click();
      const draft = page.locator('#root .docx-pages');
      await replaceWritingText(page, 'Test test testing');
      await draft.press('ControlOrMeta+f');
      const find = page.locator('.writing-find-bar');
      await find.getByLabel(t.findText).fill('test');
      await find.getByRole('button', { name: t.matchCase }).click();
      await find.getByRole('button', { name: t.wholeWord }).click();
      await expect(find.getByRole('status')).toHaveText('1/1');
      expect.soft(await find.evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'find bar fits').toBe(true);
      await find.getByLabel(t.findText).press('Escape');
      await expect(find).toBeHidden();
      const left = page.locator('.writing-resizer[data-side=left]');
      await left.press('Home');
      await expect(left).toHaveAttribute('aria-valuenow', '180');
      await expect(rail.locator('.writing-documents-trash-link')).toHaveAccessibleName(`${t.trash}: 0`);
      expect((await rail.locator('.writing-documents-footer').boundingBox())!.height).toBeLessThanOrEqual(46);
      expect.soft(await controlsOutside(rail, controls), 'document list').toEqual([]);
      for (const button of [file, page.locator('.writing-history-trigger')]) {
        await button.click();
        const dropdown = page.locator('.writing-dropdown');
        await expect(dropdown).toBeVisible();
        if (button === file) {
          const icons = await dropdown.locator('.writing-file-row > svg:first-child').evaluateAll(items =>
            items.map(icon => icon.getBoundingClientRect().left));
          expect(Math.max(...icons) - Math.min(...icons)).toBeLessThan(1);
        }
        expect.soft(await controlsOutside(page.locator('.writing-main'), '.writing-dropdown'), 'dropdown bounds').toEqual([]);
        await page.keyboard.press('Escape');
        await expect(dropdown).toBeHidden();
        await expect(button).toBeFocused();
      }
      await rail.locator('.writing-documents-more').click();
      expect.soft(await controlsOutside(rail, '[role=menu], [role=menuitem]'), 'document menu').toEqual([]);
      await rail.getByRole('menuitem', { name: t.moveTo, exact: true }).click();
      const rowMove = rail.locator('.writing-documents-move');
      await expect(rowMove).toBeVisible();
      expect.soft(await controlsOutside(rowMove, controls), 'document move form').toEqual([]);
      await rowMove.locator('input').press('Escape');

      const sorter = rail.locator('.writing-documents-toolrow .setting-trigger');
      await sorter.click();
      await rail.getByRole('option', { name: t.sortName, exact: true }).click();
      await expect(sorter).toHaveAttribute('data-value', 'name');
      await rail.getByRole('button', { name: t.selectAll, exact: true }).click();
      const batch = rail.locator('.writing-batch');
      await expect(batch).toBeVisible();
      const selection = rail.locator('.writing-documents-selection');
      await expect(selection.getByRole('button')).toHaveText([t.selectAll, t.clearSelection]);
      expect.soft(await controlsOutside(rail, '.writing-documents-selection button'), 'selection controls').toEqual([]);
      expect.soft(await controlsOutside(batch, controls), 'batch actions').toEqual([]);
      await batch.getByRole('button', { name: t.batchMove, exact: true }).click();
      const move = batch.locator('.writing-batch-move');
      await expect(move).toBeVisible();
      expect.soft(await controlsOutside(move, controls), 'batch move form').toEqual([]);
      await move.locator('input').press('Escape');
      await rail.locator('.writing-documents-trash-link').click();
      await expect(rail.locator('.writing-documents-subhead')).toBeVisible();
      expect.soft(await controlsOutside(rail, controls), 'trash view').toEqual([]);
      await sorter.click();
      await expect(rail.getByRole('listbox')).toBeVisible();
      expect.soft(await controlsOutside(rail, '[role=listbox], [role=option]'), 'trash sorting menu').toEqual([]);
      await page.keyboard.press('Escape');

      await toggle.click();
      await page.getByRole('button', { name: t.assistant, exact: true }).click();
      const assistant = page.locator('#writing-assistant');
      await expect(assistant.getByRole('button', { name: t.close, exact: true })).toBeFocused();
      const right = page.locator('.writing-resizer[data-side=right]');
      await right.press('Home');
      await expect(right).toHaveAttribute('aria-valuenow', '240');
      expect.soft(await controlsOutside(assistant, controls), 'assistant composer').toEqual([]);
      await assistant.getByRole('button', { name: t.assistantMenu, exact: true }).click();
      expect.soft(await controlsOutside(assistant, '[role=menu] button'), 'assistant menu').toEqual([]);
      await assistant.getByRole('menuitem', { name: t.models, exact: true }).click();
      const form = assistant.locator('.writing-model-form');
      const provider = form.locator('.setting-trigger').filter({ has: page.locator('.setting-field-label').filter({ hasText: t.provider }) });
      await expect(provider).toBeVisible();
      expect(await provider.locator('.setting-field-label').evaluate(
        node => node.scrollWidth <= node.clientWidth + 1,
      )).toBe(true);
      expect.soft(await controlsOutside(assistant, controls), 'model settings').toEqual([]);
      await provider.click();
      const menu = assistant.getByRole('listbox', { name: t.provider });
      const scrollport = assistant.locator('.writing-chat-settings').filter({ has: page.getByRole('listbox', { name: t.provider }) });
      await expect(menu).toBeVisible();
      expect.soft(await controlsOutside(scrollport, '[role=listbox], [role=option]'), 'provider menu').toEqual([]);
      const popup = (await menu.boundingBox())!;
      const visible = (await scrollport.boundingBox())!;
      expect(popup.y).toBeGreaterThanOrEqual(visible.y);
      expect(popup.y + popup.height).toBeLessThanOrEqual(visible.y + visible.height);
      await menu.getByRole('option').last().click();
      await expect(provider).toHaveAttribute('data-value', 'custom');

      await assistant.getByRole('button', { name: t.back, exact: true }).click();
      await assistant.getByRole('button', { name: t.assistantMenu, exact: true }).click();
      await assistant.getByRole('menuitem', { name: t.extensions, exact: true }).click();
      await expect(assistant.locator('.writing-extensions input[type=checkbox]')).toHaveCount(0);
      await assistant.locator('.writing-pack-name').last().click();
      await expect(assistant.locator('.writing-pack-member')).toHaveCount(13);
      expect.soft(await controlsOutside(assistant, '.writing-extension-actions > *, .writing-pack-row > *'), 'extension manager').toEqual([]);
      await assistant.getByRole('button', { name: t.back, exact: true }).click();
      const prompt = assistant.getByRole('textbox', { name: t.instruction });
      await expect(prompt).toHaveAttribute('placeholder', t.message);
      const picker = assistant.getByRole('button', { name: t.chooseSkills });
      await picker.click();
      await expect(assistant.locator('.writing-skill-menu button')).toHaveCount(21);
      await picker.press('Escape');
      await prompt.fill('@');
      const packs = assistant.locator('.writing-skill-menu');
      await expect(packs.getByRole('option')).toHaveCount(2);
      await expect(packs).toContainText(languagePacks.en.writing.builtInSkills.title);
      expect.soft(await controlsOutside(assistant, '.writing-skill-menu, .writing-skill-menu button'), 'skill packs').toEqual([]);
      await prompt.press('Escape');
      await prompt.fill('/');
      await expect(packs.getByRole('option')).toHaveCount(19);
      await prompt.press('Escape');
      await assistant.getByRole('button', { name: t.assistantMenu, exact: true }).click();
      await assistant.getByRole('menuitem', { name: t.extensions, exact: true }).click();
      await assistant.getByRole('button', { name: t.add, exact: true }).click();
      const type = assistant.locator('.writing-extension-editor .setting-trigger');
      await expect(type).toBeVisible();
      expect.soft(await controlsOutside(assistant, controls), 'extension editor and import').toEqual([]);
      await type.click();
      const kinds = assistant.getByRole('listbox', { name: t.extensionType });
      await expect(kinds).toBeVisible();
      expect.soft(await controlsOutside(assistant, '[role=listbox], [role=option]'), 'extension types').toEqual([]);
      await kinds.getByRole('option', { name: t.rule, exact: true }).click();
      await expect(type).toHaveAttribute('data-value', 'rule');
    } finally {
      await page.close();
    }
  });
}

for (const deliberate of [false, true]) test(`opening the assistant distinguishes editor refocus from a new click (click: ${deliberate})`, async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  const editor = page.locator('#root .docx-pages');
  await expect(editor.locator('.docx-page').first()).toBeVisible();
  const loading = Promise.withResolvers<void>(), release = Promise.withResolvers<void>();
  await page.route('**/assets/Assistant-*.js', async route => {
    loading.resolve();
    await release.promise;
    await route.continue();
  });
  const width = await editor.evaluate(element => element.clientWidth);
  try {
    await page.locator('#root .writing-agent-trigger').click();
    await loading.promise;
    await expect(page.locator('#root .writing-agent-trigger')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('#root .writing-agent-trigger svg')).toBeVisible();
    await expect(page.locator('#writing-assistant')).toBeHidden();
    expect(await editor.evaluate(element => element.clientWidth)).toBe(width);
    if (deliberate) await editor.locator('.docx-page').first().click({ position: { x: 90, y: 90 } });
    else await editor.focus();
    await expect(editor).toBeFocused();
  } finally { release.resolve(); }
  const close = page.locator('#writing-assistant .writing-dismiss');
  await expect(close).toBeVisible();
  await expect(deliberate ? editor : close).toBeFocused();
});

test('Writing shows focus on the editable surface and the active document action', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 820 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await openWritingPanels(page, 'documents', 'assistant');
  await page.keyboard.press('Tab');
  for (const selector of ['.writing-document-name', '.writing-documents-search', '.writing-chat-compose']) {
    const surface = page.locator(selector);
    const field = surface.locator(':scope > :is(input, textarea)');
    await field.focus();
    await expect(surface).toHaveCSS('outline-style', 'solid');
    await expect(field).toHaveCSS('outline-style', 'none');
  }
  const editor = page.locator('#root .docx-pages');
  await editor.focus();
  await expect(editor).toHaveCSS('outline-style', 'solid');
  const row = page.locator('.writing-documents-row[data-current]');
  const checkbox = row.getByRole('checkbox');
  const title = row.locator('.writing-documents-open');
  const more = row.locator('.writing-documents-more');
  await checkbox.focus();
  await expect(row.locator('.writing-row-select')).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(more).toBeFocused();
  await expect(more).toHaveCSS('outline-style', 'solid');
  await expect(title).toHaveCSS('outline-style', 'none');
  await page.emulateMedia({ forcedColors: 'active' });
  await checkbox.focus();
  await expect(row.locator('.writing-row-select')).toHaveCSS('outline-style', 'solid');
  await expect(checkbox).toHaveCSS('outline-style', 'none');
});

test('keyboard cancellation and Back return focus to the Writing controls that opened the view', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 820 });
  await page.goto(origin + '/writing');
  await page.locator('.writing-empty-create').click();
  await openWritingPanels(page, 'documents', 'assistant');
  const more = page.locator('.writing-documents-more').first();
  await more.press('Enter');
  await page.getByRole('menuitem', { name: '重命名', exact: true }).press('Enter');
  const rename = page.getByRole('textbox', { name: '重命名', exact: true });
  await expect(rename).toBeFocused();
  await expectImeKey(rename, 'Escape');
  await rename.press('Escape');
  await expect(more).toBeFocused();
  await page.locator('.writing-documents-row').getByRole('checkbox').press('Space');
  const batch = page.locator('.writing-batch');
  const move = batch.getByRole('button', { name: '批量移动', exact: true });
  await move.press('Enter');
  const folder = batch.getByRole('combobox', { name: '移动到文件夹', exact: true });
  await expect(folder).toBeFocused();
  await expectImeKey(folder, 'Escape');
  await folder.press('Escape');
  await expect(move).toBeFocused();
  const trash = batch.getByRole('button', { name: '移到回收站', exact: true });
  await trash.press('Enter');
  const cancel = batch.getByRole('button', { name: '取消', exact: true });
  await expect(cancel).toBeFocused();
  await cancel.press('Escape');
  await expect(trash).toBeFocused();
  const file = page.locator('.writing-file-trigger');
  await file.press('Enter');
  const saveAs = page.locator('.writing-file-menu').getByRole('button', { name: /^另存为/ });
  await saveAs.press('Enter');
  const fileBack = page.locator('.writing-file-back');
  await expect(fileBack).toBeFocused();
  await fileBack.press('Enter');
  await expect(saveAs).toBeFocused();
  await saveAs.press('Escape');
  await expect(file).toBeFocused();
  const assistant = page.locator('#writing-assistant');
  const menu = assistant.getByRole('button', { name: '助手设置', exact: true });
  await menu.press('Enter');
  await assistant.getByRole('menuitem', { name: '模型设置', exact: true }).press('Enter');
  const settingsBack = assistant.getByRole('button', { name: '返回', exact: true });
  await expect(settingsBack).toBeFocused();
  await settingsBack.press('Enter');
  await expect(menu).toBeFocused();
  const addModel = assistant.getByRole('button', { name: '添加模型', exact: true });
  await addModel.focus();
  await expect(addModel).toHaveCSS('outline-style', 'solid');
  await addModel.press('Enter');
  await expect(settingsBack).toBeFocused();
  await settingsBack.press('Enter');
  await expect(addModel).toBeFocused();
});

test('touch editing keeps focus without a keyboard ring in the title and composer', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'zh-CN', isMobile: true, hasTouch: true, viewport: { width: 390, height: 820 } });
  try {
    await page.goto(origin + '/writing');
    await page.locator('.writing-empty-create').tap();
    await page.emulateMedia({ forcedColors: 'active' });
    const title = page.locator('.writing-filename');
    await title.tap();
    await expect(title).toBeFocused();
    await expect(title).toHaveCSS('outline-style', 'none');
    await expect(title.locator('..')).toHaveCSS('outline-style', 'none');
    await page.locator('.writing-agent-trigger').tap();
    const prompt = page.locator('.writing-chat-compose textarea');
    await prompt.tap();
    await expect(prompt).toBeFocused();
    await expect(prompt).toHaveCSS('outline-style', 'none');
    await expect(prompt.locator('..')).toHaveCSS('outline-style', 'none');
  } finally { await page.close(); }
});

test('Writing pickers indicate keyboard focus without underlining text', async ({ page }) => {
  await page.setViewportSize({ width: 656, height: 760 });
  await page.goto(origin + '/writing');
  await page.getByRole('button', { name: '文档', exact: true }).click();
  const sort = page.locator('.writing-documents-toolrow .setting-trigger');
  await expect(sort).toBeVisible();
  await sort.press('Enter');
  const choice = page.getByRole('option', { name: '最近修改', exact: true });
  await expect(choice).toBeFocused();
  await expect(choice).toHaveAttribute('aria-selected', 'true');
  await expect(choice).toHaveCSS('box-shadow', 'none');
  await expect(choice).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(sort).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(choice.locator('bdi')).toHaveCSS('text-decoration-line', 'none');
  await expect(choice.locator('bdi')).toHaveCSS('font-weight', '400');
  const otherChoice = page.getByRole('option').filter({ hasNotText: '最近修改' }).first();
  await otherChoice.hover();
  await expect(otherChoice).not.toBeFocused();
  await expect(otherChoice.locator('bdi')).toHaveCSS('font-weight', '400');
  await expect(otherChoice).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(choice).toHaveCSS('outline-style', 'solid');
  await expect(choice).toHaveCSS('border-radius', '0px');
  await page.keyboard.press('Escape');
  await expect(sort).toBeFocused();
});
