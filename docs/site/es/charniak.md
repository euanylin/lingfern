---
title: "Analizador Charniak y modelo inglés WSJ"
description: "Identifica el analizador de primera fase de BLLIP, los parámetros incluidos, los cambios para la versión del navegador y las condiciones de uso."
---

Lingfern utiliza el parser de primera etapa Charniak y el modelo en inglés WSJ incluido en la [distribución BLLIP Apache-2.0](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08). Los archivos del modelo bajo `first-stage/DATA/EN` coinciden byte a byte con los del [adaptador para navegador](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c). Véase [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) y [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). Este paquete contiene el modelo empaquetado y omite el reranker y los modelos publicados por separado.

El puerto para el navegador fue desarrollado por Kevin Kwok. El [binding modificado](../../../public/tree-parser/charniak-binding.cpp) corrige la desreferenciación nula del ejemplo anterior y libera los objetos de entrada. El archivo comprimido con gzip `model.bin` contiene los archivos originales del modelo en inglés en el formato de carga previo de Emscripten. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. Notificaciones en tiempo real: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

El paquete opcional se ejecuta en un Web Worker de mismo origen. El editor compara las palabras originales con el árbol del modelo y traduce las etiquetas auxiliares reconocidas a etiquetas de POS en estilo Penn. En casos de etiquetas auxiliares ambiguas o texto malformado o modificado, se aplican las reglas. Cuando las reglas detectan rastros de movimiento, el editor mantiene ese análisis. Otras presentaciones de árboles tienen sus propias rutas de generación.

Con Emscripten 6.0.1, descomprime la versión para navegador y establece `port` en su ruta absoluta. Desde la raíz de Lingfern:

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

Instale `parser.mjs` como `/tree-parser/charniak-v1.js` y coloque `parser.wasm` y `model.bin` en este directorio de recursos.
