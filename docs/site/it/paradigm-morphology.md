---
title: "Analisi delle forme tramite paradigmi flessivi"
description: "Trova le tabelle di flessione di tedesco, russo, polacco, ungherese e finlandese e verifica i limiti nella ricostruzione del tema di una parola."
---

Lingfern distribuisce i dizionari adattati in `content/morphology-{de,ru,pl,hu,fi}.json`, i conteggi dei caratteri in `content/morphology-paradigm-profiles.json` e le voci di prova ricavate dalle fonti con licenza [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [testo completo della licenza](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile offline. Cita i progetti e i collaboratori elencati di seguito e i collaboratori di Lingfern, indica le modifiche e mantieni le condizioni di condivisione allo stesso modo applicabili agli adattamenti di questi dati.

## Fonti {#sources}

- Khuyagbaatar Batsuren, Gábor Bella e Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern usa [questi file](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) per la derivazione in tedesco, russo, polacco, ungherese e finlandese e per la flessione in russo, ungherese e finlandese. Cita i collaboratori di Wiktionary che hanno fornito i dati.
- Khuyagbaatar Batsuren e il [gruppo di lavoro del compito condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). I [dati di addestramento a livello di parola in russo e in ungherese](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) forniscono indizi sulla segmentazione e coppie esatte di elementi dei composti. Solo il comando di confronto facoltativo usa le annotazioni di sviluppo e di test.
- Il progetto [UniMorph](https://unimorph.github.io/) e i suoi collaboratori. I dati per il [tedesco](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) e l’[ungherese](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) citano Wiktionary in inglese. Christo Kirov, Ryan Cotterell e Khuyagbaatar Batsuren hanno convertito i dati ungheresi, convalidati da Judit Ács e Gábor Bella. Le versioni [russa](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) e [finlandese](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) citano i collaboratori di Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Autori · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Conversione in UniMorph · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3ª edizione (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Il file separato di Wikizionario `pol` serve solo al confronto.
- L’algoritmo di visita adatta [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) di Avinash Bhojanapalli. L’implementazione include l’[avviso originale della licenza MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

## Modifiche e limiti {#modifications-and-limits}

Lingfern normalizza la grafia in NFC e conserva parole singole, derivazioni classificate, fasci di tratti e modifiche attestate per ciascun lemma. Il compilatore elimina righe duplicate e paradigmi polirematici o negativi non supportati, raggruppa le modifiche identiche e comprime ogni dizionario separatamente. Le frequenze dei caratteri determinano solo l’ordine delle ricerche in alfabeto latino. I composti ipotizzati, le estensioni produttive e le letture concorrenti sono segnalati come incerti.

- In tedesco la ricerca ignora la differenza tra maiuscole e minuscole. Il compilatore ricostruisce le particelle separabili dagli infiniti, scarta i composti troncati e aggiunge le forme moderne del dativo senza desinenza accanto a quelle ancora in uso in -e. L’analizzatore distingue gli elementi di raccordo dai suffissi di caso e riconosce la marca discontinua del participio.
- In russo si può cercare е al posto di ё quando mancano i due punti. Il compilatore adegua il segno duro finale alla grafia moderna, colma le lacune tra le fonti ed elimina le etichette temporali tronche che duplicano i participi passati. Il postfisso riflessivo può seguire una forma finita attestata a parte. Nei composti si conservano i nomi interi e i temi visibili ai lati di о o е. Le forme suppletive verificate figurano a parte.
- In polacco la seconda persona in -sz è singolare e quella in -cie è plurale. Le forme sintetiche del non passato dei verbi perfettivi ricevono il futuro. I participi affermativi e i nomi verbali mantengono la declinazione. Sono esclusi i participi attivi negativi privi dell’etichetta NEG finale.
- Per l’ungherese si usano forme possessive attestate seguite da marche di caso, compresi i suffissi assimilati. In finlandese il caso può precedere il possessivo e le sequenze di clitici sono limitate. Il compilatore scarta gli esempi che trattano forme possessive o declinate come nuovi lemmi. Le classi flessive scelte si applicano anche a käsi, vuosi, kieli, päivä e sade. I nomi d’agente finlandesi in -aja/-äjä e -ija/-ijä appartengono a classi distinte.
- `scripts/morphology-supplements.mjs` elenca paradigmi aggiuntivi, correzioni per tipo e relazioni a priorità ridotta. Le analisi coprono alcune letture di parole isolate. I significati lessicalizzati, i dialetti, i nomi, i composti insoliti e le forme molto produttive possono richiedere un’analisi manuale.

In tedesco -en può essere un suffisso derivativo se sono attestati entrambi i sostantivi e il loro rapporto di derivazione. Il participio non prende ge- dopo un prefisso inseparabile. Per gli aggettivi in -er o -em, un sostantivo con iniziale maiuscola subito dopo l’aggettivo può guidare la scelta della forma concordata. L’editor mostra fino a sei letture in ordine di priorità. Se una lettura ammette più strutture, in fondo all’elenco possono comparire fino a due alberi in più.

In ungherese i confini indicati con + permettono di riconoscere alternanze del tema e derivazioni in -ik documentate. Se il sostantivo ha un paradigma proprio e un elemento breve cambia tema al plurale, la parola intera può comparire per prima. Resta disponibile la lettura come composto. Se è attestata anche una derivazione dalla testa verbale, l’albero completo del composto precede la lettura contrassegnata da MorphyNet. Entrambe conservano il modificatore.

## Riprodurre la compilazione {#reproduction}

Usa l’ambiente Node.js del progetto, le sue dipendenze e `xz`. Salva i file con i nomi originali e verificali usando gli URL e gli hash SHA-256 indicati in `scripts/morphology-paradigms-sources.json`. Il compilatore legge 16 file. MorphyNet fornisce una tabella di derivazione per ciascuna delle cinque lingue e tre di flessione per il russo, l’ungherese e il finlandese. Aggiungi due file di addestramento di SIGMORPHON e sei file UniMorph (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`). Lascia intatti l’archivio ZIP russo e il file XZ polacco.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Ometti `--check` per rigenerare i dizionari e il profilo di ricerca. La compilazione ordinaria e l’analisi locale non richiedono accesso agli archivi di origine.

Con `--check` si applicano le stesse soglie a ogni insieme di prove per ciascuna lingua. La prima lettura deve corrispondere in almeno 170 casi su 200. Sono ammesse al massimo 3 segmentazioni errate su 100 parole di controllo.

Per ogni lingua gli elenchi di parole annotate nei campioni di regressione, revisione e diagnosi non si sovrappongono. La revisione esclude le forme con più letture di caso e i composti privi di confini marcati. Il campione non filtrato li conserva per la diagnosi. Il confronto con SIGMORPHON verifica solo la sequenza delle foglie, senza convalidare la struttura interna, la categoria grammaticale o la flessione. I file separati di MorphyNet per il tedesco e di UniMorph per il polacco misurano la corrispondenza dei nomi per lemma, grafia, caso e numero. Le fonti si sovrappongono.
