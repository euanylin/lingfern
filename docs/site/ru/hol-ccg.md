---
title: "Синтаксические выводы CCG с помощью Hol-CCG"
description: "Как проверить категории и сочетания в выводе CCG для английского предложения и найти источники модели."
---

Hol-CCG предлагает категории и вывод для английского предложения прямо на устройстве. Перед использованием проверьте категорию каждого слова и то, как объединяются соседние группы.

Анализатор использует RoBERTa, классификаторы фрагментов и категорий, циклическую корреляцию и поиск CKY. Крупные матрицы кодировщика содержат знаковые восьмибитные значения с отдельным масштабом для каждого канала. В пакет не входят предложения CCGbank, код Boxer, движок C&C и некоммерческие ресурсы C&C.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [Исходный код](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Уведомления](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
