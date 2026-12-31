---
title: "Локальные синтаксические анализаторы английского языка"
description: "Сравните инструменты для деревьев составляющих, зависимостей и выводов CCG, их требования к ресурсам и порядок автоматического выбора."
---

Для английских деревьев зависимостей редактор сначала пробует [модель зависимостей Stanza](../../../public/resources/tree-dependency-v1/README.md), затем UDPipe. Оставьте UDPipe установленным для обеих моделей Stanza и для AJ-BERT. Для выводов в грамматике CCG используется [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Встроенные правила работают без загрузки моделей.

## AJ-BERT {#aj-bert}

Для английских деревьев составляющих редактор автоматически выбирает первую готовую к работе совместимую модель в порядке [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md), [модель составляющих Stanza](../../../public/resources/tree-stanza-v1/README.md), [Charniak](../../../public/resources/tree-constituency-v1/README.md). Если выбранный AJ-BERT не дал корректного разбора, для этого же предложения редактор пропускает Stanza, пробует установленный Charniak и при необходимости применяет встроенные правила. При смене анализатора текущее дерево сохраняется.

Для локального вывода на ЦП адаптированы [модель attach-juxtapose Кайю Яна и Цзя Дэна](https://github.com/princeton-vl/attach-juxtapose-parser) и [кодировщик BERT от Google](https://huggingface.co/google-bert/bert-large-uncased). [Сведения о преобразовании](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Лицензия парсера](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Лицензия BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Расположение узлов и правка деревьев {#tree-layout-and-editing}

Изменение порядка узлов с общим родителем и смена родителя устроены по образцу [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). Для размещения узлов используется [реализация на JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) Майкла Вонга на основе [алгоритма на Java, переданного в общественное достояние](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). Автор алгоритма — A.J. van der Ploeg. [Лицензия реализации](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Сборка UDPipe {#building-udpipe}

На [движок UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) и [интерфейс Embind](../../../public/tree-parser/binding.cpp) из [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) распространяется [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). Рабочий поток загружает модуль ES с отключённым динамическим выполнением кода.

Из корня проекта запустите [скрипт сборки](../../../scripts/build-udpipe.mjs), указав путь к распакованным исходникам. Скрипт выведет путь к временному каталогу с обоими файлами. Отдельно доступны [модель и сведения об авторах](../../../public/resources/tree-parser-v1/README.md).

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
