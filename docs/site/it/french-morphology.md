---
title: "Creazione e valutazione dell’indice morfologico francese"
description: "Esamina le fonti francesi di MorphyNet, i filtri applicati alle voci e la procedura per riprodurre e valutare l’indice locale."
---

## Fonti e condizioni d’uso {#sources-and-terms}

Lingfern distribuisce l’indice adattato del francese in `content/morphology-fr.json` con licenza [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [testo completo della licenza](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile offline. Cita i progetti di origine e i collaboratori di Wiktionary e Lingfern, indica le modifiche e mantieni le condizioni di condivisione allo stesso modo applicabili agli adattamenti di questi dati.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [dati francesi](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). La [licenza della fonte](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) copre le coppie di parole, le categorie, le flessioni e le segmentazioni derivate da Wiktionary.
- Khuyagbaatar Batsuren, [gruppo di lavoro del compito condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [dati di addestramento per la segmentazione delle parole francesi](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Il compito si basa su Wiktionary, MorphyNet, UniMorph e Universal Dependencies. Lingfern identifica i confini tra gli elementi delle parole composte, le parole intere e i temi ricorrenti.
- [Paradigmi francesi forniti dai collaboratori di UniMorph](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern integra le forme mancanti solo per i verbi già presenti nel lessico flessionale.
- L’analisi del francese condivide con [l’analizzatore dell’inglese](../../../public/licenses/english-morphology/README.md) la ricerca in ampiezza lungo i collegamenti ai nodi genitori. A questo adattamento di [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) di Avinash Bhojanapalli si applica la [licenza MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern normalizza Unicode, associa i tratti grammaticali, elimina voci in conflitto e analisi opache, integra le forme irregolari e registra i cambiamenti della grafia. Raggruppa per paradigma le riscritture ammesse. L’analizzatore ricostruisce gli alberi e ordina le alternative sul dispositivo. Le relazioni dedotte e le letture ambigue vanno verificate. La copertura dipende da lemma, grafia, registro e analisi.

## Riprodurre la compilazione {#reproduction}

Posizionare questi quattro file insieme al di fuori del repository. Il compilatore verifica ciascun SHA-256 prima dell'uso.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Dalla radice del progetto esegui `node scripts/morphology-french.mjs /path/to/files --check` per confrontare l'indice byte per byte. Ometti `--check` per rigenerarlo. L'applicazione e le compilazioni standard utilizzano i dati compilati senza interagire con le fonti.

## Valutazione {#evaluation}

Esegui `node scripts/morphology-french-benchmark.mjs` per i test di regressione locali oppure aggiungi `--index` per verificare la struttura e la grafia dell’intero indice incluso. Per valutare separatamente la segmentazione, indica il percorso del file originale delle [annotazioni del test di francese](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Il compilatore non legge mai quel file. Le annotazioni di segmentazione riguardano solo le sequenze di nodi foglia. Condividono le fonti con l’indice e non valutano l’ordine di combinazione dei costituenti né la scelta della lettura.
