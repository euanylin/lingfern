import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { groupedListening } from '../fixtures/workspace-lessons';
import { questionSlots } from '../../src/shared/practiceWorkspace';
import type { Lesson } from '../../src/shared/content';
import { focusQuestion, openSnapshot } from './workspace';

test('rapid edits save the latest complete answer once per queued question', async ({ page }) => {
  const { id, lesson } = await openSnapshot(page, 'a2-reading');
  const questionId = lesson.materials[0].questions[0].id;
  const cells = page.locator('.answer-table textarea');
  await cells.first().focus();
  await page.evaluate(async () => {
    const { sessions } = await import('/src/data/db.ts' as string);
    let writes = 0;
    sessions.hook('updating', (changes: Record<string, unknown>) => {
      if (Object.keys(changes).some(key => key === 'workspace' || key.startsWith('workspace.drafts'))) {
        document.documentElement.dataset.draftWrites = String(++writes);
      }
    });
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    const [first, second] = document.querySelectorAll('.answer-table textarea');
    for (const [field, value] of [[first, '1'], [first, '11:00'], [second, '9'], [second, '9:00']] as const) {
      set.call(field, value);
      field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    }
  });
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  await expect(page.locator('html')).toHaveAttribute('data-draft-writes', '1');
  const draft = await page.evaluate(async ({ id, questionId }) =>
    (await (await import('/src/data/db.ts' as string)).sessions.get(id)).workspace.drafts[questionId], { id, questionId });
  expect(draft).toEqual(['11:00', '9:00']);
});

for (const width of [1440, 375]) test(`large lessons keep grouped answers and feedback across ranges at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 820 });
  const lesson = JSON.parse(readFileSync('tests/fixtures/content/a1-reading.json', 'utf8')) as Lesson;
  const table = (JSON.parse(readFileSync('tests/fixtures/content/a2-reading.json', 'utf8')) as Lesson).materials[0];
  const [material] = lesson.materials;
  material.blocks.push(...table.blocks);
  const choices = Array.from({ length: 99 }, (_, index) => ({ ...material.questions[0], id: `choice-${index}` }));
  material.questions = [...choices, table.questions[0]];
  await page.goto('/today');
  const id = await page.evaluate(async lesson => {
    const { sessions, createSession } = await import('/src/data/db.ts' as string);
    const { id } = await createSession(lesson);
    const drafts = Object.fromEntries(lesson.materials.flatMap(material => material.questions).slice(1)
      .filter(question => 'options' in question).map(question => [question.id, 0]));
    await sessions.update(id, { workspace: { drafts, assistance: {} } });
    return id;
  }, lesson);
  await page.goto(`/learn/${id}`);
  if (width < 1200) await page.locator('.question-sheet-toggle').click();
  const nav = page.locator('#workspace-question-nav button');
  const range = page.locator('.question-sheet-content > .setting .setting-trigger');
  await expect(nav).toHaveCount(99);
  await expect(range).toContainText('1–99');
  const choice = page.locator('.workspace-question label').first();
  await choice.click();
  await page.locator('.workspace-questions form > button').click();
  await expect(nav).toHaveText(['100', '101', '102', '103']);
  await expect(page.locator('.workspace-question h2')).toBeFocused();
  await expect(range).toContainText('100–103');
  const cells = page.locator('.answer-table textarea');
  await cells.first().fill('11:00');
  await range.click();
  await page.getByRole('option', { name: '1–99' }).click();
  await expect(choice.locator('input')).toBeChecked();
  await page.locator('.workspace-questions form > button').click();
  await expect(cells.first()).toHaveValue('11:00');
  await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
  await page.reload();
  if (width < 1200) await page.locator('.question-sheet-toggle').click();
  await expect(cells.first()).toHaveValue('11:00');
  await cells.last().fill('9:00');
  await page.locator('.workspace-questions form > button').click();
  await page.locator('.workspace-questions form > button[type=submit]').click();
  await expect(page.locator('#workspace-result')).toBeVisible();
  const reviews = page.locator('.workspace-review:visible');
  await expect(reviews).toHaveCount(99);
  const feedback = reviews.first().locator('.ai-handoff');
  await feedback.locator('summary').first().click();
  const note = feedback.getByLabel('粘贴纯文本反馈');
  await note.fill('Synthetic unsent note');
  const reviewRange = page.locator('.feedback > .setting .setting-trigger');
  await reviewRange.click();
  await page.getByRole('option', { name: '100–103' }).click();
  await expect(reviews).toHaveCount(3);
  await expect(reviews.first().locator('.slot-result')).toHaveCount(2);
  await reviewRange.click();
  await page.getByRole('option', { name: '1–99' }).click();
  await expect(note).toHaveValue('Synthetic unsent note');
});

for (const [fixture, width, height] of [['a2-reading', 1440, 480], ['a2-listening', 844, 390]] as const) {
  test(`numbered navigation reveals the prompt in short ${fixture} sessions`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const { lesson } = await openSnapshot(page, fixture);
    const section = await focusQuestion(page, lesson, 1);
    const heading = section.getByRole('heading').first();
    await expect(heading).toBeFocused();
    await expect.poll(() => heading.evaluate(element => {
      const target = element.getBoundingClientRect();
      return target.top >= document.querySelector('.session-header')!.getBoundingClientRect().bottom && target.bottom <= innerHeight;
    })).toBe(true);
    await page.keyboard.press('Tab');
    expect(await section.evaluate(element => element.contains(document.activeElement))).toBe(true);
  });
}

for (const mobile of [false, true]) test.describe(`question navigation mobile=${mobile}`, () => {
  test.use({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: mobile, isMobile: mobile });
  for (const skill of ['reading', 'listening']) test(`${skill} locates every slot without editing and retains drafts`, async ({ page }, info) => {
    const lesson = skill === 'listening' ? groupedListening() : JSON.parse(readFileSync(new URL('../fixtures/content/b1-summary-reading.json', import.meta.url), 'utf8')) as Lesson;
    lesson.organization = 'material-v1';
    if (skill === 'reading') for (const material of lesson.materials) for (const question of material.questions) if ('criteria' in question) question.parts = ['What is uncertain?', 'What should the reader do next?', 'What is the alternative?'];
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto('/today'); await expect(page.getByRole('heading', { name: '练习', exact: true })).toBeVisible();
    const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
    await page.goto(`/learn/${id}`); await expect(page.locator('.material-workspace')).toBeVisible();
    if (mobile && skill === 'reading') await page.locator('.question-sheet-toggle').click();
    const group = skill === 'listening' ? lesson.materials.slice(0, 2) : lesson.materials;
    const all = lesson.materials.flatMap(material => material.questions), slots = all.flatMap(question => Array.from({ length: questionSlots(question) }, (_, slot) => ({ question, slot })));
    if (skill === 'listening') {
      await expect(page.locator('.workspace-question h2')).toHaveCount(group.flatMap(material => material.questions).length);
      expect(await page.locator('.workspace-question h2').evaluateAll(elements => elements.map(element => element.id))).toEqual(group.flatMap(material => material.questions.map(question => `prompt-${question.id}`)));
      expect(await page.locator('form').evaluate(element => element.scrollHeight)).toBeGreaterThan(mobile ? 844 : 900);
      await page.locator('audio').evaluate((audio: HTMLAudioElement) => { audio.muted = true; (window as unknown as { originalAudio: HTMLAudioElement }).originalAudio = audio; });
      await page.locator('.audio-play').click();
      await expect.poll(() => page.locator('audio').evaluate((audio: HTMLAudioElement) => !audio.paused && audio.currentTime > .1)).toBe(true);
    }
    await page.locator('audio').evaluateAll(elements => { const audio = elements[0] as HTMLAudioElement | undefined; if (!audio) return; const trace = { start: audio.currentTime, events: [] as string[] }; (window as unknown as { audioTrace: typeof trace }).audioTrace = trace; for (const type of ['loadstart', 'emptied', 'pause']) audio.addEventListener(type, () => trace.events.push(type)); });
    await page.evaluate(() => { (window as unknown as { editableFocus: string[] }).editableFocus = []; document.addEventListener('focusin', event => { const element = event.target as HTMLElement; if (element.matches('input:not([type=range]),textarea,[contenteditable=true]')) (window as unknown as { editableFocus: string[] }).editableFocus.push(element.id); }); });
    const limit = group.flatMap(material => material.questions).reduce((sum, question) => sum + questionSlots(question), 0);
    for (const index of [0, Math.floor(limit / 2), limit - 1, 0, limit - 1]) {
      const { question, slot } = slots[index];
      await page.locator('.workspace-card summary').evaluate((element: HTMLElement) => { (element.parentElement as HTMLDetailsElement).open = true; });
      const button = page.locator('.workspace-card button').nth(index);
      if (mobile) await button.tap(); else await button.click();
      await expect(page.locator(`[id="prompt-${question.id}"]`)).toBeFocused();
      await expect(page.locator('.workspace-card [aria-current]')).toHaveText(String(index + 1));
      const anchor = 'pairs' in question ? page.locator(`[id="prompt-${question.id}"]`).locator('..').locator('.setting').nth(slot) : page.locator(`[id="answer-${question.id}-${slot}"]`);
      if (slot) await expect(anchor).toBeInViewport();
      const heading = page.locator(`[id="prompt-${question.id}"]`);
      if (!slot) expect(await heading.evaluate(element => {
        const bar = document.querySelector('.question-progress')!, panel = element.closest('.question-sheet-content')!;
        return element.getBoundingClientRect().top >= (getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : panel.getBoundingClientRect().top) - 1;
      })).toBe(true);
    }
    expect(await page.evaluate(() => (window as unknown as { editableFocus: string[] }).editableFocus)).toEqual([]);
    await expect(page.getByRole('listbox')).toHaveCount(0);
    const field = page.locator('.workspace-question textarea').first();
    if (mobile) await field.tap(); else await field.click();
    await field.fill('A retained, explicitly entered response.');
    await expect(page.locator('.workspace-save-status')).toHaveText('已保存在本设备');
    await page.locator('.workspace-card summary').click(); await page.locator('.workspace-card summary').click();
    await page.locator('.workspace-card button').first().click();
    await expect(page.locator(`[id="prompt-${slots[0].question.id}"]`)).toBeFocused();
    await page.waitForTimeout(350); // Include the sheet transition and queued draft completion.
    expect(await page.evaluate(() => document.activeElement?.matches('input,textarea,[contenteditable=true]'))).toBe(false);
    if (skill === 'listening') {
      expect(await page.locator('audio').evaluate((audio: HTMLAudioElement) => audio === (window as unknown as { originalAudio: HTMLAudioElement }).originalAudio && !audio.paused && audio.currentTime > .1)).toBe(true);
      expect(await page.locator('audio').evaluate((audio: HTMLAudioElement) => { const trace = (window as unknown as { audioTrace: { start: number; events: string[] } }).audioTrace; return { progressed: audio.currentTime > trace.start, events: trace.events }; })).toEqual({ progressed: true, events: [] });
    }
    await page.locator('.workspace-card button').nth(limit - 1).click();
    await expect(page.locator('.workspace-question textarea').first()).toHaveValue('A retained, explicitly entered response.');
    await page.screenshot({ path: info.outputPath(`${skill}-${mobile ? 'touch' : 'desktop'}.png`), fullPage: true });
    await page.reload();
    if (mobile && skill === 'reading') await page.locator('.question-sheet-toggle').click();
    await page.locator('.workspace-card button').nth(limit - 1).click();
    await expect(page.locator('.workspace-question textarea').first()).toHaveValue('A retained, explicitly entered response.');
    expect(errors).toEqual([]);
  });
});


for (const mobile of [false, true]) test.describe(`listening submit mobile=${mobile}`, () => {
  test.use({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: mobile, isMobile: mobile });
  for (const interleaved of [false, true]) test(`submit follows the final audio question, interleaved=${interleaved}`, async ({ page }) => {
    const lesson = groupedListening();
    if (interleaved) [lesson.materials[1], lesson.materials[2]] = [lesson.materials[2], lesson.materials[1]];
    await page.goto('/today'); await expect(page.getByRole('heading', { name: '练习', exact: true })).toBeVisible();
    const id = await page.evaluate(async lesson => (await (await import('/src/data/db.ts' as string)).createSession(lesson)).id, lesson);
    await page.goto(`/learn/${id}`); await expect(page.locator('.material-workspace')).toBeVisible();
    const form = page.locator('.workspace-questions form');
    await expect(form.locator('button[type=submit]')).toHaveCount(0);
    await page.locator('#answer-same-audio-word-0').fill('draft-before-next-audio');
    await page.locator('#answer-same-audio-word-0').press('Enter');
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(await page.evaluate(async id => (await (await import('/src/data/db.ts' as string)).attempts.where('sessionId').equals(id).count()), id)).toBe(0);
    const next = form.locator(':scope>button[type=button]');
    expect(await next.evaluate(element => element.previousElementSibling?.classList.contains('workspace-question'))).toBe(true);
    if (mobile) await next.tap(); else await next.click();
    const other = lesson.materials.find(material => material.audio!.src !== lesson.materials[0].audio!.src)!;
    await expect(page.locator('audio')).toHaveAttribute('src', other.audio!.src);
    await expect(page.locator('.workspace-question')).toHaveCount(other.questions.length);
    const submit = form.locator('button[type=submit]'); await expect(submit).toHaveCount(1);
    expect(await submit.evaluate(element => element.previousElementSibling?.classList.contains('workspace-question'))).toBe(true);
    await expect(form.locator(':scope>button[type=button]')).toHaveCount(0);
    await page.locator('.workspace-card button').first().click();
    await expect(form.locator('button[type=submit]')).toHaveCount(0);
    await expect(page.locator('#answer-same-audio-word-0')).toHaveValue('draft-before-next-audio');
  });
});
