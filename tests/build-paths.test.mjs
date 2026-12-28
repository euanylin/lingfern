import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { zipSync } from 'fflate';
import { checkBuildPaths } from '../scripts/check-dist.mjs';

test('rejects host paths in binary data and nested downloads without logging matched text', () => {
  const home = ['', 'Users', 'synthetic', 'project', 'file.cpp'].join('/');
  for (const path of [home, home.replaceAll('/', '\\/'), encodeURIComponent(home),
    'C:' + home.replaceAll('/', '\\'), ['', 'home', 'synthetic', 'a.c'].join('/'),
    ['', 'mnt', 'builder', '_work', '1', 'a.cc'].join('/'), Buffer.from(home, 'utf16le')]) {
    const bytes = Buffer.concat([Buffer.from([0, 255]), Buffer.from(path), Buffer.of(0)]);
    assert.throws(() => checkBuildPaths('parser.wasm', bytes), { message: 'Local build path: parser.wasm' });
    const archive = Buffer.from(zipSync({ 'model.bin': gzipSync(bytes) }));
    assert.throws(() => checkBuildPaths('model.zip', archive), { message: 'Local build path: model.zip' });
  }
  checkBuildPaths('portable.wasm', Buffer.from('third_party/parser/a.cpp\0https://example.org/users/a/doc'));
});
