---
title: "Morfologia dell’italiano, dello spagnolo e del portoghese"
description: "Confronta i dati di derivazione e flessione delle tre lingue e il trattamento di variazioni ortografiche, forme irregolari e pronomi clitici."
---

Lingfern distribuisce i dizionari adattati `content/morphology-{it,es,pt}.json` e i conteggi dei caratteri in `content/morphology-profiles.json` secondo [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [full licence](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile in modalità offline. Attribuisci i progetti di origine, i loro contributi, i contributi di Wiktionary e Wikipedia e quelli di Lingfern, identifica le modifiche e mantiene i termini di condivisione obbligatori per i dati adattati.

## Fonti e modifiche {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). I file di derivazione e inflessione della versione 1 per [Italiano](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Spagnolo](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) e [Portoghese](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) forniscono coppie di parenti, categorie, affixi e forme inflesse derivate da Wiktionary. [Licenza della fonte](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) contribuenti. Lingfern riempie le celle mancanti dei verbi nei paradigmi per [Italiano](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Spagnolo](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) e [Portoghese](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Ogni versione collegata elenca la sua attribuzione e i termini CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [team del task condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). I split di training delle parole [Italiano](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) e [Spagnolo](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) forniscono evidenza su parole intere e sulle loro frontiere, inclusi candidati di composti in italiano. [Licenza della fonte e attribuzione del codice originale](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Il portoghese non utilizza nessun split SIGMORPHON.
- La ricerca gerarchica a larghezza condivisa adatta [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) di Avinash Bhojanapalli. Il [nota MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt) accompagna l'implementazione.

Lingfern normalizza l'Unicode, mappa i bundle di caratteristiche, filtra categorie in conflitto e coppie opache, aggiunge alternanze ortografiche e forme irregolari selezionate, e compila riscritture reversibili raggruppate per lemma. Ne deriva il conteggio dei trigrammi caratteristici quantizzati da questi dizionari per ordinare le ricerche locali. Letture inferite o competitive potrebbero necessitare di correzione. L'ordine delle letture è un'ipotesi.

I seguenti riferimenti alla grammatica riguardano regole individuali. Non sono inclusi ulteriori tavoli o registrazioni.

- I participi italiani seguono la [descrizione di Treccani sull'accordo](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Le forme ausiliarie e i pronomi composti seguono [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) e [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- Lo stress degli enclitici in spagnolo segue il [guida di ortografia della RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Le forme irregolari in portoghese sono state verificate contro [Infopédia per morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) e Priberam per [repor](https://dicionario.priberam.org/conjugar/reposto) e [eleger](https://www.dicionario.priberam.org/conjugar/eleger).
- La grafia del portoghese e gli enclitici sono basati sulle discussioni di Ciberdúvidas relative all'aggettivo [il suffisso -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [l'attaccamento dei pronomi](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) e alle forme [–lo e –no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Riprodurre la compilazione {#reproduction}

Usa i URL fissati e i valori SHA-256 in `scripts/morphology-romance-sources.json`. Posiziona i dodici input di costruzione nei loro nomi di manifesto in una singola directory locale. Includi entrambe le parti di inflessione in spagnolo, il file in portoghese chiamato `pt.inflectional.v1.tsv` e i file UniMorph senza estensione `ita`, `spa` e `por`. I quattro file di sviluppo e test sono opzionali e esclusi dalla compilazione.

Dal repository root con Node 24, esegui i seguenti comandi. Ometti `--check` dal comando del compilatore per rigenerare gli indici. La verifica legge i dati pubblici e i casi di regressione sintetici localmente.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

I controlli opzionali SIGMORPHON valutano le sequenze esatte dei fogli per l'alfabeto minuscolo supportato. I dati di origine presentano sovrapposizioni con altri dizionari. Queste comparazioni non possono validare l'ordine dei genitori, la categoria o le caratteristiche grammaticali.
