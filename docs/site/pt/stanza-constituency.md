---
title: "Modelos Stanza para árvores de constituintes em inglês"
description: "Confira o modelo PTB3, os modelos de caracteres, os vetores de palavras, a conversão para ONNX e a necessidade de instalar o UDPipe separadamente."
---

O motor de navegador opcional utiliza o checkpoint de linguagem caracterizada (character-LM) revisado do PTB3 em inglês do Stanford NLP, com dois modelos de 1 bilhão de caracteres, e os vetores de palavras do checkpoint ConLL17 limitados às entradas configuradas 250,000. O [repositório do modelo do Stanford](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) declara Apache-2.0. [Licença do Stanza](../../../public/licenses/stanza/LICENSE).

O portador Lingfern converte as operações neurais para ONNX e quantiza os pesos selecionados para armazenamento de 8 bits assinados. O navegador mantém as restrições de transição greedy em ordem, do Stanza. O pacote UDPipe instalado separadamente fornece palavras e etiquetas de POS do Penn Treebank. O parser não emite links de movimento nem rastros. O editor valida a preservação de palavras e mantém a árvore de regras existente quando ela contém movimento.

O modelo executa localmente com a versão com CPU do WebAssembly do [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1). [Licença MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) e [notificações de terceiros](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
