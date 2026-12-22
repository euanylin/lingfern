// The main thread sends a snapshot of the two installed groups, never a URL.
// Read only those completed caches, even if the origin happens to be online.
import { treebankTokens } from './hol-ccg-tokenizer-v1.js';
import { loadUDPipe } from './udpipe-runtime-v1.js';
import { chooseKernel, createModel } from './aj-bert-model-v1.js';

// The catalogue can update independently of a cached worker. Pin its two
// ABIs, tokenizer and POS data here. net.json pins the nine weight shards.
const compatible = {
  'net.json': 'e6a92de9aaff1377fb14662db682be1832b2e75674b2ba1f4a5cdd2084cfcbbc',
  'vocab.txt': '07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3',
  'core.wasm': '73639c07c340678df621340391f892c87e32039b941ae1c7cf6a8bfcba248957',
  'simd.wasm': '043caac52b2a10597568f94c5412fe9104efa4475e817fee03fa1daff4837db9',
  'udpipe.wasm': '0643d2eab9e58e004edcf92d58911c2270c43813de36f8c5b1d076fb3180cce4',
  'english.udpipe': '20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc',
};
let packages, ready;
function cachedReader(group, id, fault) {
  const prefix = '/resources/' + id + '-v1/';
  const cacheName = 'lingfern-public-' + id + '-' + group.version;
  return async (name, expected = compatible[name]) => {
    try {
      const path = prefix + name;
      const file = group.files.find(f => f.path === path);
      if (group.id !== id || !file || file.bytes > 16777216 || !expected || file.sha256 !== expected) throw Error();
      const response = await caches.match(path, { cacheName });
      if (!response?.ok || Number(response.headers.get('content-length')) !== file.bytes) throw Error();
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== file.bytes) throw Error();
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), x =>
        x.toString(16).padStart(2, '0')
      ).join('');
      if (digest !== file.sha256) throw Error();
      return new Uint8Array(bytes);
    } catch {
      throw Error(fault);
    }
  };
}

async function load() {
  const read = cachedReader(packages.model, 'tree-aj-bert', 'AJ_ASSET');
  const pos = cachedReader(packages.pos, 'tree-parser', 'AJ_POS');
  const decode = b => new TextDecoder('utf-8', { fatal: true }).decode(b);
  // Pin the tensor layout and per-shard digests to this decoder version.
  const net = JSON.parse(decode(await read('net.json')));
  const core = await chooseKernel(read);
  const run = await createModel(net, core, decode(await read('vocab.txt')), read, chunk => {
    // response.arrayBuffer() gives this worker exclusive ownership.
    chunk.buffer.transfer?.(0);
  });
  return { run, tagger: await loadUDPipe(pos) };
}

// POS tags are for the bracket tree, not inputs to the contextual encoder.
// Align by overlap because contractions can be segmented differently.
const plain = new Map(
  Object.entries({
    '-LRB-': '(',
    '-RRB-': ')',
    '-LSB-': '[',
    '-RSB-': ']',
    '-LCB-': '{',
    '-RCB-': '}',
    '\x60\x60': '"',
    "''": '"',
  })
);
function tagsFor(text, leaves, posEngine) {
  const tagrows = posEngine
    // Match the one-character quote widths used by the tag alignment below.
    .parseToConllu(text.replace(/``|''/gu, '"'))
    .split('\n')
    .filter(l => /^\d+\t/.test(l))
    .map(l => l.split('\t'));
  const norm = w => w.normalize('NFKC').replace(/[“”]/gu, '"').replace(/[‘’]/gu, "'").replace(/\s/g, '');
  let n = 0,
    ii = 0,
    last = 0;
  const rows = tagrows.map(r => {
    const start = n;
    n += norm(r[1]).length;
    return [start, n, r[4]];
  });
  return leaves.map(w => {
    const start = last;
    last += norm(plain.get(w) ?? w).length;
    while (ii < rows.length - 1 && rows[ii][1] <= start) ii++;
    if (['\x60\x60', "''", '#', '$', ','].includes(w)) return w;
    if (/^[.?!]$/.test(w)) return '.';
    if (/^-(LRB|LCB|LSB)-$/.test(w)) return '-LRB-';
    if (/^-(RRB|RCB|RSB)-$/.test(w)) return '-RRB-';
    if (/^[\p{P}\p{S}]+$/u.test(w)) return ':';
    let best = 0,
      tag;
    for (let j = ii; j < rows.length && rows[j][0] < last; j++) {
      const [s, t, g] = rows[j],
        ov = Math.min(last, t) - Math.max(start, s);
      if (ov > best) {
        best = ov;
        tag = g;
      }
    }
    return tag && tag !== '_' ? tag : 'XX';
  });
}

self.onmessage = async ({ data }) => {
  if (!packages && data?.model && data?.pos) {
    packages = data;
    return;
  }
  if (typeof data !== 'string' || !data.trim() || data.length > 4096 || /[<>]/u.test(data)) {
    self.postMessage(null);
    return;
  }
  let model;
  try {
    model = await (ready ??= load());
  } catch (error) {
    const kind = { AJ_ASSET: 'repair', AJ_POS: 'pos', AJ_UNSUPPORTED: 'unsupported' }[error?.message];
    self.postMessage({ problem: kind || 'failed' });
    return;
  }
  try {
    const leaves = treebankTokens(data);
    if (leaves.length > 249) throw Error('AJ_INPUT');
    self.postMessage(model.run(leaves, tagsFor(data, leaves, model.tagger)));
  } catch {
    self.postMessage(null);
  }
};
