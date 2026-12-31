---
title: "AJ-BERT per l’analisi in costituenti dell’inglese"
description: "Scopri quali risorse richiede AJ-BERT e cosa accade se il dispositivo ha poca memoria."
---

Se AJ-BERT e [UDPipe](../../../public/resources/tree-parser-v1/README.md) sono installati su un telefono, tablet o computer compatibile, la selezione automatica prova prima AJ-BERT per gli alberi dei costituenti in inglese. UDPipe fornisce le etichette grammaticali visualizzate. [Charniak](../../../public/resources/tree-constituency-v1/README.md) può fungere da alternativa. Cambiare analizzatore lascia intatto l’albero corrente. [Scelta dell’analizzatore](../../../public/tree-parser/README.md#aj-bert)

## Modello e fonti {#sources-and-changes}

L’analisi usa la CPU locale, la tokenizzazione Treebank e WordPiece, WebAssembly SIMD e l’algoritmo di aggiunzione e giustapposizione. I 24 strati contestuali e i vettori lessicali usano indici a 3 bit, le matrici del compito e i vettori di posizione indici a 4 bit. I bias e la normalizzazione degli strati restano in virgola mobile.

- Kaiyu Yang & Jia Deng · [Strongly Incremental Constituency Parsing with Graph Neural Networks](https://github.com/princeton-vl/attach-juxtapose-parser)
- [PTB BERT](https://huggingface.co/kaiyuy/attach-juxtapose-parser-ptb-bert/tree/2a1f6bcfcb2d30e420cf3bb274a5cb6fb87c1fa4) · [Codice sorgente](https://github.com/princeton-vl/attach-juxtapose-parser/blob/main/LICENSE) · [BSD-2-Clause](../../../public/resources/tree-aj-bert-v1/LICENSE-aj.txt) · [Avvisi](../../../public/resources/tree-aj-bert-v1/NOTICE.txt)
- [BERT-large-uncased](https://huggingface.co/google-bert/bert-large-uncased) · [Apache-2.0](../../../public/resources/tree-aj-bert-v1/LICENSE-bert.txt) · [GPTQ](https://arxiv.org/abs/2210.17323) · [Treebank](../../../public/tree-parser/hol-ccg-tokenizer-v1.js)

## Verifica dei file e limiti {#integrity-and-limitations}

Il browser verifica i nove file dei parametri, che occupano 148.788.404 byte su disco. L’inferenza può richiedere più memoria. Se la verifica fallisce o il dispositivo non riesce a eseguire il modello, l’editor può usare un altro analizzatore locale.

- Modello originale · SHA-256 `c5aa6b8959aeca912c67ef9ab9f7f689528ba9b54e7cdc3ba622af2abbf6b016`
- Vocabolario · SHA-256 `07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3`
- Parametri del pacchetto · SHA-256 `82db1da90c167be22f40ee49bc0140639fa91a4eb702cf799f3012891c076f84`

Conserva con il pacchetto l’avviso di copyright, le condizioni e la dichiarazione di esclusione di responsabilità. Il pacchetto non contiene dati della Penn Treebank né frasi di valutazione. Ai corpora di [LDC](https://www.ldc.upenn.edu/data-management/using/licensing) si applicano condizioni separate.
