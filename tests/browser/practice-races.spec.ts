import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Lesson } from '../../src/shared/content';
import type { ResourceCatalogue } from '../../src/shared/resourceCatalogue';

async function start(page: Page, skill: 'reading' | 'listening') {
  const lesson = JSON.parse(readFileSync(new URL(`../fixtures/content/${skill === 'reading' ? 'b1-summary-reading' : 'c2-listening'}.json`, import.meta.url), 'utf8')) as Lesson;
  lesson.organization = 'material-v1';
  await page.goto('/today'); await expect(page.getByRole('heading', { name: '练习', exact: true })).toBeVisible();
  const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
  await page.goto(`/learn/${id}`); await expect(page.locator('.material-workspace')).toBeVisible();
  return { id, lesson };
}

test('falls back to the recording path if the browser cannot create an audio URL', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', error => errors.push(error));
  await page.addInitScript(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = value => {
      if (value instanceof Blob && value.type === 'audio/mpeg') {
        Reflect.set(window, 'audioURLBlocked', true);
        throw new Error('Audio URL unavailable');
      }
      return create(value);
    };
  });
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: '练习', exact: true })).toBeVisible();
  const { id, path, original } = await page.evaluate(async () => {
    const { createSession, communityPacks } = await import('/src/data/db.ts' as string);
    const { default: raw } = await import('/tests/fixtures/content/c2-listening.json' as string);
    const hash = 'a'.repeat(64);
    const lesson = structuredClone(raw) as Lesson;
    const original = lesson.materials[0].audio!.src;
    lesson.organization = 'material-v1';
    lesson.communityPackageId = hash;
    lesson.reviewStatus = 'draft';
    // The test catalogue authenticates the exact bytes served by this checkout.
    const catalogue = await (await fetch('/resources/catalogue.json')).json() as ResourceCatalogue;
    const files = catalogue.offline.groups.flatMap(group => group.files);
    lesson.materials.forEach((item, index) => {
      const audio = item.audio!;
      audio.sha256 = files.find(file => file.path === audio.src)!.sha256;
      audio.src = `/audio/community-${hash}/track-${index}.mp3`;
    });
    const path = lesson.materials[0].audio!.src;
    const { id, profileId } = await createSession(lesson);
    const recording = await (await fetch(original)).blob();
    await communityPacks.put({ id: 'preview', hash, profileId, lessons: [], sources: [], state: 'staged',
      installedAt: new Date().toISOString(), preview: { token: 'preview', recordings: { [path]: recording } } });
    return { id, path, original };
  });
  await page.route('**' + path, route => route.continue({ url: new URL(original, route.request().url()).href }));
  await page.goto(`/learn/${id}`);
  const player = page.locator('.material-workspace audio');
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'audioURLBlocked'))).toBe(true);
  await expect(player).toHaveAttribute('src', path);
  await expect.poll(() => player.evaluate((element: HTMLAudioElement) => element.readyState)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

async function holdFirstExposure(page: Page) {
  await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: `${await response.text()}\nconst originalExposure = markExposure; markExposure = async function(...args) { await originalExposure(...args); if (window.holdExposure) { window.holdExposure = false; window.exposureHeld = true; await new Promise(resolve => window.releaseExposure = resolve); } };` });
  });
}

for (const mobile of [false, true]) test.describe(`practice races mobile=${mobile}`, () => {
  test.use({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: mobile, isMobile: mobile });
  test('choosing an answer while an older cross-material jump waits for saving wins', async ({ page }) => {
    await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: `${await response.text()}\nconst originalDraftSave = saveWorkspaceDraft; saveWorkspaceDraft = async function(...args) { if (window.holdDraft) { window.holdDraft = false; await new Promise(resolve => window.releaseDraft = resolve); } return originalDraftSave(...args); };` });
    });
    const { id, lesson } = await start(page, 'reading');
    if (mobile) await page.locator('.question-sheet-toggle').click();
    await page.evaluate(() => { (window as unknown as { holdDraft: boolean }).holdDraft = true; });
    const original = page.locator(`[id="answer-${lesson.materials[0].questions[0].id}-0"]`);
    await original.fill('First retained answer.');
    await expect.poll(() => page.evaluate(() => typeof (window as unknown as { releaseDraft?: unknown }).releaseDraft)).toBe('function');
    await page.locator('.workspace-card button').last().click();
    await expect(page.locator('.reading-notes textarea')).toBeDisabled();
    await original.click(); await original.fill('Latest explicit answer.');
    await expect(page.locator('.reading-notes textarea')).toBeEnabled();
    await page.evaluate(() => (window as unknown as { releaseDraft: () => void }).releaseDraft());
    await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
    await expect(page.locator('.workspace-material')).toContainText(lesson.materials[0].title);
    await expect(original).toHaveValue('Latest explicit answer.'); await expect(original).toBeFocused();
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace.selected, id)).toBe(lesson.materials[0].questions[0].id);
    await expect(page.locator('.material-workspace [role=alert]')).toHaveCount(0);
  });

  test('a delayed reading jump protects the note and a new selection cancels the jump', async ({ page }) => {
    await page.route(/\/src\/data\/db\.ts(?:\?.*)?$/, async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: `${await response.text()}
const chooseQuestion = selectWorkspaceQuestion;
selectWorkspaceQuestion = async (...args) => {
  const current = await chooseQuestion(...args);
  if (window.delayReadingJump) {
    window.delayReadingJump = false;
    await new Promise(resolve => window.releaseReadingJump = resolve);
  }
  return current;
};` });
    });
    const { id, lesson } = await start(page, 'reading');
    if (mobile) await page.locator('.question-sheet-toggle').click();
    const jumps = page.locator('.workspace-card button'), note = page.locator('.reading-notes textarea');
    await jumps.last().click();
    await expect(page.locator('.workspace-material')).toContainText(lesson.materials[1].title);
    const submit = page.locator('.material-workspace form button[type=submit]');
    await expect(submit).toBeEnabled();
    await page.evaluate(() => Reflect.set(window, 'delayReadingJump', true));
    await jumps.first().click();
    await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'releaseReadingJump'))).toBe('function');
    await expect(note).toBeDisabled();
    await expect(submit).toBeDisabled();
    const last = lesson.materials[1].questions[0].id;
    await page.locator(`[id="answer-${last}-0"]`).click();
    await expect(note).toBeEnabled();
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace.selected, id)).toBe(last);
    if (mobile) await page.keyboard.press('Escape');
    await page.locator('.reading-notes summary').click();
    await note.fill('Do not lose this newer note.');
    await page.evaluate(() => Reflect.get(window, 'releaseReadingJump')());
    await expect(note).toHaveValue('Do not lose this newer note.');
    await page.locator('.reading-notes button', { hasText: '保存笔记' }).click();
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).readingAnnotations?.[0], id))
      .toMatchObject({ materialId: lesson.materials[1].id, note: 'Do not lose this newer note.' });
  });

  test('a failed reading exposure leaves the original note, selection and stored material together', async ({ page }) => {
    const { id, lesson } = await start(page, 'reading');
    await page.locator('.reading-notes summary').click();
    const note = page.locator('.reading-notes textarea');
    await note.fill('Keep the draft if changing passages fails.');
    await page.evaluate(async () => {
      const { exposures } = await import('/src/data/db.ts' as string);
      const put = exposures.put.bind(exposures);
      exposures.put = async () => { exposures.put = put; throw new Error('Synthetic exposure failure'); };
    });
    if (mobile) await page.locator('.question-sheet-toggle').click();
    page.once('dialog', dialog => dialog.accept());
    await page.locator('.workspace-card button').last().click();
    await expect(page.locator('.material-workspace [role=alert]')).toBeVisible();
    await expect(note).toBeEnabled();
    await expect(note).toHaveValue('Keep the draft if changing passages fails.');
    expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).position, id)).toBe(0);
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('.workspace-card button').last().click();
    await expect(note).toHaveValue('Keep the draft if changing passages fails.');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('.workspace-card button').last().click();
    await expect(page.locator('.workspace-material')).toContainText(lesson.materials[1].title);
    await expect(note).toHaveValue('');
    await expect(page.locator('.material-workspace [role=alert]')).toHaveCount(0);
  });

  test('pausing and resuming a passage while its first exposure saves keeps the new playback active', async ({ page }) => {
    await holdFirstExposure(page);
    const { id } = await start(page, 'listening');
    await page.evaluate(() => { Reflect.set(window, 'holdExposure', true); });
    const player = page.locator('audio'), play = page.locator('.audio-play');
    await player.evaluate((audio: HTMLAudioElement) => { audio.muted = true; });
    await play.click();
    await expect.poll(() => page.evaluate(() => Reflect.get(window, 'exposureHeld'))).toBe(true);
    await expect(play).toHaveAccessibleName('暂停');
    await play.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await expect(play).toHaveAccessibleName('暂停');
    await page.evaluate(() => Reflect.get(window, 'releaseExposure')());
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance.playbackRequests, id)).toBe(2);
    await expect.poll(() => player.evaluate((audio: HTMLAudioElement) => !audio.paused && audio.currentTime > .1)).toBe(true);
    await expect(page.locator('.material-workspace [role=alert]')).toHaveCount(0);
  });

  test('changing audio releases the old preparation before its delayed exposure finishes', async ({ page }) => {
    await holdFirstExposure(page);
    const { id, lesson } = await start(page, 'listening');
    await page.evaluate(() => { (window as unknown as { holdExposure: boolean }).holdExposure = true; });
    await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.muted = true);
    await page.locator('.audio-play').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { exposureHeld?: boolean }).exposureHeld)).toBe(true);
    await page.locator('.workspace-card button').last().click();
    await expect(page.locator('audio')).toHaveAttribute('src', lesson.materials[1].audio!.src);
    await expect(page.locator('.audio-play')).toHaveAttribute('aria-label', '播放 / 重听');
    await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.muted = true);
    await page.locator('.audio-play').click();
    await expect.poll(() => page.locator('audio').evaluate((audio: HTMLAudioElement) => !audio.paused && audio.currentTime > .1)).toBe(true);
    await page.evaluate(() => (window as unknown as { releaseExposure: () => void }).releaseExposure());
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).assistance.playbackRequests, id)).toBe(1);
    expect(await page.locator('audio').evaluate((audio: HTMLAudioElement) => !audio.paused)).toBe(true);
    await expect(page.locator('.material-workspace [role=alert]')).toHaveCount(0);
  });

  test('an ended old recording cannot complete the newly selected recording after a delayed save', async ({ page }) => {
    await holdFirstExposure(page);
    const { id, lesson } = await start(page, 'listening');
    await page.evaluate(() => { (window as unknown as { holdExposure: boolean }).holdExposure = true; });
    await page.locator('audio').evaluate((audio: HTMLAudioElement) => { audio.muted = true; audio.playbackRate = 16; });
    await page.locator('.audio-play').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { exposureHeld?: boolean }).exposureHeld)).toBe(true);
    await expect.poll(() => page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.ended), { timeout: 15_000 }).toBe(true);
    await page.locator('.workspace-card button').last().click();
    await expect(page.locator('audio')).toHaveAttribute('src', lesson.materials[1].audio!.src);
    await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio.muted = true);
    await page.locator('.audio-play').click();
    await expect.poll(() => page.locator('audio').evaluate((audio: HTMLAudioElement) => !audio.paused && audio.currentTime > .1)).toBe(true);
    await page.evaluate(() => (window as unknown as { releaseExposure: () => void }).releaseExposure());
    const current = await page.evaluate(async id => {
      const { db, sessions } = await import('/src/data/db.ts' as string);
      return db.transaction('rw', sessions, () => sessions.get(id));
    }, id);
    expect(current.assistance.audioCompleted ?? false).toBe(false);
    await expect.poll(() => page.evaluate(async ({ id, previous }) => {
      const { sessions } = await import('/src/data/db.ts' as string);
      const session = await sessions.get(id);
      return { previous: !!session?.workspace?.assistance[previous]?.audioCompleted,
        current: !!session?.assistance.audioCompleted };
    }, { id, previous: lesson.materials[0].id })).toEqual({ previous: true, current: false });
    expect(await page.locator('audio').evaluate((audio: HTMLAudioElement) => !audio.paused && !audio.ended)).toBe(true);
    await expect(page.locator('.material-workspace [role=alert]')).toHaveCount(0);
  });


  test('a persisted single draft retains Today progress, survives navigation and commits its original answer', async ({ page }) => {
    const lesson = JSON.parse(readFileSync(new URL('../fixtures/content/a1-reading.json', import.meta.url), 'utf8')) as Lesson;
    await page.goto('/today'); await expect(page.getByRole('heading', { name: '练习', exact: true })).toBeVisible();
    const id = await page.evaluate(async lesson => {
      const data = await import('/src/data/db.ts' as string), session = await data.createSession(lesson), owner = 'isolated-single-draft';
      const first = lesson.materials[0].questions[0]; if (!('options' in first)) throw new Error('NO_CHOICE');
      await data.claimSession(session.id, owner); await data.saveDraft(session.id, owner, first.answer); await data.releaseSession(session.id, owner); return session.id;
    }, lesson);
    await page.reload();
    await expect(page.locator('.practice-card[data-skill=reading] [role=progressbar]')).toHaveAttribute('aria-valuenow', '1');
    await page.goto(`/learn/${id}`); await expect(page.locator('.material-workspace')).toBeVisible();
    if (mobile) await page.locator('.question-sheet-toggle').click();
    const all = lesson.materials.flatMap(material => material.questions), first = all[0];
    if (!('options' in first)) throw new Error('NO_CHOICE');
    await expect(page.locator('.workspace-question').first().getByRole('radio').nth(first.answer)).toBeChecked();
    await page.locator('.workspace-card button').last().click();
    await expect.poll(() => page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).sessions.get(id)).draft, id)).toBeUndefined();
    for (const [index, question] of all.entries()) {
      if (!index) continue;
      if (!('options' in question)) throw new Error('NO_CHOICE');
      await page.locator('.workspace-card button').nth(index).click();
      await page.locator('.workspace-question[data-selected=true]').getByRole('radio').nth(question.answer).check();
    }
    await page.locator('form button[type=submit]').click();
    await expect(page.locator('#workspace-result')).toBeVisible();
    await expect(page.locator('.workspace-review .slot-result')).toHaveText(all.map(() => /✓/));
    await page.reload(); await expect(page.locator('.workspace-review')).toHaveCount(all.length);
  });

});
