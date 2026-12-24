---
title: "Charniak-Parser und englisches WSJ-Modell"
description: "Verfolge die Herkunft der ersten Analysestufe von BLLIP und der mitgelieferten Parameter sowie die Änderungen für den Browser und die Nutzungsbedingungen."
---

Lingfern verwendet den ersten Stufe Charniak-Parser sowie das englische WSJ-Modell, das in der [Apache-2.0 BLLIP-Verteilung](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) enthalten ist. Die Modelldateien unter `first-stage/DATA/EN` stimmen byte für byte mit denen in der [Browser-Portierung](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) überein. Siehe [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) und [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt). Dieses Paket enthält die integrierte Modelldatei und enthält den Reranker sowie getrennt veröffentlichte Modelle nicht.

Der Browser-Port stammt von Kevin Kwok. Die [modifizierte Bindung](../../../public/tree-parser/charniak-binding.cpp) behebt die alte Sample-Null-Referenz und freigt die Eingabeparameter. Der gzip-comprimierte `model.bin` enthält die ursprünglichen englischen Modelldateien im Emscripten-Preload-Layout. SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`. Laufzeitwarnungen: [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

Das optionale Paket läuft in einem Web Worker mit gleicher Ursprungszuordnung. Der Editor prüft die ursprünglichen Wörter anhand des Modellbaumes und übersetzt erkannte Hilfstag-Elemente in Penn-Style-POS-Bezeichnungen. Ambiguierende Hilfstag-Elemente oder falsch formatierte oder geänderte Texte werden den Regeln übergeben. Sobald die Regeln Bewegungsspuren erkennen, speichert der Editor diese Analyse. Andere Baumpräsentationen verfügen über eigene Generierungswege.

Mit Emscripten 6.0.1, entpacken Sie den angebundenen Browser-Port und setzen Sie `port` auf den absoluten Pfad. Aus dem Root-Verzeichnis von Lingfern:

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

Install `parser.mjs` als `/tree-parser/charniak-v1.js` und legen `parser.wasm` und `model.bin` in diesem Resource-Verzeichnis ab.
