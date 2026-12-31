---
title: "AJ-BERT для разбора английских предложений по составляющим"
description: "Какие ресурсы нужны AJ-BERT и что происходит, если на устройстве не хватает памяти."
---

Если на совместимом смартфоне, планшете или компьютере установлены AJ-BERT и [UDPipe](../../../public/resources/tree-parser-v1/README.md), для английских деревьев составляющих редактор в автоматическом режиме сначала пробует AJ-BERT. UDPipe предоставляет метки частей речи. Дополнительно можно установить [Charniak](../../../public/resources/tree-constituency-v1/README.md) как запасной вариант. При смене анализатора текущее дерево сохраняется. [Выбор анализатора](../../../public/tree-parser/README.md#aj-bert)

## Модель и источники {#sources-and-changes}

Обработка идёт на процессоре устройства с применением токенизации Treebank и WordPiece, WebAssembly SIMD и алгоритма присоединения и соположения. Для 24 контекстных слоёв и векторов слов используются трёхбитные индексы, для матриц задачи и векторов позиций — четырёхбитные. Смещения и параметры нормализации слоёв хранятся с плавающей точкой.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Исходный код](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Уведомления](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## Проверка файлов и ограничения {#integrity-and-limitations}

Браузер проверяет каждый из девяти файлов параметров. На диске они занимают 148 788 404 байта. Для работы модели может потребоваться больше оперативной памяти. Если проверка не удалась или устройство не может запустить модель, редактор может выбрать другой локальный анализатор.

- Исходная модель · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Словарь · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Параметры пакета · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Сохраняйте вместе с пакетом уведомление об авторских правах, условия и отказ от гарантий. Пакет не содержит данных Penn Treebank и предложений для оценки. Для корпусов [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) действуют отдельные условия.
