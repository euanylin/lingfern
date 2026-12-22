---
title: "Análisis de dependencias del inglés con Stanza"
description: "Consulta las fuentes y licencias del modelo de dependencias del inglés y de sus datos de entrenamiento."
---

Este paquete opcional usa los [puntos de control de Stanford NLP para inglés](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) de los recursos de Stanza v1.15.0. El [repositorio de modelos](https://huggingface.co/stanfordnlp/stanza-en) indica la licencia Apache-2.0. [Notificación de Stanza](../../../public/licenses/stanza/LICENSE) · [Licencia Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern convierte el etiquetador y el analizador de grafos EWT sin caracteres LM a ONNX, cuantiza parámetros seleccionados y comparte una tabla de vectores en inglés CoNLL 2017 cuantizada por filas entre las dos sesiones. El paquete separado [UDPipe](../../../public/resources/tree-parser-v1/README.md) proporciona los límites de tokens y las lemas. Un trabajador local asigna anotaciones y elige un árbol de dependencias con raíz única antes de que el editor lo valide contra la oración original. No es necesario realizar inferencia remota.

## Vectores de palabras y uso no comercial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka y Daniel Zeman (2017), [CoNLL 2017 Shared Task – Textos Primitivos Automaticamente Anotados y Embeddings de Palabras](https://hdl.handle.net/11234/1-1989), LINDAT/CLARIN. El [registro original](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) asigna los embeddings [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

El subconjunto en inglés proviene de los recursos de preentrenamiento de [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern almacena el vocabulario y las filas de dimensión 100 como metadatos y vectores firmados de 8 bits con escalas por fila. Los embeddings adaptados mantienen la licencia CC BY-NC-SA 4.0. Mantenga la atribución, indique las modificaciones, úselas únicamente para fines no comerciales y comparta las adaptaciones bajo las mismas condiciones. El paquete opcional de constituición Stanza también utiliza los vectores de inglés CoNLL 2017.
