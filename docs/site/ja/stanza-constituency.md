---
title: "Stanza の英語句構造解析モデル"
description: "Stanza が単語を句にまとめる仕組みと、品詞タグの提供元を確認できます。"
---

単語の分割と Penn Treebank の品詞タグ付けを行う [UDPipe](../../../public/resources/tree-parser-v1/README.md) もインストールしてください。Stanza は単語を句にまとめますが、モデル自体は移動の線や痕跡を追加しません。エディターが生成された木を原文と照合し、移動を特定できた箇所に痕跡を補います。

端末の CPU で PTB3-revised、2 つの 1billion 文字モデル、CoNLL の英語単語ベクトル 25 万語分を使用します。ONNX の一部の重みは符号付き 8 ビット整数で、解析は Stanza の中間順の遷移制約に従います。

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [CoNLL 単語ベクトル](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [権利表記](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
