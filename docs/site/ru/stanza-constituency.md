---
title: "Модели Stanza для английских деревьев составляющих"
description: "Как Stanza объединяет слова в группы и какая модель определяет части речи."
---

Установите также [UDPipe](../../../public/resources/tree-parser-v1/README.md) для определения границ слов и присвоения тегов Penn Treebank. Stanza объединяет слова в группы без связей и следов перемещения. Редактор сверяет слова с исходным предложением и отмечает выявленные перемещения в дереве модели. Если разбор не проходит проверку, редактор пробует установленный Charniak и при необходимости применяет встроенные правила.

Процессор устройства использует модель PTB3-revised, две символьные модели 1billion и 250 000 записей английских векторов CoNLL. Часть весов ONNX хранится в виде знаковых восьмибитных чисел. Разбор учитывает ограничения Stanza на переходы при симметричном обходе.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [Векторы слов CoNLL](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Уведомления](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
