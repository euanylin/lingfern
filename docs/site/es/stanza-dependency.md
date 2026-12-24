---
title: "Recursos de Stanza para dependencias en inglés"
description: "Localiza las fuentes del etiquetador EWT, el analizador y los vectores compartidos. Comprueba la función de UDPipe y la licencia de cada componente."
---

Este paquete opcional utiliza los [modelos de inglés de Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) incluidos en los recursos de Stanza v1.15.0. El [repositorio de modelos](https://huggingface.co/stanfordnlp/stanza-en) indica la licencia Apache-2.0. Consulta el [aviso de Stanza](../../../public/licenses/stanza/LICENSE), la [licencia Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) y [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

Lingfern convierte al formato ONNX el etiquetador de EWT y el analizador de dependencias basado en grafos, ambos sin modelo de lenguaje a nivel de caracteres. Cuantiza algunos parámetros y comparte entre los dos modelos una tabla de vectores de palabras en inglés de CoNLL 2017, cuantizada por filas. El [paquete UDPipe](../../../public/resources/tree-parser-v1/README.md) se instala por separado y aporta los límites de los tokens y sus lemas. Un Web Worker evalúa las posibles relaciones de dependencia en el navegador y selecciona un árbol con una sola raíz. El editor lo contrasta con la oración original. No se necesita inferencia remota.

## Vectores de palabras y uso no comercial {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. Según el [registro original](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989), los vectores se distribuyen bajo la licencia [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

Los vectores de inglés proceden de los [recursos de preentrenamiento de Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern guarda el vocabulario como metadatos y cada vector de 100 dimensiones como enteros de 8 bits con signo, con un factor de escala por fila. Los vectores adaptados conservan la licencia CC BY-NC-SA 4.0. Se debe citar a los autores, indicar los cambios, limitar el uso a fines no comerciales y compartir las adaptaciones en las mismas condiciones. El paquete opcional de análisis de constituyentes de Stanza también utiliza los vectores de inglés de CoNLL 2017.
