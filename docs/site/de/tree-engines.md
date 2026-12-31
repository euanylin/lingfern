---
title: "Lokale Parser für die englische Syntax im Vergleich"
description: "Vergleiche Modelle für Konstituenten, Dependenzen und CCG-Ableitungen, die benötigten Ressourcen und die Reihenfolge der automatischen Auswahl."
---

Für englische Dependenzbäume versucht der Editor zuerst [das Stanza-Dependenzmodell](../../../public/resources/tree-dependency-v1/README.md), dann UDPipe. Beide Stanza-Modelle und AJ-BERT benötigen UDPipe. Lass es beim Wechsel installiert. Für CCG-Ableitungen verwendet der Editor [Hol-CCG](../../../public/resources/tree-hol-ccg-v1/README.md). Die integrierten Regeln funktionieren auch ohne Downloads.

## AJ-BERT {#aj-bert}

Bei englischen Konstituentenbäumen hat auf kompatiblen Geräten [AJ-BERT](../../../public/resources/tree-aj-bert-v1/README.md) Vorrang, wenn AJ-BERT und UDPipe bereitstehen. Andernfalls prüft die automatische Auswahl [das Stanza-Konstituentenmodell](../../../public/resources/tree-stanza-v1/README.md) und danach [Charniak](../../../public/resources/tree-constituency-v1/README.md). Scheitert ein bereits gestarteter AJ-BERT-Versuch, überspringt der Editor für diesen Satz Stanza und versucht direkt Charniak, sofern es installiert ist. Ein Parserwechsel lässt den aktuellen Baum unverändert.

Der Parser nutzt das [Attach-Juxtapose-Modell von Kaiyu Yang und Jia Deng](https://github.com/princeton-vl/attach-juxtapose-parser) und den [BERT-Encoder von Google](https://huggingface.co/google-bert/bert-large-uncased) für die lokale CPU-Inferenz. [Modellhinweise](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) · [Parser-Lizenz](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [BERT-Lizenz](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt)

## Anordnung und Bearbeitung von Bäumen {#tree-layout-and-editing}

Das Umsortieren von Geschwisterknoten und der Wechsel des Elternknotens orientieren sich an [Hierplane](https://github.com/allenai/hierplane) (Apache-2.0). Das Layout verwendet Michael Wongs [JavaScript-Portierung](https://github.com/stetrevor/non-layered-tidy-tree-layout) des [gemeinfreien Java-Algorithmus](https://github.com/cwi-swat/non-layered-tidy-trees/blob/e84be1bb8cc825fbe16ff000443cb8cf25ce8dd8/treelayout/algorithm/Paper.java#L3-L8) von A.J. van der Ploeg. [Lizenz der Portierung](../../../public/licenses/non-layered-tidy-tree-layout@2.0.2/LICENSE)

## UDPipe kompilieren {#building-udpipe}

Für [die UDPipe-Engine](https://github.com/ufal/udpipe/tree/v1.3.1) und die [Embind-Schnittstelle](../../../public/tree-parser/binding.cpp) aus [udpipe-wasm](https://github.com/exp-ouroborous/udpipe-wasm/tree/d4cc8b12b2f591c860e74b2e925ebd82dca872b6) gilt die [Mozilla Public License](../../../public/tree-parser/LICENSE-engine.txt). Der Worker lädt ein ES-Modul, in dem die dynamische Codeauswertung deaktiviert ist.

Führe das [Build-Skript](../../../scripts/build-udpipe.mjs) im Projektstamm aus und übergib den Pfad zum entpackten Quellcode. Das Skript gibt den Pfad zu einem temporären Verzeichnis mit beiden Dateien aus. Das [Modell mit Quellenangaben](../../../public/resources/tree-parser-v1/README.md) ist separat erhältlich.

```sh
node scripts/build-udpipe.mjs /path/to/udpipe
```
