---
title: "Синтаксические выводы CCG с помощью Hol-CCG"
description: "Изучите происхождение кодировщика RoBERTa и классификаторов категорий, реализацию в браузере и сведения об авторах компонентов."
---

Контрольная точка дополнительного браузерного модуля · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [Исходный код · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [Лицензия](../../../public/licenses/hol-ccg/LICENSE).

Lingfern экспортирует энкодер и классификаторы по промежуткам/категориям в формат ONNX и использует для хранения больших матриц энкодера по каналам с подписанной архитектурой 8-бит. Веб-версия реализует циркулярную корреляцию и CKY с использованием извлечённых из точки контроля статистик по категориям и грамматике. Пакет не содержит предложений CCGbank, кода Boxer, движка грамматики C&C или непрофессиональных ресурсов C&C. Все сгенерированные категории и производные формы являются предложениями для рассмотрения.

Разбиение на слова адаптирует токенизатор Treebank из NLTK (Copyright 2001–2026 NLTK Project, Edward Loper, Michael Heilman и Tom Aarsen). [Лицензия NLTK Apache-2.0](../../../public/licenses/nltk-treebank/LICENSE.txt). Для разбиения на подслова RoBERTa использует [Tokenizers.js](https://github.com/huggingface/tokenizers.js) от Hugging Face, [лицензия Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE). Использование WebAssembly для инференса на CPU основано на [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [лицензии MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) и [уведомлениях сторонних компонентов](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
