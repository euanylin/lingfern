---
title: "Разметка частей речи и анализ зависимостей с UDPipe"
description: "Английская модель, связанные с ней анализаторы и отдельные лицензии модели и движка."
---

UDPipe выделяет слова, определяет леммы и части речи. Он также может самостоятельно построить английское дерево зависимостей. Оставьте UDPipe установленным для AJ-BERT и обоих анализаторов Stanza.

Файл `english.udpipe` содержит исходную английскую модель BNOSAC без изменений. У модели и движка WebAssembly разные лицензии. Ниже указана контрольная сумма файла модели.

- [BNOSAC](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306) · [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt) · [train.R](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R)
- [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) · [fastText Wikipedia](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0)
- [UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) · [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt) · [Выбор анализатора](../../../public/tree-parser/README.md)

SHA-256 `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`
