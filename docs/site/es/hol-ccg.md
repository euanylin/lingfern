---
title: "Derivaciones en inglés con Hol-CCG"
description: "Consulta la procedencia del codificador RoBERTa y de los clasificadores de categorías para las derivaciones CCG, su adaptación al navegador y los créditos."
---

Punto de control del motor opcional del navegador · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [Código fuente · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [Licencia](../../../public/licenses/hol-ccg/LICENSE).

Lingfern exporta el codificador y los clasificadores de span/categoría al formato ONNX y utiliza un almacenamiento de 8 bits con signo por canal para matrices grandes de codificadores. La versión para navegador implementa correlación circular y CKY con las estadísticas de categoría y gramática extraídas del checkpoint. El paquete no incluye oraciones del CCGbank, código de Boxer, motor de gramática C&C ni recursos no comerciales de C&C. Todas las categorías y derivaciones generadas son propuestas para revisión.

La división de palabras adapta el tokenizador Treebank de NLTK (Copyright 2001–2026 NLTK Project, Edward Loper, Michael Heilman y Tom Aarsen). [Licencia Apache-2.0 de NLTK](../../../public/licenses/nltk-treebank/LICENSE.txt). La tokenización subpalabra de RoBERTa utiliza Hugging Face [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js), [Licencia Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE). La inferencia en CPU con WebAssembly utiliza [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [licencia MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) y [notificaciones de terceros](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
