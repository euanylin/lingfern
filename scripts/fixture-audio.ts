import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import sources from '../tests/fixtures/audio-sources.json' with { type: 'json' };

// An exported checkout has no recordings. A partial set must never turn into silence.
export function verifyFixtureAudio() {
  const root = 'tests/fixtures/public';
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(path => /\.mp3$/i.test(path));
  assert.equal(sources.length, 10, 'Invalid fixture audio index');
  assert.equal(new Set(sources.map(source => source.path)).size, sources.length, 'Duplicate fixture recording');
  for (const { path, duration } of sources) {
    assert(/^\/audio\/(?:a2|[bc][12])-speech\/[a-z0-9-]+\.mp3$/.test(path), 'Invalid fixture path: ' + path);
    assert(Number.isFinite(duration) && duration > 0 && duration <= 360, 'Invalid fixture duration: ' + path);
  }
  if (!files.length) return false;
  assert.equal(files.length, sources.length, 'Incomplete or unexpected fixture recordings');
  for (const { path, sha256 } of sources) {
    assert(lstatSync(root + path).isFile(), 'Invalid fixture recording: ' + path);
    assert.equal(createHash('sha256').update(readFileSync(root + path)).digest('hex'), sha256, 'Fixture recording changed: ' + path);
  }
  return true;
}

// MPEG-1 Layer III, 32 kbps, 48 kHz mono. Each 96-byte frame plays 24 ms of silence.
export function silentMp3(duration: number) {
  const frame = Buffer.alloc(96);
  frame.set([0xff, 0xfb, 0x14, 0xc0]);
  return Buffer.alloc(Math.ceil(duration / 0.024) * frame.length, frame);
}
