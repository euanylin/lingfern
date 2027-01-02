import { confirmTask } from '../browser/task-start';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { communityZip, sha256 } from '../fixtures/community-zip';
import type { Lesson } from '../../src/shared/content';
const reading = JSON.parse(readFileSync('tests/fixtures/content/a1-reading.json', 'utf8')) as Lesson;
const listening = JSON.parse(readFileSync('tests/fixtures/content/a1-listening.json', 'utf8')) as { sourceId: string; materials: { audio: { src: string; sha256: string } }[] };

const encoder = new TextEncoder();

function makeZip(corrupt: false | 'manifest' | 'media' | 'image' = false) {
  const audio = Object.fromEntries(listening.materials.map((material, index) => [`media/word-${index + 1}.mp3`, new Uint8Array(readFileSync(`public${material.audio.src}`))]));
  const image = new Uint8Array(readFileSync('public/icon-192.png'));
  if (corrupt === 'image') image[image.length - 20] ^= 1;
  if (corrupt === 'media') audio['media/word-1.mp3'] = encoder.encode('ID3not a recording');
  const badAudioHash = corrupt === 'media' ? sha256(audio['media/word-1.mp3']) : '';
  const illustration = { src: 'media/illustration.png', sha256: sha256(image), alt: { 'zh-Hans': '示例插图', 'zh-Hant': '示例插圖', en: 'Example illustration' }, sourceId: reading.sourceId };
  const lessons = [{ ...reading, materials: reading.materials.map((material, index) => index ? material : { ...material, illustration }) }, { ...listening, materials: listening.materials.map((material, index) => ({ ...material, audio: { ...material.audio, src: `media/word-${index + 1}.mp3`, sha256: index === 0 && corrupt === 'media' ? badAudioHash : material.audio.sha256 } })) }];
  const files: Record<string, Uint8Array> = {
    'lessons.json': encoder.encode(JSON.stringify(lessons)),
    'sources.json': encoder.encode(JSON.stringify([
      { id: reading.sourceId, title: 'Meeting messages', author: 'Example author', license: 'Private use', attribution: 'Example author' },
      { id: listening.sourceId, title: 'Word recordings', author: 'Dvortygirl', license: 'CC BY-SA 3.0', attribution: 'Dvortygirl / Wikimedia Commons' },
    ])),
    'dictionary.json': encoder.encode(JSON.stringify([{ term: 'ferncourseword', definition: 'A word used only in this private course.', example: 'This ferncourseword stays local.', sourceId: reading.sourceId }])),
    'media/illustration.png': image,
    ...audio,
  };
  return courseZip(files, reading.materials.length + listening.materials.length, corrupt === 'manifest');
}

function courseZip(files: Record<string, Uint8Array>, materialCount: number, corrupt = false) {
  return Buffer.from(communityZip(files, 'sample-course', 'A1', materialCount, corrupt));
}

for (const [count, total] of [[2, 2], [100, 100], [13, 10_001]]) test(`starts and reloads an imported course with ${count} long material IDs offline from Today`, async ({ page, context }) => {
  const extra = total - count;
  const first = reading.materials[0];
  const short = { en: 'A', 'zh-Hans': '甲', 'zh-Hant': '甲' };
  const materials = Array.from({ length: count }, (_, index) => ({
    ...first, title: 'Course reading ' + (index + 1), id: 'English-course-2026-12-student-workbook-unit-' + index, rootId: 'root-' + index,
    blocks: count === 2 ? [...first.blocks, { id: 'story', text: 'The children live here. '.repeat(20) + 'The visitors gathered beside the entrance.' }] : first.blocks,
    questions: index === 1 && extra ? Array.from({ length: extra + 1 }, (_, i) => ({
      ...first.questions[0], id: 'item-' + i, hints: undefined, explanations: [short, short, short],
    })) : [{ ...first.questions[0], id: 'question-' + index }],
  }));
  const buffer = courseZip({
    'lessons.json': encoder.encode(JSON.stringify([{ ...reading, materials }])),
    'sources.json': encoder.encode(JSON.stringify([{ id: reading.sourceId, title: 'Meeting messages', author: 'Example author', license: 'Private use', attribution: 'Example author' }])),
  }, count);
  await page.goto('/library');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByLabel('导入 ZIP').setInputFiles({ name: 'course.zip', mimeType: 'application/zip', buffer });
  await expect(page.locator('.community-import [role=status]')).toContainText('资源已安装');
  await context.setOffline(true);
  await page.goto('/today');
  const openCourse = page.locator('.task-catalogue-list .community-task button.primary');
  const types = page.locator('.task-detail-body > dl:not(.task-detail-credits) dd').first();
  await openCourse.click();
  await expect(types).toHaveText(count === 2 ? '选择 / 填空' : '选择');
  await confirmTask(page);
  await expect(page).toHaveURL(/\/learn\//);
  await expect(page.getByRole('heading', { name: materials[0].title, level: 1, exact: true })).toBeVisible();
  await page.reload();
  const questions = page.locator('#workspace-question-nav button');
  await expect(questions).toHaveCount(count === 2 ? 4 : 100);
  if (extra) {
    await expect(page.locator('.workspace-question')).toHaveCount(1);
    await page.locator('.question-sheet-content > .setting .setting-trigger').click();
    await expect(page.getByRole('option')).toHaveCount(100);
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(questions.last()).toHaveText('10000');
    await expect(page.locator('.workspace-question h2').first()).toBeFocused();
    expect(await page.locator('.workspace-question').count()).toBeLessThanOrEqual(100);
  }
  await questions.last().click();
  await expect(page.getByRole('heading', { name: materials.at(-1)!.title, level: 1, exact: true })).toBeVisible();
  if (count === 2) {
    const session = page.url();
    const gap = page.locator('.workspace-question[data-selected=true] .completion-answer').getByRole('textbox');
    await gap.fill('visitors');
    await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
    await page.goto('/today');
    await openCourse.click();
    await expect(types).toHaveText('选择 / 填空');
    await confirmTask(page);
    await expect(page).toHaveURL(session);
    await expect(gap).toHaveValue('visitors');
  }
  if (extra) {
    await expect(page.locator('.workspace-question h2')).toHaveText(/^10000\./);
    expect(await questions.last().evaluate(button => button.scrollWidth <= button.clientWidth)).toBe(true);
    await page.locator('.workspace-question label').first().click();
    await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
    await page.reload();
    await expect(questions.last()).toHaveText('10000');
    await expect(page.locator('.workspace-question input:checked')).toHaveCount(1);
  }
  expect(await page.pageErrors()).toEqual([]);
});

test('lets the user retry when a ZIP inspection result cannot be decoded', async ({ page }) => {
  await page.goto('/library');
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = new Proxy(send, {
      apply(target, worker: Worker, args) {
        if (!(args[0] instanceof File)) return Reflect.apply(target, worker, args);
        Worker.prototype.postMessage = send;
        queueMicrotask(() => worker.dispatchEvent(new MessageEvent('messageerror')));
      },
    });
  });
  const input = page.getByLabel('导入 ZIP');
  await input.setInputFiles({ name: 'course.zip', mimeType: 'application/zip', buffer: Buffer.from('test') });
  const status = page.locator('.community-import [role=status]');
  await expect(status).toContainText('资源包无效');
  await expect(input).toBeEnabled();
  await input.setInputFiles({ name: 'sample.zip', mimeType: 'application/zip', buffer: makeZip() });
  await expect(status).toContainText('资源已安装', { timeout: 60_000 });
});

test('deleting a profile during a staged installation cannot recreate its owned data', async ({ page, context }) => {
  await page.goto('/library'); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload();
  await page.evaluate(() => {
    const put = Cache.prototype.put;
    Cache.prototype.put = async function(request, response) {
      const state = window as unknown as { installationPaused?: boolean; resumeInstallation?: () => void };
      if (String(request).includes('/images/community-') && !state.installationPaused) {
        state.installationPaused = true;
        await new Promise<void>(resolve => { state.resumeInstallation = resolve; });
      }
      return put.call(this, request, response);
    };
  });
  const input = page.getByLabel('导入 ZIP');
  await input.setInputFiles({ name: 'paused-course.zip', mimeType: 'application/zip', buffer: makeZip() });
  await expect.poll(() => page.evaluate(() => !!(window as unknown as { installationPaused?: boolean }).installationPaused)).toBe(true);
  await expect(input).toBeDisabled();
  const other = await context.newPage(); await other.goto('/settings');
  await other.getByRole('button', { name: '删除档案', exact: true }).click();
  await other.getByRole('alertdialog').getByRole('button', { name: '删除档案', exact: true }).click();
  await expect(other.getByRole('alertdialog')).toHaveCount(0);
  await expect(other.locator('.profile-backup .setting-trigger')).not.toHaveAttribute('data-value', 'local-guest');
  await page.evaluate(() => (window as unknown as { resumeInstallation: () => void }).resumeInstallation());
  await expect(input).toBeEnabled();
  expect(await page.evaluate(() => new Promise(resolve => {
    const open = indexedDB.open('lingfern');
    open.onsuccess = () => {
      const database = open.result;
      const transaction = database.transaction(['profiles', 'communityPacks']);
      const profile = transaction.objectStore('profiles').get('local-guest');
      const packs = transaction.objectStore('communityPacks').index('profileId').count('local-guest');
      transaction.oncomplete = () => { resolve({ profile: profile.result ?? null, packs: packs.result }); database.close(); };
    };
  }))).toEqual({ profile: null, packs: 0 });
  expect(await page.pageErrors()).toEqual([]);
});

test('imports community lessons with offline image and audio, and rejects damaged updates', async ({ page, context }) => {
  await page.goto('/today');
  await page.locator('.reading-task [data-practice-skill=reading]').click();
  const liveOptions = page.locator('.practice-options-dialog');
  const installer = await context.newPage();
  await installer.goto('/library');
  await installer.getByLabel('导入 ZIP').setInputFiles({ name: 'sample.zip', mimeType: 'application/zip', buffer: makeZip() });
  await expect(installer.locator('.community-import [role=status]')).toContainText('资源已安装', { timeout: 60_000 });
  await expect(liveOptions.locator('.offline-source-group').filter({ hasText: reading.title.en }).getByRole('checkbox')).toHaveCount(reading.materials.length);
  await installer.close();
  await page.keyboard.press('Escape'); await expect(liveOptions).toHaveCount(0);
  await page.goto('/library');
  await expect(page.locator('.community-import input[type=file]')).toHaveCount(1);
  await expect(page.locator('.resource-pack-tools input[type=file]')).toHaveCount(0);
  const installed = page.locator('.installed-resources');
  await expect(installed).not.toHaveAttribute('open');
  expect(await installed.evaluate(element => element.nextElementSibling?.classList.contains('community-import'))).toBe(true);
  await installed.locator(':scope > summary').click();
  await expect(page.getByText('sample-course')).toBeVisible();
  await expect(page.getByText('1 条词义', { exact: false })).toBeVisible();
  await page.goto('/today');
  const community = page.locator('.task-catalogue-list .community-task');
  await expect(community).toHaveCount(2);
  await expect(community.first()).toContainText('私人或社区课程');
  await page.locator('.reading-task [data-practice-skill=reading]').click();
  const options = page.locator('.practice-options-dialog');
  const imported = options.locator('.offline-source-group').filter({ hasText: reading.title.en });
  await expect(imported.getByRole('checkbox')).toHaveCount(reading.materials.length);
  for (const checkbox of await imported.getByRole('checkbox').all()) await checkbox.check();
  await options.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(options).toHaveCount(0);
  await page.locator('.reading-task').getByRole('button', { name: '开始', exact: true }).click();
  await confirmTask(page);
  await expect(page).toHaveURL(/\/learn\//);
  await expect(page.getByRole('heading', { name: reading.materials[0].title, level: 1, exact: true })).toBeVisible();
  await expect(page.locator('.session-title')).toBeHidden();
  const reports = await page.evaluate(() => new Promise<{ actual: number; baseline: number }[]>((resolve, reject) => {
    const open = indexedDB.open('lingfern'); open.onerror = () => reject(open.error);
    open.onsuccess = () => { const db = open.result, request = db.transaction('sessions').objectStore('sessions').get(location.pathname.split('/').at(-1)!); request.onsuccess = () => { resolve(request.result.lesson.materials.map((material: { quantity: unknown }) => material.quantity)); db.close(); }; request.onerror = () => reject(request.error); };
  }));
  expect(reports).toHaveLength(reading.materials.length);
  expect(reports.every(report => report.actual === 1 && report.baseline === 1)).toBe(true);
  const readingUrl = page.url();
  const illustration = page.getByRole('img', { name: '示例插图' });
  await expect(illustration).toBeVisible();
  await expect.poll(() => illustration.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(192);
  const imageUrl = await illustration.getAttribute('src');
  await page.goto('/library');
  await page.getByLabel('导入 ZIP').setInputFiles({ name: 'bad.zip', mimeType: 'application/zip', buffer: makeZip('manifest') });
  await expect(page.getByRole('status').filter({ hasText: '资源包无效' })).toContainText('资源包无效');
  await page.getByLabel('导入 ZIP').setInputFiles({ name: 'silent.zip', mimeType: 'application/zip', buffer: makeZip('media') });
  await expect(page.getByRole('status').filter({ hasText: '资源包无效' })).toContainText('资源包无效');
  await page.getByLabel('导入 ZIP').setInputFiles({ name: 'broken-image.zip', mimeType: 'application/zip', buffer: makeZip('image') });
  await expect(page.getByRole('status').filter({ hasText: '资源包无效' })).toContainText('资源包无效');
  await page.locator('.installed-resources > summary').click();
  await expect(page.getByText('sample-course')).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await context.setOffline(true);
  await page.goto(readingUrl);
  await expect(page.getByRole('img', { name: '示例插图' })).toBeVisible();
  await expect.poll(() => page.getByRole('img', { name: '示例插图' }).evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(192);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const picture = await page.evaluate(async src => { const response = await fetch(src!); return { status: response.status, type: response.headers.get('Content-Type'), bytes: (await response.arrayBuffer()).byteLength }; }, imageUrl);
  expect(picture.status).toBe(200);
  expect(picture.type).toBe('image/png');
  expect(picture.bytes).toBeGreaterThan(1000);
  await page.goto('/today');
  await expect(page.locator('.task-catalogue-list .community-task')).toHaveCount(2);
  const url = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open('lingfern'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const record = await new Promise<{ lessons: { skill: string; materials: { audio?: { src: string } }[] }[] }>((resolve, reject) => { const request = database.transaction('communityPacks').objectStore('communityPacks').getAll(); request.onsuccess = () => resolve(request.result[0]); request.onerror = () => reject(request.error); });
    database.close();
    return record.lessons.find(lesson => lesson.skill === 'listening')!.materials[0].audio!.src;
  });
  const result = await page.evaluate(async src => { const response = await fetch(src); return { status: response.status, bytes: (await response.arrayBuffer()).byteLength }; }, url);
  expect(result.status).toBe(200);
  expect(result.bytes).toBeGreaterThan(1000);
  await page.goto('/library/dictionary');
  await page.getByRole('textbox', { name: '查询单词或短语' }).fill('ferncourseword');
  await expect(page.locator('.dictionary-suggestions [role=option]').first()).toHaveText('ferncourseword');
  await page.getByRole('option', { name: 'ferncourseword', exact: true }).click();
  await expect(page.getByText('A word used only in this private course.')).toBeVisible();
  await expect(page.getByText('Meeting messages', { exact: false })).toBeVisible();
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open('lingfern'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(['profiles', 'settings'], 'readwrite');
      tx.objectStore('profiles').put({ id: 'another-profile', name: 'Another profile', createdAt: new Date().toISOString() });
      tx.objectStore('settings').put({ key: 'activeProfile', value: 'another-profile' });
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
    });
    database.close();
  });
  await page.reload();
  await expect(page.locator('.task-catalogue-list .community-task')).toHaveCount(0);
  await page.goto('/library');
  await expect(page.getByText('sample-course')).toHaveCount(0);
  await page.goto('/library/dictionary');
  await page.getByRole('textbox', { name: '查询单词或短语' }).fill('ferncourseword');
  await page.getByRole('textbox', { name: '查询单词或短语' }).press('Enter');
  await expect(page.getByText('A word used only in this private course.')).toHaveCount(0);
});


test('learning popup retains installed course meanings when the general dictionary is unavailable', async ({ page, context }) => {
  await page.goto('/library');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.getByLabel('导入 ZIP').setInputFiles({ name: 'sample.zip', mimeType: 'application/zip', buffer: makeZip() });
  await expect(page.getByRole('status').filter({ hasText: '资源已安装' })).toBeVisible();
  await page.reload();
  await context.setOffline(true);
  await page.goto('/today');
  await page.locator('.primary-task.reading-task').getByRole('button', { name: '开始', exact: true }).click();
  await confirmTask(page);
  // Test popup selection independently of fixture vocabulary.
  await page.locator('.passage').first().evaluate(paragraph => {
    const text = document.createTextNode(' ferncourseword'); paragraph.querySelector('[data-block-text]')!.appendChild(text);
    const range = document.createRange(); range.setStart(text, 1); range.setEnd(text, text.length);
    getSelection()!.removeAllRanges(); getSelection()!.addRange(range);
  });
  await page.getByRole('button', { name: '查词', exact: true }).click();
  const popup = page.getByRole('dialog', { name: '查词: ferncourseword' });
  await expect(popup.getByText('A word used only in this private course.')).toBeVisible();
  await expect(popup.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: '关闭查词' }).click();
  await page.locator('.passage').first().evaluate(paragraph => {
    const text = document.createTextNode(' badger'); paragraph.querySelector('[data-block-text]')!.appendChild(text);
    const range = document.createRange(); range.setStart(text, 1); range.setEnd(text, text.length);
    getSelection()!.removeAllRanges(); getSelection()!.addRange(range);
  });
  await page.getByRole('button', { name: '查词', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '查词: badger' }).getByRole('alert')).toContainText('词典暂时无法读取');
});
