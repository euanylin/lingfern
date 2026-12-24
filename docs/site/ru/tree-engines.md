---
title: "Локальные синтаксические анализаторы английского языка"
description: "Сравните инструменты для деревьев составляющих, зависимостей и выводов CCG, их требования к ресурсам и порядок автоматического выбора."
---

Программа для редактирования английских текстов может использовать UDPipe самостоятельно или вместе с пакетом [Stanza Dependency Package](../../../public/resources/tree-dependency-v1/README.md). Пакет [Stanza Constituency Package](../../../public/resources/tree-stanza-v1/README.md) и парсер AJ-BERT также используют UDPipe. Необходимо сохранять установленный пакет UDPipe при переключении между различными инструментами. Встроенные правила остаются доступны без загрузки модели.

## AJ-BERT {#aj-bert}

На поддерживаемых устройствах автоматический выбор даёт приоритет полному установке AJ-BERT для английских синтаксических деревьев. Чтобы использовать другой парсер, выберите его в редакторе. Изменение этого настройки не удаляет существующее дерево. В более ранних инструкциях по установке в [оригинальном пакете](../../../public/resources/tree-aj-bert-v1/README.md) описывается ручной выбор, использованный при подготовке пакета.

Для локального вывода на ЦП адаптированы [модель attach-juxtapose Кайю Яна и Цзя Дэна](https://github.com/princeton-vl/attach-juxtapose-parser) и [кодировщик BERT от Google](https://huggingface.co/google-bert/bert-large-uncased). [Сведения о преобразовании](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Лицензия парсера](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Лицензия BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Расположение узлов и правка деревьев {#tree-layout-and-editing}

Редактор дерева следует [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) для перестановки братьев и изменения родительского узла. Визуализация основана на JavaScript-версии [JavaScript port](https://github.com/stetrevor/non-layered-tidy-tree-layout) А. Дж. Ван дер Плоэга, которая является публичной реализацией алгоритма на Java [public-domain Java algorithm](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). [Лицензия порта](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Сборка UDPipe {#building-udpipe}

UDPipe 1.3.1 и мост Embind распространяются по [Mozilla Public License 2.0](../../../public/tree-parser/LICENSE-engine.txt). Полный исходный код движка доступен с [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). Включённый биндинг не изменён по сравнению с [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). Lingfern создает ES-модуль для отдельного Worker и отключает динамическую оценку JavaScript.

Использование Emscripten 6.0.1, в каталоге, содержащем извлечённый исходный код `udpipe-1.3.1` и [binding.cpp](../../../public/tree-parser/binding.cpp):

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Установите два выхода как `tree-parser/udpipe-v1.js` и `resources/tree-parser-v1/udpipe.wasm`. [Модель и её атрибуты](../../../public/resources/tree-parser-v1/README.md) распределяются отдельно.
