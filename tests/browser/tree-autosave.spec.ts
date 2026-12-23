import { expect, test } from '@playwright/test';

test('an unsaved tree blocks update activation and retains its editable source', async ({ page }) => {
  await page.goto('/settings');
  await page.evaluate(() => {
    const waiting = Object.assign(new EventTarget(), {
      state: 'installed',
      postMessage() { sessionStorage.setItem('test:tree-activated', 'true'); },
    });
    navigator.serviceWorker.getRegistration = async () => ({ active: {}, waiting }) as unknown as ServiceWorkerRegistration;
  });
  await page.locator('.settings-update-row').click();
  await expect(page.locator('.settings-update-row')).toHaveAttribute('data-update-ready', 'true');
  await page.locator('nav:visible a[href="/library"]').first().click();
  await page.locator('a[href="/library/trees"]').click();
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (this.name === 'settings' && value.key?.endsWith(':treeDraft')) throw new DOMException('Synthetic quota', 'QuotaExceededError');
      return put.call(this, value, ...args);
    };
  });
  const draft = 'This draft must stay here.';
  await source.fill(draft);
  await expect(page.locator('.tree-page [role=alert]')).toContainText('自动保存失败');
  await page.locator('.update-notice .update-action').click();
  await page.locator('.update-confirm-dialog .primary').click();
  await expect(page.locator('.update-confirm-dialog [role=alert]')).toContainText('自动保存失败');
  expect(await page.evaluate(() => sessionStorage.getItem('test:tree-activated'))).toBeNull();
  await page.keyboard.press('Escape');
  await expect(source).toHaveValue(draft);
});

test('retries a local read failure before allowing edits to the example tree', async ({ page }) => {
  await page.goto('/library');
  const link = page.locator('a[href="/library/trees"]');
  await expect(link).toBeVisible();
  await page.evaluate(async () => {
    const { settings, profiles } = await import('/src/data/db.ts' as string);
    const { saveTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const { drawTree } = await import('/src/shared/tree.ts' as string);
    const profile = await profiles.toCollection().first();
    const source = '(Recovered (A) (B))';
    await saveTreeDraft(profile.id, { diagram: drawTree(source), source, generated: false, form: 'constituency' });
    const failOnce = (row?: { key: string }) => {
      if (row?.key.endsWith(':treeDraft')) {
        settings.hook('reading').unsubscribe(failOnce);
        throw new Error('Synthetic read failure');
      }
      return row;
    };
    settings.hook('reading', failOnce);
  });
  await link.click();
  const alert = page.locator('.tree-page [role=alert]');
  await expect(alert).toContainText('本地记录');
  await expect(page.locator('#tree-source')).toBeDisabled();
  await alert.getByRole('button', { name: '重试' }).click();
  await expect(page.locator('#tree-label')).toHaveValue('Recovered');
  await expect(page.locator('#tree-source')).toBeEnabled();
  await expect(alert).toHaveCount(0);
});

test('restores the active tree on refresh even when another work is unreadable', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  const badKey = await page.evaluate(async () => {
    const dbPath = '/src/data/db.ts', draftPath = '/src/data/treeDraft.ts', treePath = '/src/shared/tree.ts';
    const { profiles, settings } = await import(dbPath);
    const { saveTreeDraft } = await import(draftPath);
    const { drawTree } = await import(treePath);
    const profile = await profiles.toCollection().first();
    const source = '(StoredRoot (A) (B))';
    await saveTreeDraft(profile.id, { diagram: drawTree(source), source, generated: false, form: 'constituency' });
    const key = 'profile:' + profile.id + ':treeDraft:work:' + crypto.randomUUID();
    await settings.put({ key, value: '{broken' });
    return key;
  });
  await page.reload();
  await expect(page.locator('#tree-label')).toHaveValue('StoredRoot');
  await expect(page.locator('.tree-page [role=alert]')).toHaveCount(0);
  expect(await page.evaluate(async key => {
    const dbPath = '/src/data/db.ts';
    return (await (await import(dbPath)).settings.get(key)).value;
  }, badKey)).toBe('{broken');
});

for (const oldSource of ['', '(S (NP (N kittens)) (VP (V play)))']) test(`switches a legacy manual board with ${oldSource ? 'different input' : 'an empty source'}`, async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await page.evaluate(async source => {
    const dbPath = '/src/data/db.ts', draftPath = '/src/data/treeDraft.ts', treePath = '/src/shared/tree.ts';
    const { profiles } = await import(dbPath);
    const { saveTreeDraft } = await import(draftPath);
    const { drawTree } = await import(treePath);
    const profile = await profiles.toCollection().first();
    await saveTreeDraft(profile.id, { diagram: drawTree('[S [NP [N cats]] [VP [V play]]]'), form: 'dependency', source, generated: false });
  }, oldSource);
  await page.reload();
  const picker = page.locator('.tree-form .setting-trigger');
  await expect(page.getByRole('treeitem', { name: 'cats', exact: true })).toBeVisible();
  await expect(picker).toHaveAttribute('data-value', 'constituency');
  await picker.click();
  await page.getByRole('option', { name: '依存树', exact: true }).click();
  await expect(picker).toHaveAttribute('data-value', 'dependency');
  await expect(page.locator('.tree-board .tree-arrow')).toHaveCount(1);
  await expect(page.getByRole('treeitem', { name: 'cats', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(picker).toHaveAttribute('data-value', 'constituency');
  await expect(source).toHaveValue(oldSource);
  if (oldSource) {
    await source.press('Enter');
    await expect(page.getByRole('treeitem', { name: 'kittens', exact: true })).toBeVisible();
  }
});

test('opens an oversized named snapshot and keeps edits recoverable in the draft', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await page.evaluate(async () => {
    const dbPath = '/src/data/db.ts', historyPath = '/src/data/lookupHistory.ts';
    const { profiles } = await import(dbPath);
    const profile = await profiles.toCollection().first();
    const { recordTree } = await import(historyPath);
    const leaves = Array.from({ length: 1070 }, (_, index) => ({ id: 'n' + index, label: 'x'.repeat(190), children: [] }));
    await recordTree(profile.id, 'Wide tree', { root: 's', nodes: [{ id: 's', label: 'SavedWide', children: leaves.map(node => node.id) }, ...leaves] });
  });
  await page.goto('/library/trees?q=Wide%20tree');
  await expect(page.locator('#tree-label')).toHaveValue('SavedWide');
  await expect(source).toHaveValue('');
  await page.locator('#tree-label').fill('EditedWide');
  await expect.poll(() => page.evaluate(async () => {
    const dbPath = '/src/data/db.ts', draftPath = '/src/data/treeDraft.ts';
    const { profiles } = await import(dbPath);
    const { readTreeDraft } = await import(draftPath);
    const profile = await profiles.toCollection().first();
    const saved = await readTreeDraft(profile.id);
    return saved?.diagram.nodes[0]?.label;
  })).toBe('EditedWide');
  await page.goto('/library/trees');
  await expect(page.locator('#tree-label')).toHaveValue('EditedWide');
});

test('restores automatic drafts, keeps named saves separate and reopens cleared boards on the example', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  const defaultSource = await source.inputValue();
  const defaultNodes = await page.getByRole('treeitem').allTextContents();
  const save = page.locator('.tree-save-actions').getByRole('button', { name: '保存', exact: true });
  await expect(save).toHaveClass('button');
  await source.fill('(DraftRoot (A) (B))');
  await source.press('Enter');
  await page.getByRole('treeitem', { name: 'A', exact: true }).click();
  await page.locator('#tree-label').fill('Edited');
  await save.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('named tree');
  await dialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.locator('#tree-label').fill('AfterSave');
  await source.fill('unfinished sentence');
  await page.getByRole('link', { name: '今日', exact: true }).first().click();
  await page.goto('/library/trees');
  await expect(source).toHaveValue('unfinished sentence');
  await expect(page.getByRole('treeitem', { name: 'AfterSave', exact: true })).toBeVisible();
  await page.reload();
  await expect(source).toHaveValue('unfinished sentence');
  await expect(page.getByRole('treeitem', { name: 'AfterSave', exact: true })).toBeVisible();
  // Named history stays an explicit snapshot, rather than being overwritten by automatic edits.
  await page.goto('/library/trees?q=named%20tree');
  await expect(page.getByRole('treeitem', { name: 'Edited', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'AfterSave', exact: true })).toHaveCount(0);
  await page.goto('/library/trees');
  await expect(page.getByRole('treeitem', { name: 'AfterSave', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '清空', exact: true }).click();
  await expect(source).toHaveValue('');
  await expect(page.getByRole('treeitem')).toHaveCount(1);
  // Clearing stays undoable in the current visit.
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(page.getByRole('treeitem', { name: 'AfterSave', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect(source).toHaveValue('');
  await page.getByRole('link', { name: '今日', exact: true }).first().click();
  await page.goto('/library/trees');
  await expect(source).toHaveValue(defaultSource);
  await expect(page.getByRole('treeitem')).toHaveText(defaultNodes);
  await page.getByRole('button', { name: '清空', exact: true }).click();
  await page.reload();
  await expect(source).toHaveValue(defaultSource);
  await expect(page.getByRole('treeitem')).toHaveText(defaultNodes);
});
