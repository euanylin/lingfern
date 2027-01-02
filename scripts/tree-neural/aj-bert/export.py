"""Build the optional 24-layer attach-juxtapose English parser without network access."""

import argparse
import ctypes
import hashlib
import json
from pathlib import Path
import random
import shutil
import subprocess
import sys

if not __debug__:
    raise SystemExit("Verification requires Python assertions. Run without optimization.")

import numpy as np
import torch
from torch.nn import functional as F
from tokenizers import BertWordPieceTokenizer

SOURCE = Path(__file__).resolve().parent
CHECKPOINT = 'c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016'
VOCAB = '07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3'
PACKED = '82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84'
SHARD_BYTES = 16 * 1024 * 1024


def sha256(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def load_inputs(directory):
    path = directory / 'ptb_bert_graph.pth'
    vocab = directory / 'vocab.txt'
    if sha256(path) != CHECKPOINT or sha256(vocab) != VOCAB:
        raise ValueError('Unexpected checkpoint or vocabulary')
    data = torch.load(path, weights_only=True, mmap=True, map_location='cpu')
    # Never serialize arbitrary checkpoint metadata, training samples or optimizer state.
    return data['model_state'], data['vocabs']['label'], vocab


def build_tools(work, dest, cc, zig):
    # Only the offline scale search uses the calibrated native reduction order.
    lib = work / 'quantize.so'
    subprocess.run(
        [cc, '-O3', '-ffast-math', '-fPIC', '-shared', str(SOURCE / 'quantize.c'), '-lm', '-o', str(lib)],
        check=True,
    )
    for strict in (False, True):
        # Never use fast-math in the browser kernel. The attention denominator
        # must be computed from exactly the scores used in the numerator.
        obj = work / ('strict.o' if strict else 'safe.o')
        # LLD embeds the basename in the WebAssembly name section.
        target = work / ('simd.wasm' if strict else 'safe.wasm')
        subprocess.run(
            [
                cc,
                '-O3',
                '-msimd128',
                '-DAJ_STRICT' if strict else '-mrelaxed-simd',
                '-ffp-contract=off',
                '-ffreestanding',
                '--target=wasm32',
                '-c',
                str(SOURCE / 'kernel.c'),
                '-o',
                str(obj),
            ],
            check=True,
        )
        subprocess.run(
            [
                zig,
                'wasm-ld',
                '--no-entry',
                '--export=unpack',
                '--export=mat',
                '--export=lookup',
                '--export=att',
                '--export=gelu',
                '--export=__heap_base',
                '--allow-undefined',
                '--export-memory',
                '-o',
                str(target),
                str(obj),
            ],
            check=True,
        )
        shutil.copyfile(target, dest / ('simd.wasm' if strict else 'core.wasm'))
    return ctypes.CDLL(str(lib.resolve()))


# All calibration data are generated here. Public evaluation corpora never enter the build.
def synthetic(n, seed=1220):
    rng = random.Random(seed)

    def pick(t):
        return rng.choice(t.split('/'))

    def subj():
        return pick(
            'The young engineer/The kind farmer/The orange cat/A tall woman/The worker by the door/An old musician/Everybody/She/He/The boy/The man with a blue hat/The teacher in the hall/The red fox/The village doctor/One of the pilots/Somebody/The principal/Mr. Walker/The student from Berlin'
        )

    def obj():
        return pick(
            'a newspaper/the roof/the farm/the railway station/another school/the shop/the shopkeeper/the friend who lived upstairs/the island/the whole system/the interview/the way home/the edge of town/the woman with a baby/the weather forecast/a group of children/a package/a small house in the city/her/the message/a story about a giant/the girl who never left town/the information'
        )

    def verb():
        return pick(
            'saw/bought/visited/needed/helped/called/remembered/liked/left/found/heard about/built/followed/looked at/had taken/was watching/was standing near/had been looking for/wanted to see/might have seen/never understood/could not imagine/did not like'
        )

    def ad():
        return pick(
            'every day/in the morning/a year ago/in May/when the sun went down/on Tuesday/for the last time/after work/at the last minute/from time to time/on the third day/where the two roads met/near the bank/outside the theater/at night/without saying anything/in front of the building'
        )

    def who():
        return pick('who/that/whom/which')

    def rep():
        return pick(
            'believed/said/learned/reported/did not know/thought/asked/wondered/suspected/forgot to mention/was happy to hear/realized'
        )

    def lower(s):
        return s[0].lower() + s[1:]

    for _ in range(n):
        a = subj()
        b = lower(subj())
        c = lower(subj())
        v = verb()
        w = verb()
        z = verb()
        o = obj()
        m = obj()
        d = ad()
        h = who()
        r = rep()
        yield rng.choice(
            [
                f'{a} {v} {o} {d}.',
                f'{a} {v} {o}.',
                f'{a} {h} {w} {m} {v} {o} {d}.',
                f'{a} {v} {o} {h} {b} {w} {d}.',
                f'{a} {r} that {b} {v} {o} and {c} {w} {m}.',
                f'When {b} {w} {o}, {lower(a)} {v} {m} {d}.',
                f'{a} {v} {o}, but {b} {w} {m}.',
                f'{a} {r} that {o} {b} {w} {z} {m} {d}.',
                f'It was {o} that {b} {w} {d}.',
                f'What did {b} say that {c} {v} {d}?',
                f'There was {o} near {m} when {b} arrived.',
                f'If {b} {w} {m}, {c} would have seen {o}.',
                f'Was {o} really left there by {b} {d}?',
                f'“I will never see you again,” {b} said.',
                f'{a} went to see {m} because {c} {w} {o}.',
                f'Although {b} {w} {o} {d}, {c} still {v} {m}.',
                f'{a} {r} why {b} {w} {m} before going home.',
                f'In 1998, {b} {r} that there were 63 people living near {o}.',
                f'{a}, {h} {v} {m}, {r} that {b} {w} {o}.',
                f'{a} {w} {m}, {v} {o} and then left.',
            ]
        )


def batches(vocab, n=320, seed=1220):
    t = BertWordPieceTokenizer(str(vocab), lowercase=True)
    lines = sorted([t.encode(s).ids for s in synthetic(n, seed)], key=len)
    for i in range(0, len(lines), 16):
        x = lines[i : i + 16]
        length = len(x[-1])
        ids = torch.tensor([u + [0] * (length - len(u)) for u in x])
        yield ids


pre = 'encoder.word_embedding.contextual_embedding.'


def embed(ids, W):
    p = pre + 'embeddings.'
    return F.layer_norm(
        W[p + 'word_embeddings.weight'][ids]
        + W[p + 'position_embeddings.weight'][: ids.size(1)]
        + W[p + 'token_type_embeddings.weight'][0],
        (1024,),
        W[p + 'LayerNorm.weight'],
        W[p + 'LayerNorm.bias'],
        1e-12,
    )


def layer(z, idx, mask, W, hooks=None):
    p = pre + 'encoder.layer.' + str(idx) + '.'

    def fc(x, k):
        if hooks is not None:
            hooks[k] = x
        return F.linear(x, W[p + k + '.weight'], W[p + k + '.bias'])

    def ln(x, k):
        return F.layer_norm(x, (1024,), W[p + k + '.LayerNorm.weight'], W[p + k + '.LayerNorm.bias'], 1e-12)

    b, length, _ = z.shape
    q, k, v = [
        fc(z, 'attention.self.' + s).reshape(b, length, 16, 64).transpose(1, 2)
        for s in ('query', 'key', 'value')
    ]
    t = ((q @ k.transpose(-1, -2)) / 8 + mask[:, None, None, :]).softmax(-1)
    ctx = (t @ v).transpose(1, 2).reshape(b, length, 1024)
    h = ln(z + fc(ctx, 'attention.output.dense'), 'attention.output')
    return ln(h + fc(F.gelu(fc(h, 'intermediate.dense')), 'output.dense'), 'output')


book = {
    3: [-63, -39, -22, -7, 7, 22, 39, 63],
    4: [-63, -49, -39, -30, -22, -16, -9, -3, 3, 9, 16, 22, 30, 39, 49, 63],
}
lev = {b: torch.tensor(x, dtype=torch.int8) for b, x in book.items()}


def ptr(t):
    return ctypes.c_void_p(t.data_ptr()) if t is not None else ctypes.c_void_p()


def hess(h):
    h = h.clone()
    d = h.diagonal()
    h.diagonal().add_(d.mean() * 0.015)
    idx = d.argsort(descending=True)
    a = h.index_select(0, idx).index_select(1, idx)
    inv = torch.cholesky_inverse(torch.linalg.cholesky(a))
    return idx, torch.linalg.cholesky(inv, upper=True).contiguous()


def encode(lib, t, b, hp=(None, None)):
    i, u = hp
    w = t.index_select(1, i).contiguous() if i is not None else t.contiguous()
    n, d = w.shape
    codes = lev[b]
    scale = torch.empty(n)
    ix = torch.empty(n, d, dtype=torch.uint8)
    lib.enc(ptr(w), n, d, b, ptr(codes), ptr(scale))
    if i is None:
        lib.block(ptr(w), n, d, 0, d, 0, b, ptr(codes), ptr(scale), ptr(ix), None, None)
    else:
        for j in range(0, d, 128):
            r = min(j + 128, d)
            err = torch.empty(n, r - j)
            lib.block(ptr(w), n, d, 1, r - j, j, b, ptr(codes), ptr(scale), ptr(ix), ptr(u), ptr(err))
            if r < d:
                w[:, r:].addmm_(err, u[j:r, r:], alpha=-1)
        ix = ix.index_select(1, i.argsort())
    return scale.numpy().tobytes() + pack(ix.numpy(), b)


def pack(c, b):
    # Little-endian bit stream, eight indices per group.
    a = c.reshape(-1, 8).astype(np.uint32)
    z = np.zeros(len(a), dtype=np.uint32)
    for i in range(8):
        z |= a[:, i] << (i * b)
    return z.view(np.uint8).reshape(-1, 4)[:, :b].copy().tobytes()


proj = [
    'attention.self.query',
    'attention.self.key',
    'attention.self.value',
    'attention.output.dense',
    'intermediate.dense',
    'output.dense',
]


class Shards:
    """Stream serialized tensors into bounded files without a second full model."""

    def __init__(self, destination):
        self.dest = destination
        self.sha = hashlib.sha256()
        self.offset = 0
        self.files = []

    def write(self, data):
        self.sha.update(data)
        data = memoryview(data)
        while data:
            if not self.files or self.files[-1]['bytes'] == SHARD_BYTES:
                name = f'weights-{len(self.files) + 1:02d}.bin'
                (self.dest / name).touch(exist_ok=False)
                self.files.append(dict(name=name, offset=self.offset, bytes=0))
            part = self.files[-1]
            count = min(len(data), SHARD_BYTES - part['bytes'])
            with (self.dest / part['name']).open('ab') as f:
                f.write(data[:count])
            data = data[count:]
            part['bytes'] += count
            self.offset += count


def calibration(W, vocab):
    """Yield the four distinct input statistics for each transformer block."""
    xs = list(batches(vocab))
    masks = [(ids == 0).float() * -1e4 for ids in xs]
    zs = [embed(x, W) for x in xs]
    for j in range(24):
        inputs = {key: [] for key in (proj[0], *proj[3:])}
        output = []
        for ids, z, mask in zip(xs, zs, masks):
            hook = {}
            output.append(layer(z, j, mask, W, hook))
            for key, rows in inputs.items():
                rows.append(hook[key][ids > 0])
        stats = {}
        for key, rows in inputs.items():
            x = torch.cat(rows)
            stats[key] = (x.T @ x) / len(x)
        zs = output
        yield stats


def export(W, labels, vocab, lib, dest):
    out = Shards(dest)
    cfg = dict(format=1, labels=labels, codes={b: book[b] for b in (3, 4)}, keys={}, layers=list(range(24)))

    def blob(name, raw, typ, n, d, b):
        begin = out.offset
        out.write(raw)
        cfg['keys'][name] = [begin, len(raw), typ, n, d, b]

    def vector(name, t):
        t = t.float().contiguous().view(-1)
        blob(name, t.numpy().tobytes(), 0, t.numel(), 1, 0)

    def dense(name, t, b, bias=None, lookup=False, hp=(None, None)):
        n, d = t.shape
        raw = encode(lib, t, b, hp)
        assert len(raw) == n * 4 + n * d * b // 8
        blob(name, raw, 2 if lookup else 1, n, d, b)
        if bias is not None:
            vector(name + '+', bias)

    def norm(name, k, alt=False):
        vector(name + 'g', W[k + ('.a_2' if alt else '.weight')])
        vector(name + 'b', W[k + ('.b_2' if alt else '.bias')])

    def fc(name, k, b, hp=(None, None)):
        dense(name, W[k + '.weight'], b, W.get(k + '.bias'), False, hp)

    p = pre + 'embeddings.'
    dense('lex', W[p + 'word_embeddings.weight'], 3, lookup=True)
    dense(
        'pos',
        W[p + 'position_embeddings.weight'] + W[p + 'token_type_embeddings.weight'][0],
        4,
        lookup=True,
    )
    norm('bn', p + 'LayerNorm')
    # Query, key and value use the same activation matrix.
    for j, stats in enumerate(calibration(W, vocab)):
        p = pre + f'encoder.layer.{j}.'
        prefix = f'b{j}/'
        for i, k in enumerate(proj):
            if i == 0 or i >= 3:
                hp = hess(stats[k])
            fc(prefix + str(i), p + k, 3, hp)
        print('Encoded BERT layer', j + 1, flush=True)
        norm(prefix + 'n', p + 'attention.output.LayerNorm')
        norm(prefix + 'm', p + 'output.LayerNorm')
    fc('lin', 'encoder.word_embedding.linear', 4)
    dense('loc', W['position_table'], 4, lookup=True)
    norm('en', 'encoder.layer_norm')
    for j in range(4):
        p = f'encoder.attn_{j}.'
        a = f'e{j}/'
        for k in ('q', 'k', 'v'):
            for i in (1, 2):
                t = W[p + 'w_' + k + 's' + str(i)].permute(0, 2, 1).reshape(-1, 1024)
                dense(a + k + str(i), t, 4)
        for i in ('1', '2'):
            fc(a + 'p' + i, p + 'proj' + i, 4)
        norm(a + 'n', p + 'layer_norm', True)
        p = f'encoder.feedforward_{j}.'
        for i in ('1c', '1p', '2c', '2p'):
            fc(a + i, p + 'w_' + i, 4)
        norm(a + 'm', p + 'layer_norm', True)
    dense('lab', W['decoder.label_embedding.weight'], 4, lookup=True)
    vector('dummy', W['decoder.dummy_node_feature'])
    for j in range(4):
        p = 'decoder.graph_embedding.'
        a = f'g{j}/'
        for h in ('c', 'p'):
            fc(a + h, p + f'conv_{j}.linear_' + h, 4)
        norm(a + 'n', p + f'layernorm_{j}')
    for i, v in zip('cpl', ('attn_layers_c', 'attn_layers_p', 'labels_layers')):
        p = 'decoder.action_decoder.' + v + '.'
        fc(i + '0', p + '0', 4)
        norm(i + '1', p + '1')
        fc(i + '3', p + '3', 4)
    cfg['shards'] = out.files
    cfg['sha256'] = out.sha.hexdigest()
    if out.offset != 148788404 or len(out.files) != 9:
        raise ValueError('Wrong number of packed parameters')
    for part in out.files:
        part['sha256'] = sha256(dest / part['name'])
    (dest / 'net.json').write_text(json.dumps(cfg, separators=(',', ':')), encoding='utf8')
    shutil.copyfile(vocab, dest / 'vocab.txt')
    return cfg['sha256']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('inputs', type=Path)
    parser.add_argument('output', type=Path, help='New staging directory, outside the public asset tree')
    parser.add_argument(
        '--work', type=Path, required=True, help='Private directory for intermediate compiler files'
    )
    parser.add_argument('--cc', default='clang')
    parser.add_argument('--zig', default='zig')
    args = parser.parse_args()
    if sys.byteorder != 'little':
        raise SystemExit('Use a little-endian build host')
    torch.set_num_threads(1)
    torch.set_grad_enabled(False)
    W, labels, vocab = load_inputs(args.inputs)
    args.output.mkdir(parents=True, exist_ok=False)
    args.work.mkdir(parents=True, exist_ok=True)
    lib = build_tools(args.work, args.output, args.cc, args.zig)
    digest = export(W, labels, vocab, lib, args.output)
    print('Parameters', digest)
    for f in sorted(args.output.iterdir()):
        print(sha256(f), f.name, f.stat().st_size)
    if digest != PACKED:
        raise SystemExit('Rebuilt parameters differ from the reference. Do not install this candidate.')


if __name__ == '__main__':
    main()
