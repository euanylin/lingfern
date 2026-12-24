---
title: "Analizzatore Charniak e modello inglese WSJ"
description: "Individua l’analizzatore di prima fase di BLLIP, i parametri inclusi, le modifiche per il browser e le relative condizioni d’uso."
---

Lingfern utilizza il parser a prima fase di Charniak e il modello inglese WSJ incluso nella distribuzione [Apache-2.0 BLLIP](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08). I file dei modelli presenti in `first-stage/DATA/EN` corrispondono esattamente a quelli nel [porta per browser](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c). Vedi [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) e [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). Questo pacchetto contiene il modello integrato e omisse il reranker e i modelli pubblicati separatamente.

La versione per il browser è stata sviluppata da Kevin Kwok. Il [binding modificato](../../../public/tree-parser/charniak-binding.cpp) corregge il problema di de-referencing nullo presente nell'esempio originale e libera gli oggetti di input. Il file compresso con gzip `model.bin` contiene i file del modello inglese originali nella struttura di caricamento predefinita di Emscripten. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. Avvisi in tempo reale: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

Il pacchetto opzionale funziona in un Web Worker dello stesso origine. L'editor confronta le parole originali con l'albero del modello e traduce i tag ausiliari riconosciuti in etichette di POS nel formato Penn. I tag ausiliari ambigui o il testo malformato o modificato vengono gestiti secondo le regole. Quando le regole individuano tracce di movimento, l'editor conserva quell'analisi. Altre presentazioni albero seguono percorsi di generazione autonomi.

Con Emscripten 6.0.1, scompatta il porta browser collegato e imposta `port` sul percorso assoluto. Dal root di Lingfern:

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

Installa `parser.mjs` come `/tree-parser/charniak-v1.js` e metti `parser.wasm` e `model.bin` in questa directory dei risorse.
