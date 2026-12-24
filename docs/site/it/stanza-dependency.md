---
title: "Risorse Stanza per l’analisi delle dipendenze in inglese"
description: "Rintraccia le fonti dell’etichettatore EWT, dell’analizzatore e dei vettori condivisi. Consulta il ruolo di UDPipe e le licenze dei componenti."
---

Questo pacchetto facoltativo usa i [modelli inglesi di Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) inclusi nelle risorse di Stanza v1.15.0. Il [repository dei modelli](https://huggingface.co/stanfordnlp/stanza-en) indica la licenza Apache-2.0. Si vedano anche le [note di Stanza](../../../public/licenses/stanza/LICENSE), la [licenza Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) e [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE).

Lingfern converte in formato ONNX l’etichettatore di EWT e l’analizzatore di dipendenze basato su grafi, entrambi privi di un modello linguistico a livello di carattere. Quantizza alcuni parametri e condivide tra i due modelli la tabella dei vettori delle parole inglesi di CoNLL 2017, quantizzata per riga. Il [pacchetto UDPipe](../../../public/resources/tree-parser-v1/README.md), installato separatamente, fornisce i confini dei token e i lemmi. Un Web Worker valuta nel browser i possibili legami di dipendenza e sceglie un albero con una sola radice. L’editor lo confronta con la frase originale. L’inferenza avviene in locale.

## Vettori di parole e uso non commerciale {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka, Daniel Zeman (2017). [CoNLL 2017 Shared Task – Automatically Annotated Raw Texts and Word Embeddings](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. La [scheda originale](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) indica per i vettori la licenza [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

I vettori inglesi provengono dalle [risorse di preaddestramento di Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern salva il vocabolario nei metadati e rappresenta ciascun vettore di 100 dimensioni con interi a 8 bit con segno e un fattore di scala per riga. I vettori adattati mantengono la licenza CC BY-NC-SA 4.0. Occorre citare gli autori, indicare le modifiche, limitare l’uso a fini non commerciali e condividere gli adattamenti alle stesse condizioni. Anche il pacchetto facoltativo di Stanza per l’analisi in costituenti usa i vettori inglesi di CoNLL 2017.
