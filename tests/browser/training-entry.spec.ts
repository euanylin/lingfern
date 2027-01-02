import { fillWorkspace, submitWorkspace } from './workspace';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { selectPicker } from './picker';

const draft = JSON.parse(readFileSync(new URL('../fixtures/retired-content/voa-listening-checks.json', import.meta.url), 'utf8'))[0];
const providerSnapshot = structuredClone(draft); providerSnapshot.mode = 'test'; delete providerSnapshot.expectedMinutes;
// Keep both source roots and their evidence intact.
const word = JSON.parse(readFileSync(new URL('../../tests/fixtures/content/a1-listening.json', import.meta.url), 'utf8')).materials[0];
for (const question of word.questions) delete question.hints;
providerSnapshot.materials.push(word);

test('isolated practice snapshot uses the shared detail action and test restrictions without catalogue approval', async ({ page }) => {
  await page.goto('/settings');
  await selectPicker(page, '语言', 'en');
  const before = await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.count());
  let failed = false;
  let releaseMedia!: () => void;
  const retryPending = new Promise<void>(resolve => { releaseMedia = resolve; });
  await page.route('**/audio/a1-words/word-1.mp3', async route => {
    if (!failed) { failed = true; await route.fulfill({ status: 503 }); return; }
    await retryPending;
    await route.continue();
  });
  await page.evaluate(async fixture => {
    const { mountTaskDetail } = await import('/tests/fixtures/mountTaskDetail.ts' as string);
    // Keep valid practice fixtures outside normal curriculum installs.
    const practice = fixture;
    const { asTestLesson } = await import('/src/shared/content.ts' as string);
    mountTaskDetail({
      lesson: practice, locale: 'en', profileId: 'local-guest', action: 'Start listening', available: true,
      busy: false, startError: '',
      onStart: async () => { throw new Error('Practice callback must not run for Test'); },
      // Pass the exact preview snapshot without selecting another source.
      onCheck: async (snapshot: typeof practice) => { const session = await (await import('/src/data/db.ts' as string)).createSession(asTestLesson(snapshot)); location.assign(`/learn/${session.id}`); },
      onClose: () => {},
    });
  }, JSON.parse(readFileSync(new URL('../../tests/fixtures/content/a1-listening.json', import.meta.url), 'utf8')));
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('[data-mode=practice]')).toHaveText('Practice');
  await expect(dialog.locator('[data-mode=test]')).toHaveText('Test');
  await expect(dialog.locator('.error')).toBeVisible();
  await expect(dialog.locator('[data-mode=practice]')).toBeDisabled();
  await expect(dialog.locator('[data-mode=test]')).toBeDisabled();
  const heading = await dialog.getByRole('heading').first().textContent();
  const retry = dialog.getByRole('button', { name: 'Retry', exact: true });
  try {
    await expect(retry).toBeVisible();
    await retry.press('Enter');
    await expect(dialog.getByRole('status')).toContainText('Loading');
    await expect(dialog.locator('[data-mode=test]')).toBeDisabled();
  } finally { releaseMedia(); }
  await expect(dialog.locator('[data-mode=practice]')).toBeEnabled();
  await expect(dialog.getByRole('heading').first()).toHaveText(heading!);
  await expect(dialog.locator('[data-mode=practice]')).toBeFocused();
  await expect(dialog.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close', exact: true }).focus();
  await page.mouse.move(0, 0);
  await expect(dialog.locator('[data-mode=practice]')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await expect(dialog).toHaveCSS('opacity', '1');
  const buttons = await dialog.locator('button[data-mode]').evaluateAll(elements => elements.map(button => {
    const style = getComputedStyle(button), bounds = button.getBoundingClientRect();
    return { background: style.backgroundColor, ink: style.color, width: Math.round(bounds.width), height: bounds.height, top: bounds.top };
  }));
  expect(buttons[0]).toEqual(buttons[1]);
  await expect(dialog.locator('audio,.passage')).toHaveCount(0);
  expect(await page.evaluate(async () => (await import('/src/data/db.ts' as string)).sessions.count())).toBe(before);
  await dialog.locator('[data-mode=test]').click();
  await expect(page.locator('.question-panel')).toBeVisible();
  await expect(page.locator('.session-meta')).toHaveCount(0);
  await expect(page.locator('.check-intro')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload(); await expect(page.locator('.question-panel')).toBeVisible();
  await expect(page.locator('.question-sheet-toggle')).not.toBeVisible();
  await expect(page.getByRole('button', { name: /hint/i })).toHaveCount(0);
  await expect(page.locator('.dictionary-panel')).toHaveCount(0);
  await expect(page.locator('.audio-timeline input[type=range]')).toBeVisible();
  await expect(page.locator('.teaching,.hint,.ai-handoff,.self-assessment,.selection-dictionary,.check-end')).toHaveCount(0);
  const actual = await page.evaluate(async () => (await (await import('/src/data/db.ts' as string)).sessions.toArray())[0].lesson);
  const practice = JSON.parse(readFileSync(new URL('../../tests/fixtures/content/a1-listening.json', import.meta.url), 'utf8'));
  expect(actual.mode).toBe('test'); expect(actual.id).toBe(practice.id); expect(actual.reviewStatus).toBe(practice.reviewStatus);
  expect(actual.materials.map((material: { rootId: string; questions: { id: string }[] }) => ({ rootId: material.rootId, ids: material.questions.map(question => question.id) }))).toEqual(practice.materials.map((material: { rootId: string; questions: { id: string }[] }) => ({ rootId: material.rootId, ids: material.questions.map(question => question.id) })));
  expect(actual.teaching).toBeUndefined(); expect(actual.workedExample).toBeUndefined();
});

test('isolated draft provider audio uses test controls without approving the source for the catalogue', async ({ page }) => {
  await page.goto('/settings'); await selectPicker(page, '语言', 'en');
  await page.evaluate(async fixture => {
    // Reuse legacy media/questions in test mode without releasing practice sources.
    const { createSession } = await import('/src/data/db.ts' as string);
    const session = await createSession({ ...fixture, mode: 'test' }); location.assign(`/learn/${session.id}`);
  }, providerSnapshot);
  await expect(page.locator('.question-panel')).toBeVisible(); await expect(page.locator('.check-intro')).toHaveCount(0);
  await expect(page.locator('.session-meta')).toHaveCount(0);
  await expect(page.locator('.audio-timeline input[type=range]')).toBeVisible();
  await expect(page.locator('.teaching,.hint,.ai-handoff,.self-assessment,.selection-dictionary,.check-end')).toHaveCount(0);
  await fillWorkspace(page);
  await expect(page.locator('.workspace-review,.feedback,.option[data-result]')).toHaveCount(0);
  await page.reload(); await expect(page.locator('.workspace-review,.feedback')).toHaveCount(0);
  await fillWorkspace(page); await submitWorkspace(page);
  await expect(page.locator('.workspace-review')).toHaveCount(5);
  await expect(page.locator('.workspace-player-bar .audio-play')).toBeEnabled();
  const state = await page.evaluate(async () => {
    const { sessions, attempts } = await import('/src/data/db.ts' as string);
    const session = (await sessions.toArray())[0];
    return { skill: session.lesson.skill, mode: session.lesson.mode, reviewStatus: session.lesson.reviewStatus,
      checkGroup: !!session.checkGroupId, practiceGroup: !!session.practiceGroupId,
      sameQuestionIds: JSON.stringify(session.lesson.materials.flatMap((material: { questions: { id: string }[] }) => material.questions.map(question => question.id))), helpers: !!session.lesson.teaching || !!session.lesson.workedExample || session.lesson.materials.some((material: { questions: { hints?: unknown; modelAnswer?: unknown }[] }) => material.questions.some(question => question.hints || question.modelAnswer)),
      attempts: (await attempts.toArray()).map((saved: { correct: boolean; assistance: { audioCompleted?: boolean; hintLevel: number; dictionaryUsed?: boolean } }) => ({ correct: saved.correct, audioCompleted: saved.assistance.audioCompleted, hints: saved.assistance.hintLevel, dictionary: !!saved.assistance.dictionaryUsed })) };
  });
  expect(state).toEqual({ skill: 'listening', mode: 'test', reviewStatus: 'draft', checkGroup: false, practiceGroup: false,
    sameQuestionIds: JSON.stringify(providerSnapshot.materials.flatMap((material: { questions: { id: string }[] }) => material.questions.map(question => question.id))), helpers: false,
    attempts: Array.from({ length: 5 }, () => ({ correct: true, audioCompleted: true, hints: 0, dictionary: false })) });
  await page.reload(); await expect(page.locator('.workspace-review')).toHaveCount(5);
  await expect(page.locator('.workspace-player-bar .audio-play')).toBeEnabled();
});

for (const phase of ['playing', 'starting', 'failed'] as const) {
  test('ending a retained listening check retires the player while ' + phase, async ({ page }) => {
    await page.goto('/settings');
    await selectPicker(page, '语言', 'en');
    const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, draft);
    if (phase === 'failed') await page.route('**/voa-commute-check.mp3', route => route.fulfill({ status: 503 }));
    await page.goto('/learn/' + id);
    await page.getByRole('button', { name: 'Begin check', exact: true }).click();
    const player = page.locator('.workspace-player-bar audio');
    const element = await player.elementHandle();
    if (phase === 'failed') {
      await expect(page.locator('.workspace-player [role=alert]')).toBeVisible();
    } else {
      if (phase === 'starting') await player.evaluate(node => {
        const audio = node as HTMLAudioElement;
        audio.play = () => new Promise<void>(resolve => {
          audio.dataset.started = 'true';
          audio.pause = () => { audio.dataset.cancelled = 'true'; resolve(); };
        });
      });
      await page.locator('.workspace-player-bar .audio-play').click();
      if (phase === 'starting') await expect(player).toHaveAttribute('data-started', 'true');
      else await expect(player).toHaveJSProperty('paused', false);
    }
    await page.getByRole('button', { name: 'End check', exact: true }).click();
    const result = page.locator('#workspace-result');
    await expect(result).toHaveText('Check ended');
    await expect(page.locator('.workspace-player-bar,.workspace-player [role=alert]')).toHaveCount(0);
    if (phase === 'starting') expect(await element.getAttribute('data-cancelled')).toBe('true');
    else if (phase === 'playing') expect(await element.evaluate(node => (node as HTMLAudioElement).paused)).toBe(true);
    await page.reload();
    await expect(page.locator('header.session-header')).toBeVisible({ timeout: 10_000 });
    await expect(result).toHaveText('Check ended');
    await expect(page.locator('.workspace-player-bar,.workspace-player [role=alert]')).toHaveCount(0);
  });
}
