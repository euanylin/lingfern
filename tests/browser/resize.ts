import type { Page } from '@playwright/test';

export async function trackResizeErrors(page: Page) {
  const errors: string[] = [];
  await page.exposeFunction('reportResizeError', (message: string) => { errors.push(message); });
  await page.addInitScript(() => {
    window.addEventListener('error', event => {
      if (event.message?.includes('ResizeObserver loop')) void Reflect.get(window, 'reportResizeError')(event.message);
    });
  });
  return errors;
}
