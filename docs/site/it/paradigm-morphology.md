---
title: "Analisi delle forme tramite paradigmi flessivi"
description: "Trova le tabelle di flessione di tedesco, russo, polacco, ungherese e finlandese e verifica i limiti nella ricostruzione del tema di una parola."
---

I dizionari adattati in `content/morphology-{de,ru,pl,hu,fi}.json`, i conteggi caratteri in `content/morphology-paradigm-profiles.json` e le entrate di test derivati dalla fonte sono condivisi secondo [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [testo completo](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile in modalità offline. Attribuisci i progetti e i contributi elencati e quelli di Lingfern, identifica le modifiche e mantiene i termini share-alike nelle adattazioni di questi dati.

## Fonti {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern utilizza la versione [v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) per le derivate in tedesco, russo, polacco, ungherese e finlandese e per le inflessioni in russo, ungherese e finlandese. Attribuire la citazione agli editori di Wiktionary.
- Khuyagbaatar Batsuren · [task condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Gli [insiemi di training a livello di parola in russo e ungherese](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) forniscono evidenza di segmentazione e coppie di composti esatte. Etichette di sviluppo e test vengono utilizzate soltanto dal comando opzionale di confronto.
- Il progetto [UniMorph](https://unimorph.github.io/) e i suoi contribuenti. [Tedesco](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) e [Ungherese](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) ringraziano il Wiktionary in inglese. La conversione in ungherese è stata effettuata da Christo Kirov, Ryan Cotterell e Khuyagbaatar Batsuren, la validazione da Judit Ács e Gábor Bella. Le versioni [Russo](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) e [Finlandese](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) ringraziano i contribuenti di Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Autori · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversione in UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3ª edizione (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Il file separato di Wikizionario `pol` serve solo al confronto.
- Il percorso adatta Avinash Bhojanapalli's [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). Il messaggio originale [MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) accompagna l'implementazione.

## Modifiche e limiti {#modifications-and-limits}

Lingfern normalizza le ortografie secondo NFC e mantiene parole singole, derivate tipografiche, bundle di caratteristiche e modifiche specifiche per lemma attestato. Elimina righe duplicate, esclude paradigmi multiword e negativi non supportati, raggrupa modifiche identiche e compressa ciascun dizionario separatamente. Il conteggio dei caratteri stabilisce l'ordine delle ricerche in caratteri latini. Non stabilisce una derivazione. Gli indizi su composti, estensioni produttive e letture concorrenti vengono contrassegnati come incerti.

- La ricerca in tedesco tiene conto della maiuscolità. Il compilatore ripristina le particelle separabili dalle evidenze dell'infinitivo, esclude i composti troncati e aggiunge forme moderne e non marcate di dativo insieme alle forme che sopravvivono con -e. L'analizzatore distingue un elemento di legatura da un suffisso di caso e gestisce un marcatore partizipale discontinuo.
- La ricerca in russo accetta la mancanza del segno ё come fallback. Il compilatore modernizza i segni duri finali, riempie i vuoti tra le fonti e filtra etichette dei tempi interrotti che ripetono i participii passivi. Un suffisso riflessivo può seguire una forma finita precedentemente attestata. I nomi coniugati mantengono le loro forme complete e i morfemi superficiali intorno a о o е. Le forme suppletive sono elencate separatamente.
- I tagli per le forme della seconda persona in -sz e -cie sono allineati al singolare e al plurale. Le forme non personali dei verbi perfettivi ricevono il tempo futuro. I partecipativi affermativi e i nomi verbi conservano la loro declinazione. Il compilatore esclude anche i partitivi attivi negativi con etichetta FINALE NEG mancante.
- Il cinese utilizza possessivi attestati con marcatori di caso esterni, inclusi suffissi assimilati. Il finlandese permette il caso prima della possessività e sequenze di clitici limitati. Il compilatore filtra gli esempi che citano parole possedute o declinate come nuovi lemma. Estende le classi di inflessione finlandesi selezionate a käsi, vuosi, kieli, päivä e sade. I nomi agente nel finlandese usano classi separate per -aja/-äjä e -ija/-ijä.
- `scripts/morphology-supplements.mjs` elenca paradigmi aggiuntivi, correzioni tipizzate e relazioni assegnate priorità ridotta. Questi analisi descrivono letture selezionate di parole isolate. Significati lexicalizzati, dialetti, nomi propri, composti eccezionali e forme altamente produttive possono richiedere un'analisi manuale.

## Riprodurre la compilazione {#reproduction}

Usa la versione di Node e le dipendenze del progetto insieme al comando `xz`. Salva i byte originali sotto i nomi di base in `scripts/morphology-paradigms-sources.json`. Elenca URL immutabili e valori SHA-256. I parametri di input del costrutto 16 sono le cinque tabelle di derivazione di MorphyNet, le tre tabelle di inflessione (mantenere intatto il file ZIP in russo), due file di training di SIGMORPHON, e UniMorph `deu`, `rus`, `pol.xz`, `hun`, `fin.1` e `fin.2`. Non scomprimere né rinominare i due input compressi.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Omitti `--check` sul compilatore per rigenerare tutti i dizionari e il profilo di lookup. I costrutti ordinari e l'analisi in tempo reale non necessitano accesso a questi repository.

Regressione, revisione e campioni di origine non filtrati utilizzano vocabolari annotati disgiunti per ogni lingua. L'insieme di revisione verifica esempi di origine dopo averli filtrati per casi concorrenti e composti non marcati. L'insieme non filtrato conserva questi conflitti per la diagnosi. Le comparazioni opzionali SIGMORPHON valutano le sequenze di foglie, che non possono stabilire l'attaccamento interno, la categoria o l'accuratezza inflessiva. I file separati di MorphyNet in tedesco e di UniMorph in polacco misurano l'overlap del dizionario dei sostantivi in base al lemma, alla grafia, al caso e al numero. Le fonti upstream si sovrappongono.
