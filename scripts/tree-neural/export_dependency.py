"""Export Stanza's English EWT tagger and graph parser for one sentence at a time."""
import argparse
import hashlib
import json
from pathlib import Path

if not __debug__:
    raise SystemExit("Verification requires Python assertions. Run without optimization.")

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F
from stanza.models.common.pretrain import Pretrain
from stanza.models.common.vocab import ROOT_ID, VOCAB_PREFIX_SIZE
from stanza.models.depparse.trainer import Trainer as Parser
from stanza.models.pos.trainer import Trainer as Tagger

# These exports depend on the exact embedding columns and layer order.
SOURCES = {
    'pos/ewt_nocharlm.pt': '2637eaac91a5b0814717f8ebe9b0f70d16349e637299623945ed21ddd77b02a2',
    'depparse/ewt_nocharlm.pt': 'c30e330648c2ca340e0deb81324553df404b766ac49a1c4531d7572ac2a8d6c3',
    'pretrain/conll17.pt': 'edde4c195f91ba45aab3f3a6254202011f284559da8a5ead5e62ce522f819c5e',
}


def characters(model, ids):
    # The pinned character encoders are unidirectional. Padding has no effect
    # on earlier states and is excluded before pooling the attention weights.
    char = model.charmodel
    assert char.attn and char.num_dir == 1
    initial = tuple(v.expand(1, ids.shape[0], -1) for v in (char.charlstm_h_init, char.charlstm_c_init))
    states, _ = char.charlstm.lstm(char.char_emb(ids), initial)
    weights = torch.sigmoid(char.char_attn(states)) * (ids != 0).unsqueeze(-1)
    return model.trans_char((states * weights).sum(1))


def highway(inputs, stack, hidden, cell):
    # Browser requests contain a single unpadded sentence.
    x = torch.cat(inputs, dim=1)
    for i, layer in enumerate(stack.lstm):
        block = slice(2 * i, 2 * i + 2)
        y, _ = layer.lstm(x.unsqueeze(0), (hidden[block], cell[block]))
        x = y[0] + torch.sigmoid(stack.gate[i](x)) * torch.tanh(stack.highway[i](x))
    return x


def affine(x):
    return torch.cat((x, torch.ones_like(x[:, :1])), dim=1)


def classify(classifier, features, parent):
    # ONNX has no nn.Bilinear. Contract the shared tag context first.
    layer = classifier.W_bilin
    weights = layer.weight.flatten(0, 1)
    scores = F.linear(affine(parent), weights).view(-1, layer.out_features, layer.in1_features)
    return torch.bmm(scores, affine(features).unsqueeze(2)).squeeze(2) + layer.bias


class TagGraph(nn.Module):
    def __init__(self, tagger):
        super().__init__()
        self.model = tagger

    def forward(self, word, chars, vectors):
        m = self.model
        encoded = highway([m.word_emb(word), m.trans_pretrained(vectors), characters(m, chars)],
                          m.taggerlstm, m.taggerlstm_h_init, m.taggerlstm_c_init)
        upos = m.upos_clf(F.relu(m.upos_hid(encoded))).argmax(1)
        parent = m.upos_emb(upos)
        xpos = classify(m.tag_clf['xpos'], F.relu(m.tag_hid['xpos'](encoded)), parent)
        features = F.relu(m.tag_hid['feats'](encoded))
        tags = [classify(head, features, parent).argmax(1) for head in m.tag_clf['feats']]
        return torch.stack([upos, xpos.argmax(1), *tags], dim=1)


def pairwise(head, x):
    # [label, dependent, governor] with the bias coordinates included.
    left, right = affine(F.relu(head.W1(x))), affine(F.relu(head.W2(x)))
    layer = head.scorer.W_bilin
    weights = layer.weight.permute(2, 0, 1)
    return left @ weights @ right.T + layer.bias[:, None, None]


class DependencyGraph(nn.Module):
    def __init__(self, tagger, parser):
        super().__init__()
        self.model = parser.model
        # XPOS IDs differ even for these two checkpoints from the same corpus.
        ids = parser.vocab['xpos'].map(tagger.vocab['xpos']._id2unit)
        self.register_buffer('xpos_ids', torch.tensor(ids))

    def forward(self, word, chars, vectors, lemma, tags):
        m = self.model
        pos = m.upos_emb(tags[:, 0]) + m.xpos_emb(self.xpos_ids[tags[:, 1]])
        # Stanza 1.15.1's EWT encoder appends POS a second time in the
        # feature slot. Preserve the trained input layout for this checkpoint.
        x = highway([m.trans_pretrained(vectors), m.word_emb(word), m.lemma_emb(lemma),
                     pos, pos, characters(m, chars)],
                    m.parserlstm, m.parserlstm_h_init, m.parserlstm_c_init)
        idx = torch.arange(word.shape[0], dtype=x.dtype)
        offset = idx.unsqueeze(0) - idx.unsqueeze(1)
        linear = pairwise(m.linearization, x)[0] * torch.sign(offset)
        distance = 1 + F.softplus(pairwise(m.distance, x)[0])
        scores = pairwise(m.unlabeled, x)[0] - F.softplus(-linear)
        scores = scores - torch.log(1 + (torch.abs(offset) - distance).square() * 0.5)
        return scores, pairwise(m.deprel, x).argmax(0)


def networks(path):
    for name, sha in SOURCES.items():
        if hashlib.sha256((path / name).read_bytes()).hexdigest() != sha:
            raise ValueError(f'Unexpected checkpoint: {name}')
    vectors = Pretrain(filename=str(path / 'pretrain/conll17.pt'))
    tagger = Tagger(model_file=str(path / 'pos/ewt_nocharlm.pt'), pretrain=vectors, device='cpu')
    parser = Parser.load(str(path / 'depparse/ewt_nocharlm.pt'), pretrain=vectors, device='cpu')
    assert tagger.model.link_mode == 'tag_emb' and not tagger.model.share_hid
    assert ROOT_ID == 3 and VOCAB_PREFIX_SIZE == 4
    assert all(tagger.vocab[key]._id2unit == parser.vocab[key]._id2unit for key in ('word', 'char', 'upos'))
    assert tagger.vocab['word'].lower and parser.vocab['lemma'].lower and not tagger.vocab['char'].lower
    assert torch.equal(tagger.model.pretrained_emb.weight, parser.model.pretrained_emb.weight)
    return vectors, tagger, parser


def export(path, output):
    torch.set_num_threads(2)
    vectors, tagger, parser = networks(path)
    output.mkdir(parents=True, exist_ok=True)
    vocab = tagger.vocab
    metadata = dict(
        char=vocab['char']._unit2id, word=vocab['word']._unit2id, lemma=parser.vocab['lemma']._unit2id,
        upos=vocab['upos']._id2unit, xpos=vocab['xpos']._id2unit, feats=vocab['feats']._id2unit,
        labels=parser.vocab['deprel']._id2unit[VOCAB_PREFIX_SIZE:], vectors=vectors.vocab._id2unit,
    )
    (output / 'metadata.json').write_text(json.dumps(metadata, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    np.save(output / 'vectors.npy', vectors.emb.numpy())
    word = torch.tensor([ROOT_ID, 4, 9])
    chars = torch.tensor([[ROOT_ID, 0], [5, 0], [6, 4]])
    tags = torch.tensor([[ROOT_ID, ROOT_ID], [4, 7], [5, 6]])
    inputs = (word, chars, vectors.emb[word])
    names = ['word', 'chars', 'vectors']

    def graph(name, model, values, keys, outputs):
        axes = {key: {0: 'length'} for key in keys + outputs}
        axes['chars'][1] = 'width'
        if name == 'dependency':
            for key in outputs:
                axes[key][1] = 'length'
        torch.onnx.export(model.eval(), values, output / f'{name}.onnx', input_names=keys, output_names=outputs,
                          opset_version=20, dynamo=False, dynamic_axes=axes)

    graph('dependency', DependencyGraph(tagger, parser), inputs + (word.clone(), tags),
          names + ['lemma', 'tags'], ['scores', 'relations'])
    graph('tagger', TagGraph(tagger.model), tuple(v[1:] for v in inputs), names, ['tags'])


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('checkpoint', type=Path)
    cli.add_argument('output', type=Path)
    args = cli.parse_args()
    export(args.checkpoint, args.output)
