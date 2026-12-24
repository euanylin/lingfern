---
title: "Etichettatura e analisi delle dipendenze con UDPipe"
description: "Verifica la versione del modello UD inglese, i dati di addestramento e le licenze distinte del modello e dell’ambiente WebAssembly."
---

`english.udpipe` è il modello BNOSAC inglese UD 2.1 senza modifiche `english-ud-2.1-20180111.udpipe` da [bnosac/udpipe.models.ud](https://github.com/bnosac/udpipe.models.ud/tree/1fe8235746b37af642c906c2fb6080cf65013306). Il licenziamento specifico del modello è [CC BY-SA 4.0](../../../public/resources/tree-parser-v1/LICENSE-model.txt). SHA-256: `20432a6f87b1f258927207b8fbd2dc21ebff9722b381b7a36cef34c8c9a380dc`.

Training utilizzato le annotazioni [Universal Dependencies English](https://github.com/UniversalDependencies/UD_English-EWT) (CC BY-SA 4.0) e i vettori [fastText Wikipedia word vectors](https://fasttext.cc/docs/en/pretrained-vectors.html) (CC BY-SA 3.0). Vedere la [versione originale del training recipe](https://github.com/bnosac/udpipe.models.ud/blob/1fe8235746b37af642c906c2fb6080cf65013306/src/english/train.R).

L'eseguibile in formato WebAssembly fornito è [UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1), [MPL-2.0](../../../public/resources/tree-parser-v1/LICENSE-engine.txt). [Fonte e costruzione corrispondenti](../../../public/tree-parser/README.md).
