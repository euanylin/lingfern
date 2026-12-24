---
title: "Modelli Stanza per gli alberi dei costituenti in inglese"
description: "Esamina il modello PTB3, i modelli a caratteri, i vettori di parole e la conversione in ONNX. Verifica la necessità di installare UDPipe separatamente."
---

Il motore del browser opzionale utilizza il checkpoint “Character-LM” modificato da Stanford NLP, basato su 1 miliardo di modelli di caratteri. Inoltre, il motore utilizza anche i vettori di parole ConLL17, limitati alle 250,000 entrate configurate. Il [repositorio dei modelli di Stanford](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models) è distribuito sotto la licenza Apache-2.0. La licenza utilizzata è [Stanza](../../../public/licenses/stanza/LICENSE).

Il port Lingfern converte le operazioni neurali in ONNX e quantizza i pesi selezionati a 8 bit firmati. Il browser mantiene le restrizioni greedy in ordine di Stanza. Il pacchetto UDPipe installato separatamente fornisce parole e etichette POS del Penn Treebank. Il parser non emette né collegamenti di movimento né tracce. L'editor verifica la preservazione delle parole e mantiene l'albero delle regole esistente quando contiene movimenti.

Il modello viene eseguito localmente utilizzando la versione con CPU del WebAssembly di [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1). [Licenza MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) e [notifiche relative a terze parti](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
