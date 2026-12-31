---
title: "Анализатор Charniak и английская модель WSJ"
description: "Когда подходит облегчённый анализатор и как редактор проверяет построенное дерево."
---

Charniak работает на устройстве без UDPipe. Он использует первый этап BLLIP и английскую модель WSJ. Пакет не включает модуль повторного ранжирования и дополнительные модели.

Редактор сверяет слова с исходным текстом и преобразует распознанные метки вспомогательных глаголов в теги Penn Treebank. При наличии признаков перемещения редактор отмечает его в дереве модели. Если слова не совпадают, структура дерева некорректна или тег вспомогательного глагола определить не удаётся, редактор применяет встроенные правила.

- [BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) · [Kevin Kwok](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) · [C++](../../../public/tree-parser/charniak-binding.cpp) · [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) · [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)
- [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt) · [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt) · [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) · [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)

`model.bin` · SHA-256 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`
