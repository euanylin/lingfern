import { maxInstalledCorpusBanks } from '../core/corpusLimits';
import { practiceInventory } from './practicePacks';
import { pendingListening } from './sourcePacks';

function loadStarter() {
  return Promise.all([import('virtual:spoken-start'), import('./listeningStart')]).then(([{ default: manifest }, module]) =>
    manifest ? (entry: Parameters<typeof module.listeningStart>[1], profileId: string) => module.listeningStart(manifest, entry, profileId) : undefined,
  () => undefined);
}

export async function installedIndex(index: typeof import('virtual:spoken-draw').default, hashes: string[]) {
  if (!index) return;
  const installed = new Set(hashes);
  const pages = index.pages.filter(page => page.hashes.some(hash => installed.has(hash)));
  const parts = await Promise.all(pages.map(page => page.load()));
  return { traits: index.traits, banks: parts.flatMap(part => part.default) };
}

async function inventory(profileId: string) {
  const { hashes, staged } = await practiceInventory(profileId);
  // Reading-only libraries do not need the listening index.
  const known = hashes.length ? await import('virtual:source-only-packs').then(module => module.default, () => undefined) : undefined;
  return { hashes: known ? hashes.filter(hash => known[hash] !== 'reading') : hashes, staged };
}

// Start the key snapshot in parallel with the practice code after an explicit click.
export async function listeningPlan(profileId: string, online: boolean) {
  let { hashes, staged } = await inventory(profileId);
  if (online && staged.size && !hashes.length) {
    const finishing = pendingListening(profileId);
    if (finishing) {
      await finishing;
      ({ hashes, staged } = await inventory(profileId));
    }
  }
  const direct = !staged.size && online;
  const starter = direct && !hashes.length ? loadStarter() : undefined;
  const draw = hashes.length >= 8 && hashes.length <= maxInstalledCorpusBanks
    ? Promise.all([import('virtual:spoken-draw').then(module => installedIndex(module.default, hashes)), import('./spokenDraw')]).then(([index, module]) =>
      index ? (input: Parameters<typeof module.indexedListening>[2]) => module.indexedListening(index, hashes, input) : undefined,
    () => undefined) : undefined;
  return { draw, starter: direct ? () => starter ?? loadStarter() : undefined };
}
