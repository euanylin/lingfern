---
title: "Analizzatore Charniak e modello inglese WSJ"
description: "Come usare l’analizzatore di costituenti più leggero e come l’editor ne verifica i risultati."
---

Charniak funziona in locale senza UDPipe. Usa il primo stadio di BLLIP e il modello inglese WSJ. Il pacchetto non comprende il modulo di riordinamento né altri modelli.

L’editor confronta le parole con il testo inserito e associa agli ausiliari riconosciuti le etichette della Penn Treebank. Quando individua una traccia, segnala il movimento. Usa le regole interne se le parole differiscono, l’albero è malformato o un’etichetta è ambigua.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
