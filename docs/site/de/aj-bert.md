---
title: "AJ-BERT für englische Konstituentenbäume"
description: "Welche Ressourcen AJ-BERT benötigt und wie die Analyse bei knappem Arbeitsspeicher weitergeht."
---

Wenn AJ-BERT und [UDPipe](../../../public/resources/tree-parser-v1/README.md) installiert sind, versucht die automatische Auswahl auf kompatiblen Smartphones, Tablets und Computern zuerst AJ-BERT für englische Konstituentenbäume. UDPipe liefert die angezeigten Wortarten. [Charniak](../../../public/resources/tree-constituency-v1/README.md) kann als Ersatz dienen. Beim Wechsel des Parsers bleibt der aktuelle Baum erhalten. [Parser auswählen](../../../public/tree-parser/README.md#aj-bert)

## Modell und Quellen {#sources-and-changes}

Ein lokaler CPU-Worker nutzt die Tokenisierung nach Treebank und WordPiece, WebAssembly SIMD und das Attach-Juxtapose-Verfahren. Die 24 Kontextschichten und Worteinbettungen verwenden 3-Bit-Indizes, die Aufgabenmatrizen und Positionseinbettungen 4-Bit-Indizes. Bias und Schichtnormalisierung behalten ihre Gleitkommawerte.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Quellcode](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Hinweise](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## Dateiprüfung und Grenzen {#integrity-and-limitations}

Der Browser prüft die neun Parameterdateien einzeln. Sie belegen 148.788.404 Byte auf dem Datenträger. Die Berechnung kann mehr Arbeitsspeicher erfordern. Schlägt die Prüfung fehl oder kann das Gerät das Modell nicht ausführen, steht ein anderer lokaler Parser als Alternative zur Verfügung.

- Ursprünglicher Checkpoint · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Wortschatz · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Modellparameter · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Urheberrechtshinweis, Bedingungen und Haftungsausschluss gehören zum Paket. Es enthält weder Daten der Penn Treebank noch Testsätze. Für Korpora des [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) gelten eigene Bedingungen.
