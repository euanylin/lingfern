---
title: "Modelli Stanza per gli alberi dei costituenti in inglese"
description: "Come Stanza raggruppa le parole in sintagmi e quale modello fornisce le etichette grammaticali."
---

Installa anche [UDPipe](../../../public/resources/tree-parser-v1/README.md) per la segmentazione in parole e le etichette grammaticali della Penn Treebank. Stanza raggruppa le parole in sintagmi. L’editor confronta le parole con la frase originale e può aggiungere tracce di movimento all’albero prodotto dal modello. Se l’albero non supera la convalida, l’editor prova il successivo analizzatore disponibile o usa le regole interne.

La CPU locale usa il modello PTB3-revised, due modelli a caratteri 1billion e 250.000 voci dei vettori inglesi CoNLL. Alcuni pesi ONNX sono interi a 8 bit con segno. L’analisi segue i vincoli di transizione del sistema in-order di Stanza.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) · [Apache-2.0](../../../public/licenses/stanza/LICENSE)
- [Vettori di parole CoNLL](../../../public/resources/tree-dependency-v1/README.md#word-vectors-and-noncommercial-use) · CC BY-NC-SA 4.0
- [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.1) · [MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) · [Avvisi](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)
