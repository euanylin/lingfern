import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const directory = 'private/corpus/spoken/listening-clips';
const index = JSON.parse(await readFile(`${directory}/index.json`, 'utf8'));
assert.equal(index.complete, true);
const examples = index.records.filter(record => !record.qualityFlags.length).slice(0, 3);
assert.equal(examples.length, 3);
assert.equal(new Set(examples.map(record => record.rootId)).size, 3, 'Expected three different source records');
const samples = await Promise.all(examples.map(async record => {
  const clip = record.clips[0];
  assert.match(clip.id, /^[a-f0-9]{64}$/);
  assert.equal(clip.file, `audio/${clip.id}.mp3`);
  const bytes = await readFile(`${directory}/${clip.file}`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), clip.sha256, 'Clip differs from the index');
  return { clip, bytes };
}));
assert.equal(new Set(samples.map(({ clip }) => clip.sha256)).size, 3, 'Expected three different audio files');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 375, height: 812 } });
const page = await context.newPage();
const errors = [], external = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('**/*', route => {
  if (route.request().url().startsWith('http://127.0.0.1:8787/')) return route.continue();
  external.push(route.request().url()); return route.abort();
});
try {
  await page.goto('http://127.0.0.1:8787/today');
  await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible();
  await context.setOffline(true);
  for (const { clip, bytes } of samples) {
    await page.evaluate(({ encoded, text }) => {
      document.getElementById('local-clip-check')?.remove();
      const section = document.createElement('section'); section.id = 'local-clip-check'; section.style.paddingBottom = '120px';
      const paragraph = document.createElement('p'); paragraph.textContent = text;
      const audio = document.createElement('audio'); audio.controls = true;
      const raw = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
      audio.src = URL.createObjectURL(new Blob([raw], { type: 'audio/mpeg' }));
      audio.onended = () => { section.dataset.ended = 'true'; URL.revokeObjectURL(audio.src); };
      const button = document.createElement('button'); button.textContent = 'Play local clip';
      button.onclick = () => { audio.playbackRate = 4; void audio.play(); };
      section.append(paragraph, audio, button); document.body.append(section);
    }, { encoded: bytes.toString('base64'), text: clip.text });
    await page.getByRole('button', { name: 'Play local clip', exact: true }).click();
    await expect(page.locator('#local-clip-check')).toHaveAttribute('data-ended', 'true', { timeout: clip.duration * 250 + 15000 });
    const actual = await page.locator('#local-clip-check audio').evaluate(audio => ({ duration: audio.duration, ended: audio.ended, error: audio.error?.code }));
    assert(actual.ended && !actual.error && Math.abs(actual.duration - clip.duration) < .2);
  }
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  console.log('PASS: Today rendered and three distinct, hash-verified clips finished offline playback in Chrome. Transcript and publication review remain separate.');
} finally { await context.close(); await browser.close(); }
