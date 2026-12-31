---
title: "Risorse Stanza per l’analisi delle dipendenze in inglese"
description: "Come Stanza individua la testa di ogni dipendenza e quali condizioni si applicano ai vettori di parole."
---

Per gli alberi delle dipendenze in inglese la selezione automatica prova prima Stanza. [UDPipe](../../../public/resources/tree-parser-v1/README.md) fornisce i confini delle parole e i lemmi. L’etichettatore EWT e l’analizzatore a grafi valutano i possibili legami sul dispositivo. L’editor confronta l’albero a radice unica con la frase originale.

- [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) · [Stanza](https://huggingface.co/stanfordnlp/stanza-en) · [Avvisi](../../../public/licenses/stanza/LICENSE) · [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

## Vettori di parole e uso non commerciale {#word-vectors-and-noncommercial-use}

Entrambi gli analizzatori Stanza usano i vettori inglesi CoNLL. Ogni riga di 100 dimensioni usa valori a 8 bit con segno e una scala propria. Ai vettori adattati continua ad applicarsi la licenza [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Cita la fonte, indica le modifiche, limita l’uso a fini non commerciali e condividi gli adattamenti alle stesse condizioni.

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka & Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). [LINDAT/CLARIN](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) · [Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html)
