---
title: "AJ-BERT para el análisis de constituyentes en inglés"
description: "Consulta cuándo se da prioridad a AJ-BERT en el navegador, cómo se convirtió y verificó el modelo y qué requisitos tiene su ejecución local."
---

Este modelo se ejecuta en un trabajador de CPU local. Con selección automática, el editor lo intenta primero para árboles de constituencia en inglés en dispositivos compatibles cuando tanto AJ-BERT como UDPipe estén listos. Seleccionar otro parser conserva tus recursos instalados y los diagramas existentes. [Selección del parser](../../../public/tree-parser/README.md#aj-bert)

## Fuentes y cambios {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · punto de control](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [Código fuente](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · misma licencia. Mantenga el [copyright, condiciones y disclamación](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) y [avisos](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) con el paquete.
- El [vocabulario de BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) no ha sido modificado. El modelo contextual está incorporado en el checkpoint finetuned. Véase la [Licencia Apache 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt).
- Lingfern convirtió todas las capas contextuales 24 y la tabla de embeddings de palabra en índices de 3 bits con escalado de filas. Las matrices de tareas y los embeddings de posición utilizan índices de 4 bits. Los sesgos y la normalización por capas mantienen valores en punto flotante. La conversión omite el pooler no utilizado y el estado de entrenamiento. La calibración offline utiliza solo oraciones generadas. El enfoque de cuantización se basa en [GPTQ](https://arxiv.org/abs/2210.17323).
- La implementación en navegador utiliza [tokenización de Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js) siguiendo NLTK, un codificador local WordPiece, WebAssembly SIMD, decisiones greedy de anclaje/juxtaposición y proyecciones de gráficos almacenadas en caché. Utiliza el [modelo y entorno de ejecución UDPipe instalados por separado](../../../public/resources/tree-parser-v1/README.md) para las etiquetas POS mostradas. El [paquete Charniak](../../../public/resources/tree-constituency-v1/README.md) es opcional para el fallback. Estos paquetes mantienen sus propios términos.

## Integridad y limitaciones {#integrity-and-limitations}

El hash del punto de control de origen SHA-256 es `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. El hash del vocabulario SHA-256 es `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. Los parámetros empaquetados tienen 148,788,404 bytes con SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. El catálogo en tiempo de ejecución verifica los archivos individuales. El cargador versionado consume nueve shards del caché instalado. Una validación fallida, plataforma inadecuada o error de recurso permite un fallback local. Una instalación exitosa sola no garantiza suficiente memoria para el inferencia.

No se distribuyen datos del Penn Treebank ni oraciones de evaluación con este modelo. Los términos de los [corpus de LDC](https://www.ldc.upenn.edu/data-management/using/licensing) se aplican independientemente de la licencia del checkpoint. Una tarjeta de modelo no puede establecer el historial de todos los acuerdos sobre los datos de entrenamiento.
