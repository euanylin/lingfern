---
title: "Charniak parser and the English WSJ model"
description: "Use the lighter constituency parser and see how the editor checks its output."
---

Charniak runs locally without UDPipe. It uses the first stage of BLLIP and the English WSJ model. The pack excludes the reranker and other models.

The editor checks the words against your input, maps known auxiliary tags to Penn Treebank tags and marks movement where it can identify a trace. If the words differ, the tree is malformed or a tag is ambiguous, the editor falls back to built-in rules.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
