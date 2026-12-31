---
title: "Charniak 解析器と英語 WSJ モデル"
description: "軽量な句構造解析器が使うモデルと、エディターが原文との照合や移動の痕跡の補完を行う仕組みを説明します。"
---

Charniak は UDPipe がなくても端末上で動作します。BLLIP の第 1 段階の解析器と英語の WSJ モデルを使います。再順位付け器やほかのモデルは含まれません。

エディターは原文と単語を照合し、判別できた助動詞のタグを Penn Treebank の品詞タグに対応付けます。モデルが生成した木から移動を特定できる場合は痕跡を補います。単語が一致しない場合、木の構造に誤りがある場合、助動詞のタグを判別できない場合は、内蔵ルールに切り替えることがあります。

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
