---
title: "Derivações em inglês com Hol-CCG"
description: "Revise as categorias e combinações de uma derivação CCG em inglês e consulte as fontes do modelo."
---

O Hol-CCG propõe categorias e uma derivação para uma frase em inglês no próprio dispositivo. Antes de usar o resultado, confira a categoria de cada palavra e a combinação dos grupos adjacentes.

O analisador usa RoBERTa, classificadores de segmentos e categorias, correlação circular e busca CKY. As grandes matrizes do codificador usam valores de 8 bits com sinal e uma escala por canal. O pacote não inclui frases do CCGbank, código do Boxer, o mecanismo do C&C nem recursos não comerciais do C&C.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [Código-fonte](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Avisos](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
