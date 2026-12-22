import { graphLoader, modelBytes, modelJson, Tensor } from './onnx-v1.js';
import { dependencyInput, dependencyResult } from './dependency-decoder-v1.js';
import { loadUDPipe } from './udpipe-runtime-v1.js';

const base = '/resources/tree-dependency-v1/';
const rowBytes = 104;
const dimension = 100;
const root = 3n;
let parser;
let model;

async function loadModel() {
  const [loadGraph, meta, rows] = await Promise.all([
    graphLoader(base), modelJson(base, 'metadata'), modelBytes(base, 'vectors', 250000 * rowBytes),
  ]);
  if (meta.vectors.length * rowBytes !== rows.byteLength) throw new Error('TREE_MODEL_SIZE');
  const lexicon = new Map();
  for (const [i, word] of meta.vectors.entries()) lexicon.set(word, i);
  delete meta.vectors;
  // Load sequentially to bound peak memory during graph optimization.
  const tagger = await loadGraph('tagger');
  const dependency = await loadGraph('dependency');
  return { tagger, dependency, meta, lexicon, rows: new DataView(rows.buffer) };
}

function lookup(table, key) {
  return Object.hasOwn(table, key) ? BigInt(table[key]) : 1n;
}

async function enhance(input, { tagger, dependency, meta, lexicon, rows }) {
  const { tokens, width } = input;
  const n = tokens.length + 1;
  const word = new BigInt64Array(n);
  const lemma = new BigInt64Array(n);
  const chars = new BigInt64Array(n * width);
  const vectors = new Float32Array(n * dimension);
  word[0] = lemma[0] = chars[0] = root;
  for (let i = 0; i < n; i++) {
    let index = Number(root);
    if (i) {
      const token = tokens[i - 1];
      const lower = token.fields[1].toLowerCase();
      word[i] = lookup(meta.word, lower);
      lemma[i] = lookup(meta.lemma, token.fields[2].toLowerCase());
      for (const [j, char] of token.chars.entries()) chars[i * width + j] = lookup(meta.char, char);
      index = lexicon.get(lower.replaceAll(' ', '\u00a0')) ?? 1;
    }
    const offset = index * rowBytes;
    const scale = rows.getFloat32(offset, true);
    for (let j = 0; j < dimension; j++) vectors[i * dimension + j] = rows.getInt8(offset + 4 + j) * scale;
  }
  // The parser has an extra initial root token, absent from the POS sequence.
  const inputs = start => ({
    word: new Tensor('int64', word.subarray(start), [n - start]),
    chars: new Tensor('int64', chars.subarray(start * width), [n - start, width]),
    vectors: new Tensor('float32', vectors.subarray(start * dimension), [n - start, dimension]),
  });
  const { tags } = await tagger.run(inputs(1));
  const features = new BigInt64Array(2 * n);
  features[0] = features[1] = root;
  for (let i = 1; i < n; i++) {
    const offset = (i - 1) * tags.dims[1];
    features[i * 2] = tags.data[offset];
    features[i * 2 + 1] = tags.data[offset + 1];
  }
  const { scores, relations } = await dependency.run({
    ...inputs(0),
    lemma: new Tensor('int64', lemma, [n]),
    tags: new Tensor('int64', features, [n, 2]),
  });
  return dependencyResult(input, meta, { tags: tags.data, scores: scores.data, relations: relations.data });
}

self.addEventListener('message', async ({ data }) => {
  try {
    const engine = await (parser ??= loadUDPipe());
    const original = engine.parseToConllu(data);
    // Let the editor retain the original if a graph fails or takes too long.
    self.postMessage({ original });
    let input;
    try { input = dependencyInput(original, data); }
    catch { self.postMessage(''); return; }
    self.postMessage(await enhance(input, await (model ??= loadModel())));
  } catch {
    self.postMessage(null);
  }
});
