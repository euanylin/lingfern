import { expect, test } from '@playwright/test';

test('Writing settings keeps a picker open through RTL layout jitter but closes on real scrolling', async ({ page }) => {
  await page.goto('/writing');
  const observed = await page.evaluate(async () => {
    const { dismissOnScroll } = await import('/src/app/SettingsPicker.tsx' as string) as typeof import('../../src/app/SettingsPicker');
    const host = document.createElement('div');
    host.className = 'writing-chat-settings';
    host.dir = 'rtl';
    host.style.cssText = 'position:fixed; inset:0 auto auto 0; width:100px; height:100px; overflow:auto';
    const contents = document.createElement('div');
    contents.style.cssText = 'width:300px;height:300px';
    const popup = document.createElement('div');
    contents.appendChild(popup);
    host.appendChild(contents);
    document.body.appendChild(host);
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    let dismissed = 0, repositioned = 0;
    const stop = dismissOnScroll(popup, () => { dismissed++; }, { update: () => { repositioned++; } });
    try {
      await frame();
      host.scrollLeft = -2;
      host.dispatchEvent(new Event('scroll'));
      const minor = { scrollLeft: host.scrollLeft, dismissed, repositioned };
      host.scrollTop = 30;
      host.dispatchEvent(new Event('scroll'));
      const verticalDismissed = dismissed;
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaX: 1 }));
      return { minor, verticalDismissed, wheelDismissed: dismissed };
    } finally { stop(); host.remove(); }
  });
  expect(observed).toEqual({ minor: { scrollLeft: -2, dismissed: 0, repositioned: 2 },
    verticalDismissed: 1, wheelDismissed: 2 });
});
