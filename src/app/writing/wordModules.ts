import { builtWordModules, loadWordChunk } from './wordReader';

export function wordRetryModules() {
  const modules = builtWordModules();
  return modules ? [modules.officeImport, modules.wordRoundTrip, ...modules.shared] : [];
}

async function prepare() {
  const modules = builtWordModules();
  if (modules) {
    const ordered = loadWordChunk(modules.officeImport).then(() => loadWordChunk(modules.wordRoundTrip));
    await Promise.all([ordered, ...modules.shared.map(loadWordChunk)]);
  } else {
    await import('./officeImport');
    await import('./wordRoundTrip');
  }
}

let pending: Promise<void> | undefined;

export function prepareWordModules() {
  return pending ??= prepare().catch(error => {
    pending = undefined;
    throw error;
  });
}

export async function loadWordEditor() {
  await prepareWordModules();
  const [{ default: Editor }, { inspectWordBody }] = await Promise.all([
    import('./NativeWord'), import('./wordRoundTrip'), import('./officeImport'),
  ]);
  return { Editor, inspectWordBody };
}
