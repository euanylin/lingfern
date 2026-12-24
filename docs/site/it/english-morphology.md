---
title: "Radici, affissi e flessione in inglese"
description: "Segui la ricerca nelle famiglie di parole e scopri come le categorie grammaticali e le variazioni ortografiche determinano l’ordine delle analisi proposte."
---

I [Francese](../../../public/licenses/french-morphology/README.md), [Italiano, Spagnolo e Portoghese](../../../public/licenses/romance-morphology/README.md) e [Tedesco, Russo, Polacco, Ungherese e Finlandese](../../../public/licenses/paradigm-morphology/README.md) utilizzano lo stesso percorso di traverso del grafo. Ogni notizia collegata descrive i dati, il filtraggio, le licenze e i passi di ricostruzione.

## Algoritmo {#algorithm}

Lingfern adatta la [traversata di Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) di Avinash Bhojanapalli. Il [nota MIT originale](../../../public/licenses/english-morphology/Crosstem-MIT.txt) accompagna l'implementazione. Lingfern mantiene la ricerca in ampiezza sui collegamenti genitori e utilizza la dimensione familiare inglese come segnale di classificazione. Traccia la storia delle categorie e degli attachment di ogni percorso, permette a percorsi concorrenti di raggiungere la stessa base e ricostruisce costituenti intermedi, composti e inflessioni in TypeScript. Il browser funziona senza servizi in Python o Rust.

## Dati {#data}

L'indice morfologico inglese adattato in `content/morphology-en.json` è distribuito secondo [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [full licence](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile in modalità offline. I materiali originali mantengono i rispettivi termini.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia (2021), [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern utilizza [English v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/eng) di MorphyNet e i contributi dei wiktionari, [CC BY-SA 3.0](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license). Lingfern filtra le variazioni ortografiche, verifica i passaggi tra categorie, raggrupa le basi licenziate per affisso e conserva le eccezioni inflessive.
- Khuyagbaatar Batsuren · [task condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [dati di addestramento a livello di parola in inglese](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). L'attività integra il lavoro dei contribuenti di Wiktionary, UniMorph, MorphyNet e Universal Dependencies. Lingfern estrae i confini dei complessi e verifica i membri contro il lessico. Forme unite aggiuntive utilizzano componenti ricorrenti e prove lessicali. La struttura albero e il ranking dei candidati sono adattazioni di Lingfern.
- [Apri WordNet in inglese 2025](https://github.com/globalwordnet/english-wordnet/releases/tag/2025-edition) e WordNet di Princeton. Lingfern estrae le classi di parola, le inflessioni e le relazioni lessicali per validare e completare l'indice. Vedere i [crediti del dizionario](../../../public/dictionary/oewn-2025/README.md), [CC BY 4.0](../../../public/dictionary/oewn-2025/LICENSE.md) e la [licenza di WordNet di Princeton](../../../public/dictionary/oewn-2025/WNDB_License.txt).

## Riprodurre la compilazione {#reproduction}

Posizionare i seguenti quattro file pubblici in un directory locale esterno all'albero delle sorgente. Il compilatore verifica i loro digest SHA-256 prima dell'uso.

- [eng.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.derivational.v1.tsv)
- [eng.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/eng/eng.inflectional.v1.tsv)
- [eng.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.train.tsv)
- [english-wordnet-2025-json.zip](https://en-word.net/static/english-wordnet-2025-json.zip)

Dal root del progetto, esegui `node scripts/morphology-lexicon.mjs /path/to/files --check` per confrontare l'indice compilato byte per byte. Ometti `--check` per rigenerarlo. La costruzione normale e l'app utilizzano l'indice commesso. Entrambi funzionano senza questi download.

## Valutazione {#evaluation}

Esegui `node_modules/.bin/vitest run tests/morphology.test.ts tests/structure-tree.test.ts` per verificare la struttura dei componenti, i legami, la grafia, la categoria e il funzionamento del editor. Esegui `node scripts/morphology-benchmark.mjs --index` per verificare la ricostruzione ortografica e i legami dei legami attraverso le derivate, i composti e le forme irregolari inclusi. Questo include i risultati a singolo nodo e non valuta l'accuratezza linguistica.

Per un'analisi di segmentazione separata, salvare i [etichette del testo English di SIGMORPHON](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/eng.word.test.gold.tsv) esternamente all'albero di origine e eseguire `node scripts/morphology-benchmark.mjs /path/to/eng.word.test.gold.tsv`. Il compilatore non legge questo file. Il controllo diagnostico verifica esattamente le sequenze di etichette foglia per parole in caratteri ASCII minuscoli. Rapporta separatamente i corrispondenti con primo candidato e quelli con qualsiasi candidato. Le fonti si sovrappongono a MorphyNet. I etichette non valutano l'ordine di attaccamento, le classi morfologiche o le interpretazioni alternative. In particolare, una forma irregolare può avere un singolo segmento superficiale e un lemma sottostante diverso.
