---
title: "Analyseur Charniak et modèle anglais WSJ"
description: "Comment utiliser cet analyseur léger en constituants et comment l’éditeur vérifie ses résultats."
---

Charniak fonctionne localement sans UDPipe. Il utilise le premier étage de BLLIP et le modèle anglais WSJ. Le paquet ne contient ni module de reclassement ni modèle supplémentaire.

L’éditeur compare les mots au texte saisi et convertit les étiquettes reconnues des auxiliaires en étiquettes de la Penn Treebank. Il marque le mouvement lorsqu’il en repère la trace. Si les mots diffèrent, si l’arbre est mal formé ou si une étiquette est ambiguë, il applique ses règles internes.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
