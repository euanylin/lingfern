---
title: "Analizadores sintácticos locales para el inglés"
description: "Compara los motores de constituyentes, dependencias y derivaciones CCG, los recursos que necesitan y el orden en que se prueban al seleccionarlos automáticamente."
---

El editor de dependencias en inglés puede utilizar UDPipe por sí solo o en combinación con el [paquete de dependencias de Stanza](../../../public/resources/tree-dependency-v1/README.md). El [paquete de constituencia de Stanza](../../../public/resources/tree-stanza-v1/README.md) y el analizador AJ-BERT también utilizan UDPipe. Mantenga instalado el paquete compartido al cambiar entre ellos. Las reglas integradas permanecen disponibles sin la descarga del modelo.

## AJ-BERT {#aj-bert}

En dispositivos compatibles, la selección automática otorga prioridad a la instalación completa de AJ-BERT para los árboles de constituencia en inglés. Para usar otro parser, selecciónelo en el editor. Cambiar esta configuración conserva tu árbol existente. Anteriormente, las instrucciones de instalación en el [registro original del paquete](../../../public/resources/tree-aj-bert-v1/README.md) describen la selección manual utilizada cuando se preparó el paquete.

El analizador adapta el [modelo attach-juxtapose de Kaiyu Yang y Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) y el [codificador BERT de Google](https://huggingface.co/google-bert/bert-large-uncased) para la inferencia local en CPU. [Notas de conversión](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licencia del analizador](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licencia de BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Diseño y edición de árboles {#tree-layout-and-editing}

El editor sigue a [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) para reordenar nodos hermanos y cambiar el padre de un nodo. La disposición adapta la [versión JavaScript de Michael Wong](https://github.com/stetrevor/non-layered-tidy-tree-layout) del [algoritmo Java de dominio público](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) de A.J. van der Ploeg. [Licencia de la adaptación](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilación de UDPipe {#building-udpipe}

UDPipe 1.3.1 y el puente Embind se distribuyen bajo la [Licencia Pública de Mozilla 2.0](../../../public/tree-parser/LICENSE-engine.txt). Obtenga la fuente completa del motor desde [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). La ligadura incluida es idéntica a [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). Lingfern compila un módulo ES para un Worker dedicado y deshabilita la evaluación dinámica de JavaScript.

Usar Emscripten 6.0.1, en un directorio que contenga el código fuente extraído `udpipe-1.3.1` y [binding.cpp](../../../public/tree-parser/binding.cpp):

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Instale los dos outputs como `tree-parser/udpipe-v1.js` y `resources/tree-parser-v1/udpipe.wasm`. El [modelo y su atribución](../../../public/resources/tree-parser-v1/README.md) se distribuyen por separado.
