---
title: "Derivazioni CCG dell’inglese con Hol-CCG"
description: "Verifica categorie e combinazioni in una derivazione CCG inglese e consulta le fonti del modello."
---

Hol-CCG propone categorie e una derivazione per una frase inglese sul dispositivo. Prima di usare il risultato verifica la categoria di ogni parola e il modo in cui si combinano i gruppi adiacenti.

L’analizzatore usa RoBERTa, classificatori di segmenti e categorie, correlazione circolare e ricerca CKY. Le grandi matrici del codificatore usano valori a 8 bit con segno e una scala per canale. Il pacchetto non include frasi di CCGbank, codice di Boxer, il motore C&C o risorse non commerciali di C&C.

- Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · [Codice sorgente](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [MIT](../../../public/licenses/hol-ccg/LICENSE)
- © 2001–2026 NLTK Project, Edward Loper, Michael Heilman & Tom Aarsen · [NLTK Treebank (Apache-2.0)](../../../public/licenses/nltk-treebank/LICENSE.txt)
- [Hugging Face Tokenizers.js](https://github.com/huggingface/tokenizers.js) · [Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE)
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Avvisi](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
