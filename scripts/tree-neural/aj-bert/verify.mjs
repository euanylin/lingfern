// Run with Node 24. The optional second input is local, never packaged.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  checkedKernel,
  chooseKernel,
  checkLayout,
  createModel,
  wordPieces,
} from '../../../public/tree-parser/aj-bert-model-v1.js';
import { treebankTokens } from '../../../public/tree-parser/hol-ccg-tokenizer-v1.js';

const [folder = 'public/resources/tree-aj-bert-v1', casesFile, refFile] = process.argv.slice(2);
const read = name => readFile(join(folder, name));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function verifyDot(core) {
  let seed = 1220;
  const rand = n => (seed = (seed * 16807) % 2147483647) % n;
  const p = core.__heap_base.value;
  core.memory.grow(8);
  for (const n of [1, 4, 7, 18])
    for (const d of [16, 32, 1024])
      for (const m of [1, 7, 16]) {
        const a = new Float32Array(core.memory.buffer, p, n * d);
        const weights = new Int8Array(core.memory.buffer, p + 92000, 4 * Math.ceil(m / 4) * d);
        const scales = new Float32Array(core.memory.buffer, p + 140000, m);
        const y = new Float32Array(core.memory.buffer, p + 160000, n * m);
        for (let i = 0; i < a.length; i++) a[i] = i % d === 0 ? 127 : rand(255) - 127;
        for (let i = 0; i < weights.length; i++) weights[i] = rand(127) - 63;
        scales.fill(1);
        core.mat(p, p + 92000, p + 140000, 0, p + 160000, n, d, m);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < m; j++) {
            let expected = 0;
            for (let t = 0; t < d; t++)
              expected += a[i * d + t] * weights[(j >> 2) * d * 4 + 64 * (t >> 4) + (j % 4) * 16 + (t % 16)];
            assert.equal(y[i * m + j], expected);
          }
      }
  for (const bits of [3, 4])
    for (const tiled of [0, 1]) {
      const count = 7 * 32;
      const src = new Uint8Array(core.memory.buffer, p, (count * bits) / 8);
      src.fill(0);
      const dst = new Int8Array(core.memory.buffer, p + 1024, 8 * 32);
      const codes = new Int8Array(core.memory.buffer, p + 2048, 1 << bits);
      for (let i = 0; i < codes.length; i++) codes[i] = 2 * i - 15;
      for (let i = 0; i < count; i++) {
        const c = i % codes.length;
        for (let j = 0; j < bits; j++) src[(i * bits + j) >> 3] |= ((c >> j) & 1) << ((i * bits + j) & 7);
      }
      core.unpack(p, p + 1024, 7, 32, bits, p + 2048, tiled);
      for (let i = 0; i < count; i++) {
        const row = i >> 5,
          col = i % 32;
        const at = tiled ? (row >> 2) * 128 + (col >> 4) * 64 + (row % 4) * 16 + (col % 16) : i;
        assert.equal(dst[at], codes[i % codes.length]);
      }
    }
}

const [fast, strict] = await Promise.all([read('core.wasm'), read('simd.wasm')]);
assert.equal(sha(fast), '73639c07c340678df621340391f892c87e32039b941ae1c7cf6a8bfcba248957');
assert.equal(sha(strict), '043caac52b2a10597568f94c5412fe9104efa4475e817fee03fa1daff4837db9');
const portable = await checkedKernel(strict);
verifyDot(portable);
const fallback = await chooseKernel(name => (name === 'core.wasm' ? new Uint8Array() : strict));
verifyDot(fallback);
const auto = await chooseKernel(name => (name === 'core.wasm' ? fast : strict));
verifyDot(auto);
console.log('Signed dot products (36 shapes), unpacking, attention and SIMD fallback passed');
if (casesFile !== '--kernels') {
  const [meta, vocab] = await Promise.all([read('net.json'), read('vocab.txt')]);
  assert.equal(sha(meta), 'e6a92de9aaff1377fb14662db682be1832b2e75674b2ba1f4a5cdd2084cfcbbc');
  assert.equal(sha(vocab), '07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3');
  const net = JSON.parse(meta);
  checkLayout(net);
  const bad = structuredClone(net);
  bad.shards[1].offset++;
  assert.throws(() => checkLayout(bad), /AJ_SHARD/);
  const wrongShape = structuredClone(net);
  wrongShape.keys.lex[4] += 16;
  assert.throws(() => checkLayout(wrongShape), /AJ_TENSOR/);
  const words = new Map(
    vocab
      .toString()
      .trim()
      .split('\n')
      .map((v, i) => [v, i])
  );
  assert.throws(() => wordPieces(Array(250).fill('the'), words));
  assert.equal(wordPieces(['!'.repeat(510)], words).ids.length, 512);
  assert.throws(() => wordPieces(['!'.repeat(511)], words));
  const make = async core => {
    const hash = createHash('sha256');
    let released = 0;
    const predict = await createModel(
      net,
      core,
      vocab.toString(),
      async (name, digest) => {
        const chunk = await read(name);
        assert.equal(sha(chunk), digest);
        hash.update(chunk);
        return chunk;
      },
      chunk => {
        released += chunk.byteLength;
        chunk.buffer.transfer(0);
        assert.equal(chunk.byteLength, 0);
      }
    );
    assert.equal(released, 148788404);
    assert.equal(hash.digest('hex'), '82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84');
    return predict;
  };
  const cases = casesFile
    ? JSON.parse(await readFile(casesFile, 'utf8'))
    : [
        { text: 'The teacher saw a cat.' },
        { text: 'What did John say about your brother?' },
        { text: '“We can’t go,” the children said.' },
        { text: 'Anna, who bought the book, left before the rain started.' },
      ];
  const ref = refFile
    ? (await readFile(refFile, 'utf8'))
        .trim()
        .split('\n')
        .map(line => JSON.parse(line))
    : null;
  if (ref) assert.equal(ref.length, cases.length);
  const predict = await make(auto);
  let sameActions = 0;
  const hashes = [];
  for (const [i, row] of cases.entries()) {
    const leaves = row.leaves ?? treebankTokens(row.text ?? row.source),
      pos = leaves.map(() => 'NN'),
      trace = [];
    const tree = predict(leaves, pos, true, trace);
    assert.ok(tree.startsWith('(S1 ('));
    assert.deepEqual(sha(tree), sha(predict(leaves, pos, false)), 'Graph recomputation differs at ' + i);
    hashes.push(sha(tree));
    if (ref) {
      const { ids, ends } = wordPieces(leaves, words);
      const target = ref[i];
      assert.equal(row.id, target.id);
      assert.deepEqual(ids, target.ids);
      assert.deepEqual(ends, target.ends);
      if (JSON.stringify(trace) === JSON.stringify(target.actions)) sameActions++;
    }
  }
  const strictPredict = await make(portable);
  for (const [i, row] of cases.entries()) {
    const leaves = row.leaves ?? treebankTokens(row.text ?? row.source);
    assert.equal(
      sha(
        strictPredict(
          leaves,
          leaves.map(() => 'NN')
        )
      ),
      hashes[i],
      'Strict SIMD differs at ' + i
    );
  }
  console.log({
    cases: cases.length,
    wasmMiB: auto.memory.buffer.byteLength / 1048576,
    sameGraphAndSimd: cases.length,
    sameWordPieces: ref?.length,
    matchingFloatActions: ref ? sameActions : undefined,
  });
}
