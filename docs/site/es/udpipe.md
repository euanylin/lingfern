---
title: "Etiquetado y análisis de dependencias en inglés con UDPipe"
description: "Verifica la versión del modelo inglés de UD, sus datos de entrenamiento y las licencias del modelo y del entorno de ejecución WebAssembly."
---

`english.udpipe` es el modelo BNOSAC en inglés UD 2.1 sin modificaciones `english-ud-2.1-20180111.udpipe` procedente de [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306). Su licencia específica del modelo es [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

Entrenamiento con anotaciones [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) y [fastText Wikipedia word vectors](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). Véase la [receta de entrenamiento original](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

El ejecutable en formato WebAssembly adjunto es [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [Fuente y compilación correspondiente](../../../public/tree-parser/README.md).
