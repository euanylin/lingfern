---
title: "Charniak 成分分析器与英语 WSJ 模型"
description: "了解轻量成分分析器使用的模型，以及编辑器如何核对原句和处理移位语迹。"
---

Charniak 可以在本机独立运行，无需安装 UDPipe。它使用 BLLIP 的第一阶段分析器和英语 WSJ 模型，资源包不含重排序器或其他模型。

编辑器会逐词核对原句，将可识别的助动词标签映射为 Penn Treebank 词性标签，并根据模型生成的树补出可识别的移位语迹。词语不符、树结构有误或助动词标签无法消歧时，编辑器可改用内置规则分析。

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
