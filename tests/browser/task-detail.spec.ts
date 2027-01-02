import { expect, test } from '@playwright/test';
import { confirmTask } from './task-start';
import { completeWorkspace } from './workspace';
import { selectPicker } from './picker';
import { languagePacks } from '../../src/locales';
import { groupedListening } from '../fixtures/workspace-lessons';

async function counts(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    const { sessions, exposures } = await import('/src/data/db.ts' as string);
    return { sessions: await sessions.count(), exposures: await exposures.count() };
  });
}

test('a dismissed preview cannot exhaust the only offline A1 reading pair', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }));
  await page.goto('/settings');
  await expect(page.locator('.settings-page')).toBeVisible();
  await page.evaluate(async () => {
    const { savePreferences, saveSetting } = await import('/src/data/db.ts' as string);
    await savePreferences('local-guest', { reading: 'A1', interests: [], step: 4, completed: true }, 'en');
    await saveSetting('local-guest', 'readingPractice', JSON.stringify({ topics: [], kinds: ['choice'], materials: [] }));
  });
  await page.goto('/today');
  const start = page.locator('.reading-task .practice-card-action');
  const preview = page.getByRole('dialog');
  const before = await counts(page);
  await start.click();
  await expect(preview.locator('button[data-mode=practice]')).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(preview).toHaveCount(0);
  await start.click();
  await expect(preview.locator('button[data-mode=practice]')).toBeEnabled();
  expect(await counts(page)).toEqual(before);
  await confirmTask(page);
  await expect(page).toHaveURL(/\/learn\//);
  expect((await counts(page)).sessions).toBe(before.sessions + 1);
});

test('closing a preview while its practice saves retains the session without reopening learning', async ({ page }) => {
  await page.goto('/today');
  const trigger = page.locator('.task-row').filter({ has: page.getByRole('heading', { name: '找到集合地点', exact: true }) }).getByRole('button');
  await trigger.click();
  const before = await counts(page);
  await page.evaluate(async () => {
    const data = await import('/src/data/db.ts' as string);
    const transaction = data.db.transaction.bind(data.db);
    data.db.transaction = (...args: unknown[]) => {
      // The session and its practice change marker commit in one transaction.
      if (args[0]!=='rw' || !args.includes(data.sessions) || !args.includes(data.syncClocks) || !args.includes(data.settings)) return transaction(...args);
      data.db.transaction = transaction;
      return transaction(...args).then((result: unknown) => new Promise(resolve => {
        Reflect.set(window, 'releasePracticeSave', () => resolve(result));
      }));
    };
  });
  const dialog = page.getByRole('dialog');
  await dialog.locator('button[data-mode=practice]').click();
  await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'releasePracticeSave'))).toBe('function');
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect((await counts(page)).sessions).toBe(before.sessions + 1);
  await page.evaluate(() => Reflect.get(window, 'releasePracticeSave')());
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page).toHaveURL(/\/today$/);
  await expect(trigger).toBeVisible();
  expect((await counts(page)).sessions).toBe(before.sessions + 1);
  await trigger.click();
  await confirmTask(page);
  await expect(page).toHaveURL(/\/learn\//);
  expect((await counts(page)).sessions).toBe(before.sessions + 1);
});

test('task details confirm metadata without starting, exposing passages or playing audio', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/today');
  const before = await counts(page);
  const media: string[] = [];
  page.on('request', request => { if (request.url().includes('/audio/')) media.push(request.url()); });
  const row = page.locator('.task-row').filter({ has: page.getByRole('heading', { name: '听懂临时变动' }) });
  const trigger = row.getByRole('button', { name: '开始听力' });
  // Check keyboard focus return; Safari pointer clicks may not focus buttons.
  await trigger.focus();
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toHaveCSS('width', '520px');
  await expect(dialog.getByRole('button', { name: '关闭', exact: true })).toBeFocused();
  await expect(dialog).toContainText('Kokoro-82M');
  await expect(dialog).toContainText('合成语音');
  await expect(dialog.locator('.task-detail-body > dl').first().locator('dt')).toHaveText(['题型', '音频']);
  await expect(dialog).not.toContainText('预计用时');
  await expect(dialog).not.toContainText('学习中可暂停');
  await expect(dialog).not.toContainText('资源大小');
  await expect(dialog.locator('audio')).toHaveCount(0);
  await expect(dialog.locator('.primary')).toHaveCount(1);
  expect(await counts(page)).toEqual(before);
  expect(media.length).toBeGreaterThan(0);
  await expect(dialog.locator('audio')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  expect(await counts(page)).toEqual(before);
  await trigger.click();
  await expect(dialog).toHaveCSS('opacity', '1');
  for (const width of [1440, 1200, 1024, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 812 });
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    if (width < 768) await expect(dialog).toHaveCSS('width', `${width}px`);
    await page.screenshot({ path: `output/playwright/task-detail-${width}-light-zh-Hans.png` });
  }
  await dialog.getByRole('button', { name: '关闭' }).click();
  // The closing modal retains the native focus trap and backdrop while fading.
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await confirmTask(page);
  await expect(page).toHaveURL(/\/learn\//);
  expect((await counts(page)).sessions).toBe(before.sessions + 1);
});

test('task detail remains usable in three languages, dark theme, short screens and enlarged text', async ({ page }) => {
  await page.goto('/settings');
  await selectPicker(page, languagePacks['zh-Hans'].app.theme, 'dark');
  for (const locale of ['en', 'zh-Hant', 'zh-Hans'] as const) {
    await page.goto('/settings');
    const currentLabel = await page.getByRole('button', { name: /^(语言|語言|Language):/ }).getAttribute('aria-label');
    await selectPicker(page, currentLabel!, locale);
    await expect(page.getByRole('button', { name: languagePacks[locale].app.theme }).and(page.locator('.setting-trigger'))).toHaveAttribute('data-value', 'dark');
    await page.setViewportSize({ width: 320, height: 500 });
    await page.goto('/today');
    const title = { en: 'Preserve disagreement and responsibility', 'zh-Hant': '保留分歧與責任', 'zh-Hans': '保留分歧与责任' }[locale];
    await page.locator('.task-row').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).getByRole('button').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS('opacity', '1');
    await expect(dialog.locator('.task-detail-body > dl').first().locator('dt')).toHaveText([languagePacks[locale].taskDetail.types]);
    await expect(dialog).not.toContainText(/Estimated time|预计用时|預計用時/);
    await page.evaluate(() => document.documentElement.style.fontSize = '200%');
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await dialog.locator('button.primary').scrollIntoViewIfNeeded();
    await expect(dialog.locator('button.primary')).toBeVisible();
    await page.screenshot({ path: `output/playwright/task-detail-320x500-dark-${locale}-200percent.png` });
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.documentElement.style.fontSize = '');
  }
});

test('uninstalled offline audio opens metadata with a library action and creates no session', async ({ page, context }) => {
  await page.goto('/today');
  await expect(page.locator('.task-row').filter({ has: page.getByRole('heading', { name: '听懂临时变动' }) })).toBeVisible();
  const before = await counts(page);
  await context.setOffline(true);
  await page.locator('.task-row').filter({ has: page.getByRole('heading', { name: '听懂临时变动' }) }).getByRole('button', { name: '下载内容' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('合成语音');
  await expect(dialog.getByRole('link', { name: '下载内容' })).toHaveAttribute('href', '/library');
  await expect(dialog.locator('button.primary')).toHaveCount(0);
  expect(await counts(page)).toEqual(before);
  await context.setOffline(false);
  await expect(dialog.getByRole('button', { name: '开始听力' })).toBeVisible();
  await context.setOffline(true);
  await expect(dialog.locator('button.primary')).toHaveCount(0);
});

test('isolated draft check detail renders metadata only without approving it for the catalogue', async ({ page }) => {
  await page.goto('/today');
  const text = await page.evaluate(async () => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    const { default: lesson } = await import('/tests/fixtures/content/a1-check-reading.json' as string);
    mountTaskDetail({ lesson, locale: 'en', profileId: 'local-guest', action: 'Test fixture', available: false, busy: false, startError: '', onStart: async () => {}, onClose: () => {} });
    return lesson.materials.flatMap((material: { blocks: { text: string }[]; questions: { prompt: string; options: string[] }[] }) => [...material.blocks.map(block => block.text), ...material.questions.flatMap(question => [question.prompt, ...question.options])]);
  });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('opacity', '1');
  await expect(dialog).toContainText('Question types');
  await expect(dialog).toContainText('Multiple choice');
  const rendered = await dialog.innerText();
  for (const hidden of text) expect(rendered).not.toContain(hidden);
  await expect(dialog.locator('audio')).toHaveCount(0);
});

test('independent listening check retains its playback and preview restriction', async ({ page }) => {
  await page.goto('/today');
  await page.evaluate(async () => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    const { default: lessons } = await import('/tests/fixtures/retired-content/voa-listening-checks.json' as string);
    mountTaskDetail({ lesson: lessons[0], locale: 'en', profileId: 'local-guest', action: 'Test fixture', available: false, busy: false, startError: '', onStart: async () => {}, onClose: () => {} });
  });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(languagePacks.en.taskDetail.check);
  await expect(dialog.locator('audio,.passage')).toHaveCount(0);
});

test('combined preview omits both estimates while retaining actual audio duration', async ({ page }) => {
  await page.goto('/today');
  const seconds = await page.evaluate(async () => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    const { default: lesson } = await import('/tests/fixtures/content/a1-reading.json' as string);
    const { default: additionalLesson } = await import('/tests/fixtures/content/a1-listening.json' as string);
    mountTaskDetail({ lesson, additionalLesson, locale: 'en', profileId: 'local-guest', action: 'Practice', available: true, busy: false, startError: '', onStart: async () => {}, onClose: () => {} });
    return Math.round(additionalLesson.materials.reduce((sum: number, material: { audio?: { duration: number } }) => sum + (material.audio?.duration ?? 0), 0));
  });
  const dialog = page.getByRole('dialog');
  await expect(dialog).not.toContainText(/Estimated time|预计用时|預計用時/);
  const t = languagePacks.en.taskDetail;
  await expect(dialog.locator('section dl dt')).toHaveText([t.types, t.audio]);
  await expect(dialog.locator('section dl dd').last()).toContainText(`${seconds} ${languagePacks.en.taskDetail.seconds}`);
  await expect(dialog.locator('audio,.passage')).toHaveCount(0);
});

for (const mode of ['practice', 'test']) test('word recording credits protect the prompt in combined ' + mode, async ({ page }) => {
  await page.goto('/today');
  const { lesson, id } = await page.evaluate(async mode => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    const { default: reading } = await import('/tests/fixtures/content/a1-reading.json' as string);
    const { wordListeningLesson } = await import('/src/core/wordListening.ts' as string) as typeof import('../../src/core/wordListening');
    const { asTestLesson } = await import('/src/shared/content.ts' as string);
    const { createSession } = await import('/src/data/db.ts' as string);
    const generated = wordListeningLesson(await (await fetch('/ipa/SOURCES.json')).json(), new Set(), 0)!;
    const lesson: typeof generated = mode === 'test' ? asTestLesson(generated) : generated;
    mountTaskDetail({ lesson: reading, additionalLesson: lesson, locale: 'en', profileId: 'local-guest',
      action: 'Practice', available: true, busy: false, startError: '', onStart: async () => {}, onClose: () => {} });
    return { lesson, id: (await createSession(lesson)).id };
  }, mode);
  const credits = page.locator('.task-detail-credits');
  await expect(page.getByRole('dialog').locator('section dl')).toContainText(languagePacks.en.taskDetail.kinds.completion);
  for (const material of lesson.materials) {
    await expect(credits).toContainText(material.title);
    await expect(credits).toContainText(material.credit!.license);
    await expect(credits).not.toContainText(material.audio!.sourceUrl);
  }
  await expect(credits.locator('a')).toHaveCount(mode === 'test' ? 0 : 2);
  await page.goto('/learn/' + id);
  const source = page.locator('.material-workspace .source');
  await source.locator('summary').click();
  await expect(source).toContainText(lesson.materials[0].credit!.license);
  await expect(source).not.toContainText(lesson.materials[0].audio!.sourceUrl);
  await expect(source.locator('a')).toHaveCount(mode === 'test' ? 0 : 1);
  await completeWorkspace(page, lesson);
  await expect(source.locator('a')).toHaveCount(1);
  const url = await source.locator('a').getAttribute('href');
  expect(lesson.materials.map(m => m.credit!.sourceUrl)).toContain(url);
  await expect(source.locator('a')).toHaveText(url!);
});

for (const combined of [false, true]) test(`${combined ? 'combined' : 'listening'} preview counts a shared recording only once`, async ({ page }) => {
  const listening = groupedListening();
  const [first, shared, other] = listening.materials;
  expect(shared.audio).toEqual(first.audio);
  const seconds = Math.round(first.audio!.duration + other.audio!.duration);
  await page.goto('/today');
  await page.evaluate(async ({ listening, combined }) => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    const { default: reading } = await import('/tests/fixtures/content/a1-reading.json' as string);
    mountTaskDetail({ lesson: combined ? reading : listening, additionalLesson: combined ? listening : undefined,
      locale: 'en', profileId: 'local-guest', action: 'Practice', available: true, busy: false, startError: '', onStart: async () => {}, onClose: () => {} });
  }, { listening, combined });
  const t = languagePacks.en.taskDetail;
  const audio = page.getByRole('dialog').locator(`dt:text-is("${t.audio}") + dd`);
  await expect(audio).toContainText(`${seconds} ${t.seconds}`);
});

test('community preview reads each owner once while retaining every media and profile check', async ({ page }) => {
  await page.goto('/today');
  const count = await page.evaluate(async () => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    const { communityPacks } = await import('/src/data/db.ts' as string);
    const { default: raw } = await import('/tests/fixtures/content/a1-listening.json' as string);
    const hash = 'd'.repeat(64), profileId = 'synthetic-preview-profile', lesson = structuredClone(raw);
    lesson.communityPackageId = hash; lesson.sourceId = `community:${hash}:synthetic`;
    lesson.materials.forEach((material: { audio: { src: string } }, index: number) => { material.audio.src = `/audio/community-${hash}/synthetic-${index}.mp3`; });
    lesson.materials[0].sourceId = lesson.materials[1].sourceId = 'text';
    lesson.materials[1].audio = { ...lesson.materials[0].audio };
    const pack = { profileId, hash, id: 'synthetic-preview', lessons: [], sources: [
      { id: 'synthetic', title: 'Synthetic source', author: 'Synthetic author', license: 'CC0' },
      { id: 'text', title: 'Synthetic passage', author: 'Synthetic writer', attribution: 'Text credit', license: 'Example' },
      { id: 'unused', title: 'Unrelated work', author: 'Other author', license: 'Example' },
    ], state: 'ready', installedAt: '2026-10-25T00:00:00Z' };
    await communityPacks.put(pack);
    const cache = await caches.open(`lingfern-community-${hash}`);
    for (const material of lesson.materials) await cache.put(material.audio.src, new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'audio/mpeg' } }));
    const get = communityPacks.get.bind(communityPacks), match = Cache.prototype.match;
    Reflect.set(window, 'previewReads', { owners: 0, media: 0 });
    communityPacks.get = (key: unknown) => { if (Array.isArray(key) && key[0] === profileId && key[1] === hash) Reflect.get(window, 'previewReads').owners++; return get(key); };
    Cache.prototype.match = async function (...args) {
      const response = await match.apply(this, args);
      if (!response?.body || !String(args[0]).includes(hash)) return response;
      const body = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        flush() { Reflect.get(window, 'previewReads').media++; },
      }));
      return new Response(body, { headers: response.headers, status: response.status });
    };
    const props = { lesson, locale: 'en', profileId, action: 'Synthetic start', available: true, busy: false, startError: '', onStart: async () => {}, onClose: () => mounted.root.unmount() };
    const mounted = mountTaskDetail({ ...props, key: 'ready' });
    const mount = (key: string) => mounted.render({ ...props, key });
    Reflect.set(window, 'changePreview', async (state: string) => {
      if (state === 'missing') await cache.delete(lesson.materials[0].audio.src);
      else { await communityPacks.delete([profileId, hash]); await communityPacks.put({ ...pack, profileId: 'other-synthetic-profile' }); }
      mount(state);
    });
    return lesson.materials.length - 1;
  });
  const dialog = page.getByRole('dialog'), start = dialog.getByRole('button', { name: 'Synthetic start', exact: true });
  await expect(start).toBeEnabled();
  expect(await page.evaluate(() => Reflect.get(window, 'previewReads'))).toEqual({ owners: 1, media: count });
  const credits = dialog.locator('.task-detail-credits');
  await expect(credits).toContainText('Synthetic source');
  await expect(credits).toContainText('Synthetic passage · Word 1 · Word 2');
  await expect(credits.getByText('Synthetic writer · Text credit', { exact: true })).toHaveCount(1);
  await expect(credits.getByText('Dvortygirl', { exact: true })).toHaveCount(1);
  await expect(credits).not.toContainText('Unrelated work');
  await expect(credits.locator('a')).toHaveCount(0);
  await page.evaluate(() => Reflect.get(window, 'changePreview')('missing'));
  await expect(dialog.locator('.error')).toBeVisible(); await expect(start).toBeDisabled();
  await page.evaluate(() => Reflect.get(window, 'changePreview')('different-owner'));
  await expect(dialog.locator('.error')).toBeVisible(); await expect(start).toBeDisabled();
});

test('closing preview aborts pending media and failed media responses release their bodies', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/today');
  const count = await page.evaluate(async () => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    const { default: lesson } = await import('/tests/fixtures/content/a1-listening.json' as string);
    const media = new Set(lesson.materials.map((material: { audio: { src: string } }) => material.audio.src)), fetchMedia = window.fetch;
    Reflect.set(window, 'previewNetwork', { requests: 0, aborted: 0, cancelled: 0, fail: false });
    window.fetch = async (input, init) => {
      if (!media.has(String(input))) return fetchMedia(input, init);
      const state = Reflect.get(window, 'previewNetwork'); state.requests++;
      if (state.fail) return new Response(new ReadableStream({ cancel() { state.cancelled++; } }), { status: 503 });
      return new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => { state.aborted++; reject(init.signal!.reason); }, { once: true }));
    };
    const mount = () => {
      const { root, host } = mountTaskDetail({ lesson, locale: 'en', profileId: 'local-guest', action: 'Synthetic start', available: true, busy: false, startError: '', onStart: async () => {}, onClose: () => { root.unmount(); host.remove(); } });
    };
    Reflect.set(window, 'mountPreview', mount); mount(); return lesson.materials.length;
  });
  const dialog = page.getByRole('dialog');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'previewNetwork').requests)).toBe(count);
  await expect(dialog.getByRole('button', { name: 'Synthetic start', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click(); await expect(dialog).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'previewNetwork').aborted)).toBe(count);
  await page.evaluate(() => { Reflect.get(window, 'previewNetwork').fail = true; Reflect.get(window, 'mountPreview')(); });
  await expect(dialog.locator('.error')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Synthetic start', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => Reflect.get(window, 'previewNetwork').cancelled)).toBe(count);
  expect(errors).toEqual([]);
});
