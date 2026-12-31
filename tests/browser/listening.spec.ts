import { blockExternalRequests, openSnapshot, focusQuestion, fillQuestion, playMaterial, submitWorkspace, verifyWorkspace } from './workspace';
import { confirmTask } from './task-start';
import { selectPicker } from './picker';
import { expect, test } from '@playwright/test';
import type { Lesson } from '../../src/shared/content';

test('four real recordings play from this site, save evidence and resume', async ({ page, context, baseURL }) => {
  const external = await blockExternalRequests(context, baseURL);
  const { lesson, id } = await openSnapshot(page, 'a1-listening');
  await expect(page.locator('.passage')).toHaveCount(0);
  for (const [index, material] of lesson.materials.entries()) {
    await fillQuestion(await focusQuestion(page, lesson, index), material.questions[0]);
    await expect(page.locator('.workspace-review')).toHaveCount(0);
    await playMaterial(page);
    if (!index) {
      await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance.audioCompleted, id)).toBe(true);
      await page.reload(); await expect(page.getByRole('radio', { name: 'book', exact: true })).toBeChecked();
    }
  }
  await submitWorkspace(page); await verifyWorkspace(page, lesson);
  await page.goto('/progress'); expect(await page.evaluate(async () => { const rows = await (await import('/src/data/db.ts' as string)).attempts.toArray(); return [rows.length, new Set(rows.map((row: { rootId: string }) => row.rootId)).size]; })).toEqual([4, 4]);
  expect(external).toEqual([]);
});

test('submitting from a completed last track returns to the missing recording and clears the warning after playback', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { lesson, id } = await openSnapshot(page, 'a1-listening', true);
  for (const [index, material] of lesson.materials.entries()) {
    await fillQuestion(await focusQuestion(page, lesson, index), material.questions[0]);
    if (index) await playMaterial(page);
  }
  const status = page.locator('.workspace-player [role=status]'), warning = page.locator('.workspace-questions [role=alert]');
  await expect(status).toHaveText('录音已播放，可以选择并保存。');
  await page.locator('button[type=submit]').click();
  await expect(page.locator('audio')).toHaveAttribute('src', lesson.materials[0].audio!.src);
  await expect(page.locator('.workspace-card button').first()).toHaveAttribute('aria-current', 'step');
  await expect(warning).toContainText('请先完整播放录音，再保存答案。');
  await expect(warning).toBeInViewport();
  await expect(page.locator('.audio-play')).toBeFocused();
  await expect(status).toHaveText('请先完整播放录音，再保存答案。');
  await expect(page.getByRole('radio', { name: 'book', exact: true })).toBeChecked();
  expect(await page.evaluate(async id => (await import('/src/data/db.ts' as string)).attempts.where('sessionId').equals(id).count(), id)).toBe(0);
  await playMaterial(page);
  await expect(status).toHaveText('录音已播放，可以选择并保存。');
  await expect(warning).toHaveCount(0);
  await focusQuestion(page, lesson, lesson.materials.length - 1);
  await submitWorkspace(page);
  const { attempts } = await verifyWorkspace(page, lesson);
  expect(attempts.every((item: { assistance: { playbackRequests: number } }) => item.assistance.playbackRequests === 1)).toBe(true);
});

test('missing recording navigation respects validation and shared audio in an offline imported lesson', async ({ page, context }) => {
  await page.goto('/today');
  const { lesson, id } = await page.evaluate(async () => {
    const { default: raw } = await import('/tests/fixtures/content/a1-listening.json' as string);
    const { communityPacks, createSession } = await import('/src/data/db.ts' as string);
    const lesson = structuredClone(raw) as Lesson, hash = 'd'.repeat(64), recordings: Record<string, Blob> = {};
    lesson.communityPackageId = hash;
    lesson.reviewStatus = 'draft';
    for (const { audio } of lesson.materials) {
      const path = `/audio/community-${hash}/${audio!.src.split('/').at(-1)}`;
      recordings[path] = await (await fetch(audio!.src)).blob();
      audio!.src = path;
    }
    const [first, second] = lesson.materials;
    lesson.materials[1] = { ...first, id: second.id, rootId: 'shared-word-group', questions: [{ ...first.questions[0], id: second.questions[0].id }] };
    const { id, profileId } = await createSession(lesson);
    await communityPacks.put({ id: 'preview', hash, profileId, lessons: [], sources: [], state: 'staged',
      installedAt: new Date().toISOString(), preview: { token: 'preview', recordings } });
    return { lesson, id };
  });
  await page.goto(`/learn/${id}`);
  const audio = page.locator('audio');
  await expect(audio).toHaveAttribute('src', /^blob:/);
  await context.setOffline(true);
  await focusQuestion(page, lesson, 3);
  const submit = page.locator('button[type=submit]');
  await submit.click();
  await expect(page.locator('#workspace-validation-message')).toHaveText('请先完成有效作答再保存。');
  await page.keyboard.press('Escape');
  await expect(page.locator('.workspace-card button').last()).toHaveAttribute('aria-current', 'step');
  for (const [index, material] of lesson.materials.entries()) {
    await fillQuestion(await focusQuestion(page, lesson, index), material.questions[0]);
    if (index === 1) await playMaterial(page);
  }
  await submit.click();
  await expect(page.locator('.workspace-card button').nth(2)).toHaveAttribute('aria-current', 'step');
  await expect(audio).toHaveAttribute('src', /^blob:/);
  await expect(page.locator('.audio-play')).toBeFocused();
  await expect(page.locator('.workspace-questions [role=alert]')).toContainText('请先完整播放录音，再保存答案。');
  await focusQuestion(page, lesson, 0);
  await expect(page.locator('.workspace-player [role=status]')).toHaveText('录音已播放，可以选择并保存。');
  await expect(page.locator('.workspace-questions [role=alert]')).toHaveCount(0);
});

test('a failed jump to the missing recording preserves the selected track and lets the learner retry', async ({ page }) => {
  const { lesson, id } = await openSnapshot(page, 'a1-listening', true);
  await fillQuestion(await focusQuestion(page, lesson, 0), lesson.materials[0].questions[0]);
  await focusQuestion(page, lesson, 3);
  await page.evaluate(async questionId => {
    const { sessions } = await import('/src/data/db.ts' as string);
    const put = sessions.put.bind(sessions);
    sessions.put = async (row: { workspace?: { selected?: string } }) => {
      if (row.workspace?.selected === questionId) {
        sessions.put = put;
        throw new Error('DISK_FULL');
      }
      return put(row);
    };
  }, lesson.materials[0].questions[0].id);
  await page.locator('button[type=submit]').click();
  const warning = page.locator('.workspace-questions [role=alert]');
  await expect(warning).toContainText('未能保存');
  await expect(page.locator('audio')).toHaveAttribute('src', lesson.materials[3].audio!.src);
  await expect(page.locator('.workspace-card button').last()).toHaveAttribute('aria-current', 'step');
  await warning.getByRole('button', { name: '重试', exact: true }).click();
  await expect(warning).toContainText('请先完整播放录音，再保存答案。');
  await expect(page.getByRole('radio', { name: 'book', exact: true })).toBeChecked();
  expect(await page.evaluate(async id => (await import('/src/data/db.ts' as string)).attempts.where('sessionId').equals(id).count(), id)).toBe(0);
});

test('failed audio never permits scoring and recovers on an explicit replay', async ({ page }) => {
  const { lesson, id } = await openSnapshot(page, 'a1-listening', true);
  await page.route('**/audio/**/*.mp3', route => route.abort());
  await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.load());
  await fillQuestion(await focusQuestion(page, lesson, 0), lesson.materials[0].questions[0]);
  await page.locator('.audio-play').click();
  await expect(page.getByRole('alert')).toContainText('音频播放失败');
  await expect.poll(() => page.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(0);
  await focusQuestion(page, lesson, lesson.materials.length - 1);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('alert').filter({ hasText: '请先完整播放录音，再保存答案。' })).toBeVisible();
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).attempts.count())).toBe(0);
  await page.unroute('**/audio/**/*.mp3'); await focusQuestion(page, lesson, 0); await playMaterial(page);
  for (let index = 1; index < lesson.materials.length; index++) { await fillQuestion(await focusQuestion(page, lesson, index), lesson.materials[index].questions[0]); await playMaterial(page); }
  await submitWorkspace(page);
  const records = await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).attempts.where('sessionId').equals(id).toArray()), id);
  expect(records).toHaveLength(4); expect(records[0].assistance.audioCompleted).toBe(true); expect(records[0].assistance.playbackRequests).toBe(2);
});

test('retry restarts the recording after a failed request', async ({ page }) => {
  let available = false;
  await page.route('**/audio/**/*.mp3', route => available ? route.continue() : route.abort());
  await openSnapshot(page, 'a1-listening', true);
  const audio = page.locator('audio'), play = page.locator('.audio-play');
  await audio.evaluate(element => { (element as HTMLAudioElement).muted = true; });
  await play.click();
  const alert = page.getByRole('alert').filter({ hasText: '音频播放失败' });
  await expect(alert).toBeVisible();
  available = true;
  await alert.getByRole('button', { name: '重试', exact: true }).click();
  await expect.poll(() => audio.evaluate(element => (element as HTMLAudioElement).ended)).toBe(true);
  await expect(alert).toHaveCount(0);
});

test('listening answers share the player page and playback waits, cancels and stops on leaving', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openSnapshot(page, 'a1-listening', true);
  await expect(page.locator('.listening-layout')).toBeVisible();
  await expect(page.locator('.question-sheet-toggle')).toBeHidden();
  await expect(page.locator('.question-sheet-scrim')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'book', exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'book', exact: true }).check();
  const play = page.getByRole('button', { name: '播放 / 重听', exact: true });
  await play.click();
  await expect(page.getByRole('button', { name: '取消播放', exact: true })).toBeEnabled();
  await expect(page.getByRole('status').filter({ hasText: '即将播放' })).toBeVisible();
  expect(await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.paused && audio.currentTime === 0)).toBe(true);
  await page.getByRole('button', { name: '取消播放', exact: true }).click();
  await expect(play).toBeVisible();
  await page.waitForTimeout(1600);
  expect(await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.paused && audio.currentTime === 0)).toBe(true);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).exposures.count())).toBe(0);
  await page.locator('audio').evaluate((audio: HTMLAudioElement) => {
    audio.muted = true;
    const clicked = performance.now();
    audio.addEventListener('play', () => audio.dataset.delay = String(performance.now() - clicked), { once: true });
  });
  await play.click();
  await expect.poll(() => page.locator('audio').getAttribute('data-delay')).not.toBeNull();
  expect(Number(await page.locator('audio').getAttribute('data-delay'))).toBeGreaterThanOrEqual(1400);
  await expect(page.locator('button[type=submit]')).toHaveCount(0);
  await expect(page.locator('.workspace-questions form>button[type=button]')).toBeEnabled();
  await play.click();
  await page.getByRole('link', { name: '离开任务', exact: true }).click();
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await page.waitForTimeout(1600);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.toArray().then((rows: Array<{ assistance: { playbackRequests: number } }>) => rows[0].assistance.playbackRequests))).toBe(1);
});


test('long recordings start and resume without waiting for the short drill timer', async ({ page }) => {
  const { id } = await openSnapshot(page, 'c2-listening', true);
  const audio = page.locator('audio'), play = page.locator('.audio-play');
  await audio.evaluate((element: HTMLAudioElement) => { element.muted = true; });
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.duration)).toBeGreaterThan(90);
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1_000);
  // Media and IndexedDB may advance. The JS clock cannot run a lead-in.
  const press = () => play.evaluate((button: HTMLButtonElement) => button.click());
  let at = 0;
  for (const requests of [1, 2]) {
    await press();
    await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(at);
    await expect(play).toHaveAccessibleName('暂停');
    await press();
    await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true);
    at = await audio.evaluate((element: HTMLAudioElement) => element.currentTime);
    const support = await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance, id);
    expect(support.playbackRequests).toBe(requests);
    expect(support.audioCompleted ?? false).toBe(false);
  }
  await page.clock.resume();
});

test('a cancelled passage start cannot pause an immediate retry on the same player', async ({ page }) => {
  await openSnapshot(page, 'c2-listening', true);
  const audio = page.locator('audio'), button = page.locator('.audio-play');
  await audio.evaluate((player: HTMLAudioElement) => {
    player.muted = true;
    const resume = player.play.bind(player);
    player.play = () => {
      player.play = resume;
      return new Promise<void>((_, reject) => { Reflect.set(window, 'releaseStart', () => reject(new DOMException('Cancelled', 'AbortError'))); });
    };
  });
  await button.click();
  await page.waitForFunction(() => typeof Reflect.get(window, 'releaseStart') === 'function');
  await expect(button).toHaveAccessibleName('取消播放');
  await button.evaluate((target: HTMLButtonElement) => { target.click(); target.click(); });
  await expect(button).toHaveAccessibleName('暂停');
  await page.evaluate(() => Reflect.get(window, 'releaseStart')());
  const at = await audio.evaluate((player: HTMLAudioElement) => player.currentTime);
  await expect.poll(() => audio.evaluate((player: HTMLAudioElement) => player.currentTime)).toBeGreaterThan(at + .1);
  await expect(page.locator('.material-workspace [role=alert]')).toHaveCount(0);
});

test('cancels stalled media and offers replay after startup times out', async ({ page }) => {
  await openSnapshot(page, 'a1-listening', true);
  await page.clock.install();
  const audio = page.locator('audio'), play = page.locator('.audio-play');
  await audio.evaluate((element: HTMLAudioElement) => {
    const pause = element.pause.bind(element);
    let rejectPlayback: ((reason: DOMException) => void) | undefined;
    element.play = () => new Promise((_, reject) => {
      rejectPlayback = reject;
      element.dataset.playRequested = '';
    });
    element.pause = () => {
      rejectPlayback?.(new DOMException('Playback paused', 'AbortError'));
      rejectPlayback = undefined;
      delete element.dataset.playRequested;
      pause();
    };
  });
  await play.click();
  await page.clock.runFor(1500);
  await expect(audio).toHaveAttribute('data-play-requested', '');
  await play.click();
  await expect(play).toHaveAccessibleName('播放 / 重听');
  await expect(audio).not.toHaveAttribute('data-play-requested');

  await play.click();
  await page.clock.runFor(1500);
  await expect(audio).toHaveAttribute('data-play-requested', '');
  await page.clock.fastForward(15_000);
  await expect(page.getByRole('alert')).toContainText('音频启动超时');
  await expect(play).toHaveAccessibleName('播放 / 重听');
});

test('listening seek controls stay visible and keyboard-operable with system colors and reduced motion', async ({ page, browserName }, info) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await openSnapshot(page, 'a1-listening', true);
  const slider = page.getByRole('slider');
  await expect(slider).toBeEnabled();
  await slider.screenshot({ path: info.outputPath('system-color-timeline.png') });
  await expect(slider).toHaveCSS('appearance', 'auto');
  await page.locator('.audio-play').press(browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
  await expect(slider).toBeFocused();
  await expect(slider).toHaveCSS('outline-style', 'solid');
  const before = Number(await slider.inputValue());
  await slider.press('ArrowRight');
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(before);
  await expect(slider).toHaveAttribute('aria-valuetext', /\d+:\d{2} \/ \d+:\d{2}/);
});

test('listening layout uses shared controls in three locales, both themes and narrow screens', async ({ page }) => {
  await page.goto('/today');
  await page.locator('.primary-task:not(.reading-task):not(.combined-training)').getByRole('button', { name: '开始', exact: true }).click();
  await expect(page.getByRole('dialog').locator('.task-detail-credits')).toContainText('来源与许可');
  await confirmTask(page);
  await expect(page.locator('.listening-layout')).toBeVisible();
  const url = page.url();
  for (const [locale, language, theme] of [['en', '语言', 'Appearance'], ['zh-Hant', 'Language', '外觀'], ['zh-Hans', '語言', '外观']] as const) {
    await page.goto('/settings');
    await selectPicker(page, language, locale);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    for (const appearance of ['light', 'dark']) {
      await selectPicker(page, theme, appearance);
      await page.goto(url);
      for (const width of [1440, 1200, 768, 375, 320]) {
        await page.setViewportSize({ width, height: 812 });
        await expect(page.locator('.listening-layout')).toBeVisible();
        await expect(page.locator('.question-sheet-toggle')).toBeHidden();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const panel = await page.locator('.question-panel').boundingBox();
        const player = await page.locator('.audio-player').boundingBox();
        expect(panel && player && player.y >= panel.y && player.y + player.height <= panel.y + panel.height).toBe(true);
        await expect(page.locator('.question-panel')).toHaveCSS('position', 'static');
        for (const control of await page.locator('.audio-play,.audio-timeline input,.question-panel .option,.submit').all()) {
          const box = await control.boundingBox(); expect(box && box.height >= 44).toBe(true);
        }
      }
      await page.screenshot({ path: `output/playwright/listening-layout-320-${appearance}-${locale}.png`, animations: 'disabled', fullPage: true });
      await page.goto('/settings');
    }
  }
});
