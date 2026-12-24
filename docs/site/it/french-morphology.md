---
title: "Creazione e valutazione dell’indice morfologico francese"
description: "Esamina le fonti francesi di MorphyNet, i filtri applicati alle voci e la procedura per riprodurre e valutare l’indice locale."
---

## Fonti e condizioni d’uso {#sources-and-terms}

Lingfern distribuisce l’indice francese adattato in `content/morphology-fr.json` con licenza [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [testo della licenza](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile offline. Cita i progetti originali e i collaboratori di Wiktionary e Lingfern, indica le modifiche e mantieni le clausole di condivisione allo stesso modo.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [French v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). La [licenza originale](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) copre le coppie, le categorie, le inflessioni e la segmentazione derivate da Wiktionary.
- Khuyagbaatar Batsuren · [task condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [split di formazione della parola francese](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). L'attività si avvale di Wiktionary, MorphyNet, UniMorph e Universal Dependencies. Lingfern utilizza questo split per i confini dei composti, le parole intere e la prova di stem ricorrenti.
- [Contributi di UniMorph, paradigmi francesi](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern mantiene le celle mancanti per i verbi presenti nel lessico di inflessione.
- Lingfern condivide un percorso in ampiezza dei collegamenti genitori con l'analizzatore [English analyzer](../../../public/licenses/english-morphology/README.md), adattato da [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) di Avinash Bhojanapalli. Il [MIT notice](../../../public/licenses/english-morphology/Crosstem-MIT.txt) si applica a tale adattamento.

Lingfern normalizza l'Unicode, mappa le caratteristiche grammaticali, filtra le entrate in conflitto e gli analisi opache, integra le forme irregolari, registra le variazioni ortografiche superficiali e raggrupa i riscritti licenziati per paradigma. L'analizzatore ricostruisce gli alberi e classifica le alternative sul dispositivo. Relazioni inferite e letture ambigue richiedono un'analisi. L'estensione varia in base al lemma, alla grafia, al registro e all'analisi.

## Riprodurre la compilazione {#reproduction}

Posizionare questi quattro file insieme al di fuori del repository. Il compilatore verifica ciascun SHA-256 prima dell'uso.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Da root del progetto esegui `node scripts/morphology-french.mjs /path/to/files --check` per confrontare l'indice byte per byte. Ometti `--check` per rigenerarlo. L'applicazione e le compilazioni standard utilizzano i dati compilati senza interagire con le fonti.

## Valutazione {#evaluation}

Esegui `node scripts/morphology-french-benchmark.mjs` per l'insieme di regressione locale, oppure aggiungi `--index` per controlli strutturali e ortografici sullo indice integrato. Per un'analisi separata della segmentazione, passa il percorso ai [etichette francesi di test originale](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Il compilatore non legge quel file. I etichette di segmentazione coprono solamente le sequenze di foglie. Condividono le fonti sottostanti con l'indice e non valutano l'ordine di attaccamento o la scelta della lettura.
