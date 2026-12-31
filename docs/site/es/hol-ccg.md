---
title: "Derivaciones en inglés con Hol-CCG"
description: "Revisa las categorías y las combinaciones de una derivación CCG en inglés y consulta las fuentes del modelo."
---

Hol-CCG propone categorías y una derivación para una oración inglesa en el dispositivo. Antes de usar el resultado, revisa la categoría de cada palabra y la combinación de los grupos contiguos.

El analizador usa RoBERTa, clasificadores de segmentos y categorías, correlación circular y búsqueda CKY. Las matrices grandes del codificador usan valores de 8 bits con signo y una escala por canal. El paquete no contiene frases de CCGbank, código de Boxer, el motor de C&C ni recursos no comerciales de C&C.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [Código fuente](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Avisos](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
