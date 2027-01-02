import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyFixtureAudio } from '../scripts/fixture-audio.ts';

test('all retained listening fixtures match their original SHA-256 records', () => {
  assert(verifyFixtureAudio(), 'Source evidence requires all original fixture recordings');
});
