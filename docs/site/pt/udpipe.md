---
title: "Etiquetagem e análise de dependências em inglês com UDPipe"
description: "Verifique o modelo UD de inglês, os dados de treinamento, a integridade do arquivo e as licenças do modelo e do ambiente WebAssembly."
---

`english.udpipe` é o modelo BNOSAC em inglês com análise morfológica (UD) 2.1 `english-ud-2.1-20180111.udpipe` do repositório [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306). O licenciamento específico do modelo é [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

Treinamento utilizado anotações [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) e [fastText Wikipedia word vectors](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). Veja o [original recipe de treinamento](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

O executável em WebAssembly fornecido é [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [Fonte e build correspondentes](../../../public/tree-parser/README.md).
