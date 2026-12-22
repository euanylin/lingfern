"""Optional CPU float reference. Reads an array of {id, leaves} and writes no text."""

import argparse
import json
import math
from pathlib import Path

import numpy as np
import torch
from tokenizers import BertWordPieceTokenizer
from torch import cat
from torch.nn import functional as F

from export import load_inputs, layer, embed


class Block:
    def __init__(self, prefix):
        self.prefix = prefix

    def __getitem__(self, key):
        return state[self.prefix + key]

    def fc(self, x, k, b=True):
        y = x @ self[k + '.weight'].t()
        return y + self[k + '.bias'] if b else y

    def norm(self, x, k, eps=1e-5):
        return F.layer_norm(x, (self[k + '.weight'].numel(),), self[k + '.weight'], self[k + '.bias'], eps)


class Extra(Block):
    def __init__(self):
        super().__init__('encoder.')

    def renorm(self, x, k):
        m = x - x.mean(-1, keepdim=True)
        sd = (m.square().sum(-1, keepdim=True) / 2047.0).sqrt()
        return m / (sd + 1.0e-3) * self[k + 'layer_norm.a_2'] + self[k + 'layer_norm.b_2']

    def __call__(self, x, ends):
        h = self.fc(x[ends], 'word_embedding.linear', False)
        z = self.norm(cat((h, self['position_table'][: h.size(0)]), 1), 'layer_norm')
        for i in range(4):
            k = f'attn_{i}.'

            def projection(c):
                a, b = z[:, :1024], z[:, 1024:]
                out = []
                for t, p in enumerate((a, b)):
                    w = self[k + 'w_' + c + 's' + str(t + 1)].transpose(0, 1).reshape(1024, 256)
                    out.append((p @ w).reshape(-1, 8, 32).transpose(0, 1))
                return cat(out, -1)

            q, r, v = [projection(c) for c in 'qkv']
            v = (((q @ r.transpose(1, 2)) / math.sqrt(2048)).softmax(-1) @ v).transpose(0, 1)
            p = cat(
                [
                    self.fc(v[:, :, j * 32 : (j + 1) * 32].reshape(-1, 256), k + 'proj' + str(j + 1), False)
                    for j in (0, 1)
                ],
                -1,
            )
            z = self.renorm(p + z, k)
            k = f'feedforward_{i}.'
            p = cat(
                [
                    self.fc(F.relu(self.fc(a, k + 'w_1' + c)), k + 'w_2' + c)
                    for a, c in zip((z[:, :1024], z[:, 1024:]), 'cp')
                ],
                -1,
            )
            z = self.renorm(p + z, k)
        return z


class Decoder(Block):
    def __init__(self):
        super().__init__('decoder.')

    def __call__(self, h, adj, chain, word):
        for i in range(4):
            k = f'graph_embedding.conv_{i}.linear_'
            z = cat((self.fc(h[:, :1024], k + 'c'), self.fc(h[:, 1024:], k + 'p')), -1)
            z = self.norm(adj @ z, f'graph_embedding.layernorm_{i}')
            h = h + (F.relu(z) if i < 3 else z)
        r = h[chain]

        def head(z, n):
            k = 'action_decoder.' + n + '.'
            return self.fc(F.relu(self.norm(self.fc(z, k + '0'), k + '1')), k + '3')

        s = word.expand_as(r)
        a = head(cat((s[:, :1024], r[:, :1024]), -1), 'attn_layers_c') + head(
            cat((s[:, 1024:], r[:, 1024:]), -1), 'attn_layers_p'
        )
        u = (r * a.sigmoid()).sum(0, keepdim=True)
        return a, head(cat((word, u), -1), 'labels_layers')


lex = {
    '-LRB-': '(',
    '-RRB-': ')',
    '-LSB-': '[',
    '-RSB-': ']',
    '-LCB-': '{',
    '-RCB-': '}',
    '`': "'",
    '``': '"',
    "''": '"',
    '«': '"',
    '»': '"',
    '„': '"',
    '‹': "'",
    '›': "'",
    '–': '--',
    '—': '--',
}


def prep(leaves):
    w = []
    for k in leaves:
        z = lex.get(k, k)
        if z == "n't" and w:
            w[-1] += 'n'
            z = "'t"
        w.append(z)
    ids = [101]
    ends = []
    for z in w:
        ids.extend(tok.encode(z, add_special_tokens=False).ids or [100])
        ends.append(len(ids) - 1)
    return ids + [102], ends


def parse(words):
    ids, ends = prep(words)
    if not 0 < len(ends) < state['position_table'].shape[0] or len(ids) > 512:
        raise ValueError('Unsupported length')
    x = embed(torch.tensor([ids]), state)
    for i in range(24):
        x = layer(x, i, torch.zeros(1, len(ids)), state)
    h = Extra()(x[0], torch.tensor(ends))
    decoder = Decoder()
    steps = []
    tree = None
    for t, _ in enumerate(words):
        chain = []
        edges = []
        rows = []

        def walk(n, p=None, on=True):
            cur = len(rows)
            if p is not None:
                edges.append((p, cur))
            if isinstance(n, int):
                rows.append(h[n])
                return n, n + 1
            if on:
                chain.append((cur, n))
            rows.append(None)
            spans = [walk(child, cur, on and j == len(n[1]) - 1) for j, child in enumerate(n[1])]
            a, b = spans[0][0], spans[-1][1]
            rows[cur] = cat(
                (
                    state['decoder.label_embedding.weight'][n[0]],
                    state['position_table'][a] + state['position_table'][b],
                )
            )
            return a, b

        if tree is None:
            rows = [state['decoder.dummy_node_feature']]
            chain = [(0, None)]
        else:
            walk(tree)
        a = np.eye(len(rows), dtype=np.float32)
        for i, j in edges:
            a[i, j] = a[j, i] = 1.0
        r = a.sum(axis=1) ** (-0.5)
        a = a * r[None, :] * r[:, None]
        att, s = decoder(
            torch.stack(rows), torch.from_numpy(a), torch.tensor([n[0] for n in chain]), h[t : t + 1]
        )
        k = int(att.argmax())
        p = int(s[0, 0 if t else 1 : L].argmax()) + (not t)
        u = int(s[0, L:].argmax()) if t else 0
        steps.append((k, p, u))
        sub = [p, [t]] if p else t
        if not t:
            tree = sub
        elif u:
            node = [u, [chain[k][1], sub]]
            if k:
                chain[k - 1][1][1][-1] = node
            else:
                tree = node
        else:
            chain[k][1][1].append(sub)

    return dict(ids=ids, ends=ends, actions=steps)


def main():
    global tok, state, L
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('inputs', type=Path)
    parser.add_argument('cases', type=Path)
    parser.add_argument('result', type=Path)
    args = parser.parse_args()
    torch.set_num_threads(1)
    torch.set_grad_enabled(False)
    state, labels, vocab = load_inputs(args.inputs)
    L = len(labels)
    tok = BertWordPieceTokenizer(str(vocab), lowercase=True)
    rows = json.loads(args.cases.read_text())
    with args.result.open('x') as output:
        for i, row in enumerate(rows):
            print(json.dumps(dict(id=row['id'], **parse(row['leaves']))), file=output)
            if (i + 1) % 100 == 0:
                print(i + 1, flush=True)
    print('Checked', len(rows))


if __name__ == '__main__':
    main()
