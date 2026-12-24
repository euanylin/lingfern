---
title: "Derivações em inglês com Hol-CCG"
description: "Conheça o codificador RoBERTa e os classificadores de categorias usados nas derivações CCG, a implementação no navegador e os créditos dos componentes."
---

Checkpoint do mecanismo opcional do navegador · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [Código-fonte · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [Licença](../../../public/licenses/hol-ccg/LICENSE).

O Lingfern exporta o codificador e os classificadores de span/categoria para ONNX e utiliza armazenamento de 8 bits com sinal por canal para matrizes grandes de codificador. A versão para navegador implementa correlação circular e CKY com as estatísticas de categoria e gramática extraídas do checkpoint. O pacote não contém sentenças do CCGbank, código do Boxer, motor de gramática C&C ou recursos não comerciais C&C. Todas as categorias e derivações geradas são propostas para revisão.

A divisão de palavras adapta o tokenizador Treebank do NLTK (Direitos de autor 2001–2026 NLTK Project, Edward Loper, Michael Heilman e Tom Aarsen). [Licença Apache-2.0 do NLTK](../../../public/licenses/nltk-treebank/LICENSE.txt). A tokenização subpalavra do RoBERTa utiliza o [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js), [Licença Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE). O inferência CPU com WebAssembly utiliza [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [licença MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) e [notificações de terceiros](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
