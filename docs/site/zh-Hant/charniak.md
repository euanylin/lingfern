---
title: "Charniak 成分分析器與英語 WSJ 模型"
description: "瞭解輕量成分分析器使用的模型，以及編輯器如何核對原句和處理移位語跡。"
---

Charniak 可以在本機獨立執行，無須安裝 UDPipe。它使用 BLLIP 的第一階段分析器和英語 WSJ 模型，套件不含重新排序器或其他模型。

編輯器會逐詞核對原句，將可辨識的助動詞標記對應至 Penn Treebank 詞性標記，並依據模型產生的樹補上可辨識的移位語跡。詞語不符、樹狀結構有誤或無法判斷助動詞標記的含義時，編輯器可改用內建規則分析。

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
