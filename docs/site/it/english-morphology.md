---
title: "Radici, affissi e flessione in inglese"
description: "Segui la ricerca nelle famiglie di parole e scopri come le categorie grammaticali e le variazioni ortografiche determinano l’ordine delle analisi proposte."
---

Gli analizzatori di [francese](../../../public/licenses/french-morphology/README.md), [italiano, spagnolo e portoghese](../../../public/licenses/romance-morphology/README.md) e [tedesco, russo, polacco, ungherese e finlandese](../../../public/licenses/paradigm-morphology/README.md) visitano il grafo nello stesso modo. Le note collegate descrivono dati, filtri, licenze e procedura di ricostruzione.

## Algoritmo {#algorithm}

Lingfern adatta la [visita del grafo di Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) di Avinash Bhojanapalli e include [l’avviso MIT originale](../../../public/licenses/english-morphology/Crosstem-MIT.txt). La ricerca in ampiezza segue i collegamenti ai nodi genitori. La dimensione della famiglia lessicale inglese incide sulla graduatoria. Ogni percorso conserva categoria e ordine di combinazione, e più percorsi possono arrivare alla stessa base. Il codice TypeScript ricostruisce costituenti intermedi, composti e forme flesse. Il browser funziona senza servizi Python o Rust.

## Dati {#data}

L’indice morfologico inglese adattato in `content/morphology-en.json` e la relativa tabella di ricerca del dizionario in `src/shared/dictionary-inflections.json` sono distribuiti con licenza [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [testo completo della licenza](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile offline. Ai materiali originali si applicano le rispettive condizioni.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). I [dati inglesi](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) di MorphyNet e dei collaboratori di Wiktionary sono disponibili con licenza [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtra le variazioni ortografiche, verifica i cambi di categoria, raggruppa le basi ammesse per affisso e conserva le eccezioni flessive.
- Khuyagbaatar Batsuren e il [gruppo di lavoro del compito condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [dati di addestramento a livello di parola in inglese](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Il progetto integra il lavoro dei collaboratori di Wiktionary, UniMorph, MorphyNet e Universal Dependencies. Lingfern estrae i confini interni dei composti e ne verifica gli elementi nel lessico. Altre forme unite si basano su elementi ricorrenti e riscontri nel dizionario. La struttura degli alberi e l’ordinamento dei candidati sono adattamenti di Lingfern.
- [Open English WordNet](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) e Princeton WordNet. Lingfern estrae le classi grammaticali, le forme flesse e le relazioni lessicali per verificare e integrare l’indice. Consulta i [crediti del dizionario](../../../public/dictionary/oewn-2025/README.md), la [licenza CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) e la [licenza di Princeton WordNet](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Riprodurre la compilazione {#reproduction}

Salva i quattro file pubblici seguenti nella stessa cartella locale esterna all’albero dei sorgenti. Il compilatore verifica i relativi hash SHA-256 prima dell’uso.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Dalla radice del progetto, esegui `node scripts/morphology-lexicon.mjs /path/to/files --check` per confrontare l’indice compilato byte per byte. Ometti `--check` per rigenerarlo. La compilazione ordinaria e l’app usano l’indice incluso nel repository e non richiedono questi download.

## Valutazione {#evaluation}

Esegui `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` per verificare la struttura dei costituenti, i rapporti di attacco, la grafia, la categoria e il funzionamento dell’editor. Esegui `node scripts/morphology-benchmark.mjs --index` per verificare la ricostruzione ortografica e i legami tra gli elementi dei derivati, dei composti e delle forme irregolari inclusi. Il controllo comprende anche gli alberi con un solo nodo e non valuta l’accuratezza linguistica.

Per una verifica separata della segmentazione, salva le [annotazioni del test di inglese di SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) fuori dall’albero dei sorgenti ed esegui `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Il compilatore non legge mai questo file. La verifica confronta le sequenze esatte delle etichette delle foglie per le parole composte da lettere ASCII minuscole. Riporta separatamente le corrispondenze con la prima analisi e con almeno una delle analisi. Le fonti si sovrappongono a quelle di MorphyNet. Le annotazioni non valutano l’ordine di attacco, le parti del discorso o le interpretazioni alternative. Una forma irregolare può avere un solo segmento di superficie e un lemma sottostante diverso.
