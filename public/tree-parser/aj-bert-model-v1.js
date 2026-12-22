// English attach-juxtapose inference. Build and numerical checks in scripts/tree-neural/aj-bert.
const F = n => new Float32Array(n);
const plain = new Map(
  Object.entries({
    '-LRB-': '(',
    '-RRB-': ')',
    '-LSB-': '[',
    '-RSB-': ']',
    '-LCB-': '{',
    '-RCB-': '}',
    '\x60': "'",
    '\x60\x60': '"',
    "''": '"',
    '«': '"',
    '»': '"',
    '„': '"',
    '‹': "'",
    '›': "'",
    '–': '--',
    '—': '--',
  })
);
// Treebank leaves stay intact. Only the BERT view sees normalized punctuation
// and the adjusted boundary in negative contractions.
export function wordPieces(leaves, table) {
  if (!leaves.length || leaves.length > 249) throw Error('AJ_WORDS');
  const cleaned = [];
  for (let w of leaves) {
    w = plain.get(w) ?? w;
    if (w === "n't" && cleaned.length) {
      cleaned[cleaned.length - 1] += 'n';
      w = "'t";
    }
    cleaned.push(w);
  }
  const ids = [101],
    ends = [];
  for (let word of cleaned) {
    const start = ids.length;
    const basic = word
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Mn}/gu, '')
      .replace(/[\p{Cc}\p{Cf}]/gu, '')
      .replace(/([!-/:-@\[-\x60{-~\p{P}\p{Script=Han}])/gu, ' $1 ')
      .trim()
      .split(/\s+/u);
    for (const piece of basic) {
      if (piece.length > 100) {
        ids.push(100);
        continue;
      }
      const buf = [];
      for (let i = 0; i < piece.length; ) {
        let j = piece.length,
          id;
        for (; j > i; j--) {
          id = table.get((i ? '##' : '') + piece.slice(i, j));
          if (id !== undefined) break;
        }
        if (i === j) {
          buf.splice(0, buf.length, 100);
          break;
        }
        buf.push(id);
        i = j;
      }
      ids.push(...buf);
    }
    if (start === ids.length) ids.push(100);
    ends.push(ids.length - 1);
  }
  ids.push(102);
  if (ids.length > 512) throw Error('length');
  return { ids, ends };
}
function split(x, d, k, head = 0) {
  const n = x.length / d,
    y = F(n * k);
  for (let i = 0; i < n; i++) y.set(x.subarray(i * d + head, i * d + head + k), i * k);
  return y;
}
function combine(x, y, k) {
  const a = F(x.length + y.length);
  for (let i = 0; i < x.length; i += k) {
    a.set(x.subarray(i, i + k), i * 2);
    a.set(y.subarray(i, i + k), i * 2 + k);
  }
  return a;
}
function add(x, y) {
  for (let i = 0; i < x.length; i++) x[i] += y[i];
  return x;
}
function relu(x) {
  for (let i = 0; i < x.length; i++) x[i] = Math.max(0, x[i]);
  return x;
}

// The relaxed dot-product instructions have implementation-defined corner cases.
// Check the actual module on the local device before allocating the model heap.
export async function checkedKernel(bytes) {
  const {
    instance: { exports: core },
  } = await WebAssembly.instantiate(bytes, { env: { ef: Math.exp } });
  const base = core.__heap_base.value;
  if (core.memory.buffer.byteLength < base + 8192) core.memory.grow(1);
  const x = new Float32Array(core.memory.buffer, base, 2048);
  x.fill(0);
  x.set([-127, 127, -127, 127, 64, 31, -1, 0]);
  const q = new Int8Array(core.memory.buffer, base + 128, 64);
  q.set([-63, 63, 63, 63, -63, 32, 1, 7]);
  x[48] = 1;
  core.mat(base, base + 128, base + 192, 0, base + 256, 1, 16, 1);
  let correct = 0;
  for (let i = 0; i < 16; i++) correct += x[i] * q[i];
  if (x[64] !== correct) throw Error('AJ_DOT');
  x.fill(0);
  for (let i = 0; i < 4; i++) x.fill(i + 1, 1024 + i * 128, 1024 + (i + 1) * 128);
  core.att(base, base + 2048, base + 4096, base + 6144, 4, 2, 1 / 8);
  if (!x.subarray(1536, 2048).every(v => v === 2.5)) throw Error('AJ_ATTENTION');
  return core;
}

export async function chooseKernel(read) {
  const fast = await read('core.wasm');
  try {
    return await checkedKernel(fast);
  } catch {
    const strict = await read('simd.wasm');
    try {
      return await checkedKernel(strict);
    } catch {
      throw Error('AJ_UNSUPPORTED');
    }
  }
}

const capacity = 2097152;
const packedBytes = 148788404;
const maxShard = 16 * 1024 * 1024;

// All lengths are bytes, except the logical row and column counts. The manifest
// is pinned in the worker as well as in the resource catalogue.
export function checkLayout(net) {
  if (
    net.format !== 1 ||
    net.layers?.length !== 24 ||
    !net.layers.every((v, i) => v === i) ||
    net.shards?.length !== 9 ||
    !Array.isArray(net.labels) ||
    net.labels.length < 2
  )
    throw Error('AJ_FORMAT');
  let offset = 0;
  for (const [i, part] of net.shards.entries()) {
    if (
      part.name !== 'weights-' + String(i + 1).padStart(2, '0') + '.bin' ||
      part.offset !== offset ||
      part.bytes !== Math.min(packedBytes - offset, maxShard) ||
      !/^[a-f0-9]{64}$/.test(part.sha256)
    )
      throw Error('AJ_SHARD');
    offset += part.bytes;
  }
  if (offset !== packedBytes) throw Error('AJ_LENGTH');
  offset = 0;
  for (const spec of Object.values(net.keys)) {
    const [pos, length, type, rows, cols, bits] = spec;
    if (
      !spec.every(Number.isSafeInteger) ||
      spec.length !== 6 ||
      pos !== offset ||
      rows <= 0 ||
      cols <= 0 ||
      rows > 30522 ||
      cols > 4096 ||
      type < 0 ||
      type > 2 ||
      (type === 0 ? bits !== 0 || cols !== 1 : ![3, 4].includes(bits) || cols % 16 !== 0) ||
      length !== 4 * rows + (rows * cols * bits) / 8 ||
      length > maxShard
    )
      throw Error('AJ_TENSOR');
    offset += length;
  }
  if (offset !== packedBytes) throw Error('AJ_LENGTH');
}

// Consume one checked shard at a time. Tensors may cross shard boundaries,
// including within a packed 3-byte group. Only one packed tensor is staged.
async function parameters(net, core, read, release) {
  checkLayout(net);
  const ram = core.memory,
    params = Object.create(null),
    vec = Object.create(null);
  let cur = Number(core.__heap_base.value);
  function alloc(n) {
    const p = cur;
    cur += Math.ceil(n / 16) * 16;
    return p;
  }
  const work = alloc(4 * capacity + 32),
    work2 = alloc(4 * capacity + 32);
  const scratch = alloc(4 * 32768),
    code = alloc(32);
  let temp = 0;
  const tensors = Object.entries(net.keys);
  for (const [key, [, length, type, n, d]] of tensors) {
    if (type) params[key] = { q: alloc(Math.ceil(n / 4) * 4 * d), scale: alloc(n * 4), n, d };
    else vec[key] = new Float32Array(n);
    temp = Math.max(temp, length);
  }
  const staged = alloc(temp + 32);
  if (cur > 400 * 1024 * 1024) throw Error('AJ_MEMORY');
  ram.grow(Math.ceil((cur - ram.buffer.byteLength) / 65536));
  const u = new Uint8Array(ram.buffer);
  let tensor = 0,
    filled = 0;
  for (const part of net.shards) {
    const chunk = await read(part.name, part.sha256);
    if (chunk.byteLength !== part.bytes) throw Error('AJ_SHARD');
    for (let pos = 0; pos < chunk.length; ) {
      const [key, [, length, type, n, d, bits]] = tensors[tensor];
      const count = Math.min(chunk.length - pos, length - filled);
      u.set(chunk.subarray(pos, pos + count), staged + filled);
      filled += count;
      pos += count;
      if (filled !== length) continue;
      if (type) {
        const matrix = params[key];
        u.copyWithin(matrix.scale, staged, staged + n * 4);
        u.set(net.codes[bits], code);
        core.unpack(staged + n * 4, matrix.q, n, d, bits, code, type === 1 ? 1 : 0);
        matrix.bias = vec[key + '+'];
      } else new Uint8Array(vec[key].buffer).set(u.subarray(staged, staged + length));
      tensor++;
      filled = 0;
    }
    // A partial tensor now lives entirely in staged memory. No view of this
    // shard survives, even when it ends in the middle of a packed byte group.
    release?.(chunk);
  }
  if (filled || tensor !== tensors.length) throw Error('AJ_LENGTH');
  // Once unpacking finishes we can reuse the staging area for the residual
  // stream of all 24 BERT layers. It never overlaps the parameter table.
  if (temp < 512 * 1024 * 4) throw Error('AJ_STAGING');
  return { params, vec, work, work2, scratch, residual: staged };
}

export async function createModel(net, core, vocab, read, release) {
  const { params, vec, work, work2, scratch, residual } = await parameters(net, core, read, release);
  const table = new Map(
    vocab
      .trim()
      .split('\n')
      .map((w, i) => [w, i])
  );
  const floats = new Float32Array(core.memory.buffer);

  const get = (ptr, len) => floats.slice(ptr / 4, ptr / 4 + len);
  function lookup(k, ids) {
    const { q, scale, n, d } = params[k];
    let pos = work;
    if (ids.length * d > capacity) throw Error('AJ_LOOKUP');
    for (let id of ids) {
      if (id < 0 || id >= n) throw Error(k + id);
      core.lookup(q, scale, id, pos, d);
      pos += 4 * d;
    }
    return get(work, d * ids.length);
  }
  function mat(k, rows, input, output) {
    const { q, scale, n, d, bias } = params[k];
    if (!Number.isInteger(rows) || rows > 512 || rows * n > capacity || rows * d > capacity)
      throw Error('shape' + k + ':' + rows);
    if (bias) floats.set(bias, scratch / 4);
    core.mat(input, q, scale, bias ? scratch : 0, output, rows, d, n);
  }
  function fc(k, h) {
    const { n, d } = params[k];
    const rows = h.length / d;
    if (h.length > capacity) throw Error('AJ_LENGTH');
    floats.set(h, work / 4);
    mat(k, rows, work, work2);
    return get(work2, n * rows);
  }
  // BERT, the extra attention stack, and graph layers use distinct
  // variance estimates and epsilon placement in the original model.
  function norm(k, x, mode = 0) {
    const gain = vec[k + 'g'],
      off = vec[k + 'b'],
      d = gain.length;
    for (let i = 0; i < x.length; i += d) {
      let s = 0,
        z = 0;
      for (let j = 0; j < d; j++) {
        const v = x[i + j];
        s += v;
        z += v * v;
      }
      s /= d;
      let v = Math.max(0, z / d - s * s);
      const t = mode === 2 ? 1 / (Math.sqrt((v * d) / (d - 1)) + 0.001) : 1 / Math.sqrt(v + (mode ? 1e-12 : 1e-5));
      for (let j = 0; j < d; j++) x[i + j] = (x[i + j] - s) * t * gain[j] + off[j];
    }
    return x;
  }
  function att(q, k, v, n, h, r) {
    if (n > 512 || q.length * 3 > capacity || q.length !== n * h * 64) throw Error('AJ_ATTENTION_LENGTH');
    floats.set(q, work / 4);
    floats.set(k, work / 4 + q.length);
    floats.set(v, work / 4 + q.length * 2);
    core.att(work, work + q.byteLength, work + 2 * q.byteLength, work2, n, h, r);
    return get(work2, q.length);
  }
  const { labels } = net;
  const positions = lookup(
    'loc',
    Array.from({ length: params.loc.n }, (_, i) => i)
  );
  const labs = lookup(
    'lab',
    labels.map((_, i) => i)
  );
  // Contextual BERT representation at each word's final piece, followed by
  // the four attention layers with separate content and position channels.
  function encode(ids, ends) {
    // Keep the 24-layer hot path inside the existing WASM allocation.
    // work holds Q/K/V together, then a single 1024-wide projection.
    // work2 holds either attention or the wider feed-forward activation.
    const rows = ids.length,
      width = rows * 1024;
    if (rows > 512 || 4 * width > capacity) throw Error('AJ_ENCODER_LENGTH');
    const z = new Float32Array(core.memory.buffer, residual, width);
    const projected = new Float32Array(core.memory.buffer, work, width);
    z.set(lookup('lex', ids));
    norm(
      'bn',
      add(
        z,
        lookup(
          'pos',
          ids.map((_, i) => i)
        )
      ),
      1
    );
    for (let j of net.layers) {
      const k = 'b' + j + '/';
      for (let t = 0; t < 3; t++) mat(k + t, rows, residual, work + t * z.byteLength);
      core.att(work, work + z.byteLength, work + 2 * z.byteLength, work2, rows, 16, 1 / 8);
      mat(k + 3, rows, work2, work);
      norm(k + 'n', add(z, projected), 1);
      mat(k + 4, rows, residual, work2);
      core.gelu(work2, width * 4);
      mat(k + 5, rows, work2, work);
      norm(k + 'm', add(z, projected), 1);
    }
    const n = ends.length,
      x = F(n * 1024);
    for (let i = 0; i < n; i++) x.set(z.subarray(ends[i] * 1024, ends[i] * 1024 + 1024), i * 1024);
    const encoded = norm('en', combine(fc('lin', x), positions.subarray(0, x.length), 1024));
    for (let j = 0; j < 4; j++) {
      const k = 'e' + j + '/';
      let c = split(encoded, 2048, 1024),
        p = split(encoded, 2048, 1024, 1024);
      let [q, l, v] = ['q', 'k', 'v'].map(t => combine(fc(k + t + 1, c), fc(k + t + 2, p), 32));
      let a = att(q, l, v, n, 8, 1 / Math.sqrt(2048));
      const y = combine(fc(k + 'p1', split(a, 64, 32)), fc(k + 'p2', split(a, 64, 32, 32)), 1024);
      norm(k + 'n', add(encoded, y), 2);
      c = fc(k + '2c', relu(fc(k + '1c', split(encoded, 2048, 1024))));
      p = fc(k + '2p', relu(fc(k + '1p', split(encoded, 2048, 1024, 1024))));
      norm(k + 'm', add(encoded, combine(c, p, 1024)), 2);
    }
    return encoded;
  }
  const input = new Float32Array(core.memory.buffer, work, capacity);
  const output = new Float32Array(core.memory.buffer, work2, capacity);
  // All decoder projections consume the same two work buffers. Only the
  // final logits and per-node state must outlive the next matrix multiply.
  function head(k, rows) {
    mat(k + 0, rows, work, work2);
    relu(norm(k + 1, output.subarray(0, rows * params[k + 0].n)));
    mat(k + 3, rows, work2, work);
    return get(work, rows * params[k + 3].n);
  }
  function attentionHead(k, offset, chain, word) {
    const part = word.subarray(offset, offset + 1024);
    chain.forEach((v, i) => {
      input.set(part, i * 2048);
      input.set(v.h[4].subarray(offset, offset + 1024), i * 2048 + 1024);
    });
    return head(k, chain.length);
  }
  function projectNodes(k, nodes, layer) {
    // A new wrapper invalidates neighborhood histories by identity, while
    // the underlying 2048 floats can be reused for the lifetime of this node.
    for (const node of nodes) node.p[layer] = { v: node.p[layer]?.v ?? F(2048) };
    for (let start = 0; start < nodes.length; start += 512) {
      const count = Math.min(512, nodes.length - start);
      for (const offset of [0, 1024]) {
        for (let j = 0; j < count; j++)
          input.set(nodes[start + j].h[layer].subarray(offset, offset + 1024), j * 1024);
        mat(k + (offset ? 'p' : 'c'), count, work, work2);
        for (let j = 0; j < count; j++)
          nodes[start + j].p[layer].v.set(output.subarray(j * 1024, j * 1024 + 1024), offset);
      }
    }
  }
  function best(a, lo, hi) {
    let m = lo;
    for (let k = lo + 1; k < hi; k++) if (a[k] > a[m]) m = k;
    return m;
  }
  function decode(emb, n, cache, trace) {
    let root = null;
    for (let i = 0; i < n; i++) {
      let chain = [],
        nodes = [];
      const visit = (node, father, on, dep) => {
        node.dep = dep;
        nodes.push(node);
        if (on && node.kids) chain.push(node);
        node.neighbors = [node];
        if (father) node.neighbors.push(father);
        if (node.kids) {
          node.neighbors.push(...node.kids);
          for (let child of node.kids) {
            const next = on && child === node.kids.at(-1) && !!child.kids;
            visit(child, node, next, next ? 0 : dep + 1);
          }
          const l = node.kids[0].l,
            r = node.kids.at(-1).r;
          if (node.l !== l || node.r !== r) {
            node.l = l;
            node.r = r;
            const x = (node.h ??= [F(2048)])[0];
            x.set(labs.subarray(node.label * 1024, node.label * 1024 + 1024));
            for (let j = 0; j < 1024; j++) x[1024 + j] = positions[node.l * 1024 + j] + positions[node.r * 1024 + j];
            node.p ??= [];
            if (node.p[0]) node.p[0].dirty = true;
          }
        }
        node.s = 1 / Math.sqrt(node.neighbors.length);
      };
      if (!i) {
        chain = nodes = [{ h: [vec.dummy], p: [], dep: 0, s: 1 }];
        nodes[0].neighbors = nodes;
      } else visit(root, null, true, 0);
      for (let l = 0; l < 4; l++) {
        const k = 'g' + l + '/';
        // Only the rightmost chain can receive the next attachment. With four
        // graph steps, more distant nodes cannot affect this decision. Reuse a
        // projection only if its inputs and neighbor normalization are unchanged.
        const missing = nodes.filter(x => !cache || (x.dep <= 4 - l && (!x.p[l] || x.p[l].dirty)));
        if (missing.length) projectNodes(k, missing, l);
        for (let node of nodes) {
          if (cache && node.dep > 3 - l) continue;
          const keys = node.neighbors.map(r => r.p[l]),
            w = node.neighbors.map(r => r.s * node.s);
          const old = node.hist?.[l];
          if (
            cache &&
            old &&
            node.h[l + 1] &&
            old.k.length === keys.length &&
            keys.every((v, j) => v === old.k[j] && w[j] === old.w[j])
          )
            continue;
          const v = (node.h[l + 1] ??= F(2048));
          v.fill(0);
          for (let j = 0; j < keys.length; j++) {
            let u = keys[j].v,
              scale = w[j];
            for (let t = 0; t < 2048; t++) v[t] += u[t] * scale;
          }
          norm(k + 'n', v);
          if (l !== 3) relu(v);
          add(v, node.h[l]);
          if (node.p[l + 1]) node.p[l + 1].dirty = true;
          (node.hist ??= [])[l] = { k: keys, w };
        }
      }
      const word = emb.subarray(i * 2048, (i + 1) * 2048);
      const att = add(attentionHead('c', 0, chain, word), attentionHead('p', 1024, chain, word));
      const q = input.subarray(0, 4096);
      q.set(word);
      q.fill(0, 2048);
      chain.forEach((x, j) => {
        let scale = 1 / (1 + Math.exp(-att[j])),
          a = x.h[4];
        for (let s = 0; s < 2048; s++) q[s + 2048] += a[s] * scale;
      });
      const scores = head('l', 1),
        L = labels.length;
      // p wraps the incoming leaf. A nonzero u juxtaposes that subtree
      // with chain[k] under a new parent. Otherwise attach to chain[k].
      const k = best(att, 0, att.length),
        p = best(scores, i ? 0 : 1, L),
        u = i ? best(scores, L, L * 2) - L : 0;
      if (!Number.isFinite(scores[p] + att[k] + scores[L + u])) throw Error('NaN');
      trace?.push([k, p, u]);
      let leaf = { l: i, r: i + 1, h: [word], p: [] };
      if (p) leaf = { kids: [leaf], label: p };
      if (i === 0) root = leaf;
      else if (!u) chain[k].kids.push(leaf);
      else {
        const v = { kids: [chain[k], leaf], label: u };
        if (!k) root = v;
        else {
          const siblings = chain[k - 1].kids;
          siblings[siblings.length - 1] = v;
        }
      }
    }
    return root;
  }
  return function predict(leaves, pos, cache = true, trace) {
    if (leaves.length !== pos.length || leaves.length >= params.loc.n) throw Error('AJ_LEAF_COUNT');
    const { ids, ends } = wordPieces(leaves, table);
    const root = decode(encode(ids, ends), leaves.length, cache, trace);
    function fmt(n) {
      if (!n.kids) return '(' + pos[n.l] + ' ' + leaves[n.l] + ')';
      let s = n.kids.map(fmt).join(' ');
      for (let j = labels[n.label].length - 1; j >= 0; j--) s = '(' + labels[n.label][j] + ' ' + s + ')';
      return s;
    }
    return '(S1 ' + fmt(root) + ')';
  };
}
