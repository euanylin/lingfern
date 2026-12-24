---
title: "Englische CCG-Ableitungen mit Hol-CCG"
description: "Informiere dich über den RoBERTa-Encoder, die Klassifikatoren für Kategorien, die Umsetzung im Browser und die Urheber der Komponenten."
---

Modell-Checkpoint der optionalen Browser-Engine · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [Quellcode · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [Lizenz](../../../public/licenses/hol-ccg/LICENSE).

Lingfern exportiert den Encoder und die Span/Kategorie-Klassifikatoren in ONNX und verwendet pro Kanal signierte 8-Bit-Speicherung für große Encoder-Matrizen. Der Browser-Port implementiert die kreisförmige Korrelation und CKY mit den aus dem Checkpoint extrahierten Kategorie- und Grammatikstatistiken. Das Paket enthält keine CCGbank-Sätze, Boxer-Code, C&C-Parser-Engine oder nichtkommerzielle C&C-Ressourcen. Alle erzeugten Kategorien und Ableitungen sind Vorschläge zur Prüfung.

Die Wortspaltung basiert auf dem Treebank-Tokener von NLTK (Urheberrechte 2001–2026 NLTK-Projekt, Edward Loper, Michael Heilman und Tom Aarsen). [NLTK Apache-2.0 Lizenz](../../../public/licenses/nltk-treebank/LICENSE.txt). Die RoBERTa-Unterwortspezifikation verwendet Hugging Face [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js), [Apache-2.0 Lizenz](../../../public/licenses/tokenizers@0.2.0/LICENSE). Die CPU-WebAssembly-Inferenz verwendet [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [MIT-Lizenz](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) und [Drittparteiliche Hinweise](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
