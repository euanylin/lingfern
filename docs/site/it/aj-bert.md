---
title: "AJ-BERT per l’analisi in costituenti dell’inglese"
description: "Verifica quando il browser dà la precedenza ad AJ-BERT, come è stato convertito e controllato il modello e quali sono i requisiti per eseguirlo sul dispositivo."
---

Questo modello funziona su un worker CPU locale. Con selezione automatica, l'editor prova per primo i alberi di costituenza in inglese quando sia AJ-BERT che UDPipe sono disponibili su dispositivi compatibili. La scelta di un altro parser mantiene le risorse già installate e i diagrammi esistenti. [Selezione del parser](../../../public/tree-parser/README.md#aj-bert)

## Fonti e modifiche {#sources-and-changes}

- Kaiyu Yang & Jia Deng, [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser). [PTB BERT · checkpoint](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · BSD-2-Clause. [Codice sorgente](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · stessa licenza. Mantenere il [copyright, condizioni e disclaimer](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) e le [notifiche](../../../public/resources/tree-aj-bert-v1/NOTICE.txt) con il pacchetto.
- Il [vocabolario di BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) non è modificato. Il modello contestuale è integrato nel checkpoint aggiornato. Vedi la [Licenza Apache 2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt).
- Lingfern ha convertito tutte le layer contestuali 24 e la tabella degli embedding delle parole in indici a 3 bit con scale per riga. Le matrici delle attività e gli embedding delle posizioni utilizzano indici a 4 bit. I bias e la normalizzazione delle layer mantengono valori in punto fluttuante. La conversione omette il pooler non utilizzato e lo stato di training. L'attivazione offline utilizza solamente le frasi generate. L'approccio di quantizzazione si basa su [GPTQ](https://arxiv.org/abs/2210.17323).
- L'implementazione browser utilizza [Treebank tokenization](../../../public/tree-parser/hol-ccg-tokenizer-v1.js) seguendo NLTK, un codificatore locale WordPiece, WebAssembly SIMD, decisioni greedy di attacco/juxtaposizione e proiezioni grafiche cache. Utilizza il modello e il runtime [UDPipe separatamente installati](../../../public/resources/tree-parser-v1/README.md) per i tag POS visualizzati. Il [Charniak pack](../../../public/resources/tree-constituency-v1/README.md) è opzionale per il fallback. Questi pacchetti mantengono i propri termini.

## Integrità e limiti {#integrity-and-limitations}

Il punto di controllo di origine SHA-256 è `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`. Il vocabolario di riferimento SHA-256 è `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`. I parametri compressi sono 148,788,404 byte con SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`. Il catalogo in esecuzione verifica i file singoli. Il caricatore versionato utilizza nove shard dal cache installato. Una validazione fallita, una piattaforma inadatta o un errore di risorsa permette un fallback locale. Una installazione riuscita non garantisce necessariamente una quantità sufficiente di memoria per l'inferenza.

I dati del Penn Treebank o le frasi di valutazione non sono inclusi con questo modello. I termini relativi ai [corpi del LDC](https://www.ldc.upenn.edu/data-management/using/licensing) si applicano indipendentemente dal licenziamento del checkpoint. Una carta del modello non può stabilire l'intera storia degli accordi sui dati di formazione.
