---
title: "Modelos Stanza para árvores de constituintes em inglês"
description: "Entenda como o Stanza agrupa as palavras em sintagmas e qual modelo fornece as etiquetas gramaticais."
---

Instale também o [UDPipe](../../../public/resources/tree-parser-v1/README.md) para delimitar palavras e fornecer as etiquetas gramaticais do Penn Treebank. O Stanza agrupa as palavras em sintagmas. O editor compara as palavras com a frase original e pode acrescentar vestígios de movimento à árvore gerada pelo modelo. Se a árvore não passar na validação, o editor tenta o próximo analisador disponível ou usa as regras internas.

A CPU local usa o modelo PTB3-revised, dois modelos de caracteres 1billion e 250 mil entradas dos vetores de inglês do CoNLL. Alguns pesos do ONNX usam inteiros de 8 bits com sinal. A análise segue as restrições de transição do sistema in-order do Stanza.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [Vetores de palavras do CoNLL](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Avisos](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
