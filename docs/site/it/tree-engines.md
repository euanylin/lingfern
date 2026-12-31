---
title: "Analizzatori sintattici locali per l’inglese"
description: "Confronta i modelli per costituenti, dipendenze e derivazioni CCG, le risorse necessarie e l’ordine seguito nella selezione automatica."
---

Per gli alberi di dipendenza in inglese, l’editor prova prima [il modello di dipendenza Stanza](../../../public/resources/tree-dependency-v1/README.md) e poi UDPipe. Mantieni UDPipe per entrambi i modelli Stanza e per AJ-BERT. Le derivazioni CCG usano [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Le regole integrate funzionano senza scaricare modelli.

## AJ-BERT {#aj-bert}

Per gli alberi a costituenti in inglese, la selezione automatica dà la precedenza ad [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) sui dispositivi compatibili se AJ-BERT e UDPipe sono pronti. In caso contrario prova [il modello a costituenti di Stanza](../../../public/resources/tree-stanza-v1/README.md) e poi [Charniak](../../../public/resources/tree-constituency-v1/README.md). Se AJ-BERT ha già avviato l’analisi e questa fallisce, l’editor salta Stanza per quella frase e passa direttamente a Charniak, se installato. Cambiare analizzatore conserva l’albero corrente.

L’analizzatore usa il [modello attach-juxtapose di Kaiyu Yang e Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) e il [codificatore BERT di Google](https://huggingface.co/google-bert/bert-large-uncased) per l’inferenza locale su CPU. [Avvisi sul modello](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licenza dell’analizzatore](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licenza di BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Disposizione e modifica degli alberi {#tree-layout-and-editing}

Il riordino dei nodi fratelli e la scelta di un altro nodo padre si ispirano a [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). La disposizione dei nodi adatta la [versione JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) di Michael Wong dell’[algoritmo Java di pubblico dominio](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) di A.J. van der Ploeg. [Licenza della versione JavaScript](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilazione di UDPipe {#building-udpipe}

Il [motore UDPipe](https://github.com/ufal/udpipe/tree/v1.3.1) e il [ponte Embind](../../../public/tree-parser/binding.cpp) di [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) sono distribuiti con la [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). Il Worker carica un modulo ES con la valutazione dinamica del codice disattivata.

Dalla radice del progetto, esegui lo [script di compilazione](../../../scripts/build-udpipe.mjs) indicando il percorso dei sorgenti estratti. Lo script mostra il percorso della cartella temporanea con entrambi i file. Il [modello con le attribuzioni](../../../public/resources/tree-parser-v1/README.md) è distribuito separatamente.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
