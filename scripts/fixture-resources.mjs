import { constants, cp, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import sources from '../tests/fixtures/audio-sources.json' with { type: 'json' };
import { silentMp3, verifyFixtureAudio } from './fixture-audio.ts';
import { fixtureBase, fixtureRoot } from './fixture-paths.ts';

// Keep the last complete fixture set until every catalogue has been verified.
await mkdir(fixtureBase, { recursive: true });
const stage = await mkdtemp(fixtureBase + '/prepare-');
try {
  const originals = verifyFixtureAudio();
  const copy = { recursive: true, mode: constants.COPYFILE_FICLONE };
  await mkdir(`${stage}/content`);
  await cp('content/source-packs.json', `${stage}/content/source-packs.json`);
  await cp('public', `${stage}/public`, copy);
  await cp('tests/fixtures/public', `${stage}/public`, copy);
  if (!originals) for (const { path, duration } of sources) {
    const target = `${stage}/public${path}`;
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, silentMp3(duration), { flag: 'wx' });
  }
  const env = { ...process.env, LINGFERN_RESOURCE_PUBLIC_ROOT: `${stage}/public`, LINGFERN_RESOURCE_CATALOGUE_ROOT: `${stage}/content` };
  for (const script of ['offline-resources', 'resource-packs', 'runtime-resources']) {
    const result = spawnSync(process.execPath, [`scripts/${script}.mjs`], { env, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Fixture resource build failed: ${script}`);
  }
  const previous = stage + '-previous';
  let saved = false;
  try {
    await rename(fixtureRoot, previous);
    saved = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rename(stage, fixtureRoot);
  } catch (error) {
    if (saved) await rename(previous, fixtureRoot);
    throw error;
  }
  if (saved) await rm(previous, { recursive: true });
} finally {
  await rm(stage, { recursive: true, force: true });
}
