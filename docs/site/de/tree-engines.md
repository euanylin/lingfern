---
title: "Lokale Parser für die englische Syntax im Vergleich"
description: "Vergleiche Modelle für Konstituenten, Dependenzen und CCG-Ableitungen, die benötigten Ressourcen und die Reihenfolge der automatischen Auswahl."
---

Der englische Dependency-Editor kann UDPipe selbst nutzen oder mit dem [Stanza-Dependency-Paket](../../../public/resources/tree-dependency-v1/README.md) verwenden. Das [Stanza-Constituency-Paket](../../../public/resources/tree-stanza-v1/README.md) sowie der Parser AJ-BERT nutzen ebenfalls UDPipe. Achten Sie darauf, den gemeinsamen Paket-Instanz zu behalten, wenn zwischen diesen Tools gewechselt wird. Die integrierten Regeln sind auch ohne die Herunterladung der Modelle verfügbar.

## AJ-BERT {#aj-bert}

Auf unterstützten Geräten gewährt die automatische Auswahl dem vollständigen AJ-BERT-Installation zunächst Vorrang für englische Konstituierungsbäume. Um einen anderen Parser zu verwenden, wählen Sie ihn im Editor aus. Änderung dieser Einstellung behält Ihr bestehendes Baumuster bei. Earlierer Installationsanweisungen im [originalen Paketverzeichnis](../../../public/resources/tree-aj-bert-v1/README.md) beschreiben die manuelle Auswahl, die beim Paket erstellt wurde.

Der Parser passt das [Attach-Juxtapose-Modell von Kaiyu Yang und Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) und den [BERT-Encoder von Google](https://huggingface.co/google-bert/bert-large-uncased) für die lokale CPU-Inferenz an. [Konvertierung](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Parser-Lizenz](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT-Lizenz](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Anordnung und Bearbeitung von Bäumen {#tree-layout-and-editing}

Der Tree-Editor folgt [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0) für die Neubewertung von Geschwistern und die Änderung des Elternknots. Die Anordnung basiert auf Michael Wong’s [JavaScript-Port](https://github.com/stetrevor/non-layered-tidy-tree-layout) von A.J. van der Ploegs [Open-Source-Java-Algorithmus](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8). [Port-Lizenz](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe kompilieren {#building-udpipe}

UDPipe 1.3.1 und der Embind-Brücke stehen unter der [Mozilla Public License 2.0](../../../public/tree-parser/LICENSE-engine.txt). Die vollständige Engine-Quelle erhalten Sie von [UFAL UDPipe v1.3.1](https://github.com/ufal/udpipe/tree/v1.3.1). Die integrierte Bindung ist identisch mit [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6). Lingfern erstellt eine ES-Modul für einen dedizierten Worker und deaktiviert die dynamische JavaScript-Auswertung.

Emscripten 6.0.1, in einem Verzeichnis, das die extrahierten `udpipe-1.3.1`-Quellen und [binding.cpp](../../../public/tree-parser/binding.cpp) enthält:

```sh
make -C udpipe-1.3.1/src_lib_only udpipe.cpp
em++ -Oz -std=c++17 udpipe-1.3.1/src_lib_only/udpipe.cpp binding.cpp -Iudpipe-1.3.1/src_lib_only --bind \
  -s MODULARIZE=1 -s EXPORT_ES6=1 -s EXPORT_NAME=createUDPipe -s ENVIRONMENT=worker \
  -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=268435456 -s FORCE_FILESYSTEM=1 -s INVOKE_RUN=0 \
  -s DYNAMIC_EXECUTION=0 -s 'EXPORTED_RUNTIME_METHODS=["FS"]' -o udpipe.js
```

Install die beiden Ausgaben als `tree-parser/udpipe-v1.js` und `resources/tree-parser-v1/udpipe.wasm`. Die [Modell und dessen Attributionsangabe](../../../public/resources/tree-parser-v1/README.md) werden separat bereitgestellt.
