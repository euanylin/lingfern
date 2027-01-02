import { expect, type Locator, type Page } from '@playwright/test';

export async function expectPickerAlignment(trigger: Locator, edge?: 'start' | 'end') {
  const bounds = await trigger.evaluate((trigger, edge) => {
    const root = trigger.closest('.setting')!, menu = root.querySelector<HTMLElement>('.setting-menu')!, anchor = trigger.getBoundingClientRect(), box = menu.getBoundingClientRect();
    const clip = menu.closest('.question-sheet-content,.task-detail-body,.writing-chat-settings')?.getBoundingClientRect();
    const onPage = !clip && !menu.closest('dialog');
    const header = onPage ? document.querySelector('#root > header')?.getBoundingClientRect() : undefined;
    const nav = onPage ? document.querySelector('#root > .mobile-nav')?.getBoundingClientRect() : undefined;
    const visual = window.visualViewport, left = Math.max(visual?.offsetLeft ?? 0, clip?.left ?? 0), top = Math.max(visual?.offsetTop ?? 0, clip?.top ?? header?.bottom ?? 0);
    const right = Math.min((visual?.offsetLeft ?? 0) + (visual?.width ?? innerWidth), clip?.right ?? Infinity), bottom = Math.min((visual?.offsetTop ?? 0) + (visual?.height ?? innerHeight), clip?.bottom ?? (nav?.height ? nav.top : Infinity));
    const rtl = getComputedStyle(trigger).direction === 'rtl';
    const start = edge ? edge === 'start' : root.classList.contains('setting-field');
    const aligned = start !== rtl ? anchor.left : anchor.right - box.width;
    const transform = getComputedStyle(trigger).transform;
    return { anchor: anchor.toJSON(), menu: box.toJSON(), left, right, top, bottom, untransformed: transform === 'none' || new DOMMatrixReadOnly(transform).isIdentity, expectedLeft: Math.max(left + 8, Math.min(aligned, right - box.width - 8)) };
  }, edge);
  expect(Math.abs(bounds.menu.left - bounds.expectedLeft)).toBeLessThan(1);
  expect(bounds.untransformed).toBe(true);
  expect(bounds.menu.left).toBeGreaterThanOrEqual(bounds.left + 7.5);
  expect(bounds.menu.right).toBeLessThanOrEqual(bounds.right - 7.5);
  expect(bounds.menu.top).toBeGreaterThanOrEqual(bounds.top + 7.5);
  expect(bounds.menu.bottom).toBeLessThanOrEqual(bounds.bottom - 7.5);
  if (bounds.anchor.bottom + 4 + bounds.menu.height <= bounds.bottom - 8) expect(Math.abs(bounds.menu.top - bounds.anchor.bottom - 4)).toBeLessThan(1);
  else if (bounds.anchor.top - bounds.menu.height - 4 >= bounds.top + 8) expect(Math.abs(bounds.anchor.top - bounds.menu.bottom - 4)).toBeLessThan(1);
  return bounds;
}

export async function selectPicker(page: Page, label: string, value: string) {
  const literal = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const trigger = page.getByRole('button', { name: new RegExp(`^${literal}(?::|$)`, 'u') }).and(page.locator('.setting-trigger'));
  const index = await trigger.evaluate(element => [...document.querySelectorAll('.setting-trigger')].indexOf(element));
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-controls', /-options$/);
  const menuId = await trigger.getAttribute('aria-controls');
  const menu = page.locator(`[id="${menuId}"]`);
  await expect(menu).toHaveClass('setting-menu');
  await expect(menu).toHaveCSS('backdrop-filter', /blur\(24px\) saturate\(1\.4\)/);
  expect(await menu.evaluate(el => getComputedStyle(el).backgroundColor)).toMatch(/(?:, |\/ )0\.55\)$/);
  await page.locator(`[id="${menuId}"]`).locator(`[role="option"][data-value="${value}"]`).click();
  await expect(page.locator('.setting-trigger').nth(index)).toHaveAttribute('data-value', value);
}

export async function changeLanguage(settings: Page, target: Page, language: 'en' | 'zh-Hans') {
  await settings.locator('.settings-language .setting-trigger').click();
  await settings.locator(`.settings-language [role=option][data-value="${language}"]`).click();
  await expect(target.locator('html')).toHaveAttribute('lang', language);
}
