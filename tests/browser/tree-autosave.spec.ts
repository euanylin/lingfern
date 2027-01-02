import { expect, test, type Page } from '@playwright/test';

test('recovers a legacy manual move without replacing unsubmitted input', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { saveTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const { drawTree, moveConstituent } = await import('/src/shared/tree.ts' as string);
    const profile = await profiles.toCollection().first();
    const source = '[CP C [TP [NP John] [VP [T did] leave]]]';
    const diagram = drawTree(source);
    const id = (label: string) => diagram.nodes.find((node: { label: string }) => node.label === label).id;
    const step = { diagram, source, selected: id('did'), sourceState: 'phrase', form: 'constituency', generated: false };
    const moved = moveConstituent(diagram, step.selected, id('C'));
    const marker = moved.nodes[diagram.nodes.length].id;
    const legacy = JSON.parse(JSON.stringify(moved).replaceAll('"' + marker + '"', '"n999"'));
    await saveTreeDraft(profile.id, { ...step, diagram: legacy, sourceState: 'edited-phrase', past: [step] });
  });
  await page.reload();
  const head = page.getByRole('treeitem', { name: 'did₁', exact: true });
  await expect(head).toBeVisible();
  const pending = 'Keep this text for the next draw.';
  await source.fill(pending);
  await expect.poll(() => page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { readTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const saved = await readTreeDraft((await profiles.toCollection().first()).id);
    return [saved.source, !!saved.diagram.analysis];
  })).toEqual([pending, false]);
  await page.reload();
  await expect(source).toHaveValue(pending);
  await head.click();
  await page.getByRole('button', { name: '取消移位', exact: true }).click();
  await expect(page.getByRole('treeitem', { name: 'C', exact: true })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'did', exact: true })).toBeVisible();
  await expect(source).toHaveValue(pending);
  await page.getByRole('button', { name: '撤销', exact: true }).click();
  await expect(head).toBeVisible();
  await page.getByRole('button', { name: '重做', exact: true }).click();
  await expect.poll(() => page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { readTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const { treeText } = await import('/src/shared/tree.ts' as string);
    const saved = await readTreeDraft((await profiles.toCollection().first()).id);
    return [treeText(saved.diagram), saved.source];
  })).toEqual(['[CP C [TP [NP John] [VP [T did] leave]]]', pending]);
});

test('reopens a legacy phonetic title only for its exact work and snapshot', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  const pending = 'This sentence is still a draft.';
  const saved = await page.evaluate(async pending => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { saveTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const { recordTree } = await import('/src/data/lookupHistory.ts' as string);
    const { drawTree, treeSource } = await import('/src/shared/tree.ts' as string);
    const profile = await profiles.toCollection().first();
    const diagram = drawTree('[Saved [N phonetics]]');
    const workId = crypto.randomUUID();
    const snapshotId = await recordTree(profile.id, 'ph', diagram);
    const active = { diagram: drawTree('[Active A B]'), source: '[Active A B]', workId: crypto.randomUUID(), generated: false, form: 'constituency' };
    await saveTreeDraft(profile.id, active, [{ ...active, diagram, workId, title: 'pʰ', snapshotId, source: pending, sourceState: 'input' }]);
    return { workId, snapshotId, diagram, original: treeSource(diagram) };
  }, pending);
  await page.goto('/library/trees?q=ph');
  await expect(page.locator('#tree-label')).toHaveValue('Saved');
  await expect(source).toHaveValue(pending);
  await expect(page).toHaveURL(/\/library\/trees\?q=ph$/);
  await source.fill(pending + ' Continued.');
  const read = () => page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { readTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const { readLookupHistory } = await import('/src/data/lookupHistory.ts' as string);
    const profile = await profiles.toCollection().first();
    const draft = await readTreeDraft(profile.id);
    const history = await readLookupHistory(profile.id);
    return { draft, history };
  });
  const draft = { workId: saved.workId, snapshotId: saved.snapshotId, title: 'pʰ', source: pending + ' Continued.' };
  const history = [{ id: saved.snapshotId, term: 'ph', diagram: saved.diagram }];
  await expect.poll(read).toMatchObject({ draft, history });
  expect((await read()).draft.diagram).toEqual(saved.diagram);
  await page.reload();
  await expect(source).toHaveValue(draft.source);
  await page.locator('#tree-label').fill('Local edit');
  await expect.poll(read).toMatchObject({
    draft: { ...draft, diagram: { analysis: { original: saved.original } } },
    history,
  });
  await page.reload();
  await expect(page.locator('#tree-label')).toHaveValue('Saved');
  await expect(source).toHaveValue(saved.original);
  expect((await read()).draft.diagram.nodes[0].label).toBe('Local edit');
});

test('tree history falls back to the root for a missing selected node on undo and redo', async ({ page }) => {
  await page.goto('/library/trees');
  await expect(page.locator('#tree-source')).toBeEnabled();
  await page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { saveTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const { drawTree } = await import('/src/shared/tree.ts' as string);
    const profile = await profiles.toCollection().first();
    const step = (source: string) => ({
      diagram: drawTree(source), form: 'constituency', source, generated: false, sourceState: 'input', selected: 'missing',
    });
    await saveTreeDraft(profile.id, {
      ...step('(Now (One) (Two))'), past: [step('(Before (A) (B))')], future: [step('(After (C) (D))')],
    });
  });
  await page.reload();
  const label = page.locator('#tree-label');
  await expect(label).toHaveValue('Now');
  for (const [action, root] of [['撤销', 'Before'], ['重做', 'Now'], ['重做', 'After']]) {
    await page.getByRole('button', { name: action, exact: true }).click();
    await expect(label).toHaveValue(root);
    await expect(page.getByRole('treeitem', { name: root, exact: true })).toHaveAttribute('aria-selected', 'true');
  }
});

for (const action of ['select', 'edit']) test(`a stale tree tab cannot overwrite newer work on ${action}`, async ({ page, context }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await expect(source).toBeEnabled();
  await source.fill('(Original (One) (Two))');
  await source.press('Enter');
  const storedRoot = () => page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { readTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    const profile = await profiles.toCollection().first();
    const diagram = (await readTreeDraft(profile.id))?.diagram;
    return diagram?.nodes.find((node: { id: string }) => node.id === diagram.root)?.label;
  });
  await expect.poll(storedRoot).toBe('Original');
  const other = await context.newPage();
  await other.goto('/library/trees');
  await expect(other.locator('#tree-label')).toHaveValue('Original');
  await other.locator('#tree-label').fill('Latest');
  await expect.poll(storedRoot).toBe('Latest');
  const alert = page.locator('.tree-page [role=alert]');
  if (action === 'select') {
    await page.getByRole('treeitem', { name: 'One', exact: true }).click();
    await expect(page.locator('#tree-label')).toHaveValue('One');
    await expect(alert).toHaveCount(0);
  } else {
    await source.fill('Keep this unfinished sentence.');
    await expect(alert).toContainText('其他窗口已有修改');
    page.once('dialog', dialog => dialog.dismiss());
    await page.getByRole('link', { name: '今日', exact: true }).first().click();
    await expect(source).toHaveValue('Keep this unfinished sentence.');
    const reopen = alert.getByRole('button', { name: '刷新页面' });
    page.once('dialog', dialog => dialog.dismiss());
    await reopen.click();
    await expect(source).toHaveValue('Keep this unfinished sentence.');
    page.once('dialog', dialog => dialog.accept());
    await reopen.click();
    await expect(page.locator('#tree-label')).toHaveValue('Latest');
  }
  expect(await storedRoot()).toBe('Latest');
  if (action === 'edit') {
    await page.locator('#tree-label').fill('Resumed');
    await expect.poll(storedRoot).toBe('Resumed');
  }
});

async function enterUnsavedTree(page: Page) {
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
  return { source, draft };
}

test('a fragment in browser history cannot bypass the unsaved tree warning', async ({ page }) => {
  await page.goto('/library');
  await expect(page.locator('a[href="/library/trees"]')).toBeVisible();
  await page.evaluate(() => { location.hash = 'main'; });
  const { source, draft } = await enterUnsavedTree(page);
  const warnings: string[] = [];
  page.on('dialog', async dialog => {
    warnings.push(dialog.type());
    if (warnings.length === 1) await dialog.dismiss();
    else await dialog.accept();
  });
  await page.goBack();
  await expect(page).toHaveURL(/\/library\/trees$/);
  await expect(source).toHaveValue(draft);
  expect(warnings).toEqual(['confirm']);
  await page.goBack();
  await expect(page).toHaveURL(/\/library#main$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/library$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/library#main$/);
  await page.goForward();
  await expect(source).toBeEnabled();
  expect(warnings).toEqual(['confirm', 'confirm']);
});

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
  const { source, draft } = await enterUnsavedTree(page);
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

test('a normalized history title reopens the same saved draft with pending input', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  await source.fill('(Root (A) (B))');
  await source.press('Enter');
  await expect(page.getByRole('treeitem', { name: 'Root', exact: true })).toBeVisible();
  await page.locator('.tree-save-actions').getByRole('button', { name: '保存', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('Ｃafe\u0301  pʰ');
  await dialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const pending = 'Unsubmitted sentence';
  await source.fill(pending);
  const read = () => page.evaluate(async () => {
    const { profiles } = await import('/src/data/db.ts' as string);
    const { readTreeDraft } = await import('/src/data/treeDraft.ts' as string);
    return readTreeDraft((await profiles.toCollection().first()).id);
  });
  await expect.poll(read).toMatchObject({ title: 'Café pʰ', source: pending });
  const { workId, snapshotId } = await read();
  await page.goto('/library/history');
  await page.getByRole('link', { name: /Café pʰ/ }).click();
  await expect(source).toHaveValue(pending);
  await expect.poll(read).toMatchObject({ workId, snapshotId, source: pending });
});

test('saved tree names preserve extensions without overwriting the stem', async ({ page }) => {
  await page.goto('/library/trees');
  const source = page.locator('#tree-source');
  const save = page.locator('.tree-save-actions').getByRole('button', { name: '保存', exact: true });
  const dialog = page.getByRole('dialog');
  const snapshots = [['Lesson', 'First'], ['Lesson.pdf', 'Second']];
  for (const [name, label] of snapshots) {
    await source.fill('(' + label + ' (A) (B))');
    await source.press('Enter');
    await expect(page.getByRole('treeitem', { name: label, exact: true })).toBeVisible();
    await save.click();
    await dialog.getByRole('textbox').fill(name);
    await dialog.getByRole('button', { name: '保存', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  for (const [name, label] of snapshots) {
    await page.goto('/library/trees?q=' + name);
    await expect(page.getByRole('treeitem', { name: label, exact: true })).toBeVisible();
  }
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
  // Automatic edits leave the named snapshot intact.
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
