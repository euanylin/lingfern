---
title: "Analizadores sintácticos locales para el inglés"
description: "Compara los motores de constituyentes, dependencias y derivaciones CCG, los recursos que necesitan y el orden en que se prueban al seleccionarlos automáticamente."
---

Para los árboles de dependencias en inglés, el editor prueba primero [el modelo de dependencias de Stanza](../../../public/resources/tree-dependency-v1/README.md) y después UDPipe. Conserva UDPipe para los dos modelos de Stanza y para AJ-BERT. Las derivaciones CCG usan [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Las reglas integradas funcionan sin descargas.

## AJ-BERT {#aj-bert}

Para los árboles de constituyentes en inglés, la selección automática da prioridad a [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) en dispositivos compatibles si están listos AJ-BERT y UDPipe. En caso contrario, prueba [el modelo de constituyentes de Stanza](../../../public/resources/tree-stanza-v1/README.md) y después [Charniak](../../../public/resources/tree-constituency-v1/README.md). Si AJ-BERT ya ha iniciado el análisis y falla, el editor omite Stanza para esa oración y pasa directamente a Charniak si está instalado. Cambiar de analizador conserva el árbol actual.

El analizador utiliza el [modelo attach-juxtapose de Kaiyu Yang y Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) y el [codificador BERT de Google](https://huggingface.co/google-bert/bert-large-uncased) para la inferencia local en CPU. [Avisos del modelo](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licencia del analizador](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licencia de BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Diseño y edición de árboles {#tree-layout-and-editing}

El cambio de orden entre nodos hermanos y la reasignación del nodo padre se inspiran en [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). La distribución del árbol adapta la [adaptación a JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) de Michael Wong del [algoritmo en Java de dominio público](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) de A.J. van der Ploeg. [Licencia de la adaptación](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilación de UDPipe {#building-udpipe}

El [motor UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) y la [interfaz Embind](../../../public/tree-parser/binding.cpp) de [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) se distribuyen bajo la [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). El Worker carga un módulo ES con la evaluación dinámica de código desactivada.

Ejecuta el [script de compilación](../../../scripts/build-udpipe.mjs) desde la raíz del proyecto e indica la ruta del código fuente descomprimido. El script muestra la ruta del directorio temporal que contiene ambos archivos. El [modelo con sus créditos](../../../public/resources/tree-parser-v1/README.md) se distribuye por separado.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
