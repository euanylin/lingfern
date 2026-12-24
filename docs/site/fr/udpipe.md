---
title: "Étiquetage et analyse en dépendances avec UDPipe"
description: "Vérifiez la version du modèle UD anglais, ses données d’entraînement et les licences distinctes du modèle et de l’environnement WebAssembly."
---

`english.udpipe` est le modèle BNOSAC anglais UD 2.1 sans modification `english-ud-2.1-20180111.udpipe` issu de [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306). Son licence spécifique au modèle est [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256 : `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

Formation utilisant les annotations [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) et les [vectors de mots Wikipedia fastText](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). Voir la [recette de formation originale](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

L'executable en WebAssembly fourni est [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [Source et build correspondants](../../../public/tree-parser/README.md).
