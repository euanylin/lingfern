---
title: "Modelos de Stanza para árboles de constituyentes en inglés"
description: "Cómo agrupa Stanza las palabras en sintagmas y qué modelo proporciona las etiquetas gramaticales."
---

Instala también [UDPipe](../../../public/resources/tree-parser-v1/README.md) para segmentar la oración en palabras y obtener las etiquetas gramaticales de Penn Treebank. Stanza agrupa las palabras en sintagmas. El editor coteja las palabras con la oración original y puede añadir huellas de movimiento al árbol del modelo. Si el árbol no supera la validación, prueba con el siguiente analizador disponible o usa las reglas internas.

La CPU local utiliza el modelo PTB3-revised, dos modelos de caracteres 1billion y 250.000 entradas de los vectores ingleses de CoNLL. Algunos pesos de ONNX son enteros de 8 bits con signo. El análisis sigue las restricciones de transición del sistema in-order de Stanza.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [Vectores de palabras de CoNLL](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Avisos](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
