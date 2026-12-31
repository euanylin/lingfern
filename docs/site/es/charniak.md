---
title: "Analizador Charniak y modelo inglés WSJ"
description: "Cómo usar el analizador de constituyentes más ligero y cómo comprueba el editor sus resultados."
---

Charniak funciona en el dispositivo sin UDPipe. Utiliza la primera etapa de BLLIP y el modelo WSJ de inglés. El paquete no incluye el módulo de reordenación ni otros modelos.

El editor coteja las palabras con la entrada y asigna etiquetas de Penn Treebank a los auxiliares reconocidos. Si identifica una huella, marca el movimiento. Si las palabras no coinciden, el árbol está mal formado o una etiqueta es ambigua, usa las reglas internas.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
