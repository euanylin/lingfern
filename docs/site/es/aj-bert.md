---
title: "AJ-BERT para el análisis de constituyentes en inglés"
description: "Qué recursos necesita AJ-BERT y qué ocurre si falta memoria en el dispositivo."
---

Si tienes instalados AJ-BERT y [UDPipe](../../../public/resources/tree-parser-v1/README.md) en un móvil, una tableta o un ordenador compatible, la selección automática prueba primero AJ-BERT para los árboles de constituyentes en inglés. UDPipe proporciona las etiquetas gramaticales que ves en el árbol. [Charniak](../../../public/resources/tree-constituency-v1/README.md) es una alternativa opcional. Cambiar de analizador conserva el árbol actual. [Elegir analizador](../../../public/tree-parser/README.md#aj-bert)

## Modelo y fuentes {#sources-and-changes}

El análisis se ejecuta en la CPU del dispositivo con segmentación Treebank y WordPiece, WebAssembly SIMD y el algoritmo de adjunción y yuxtaposición. Las 24 capas contextuales y los vectores de palabras usan índices de 3 bits. Las matrices de tarea y los vectores de posición usan índices de 4 bits. Los sesgos y la normalización de capas conservan los valores de coma flotante.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Código fuente](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Avisos](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## Comprobación de archivos y límites {#integrity-and-limitations}

El navegador verifica los nueve archivos de parámetros. Ocupan 148.788.404 bytes en disco. La inferencia puede exigir más memoria. Si falla la comprobación o el dispositivo no admite el modelo, el editor puede usar otro analizador local.

- Modelo original · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Vocabulario · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Parámetros del paquete · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Conserva con el paquete el aviso de derechos de autor, las condiciones y la exención de responsabilidad. No se incluyen datos de Penn Treebank ni frases de evaluación. Los corpus de [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) tienen sus propias condiciones.
