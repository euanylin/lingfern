---
title: "Analisador Charniak e modelo WSJ de inglês"
description: "Veja como usar o analisador de constituintes mais leve e como o editor verifica os resultados."
---

O Charniak funciona localmente sem o UDPipe. Ele usa a primeira etapa do BLLIP e o modelo WSJ de inglês. O pacote não inclui o módulo de reordenação nem outros modelos.

O editor compara as palavras com o texto digitado e converte as etiquetas reconhecidas de verbos auxiliares nas do Penn Treebank. Quando identifica um vestígio, marca o movimento. Usa as regras internas se as palavras não coincidirem, se a árvore estiver malformada ou se houver uma etiqueta ambígua.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
