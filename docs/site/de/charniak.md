---
title: "Charniak-Parser und englisches WSJ-Modell"
description: "Wie du den kompakten Konstituentenparser einsetzt und wie der Editor das Ergebnis prüft."
---

Charniak läuft lokal ohne UDPipe und nutzt die erste Stufe von BLLIP mit dem englischen WSJ-Modell. Der Reranker und weitere Modelle sind im Paket nicht enthalten.

Der Editor vergleicht die Wörter mit der Eingabe und ordnet erkannte Hilfsverbmarkierungen den Wortartentags der Penn Treebank zu. Wo er eine Spur erkennt, markiert er die Bewegung. Weichen Wörter ab, ist der Baum fehlerhaft oder ein Tag mehrdeutig, greift er auf die integrierten Regeln zurück.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
