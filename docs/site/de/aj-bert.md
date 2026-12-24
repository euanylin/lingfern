---
title: "AJ-BERT für englische Konstituentenbäume"
description: "Erfahre, wann der Browser AJ-BERT bevorzugt, wie das Modell konvertiert und geprüft wurde und welche Voraussetzungen für die lokale Ausführung gelten."
---

Dieses Modell läuft in einem lokalen CPU-Worker. Bei automatischer Auswahl versucht der Editor zuerst den Parser für englische Konstituierungsbäume auf unterstützten Geräten, sobald sowohl AJ-BERT als auch UDPipe bereit sind. Die Auswahl eines anderen Parsers behält Ihre installierten Ressourcen und bestehenden Diagramme bei. [Parser-Auswahl](../../../public/tree-parser/README.md#aj-bert)

## Quellen und Änderungen {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · Modell-Checkpoint](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [Quellcode](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · gleiche Lizenz. Behalten Sie die [Urheberrechte, Bedingungen und Haftungsausschluss](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) und [Ausschreibungen](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) mit dem Paket.
- Das [Vokabular von BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) ist unverändert. Das kontextbezogene Modell ist im feinabgestimmten Checkpoint enthalten. Weitere Informationen finden Sie im [Apache License 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt).
- Lingfern wandelte alle 24 kontextuellen Schichten und die Wortembeddings-Tabelle in 3-Bit-Indizes mit Zeilen-Skalen um. Aufgabenmatrizen und Positionsbemessungen verwenden 4-Bit-Indizes. Bias-Werte und Schichtnormalisierung behalten die Gleitkomma-Werte. Die Umwandlung überspringt den nicht genutzten Pooler und den Trainingszustand. Die Offline-Kalibrierung verwendet ausschließlich generierte Sätze. Die Quantisierung basiert auf [GPTQ](https://arxiv.org/abs/2210.17323).
- Die Browser-Implementierung verwendet [Treebank-Tokenisierung](../../../public/tree-parser/hol-ccg-tokenizer-v1.js), folgt NLTK, einen lokalen WordPiece-Encoder, WebAssembly-SIMD, greedy-Anhängen/Anordnungen und abgespeicherte Graph-Projektionen. Sie verwendet das [trennbar installierte UDPipe-Modell und die Laufzeit](../../../public/resources/tree-parser-v1/README.md) für die angezeigten POS-Taggen. Das [Charniak-Paket](../../../public/resources/tree-constituency-v1/README.md) dient als Fallback und ist optional. Diese Pakete verwalten ihre eigenen Begriffe.

## Integrität und Grenzen {#integrity-and-limitations}

Die Quellcheckpoint-SHA-256 ist `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. Die Vokabular-SHA-256 ist `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. Die gepackten Parameter betragen 148,788,404 Bytes mit SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Der Laufzeitkatalog überprüft einzelne Dateien. Der versionierte Loader zieht neun Shards aus dem installierten Cache. Eine ungültige Validierung, eine unsuitable Plattform oder ein Ressourcenfehler erlaubt einen lokalen Fallback. Eine erfolgreiche Installation allein garantiert nicht ausreichend Speicher für die Inferenz.

Keine Penn Treebank-Daten oder Bewertungssätze werden mit diesem Modell bereitgestellt. Die Bedingungen für die [LDC-Korpora](https://www.ldc.upenn.edu/data-management/using/licensing) gelten unabhängig vom Lizenzvertrag des Checkpoint. Eine Modellkarte kann die Geschichte aller Trainingsdatenvereinbarungen nicht nachweisen.
