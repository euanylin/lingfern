---
title: "Analisi delle dipendenze in inglese con Stanza"
description: "Verifica le fonti e le licenze del modello di dipendenze per l’inglese e dei dati di addestramento."
---

Questo pacchetto opzionale utilizza i checkpoint in inglese di [Stanford NLP](https://huggingface.co/stanfordnlp/stanza-en/tree/03960e981a2e7e86151a898a8e675d2026cecc73/models) dai risorse di Stanza v1.15.0. Il repository [modello](https://huggingface.co/stanfordnlp/stanza-en) dichiara Apache-2.0. [Notifica Stanza](../../../public/licenses/stanza/LICENSE) · [Licenza Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) · [ONNX Runtime Web 1.31.1](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)

Lingfern converte il tagger e il parser grafici di EWT senza caratteri-LM in ONNX, quantizza alcuni parametri e condivide una tabella vettoriale in formato riga-quantizzato CoNLL 2017 in inglese tra le due sessioni. Il pacchetto separato [UDPipe](../../../public/resources/tree-parser-v1/README.md) fornisce i confini dei token e i lemma. Un lavoratore locale assegna gli attachment e seleziona un albero di dipendenze a singolo radice prima che l'editor lo validi rispetto alla frase originale. Non è necessario effettuare inferenze remote.

## Vettori di parole e uso non commerciale {#word-vectors-and-noncommercial-use}

Filip Ginter, Jan Hajič, Juhani Luotolahti, Milan Straka e Daniel Zeman (2017). [CoNLL 2017 Shared Task – Texti grezzi annotati automaticamente e Embeddings di parole](https://hdl.handle.net/11234/1-1989). LINDAT/CLARIN. Il [registro originale](https://lindat.mff.cuni.cz/repository/xmlui/handle/11234/1-1989) assegna gli Embeddings [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

L'insieme in inglese proviene da [i risorse di pretraining di Stanza](https://stanfordnlp.github.io/stanza/word_vectors.html). Lingfern memorizza il vocabolario e le righe a 100 dimensioni come metadati e vettori a 8 bit firmati con scale per riga. Gli embedding adattati mantengono la licenza CC BY-NC-SA 4.0. Mantieni l'attribuzione, indica le modifiche, utilizzale esclusivamente a fini non commerciali e condividi le adattazioni sotto le stesse condizioni. Il pacchetto di constituency opzionale Stanza utilizza anche i vettori inglese di CoNLL 2017.
