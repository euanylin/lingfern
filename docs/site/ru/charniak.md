---
title: "Анализатор Charniak и английская модель WSJ"
description: "Проверьте происхождение анализатора первого этапа BLLIP, набор параметров, изменения для браузера и условия использования."
---

Lingfern использует первый этап парсера Charniak и модель на английском языке WSJ, включённую в [распределение BLLIP под лицензией Apache-2.0](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08). Файлы модели, расположенные в `first-stage/DATA/EN`, совпадают по байтам с теми, что в [браузерной версии](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c). См. [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) и [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). Этот пакет содержит встроенный модель и не включает ререйнер и отдельно опубликованные модели.

Порт для браузера разработан Кевином Куком. [Исправленное привязывание](../../../public/tree-parser/charniak-binding.cpp) устраняет нулевое обращение в старом примере и освобождает входные объекты. Сжатый в gzip формат `model.bin` содержит оригинальные файлы модели на английском языке в структуре предзагрузки Emscripten. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. Сообщения о выполнении: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

Опциональный пакет работает в Web Worker с тем же источником. Редактор сравнивает исходные слова с деревом модели и переводит распознанные дополнительные теги в теги POS по стандарту Penn. Неоднозначные дополнительные теги или повреждённый или изменённый текст обрабатываются с помощью правил. Когда правила обнаруживают следы движения, редактор сохраняет этот анализ. Другие представления деревьев имеют свои собственные пути генерации.

С помощью Emscripten 6.0.1, распакуйте связанный браузерский порт и установите `port` в абсолютный путь. Из корня Lingfern:

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

Установите `parser.mjs` как `/tree-parser/charniak-v1.js` и разместите `parser.wasm` и `model.bin` в этом каталоге ресурсов.
