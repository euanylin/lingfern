---
title: "Analizzatori sintattici locali per l’inglese"
description: "Confronta i modelli per costituenti, dipendenze e derivazioni CCG, le risorse necessarie e l’ordine seguito nella selezione automatica."
---

L'editor di dipendenza in inglese può utilizzare UDPipe da solo o in combinazione con il [pacchetto di dipendenze Stanza](../../../public/resources/tree-dependency-v1/README.md). Il [pacchetto di constituency Stanza](../../../public/resources/tree-stanza-v1/README.md) e il parser AJ-BERT utilizzano anche UDPipe. Mantenere installato il pacchetto condiviso quando si passa da uno all'altro. Le regole integrate restano disponibili anche senza il download del modello.

## AJ-BERT {#aj-bert}

Sui dispositivi compatibili, la selezione automatica assegna priorità al completo installazione AJ-BERT per alberi di costituente in inglese. Per utilizzare un altro parser, selezionalo nell'editor. Cambiare questo impostazione preserva l'albero esistente. Le istruzioni di installazione precedenti nel [registro originale](../../../public/resources/tree-aj-bert-v1/README.md) descrivono la selezione manuale utilizzata quando il pacchetto è stato preparato.

L’analizzatore adatta il [modello attach-juxtapose di Kaiyu Yang e Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) e il [codificatore BERT di Google](https://huggingface.co/google-bert/bert-large-uncased) per l’inferenza locale su CPU. [Note di conversione](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Licenza dell’analizzatore](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Licenza di BERT](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Disposizione e modifica degli alberi {#tree-layout-and-editing}

L'editor di alberi segue [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) per l'ordinamento dei fratelli e il cambio di padre di un nodo. L'arrangiamento è ispirato alla [versione in JavaScript](https://github.com/stetrevor/non-layered-tidy-tree-layout) di A.J. van der Ploeg, [algoritmo in Java a dominio pubblico](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). [Licenza del porting](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## Compilazione di UDPipe {#building-udpipe}

UDPipe 1.3.1 e il ponte Embind sono distribuiti secondo la [Licenza Mozilla Public 2.0](../../../public/tree-parser/LICENSE-engine.txt). Il codice sorgente completo dell'engine è disponibile da [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). L'implementazione inclusa è identica a [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). Lingfern compila un modulo ES per un Worker dedicato e disabilita l'evaluazione dinamica di JavaScript.

Utilizzare Emscripten 6.0.1, in un directory contenente la fonte estratta `udpipe-1.3.1` e [binding.cpp](../../../public/tree-parser/binding.cpp):

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Installa i due output come `tree-parser/udpipe-v1.js` e `resources/tree-parser-v1/udpipe.wasm`. I [modello e la sua attribuzione](../../../public/resources/tree-parser-v1/README.md) sono distribuiti separatamente.
