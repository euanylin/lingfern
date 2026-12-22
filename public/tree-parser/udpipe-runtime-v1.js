import createUDPipe from './udpipe-v1.js';

const resources = '/resources/tree-parser-v1/';
export async function loadUDPipe(readInstalled) {
  const engine = await createUDPipe(readInstalled
    ? { wasmBinary: await readInstalled('udpipe.wasm') }
    : { locateFile: () => resources + 'udpipe.wasm' });
  const bytes = readInstalled ? await readInstalled('english.udpipe') : await readModel();
  if (bytes.length !== 16368326) throw new Error('TREE_MODEL_SIZE');
  engine.FS.writeFile('/english.udpipe', bytes);
  if (!engine.initModel('/english.udpipe')) throw new Error('TREE_MODEL');
  engine.FS.unlink('/english.udpipe');
  return engine;
}

async function readModel() {
  const model = await fetch(resources + 'english.udpipe', { credentials: 'omit', redirect: 'error' });
  if (!model.ok) throw new Error('TREE_MODEL');
  return new Uint8Array(await model.arrayBuffer());
}
