---
title: "Recursos de Stanza para dependencias en inglés"
description: "Cómo elige Stanza el núcleo del que depende cada palabra y qué condiciones se aplican a los vectores."
---

La selección automática prueba primero Stanza para los árboles de dependencias en inglés. [UDPipe](../../../public/resources/tree-parser-v1/README.md) proporciona los límites de las palabras y los lemas. El etiquetador EWT y el analizador de grafos puntúan los posibles enlaces en el dispositivo. El editor contrasta el árbol de raíz única con la oración original.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Avisos](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Vectores de palabras y uso no comercial {#word-vectors-and-noncommercial-use}

Ambos analizadores Stanza usan los vectores ingleses de CoNLL. Cada fila de 100 dimensiones tiene valores de 8 bits con signo y una escala propia. Los vectores adaptados mantienen la licencia [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Cita la fuente, indica los cambios, limita el uso a fines no comerciales y comparte las adaptaciones en las mismas condiciones.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
