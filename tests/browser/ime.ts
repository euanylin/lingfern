import { expect, type Locator } from '@playwright/test';

export async function expectImeKey(field: Locator, key: 'Enter' | 'Escape') {
  await field.focus();
  for (const properties of [{ isComposing: true }, { keyCode: 229 }]) {
    const unhandled = await field.evaluate((element, init) => element.dispatchEvent(new KeyboardEvent('keydown', {
      ...init, bubbles: true, cancelable: true,
    })), { key, ...properties });
    expect(unhandled).toBe(true);
    await expect(field).toBeFocused();
  }
}
