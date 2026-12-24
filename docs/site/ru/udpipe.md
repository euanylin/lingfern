---
title: "Разметка частей речи и анализ зависимостей с UDPipe"
description: "Сверьте версию английской модели UD, обучающие данные и лицензии на модель и среду выполнения WebAssembly."
---

`english.udpipe` — это неизменённая модель BNOSAC на английском языке с разбором по синтаксису 2.1 `english-ud-2.1-20180111.udpipe` из [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306). Специфический лицензийный соглашение для этой модели — [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

Обучение использовало аннотации [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) и [fastText Wikipedia word vectors](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). См. [оригинальный рецепт обучения](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

Внешний исполняемый файл на основе WebAssembly — [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [Исходный код и сборка](../../../public/tree-parser/README.md).
