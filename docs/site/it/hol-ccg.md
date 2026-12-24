---
title: "Derivazioni CCG dell’inglese con Hol-CCG"
description: "Consulta le fonti del codificatore RoBERTa e dei classificatori di categorie, le modifiche per il browser e i crediti dei singoli componenti."
---

Checkpoint del motore facoltativo del browser · [Hol-CCG RoBERTa-base](https://huggingface.co/ryosuke-yamaki/hol-ccg-roberta-base/tree/5d8a7eaeafbc5b91562b2ce1249042627bbf09d4) · Ryosuke Yamaki, Tadahiro Taniguchi & Daichi Mochihashi · MIT. [Codice sorgente · MIT NOTICE](https://github.com/ryosuke-yamaki/hol-ccg/tree/0213ca85d2397c5a4fb2c03bc1b20cf1a6283d26) · [Licenza](../../../public/licenses/hol-ccg/LICENSE).

Lingfern esporta l'encoder e i classificatori di span/categoria in ONNX e utilizza una memorizzazione a bit firmata per canale 8 per le matrici di grandi dimensioni. La versione per browser implementa la correlazione circolare e CKY utilizzando le statistiche di categoria e grammaticale estratte dal checkpoint. Il pacchetto non contiene frasi del CCGbank, codice Boxer, motore di grammatica C&C o risorse C&C non commerciali. Tutte le categorie e le derivate generate sono proposte da verificare.

La divisione delle parole si basa sul tokenizzatore Treebank di NLTK (Copyright 2001–2026 NLTK Project, Edward Loper, Michael Heilman e Tom Aarsen). [Licenza Apache-2.0 di NLTK](../../../public/licenses/nltk-treebank/LICENSE.txt). La tokenizzazione a sottoparole di RoBERTa utilizza Hugging Face [Tokenizers.js 0.2.0](https://github.com/huggingface/tokenizers.js), [Licenza Apache-2.0](../../../public/licenses/tokenizers@0.2.0/LICENSE). L'inferenza in CPU con WebAssembly utilizza [ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1), [licenza MIT](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE) e [notifiche per parti terze](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt).
