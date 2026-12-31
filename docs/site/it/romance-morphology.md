---
title: "Morfologia dell’italiano, dello spagnolo e del portoghese"
description: "Confronta i dati di derivazione e flessione delle tre lingue e il trattamento di variazioni ortografiche, forme irregolari e pronomi clitici."
---

Lingfern distribuisce i dizionari adattati in `content/morphology-{it,es,pt}.json` e i conteggi dei caratteri in `content/morphology-profiles.json` con licenza [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Il [testo completo della licenza](../../../public/ipa/CC-BY-SA-3.0.txt) è disponibile offline. Cita i progetti di origine, i loro collaboratori e quelli di Wiktionary, Wikipedia e Lingfern, indica le modifiche e mantieni le condizioni di condivisione allo stesso modo applicabili agli adattamenti di questi dati.

## Fonti e modifiche {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). I file di derivazione e flessione per [italiano](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [spagnolo](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) e [portoghese](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) forniscono coppie di basi e derivati, categorie, affissi e forme flesse ricavate da Wiktionary. [Licenza della fonte](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- Collaboratori di [UniMorph](https://unimorph.github.io/). Lingfern integra le forme verbali mancanti a partire dai paradigmi di [italiano](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [spagnolo](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) e [portoghese](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Ogni versione collegata riporta i crediti e le condizioni della licenza CC BY-SA 3.0.
- Khuyagbaatar Batsuren e il [gruppo di lavoro del compito condiviso SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). I dati di addestramento per l’[italiano](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) e lo [spagnolo](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) documentano parole intere e confini tra morfemi, inclusi possibili composti italiani. [Licenza e attribuzione delle fonti originali](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Per il portoghese non si usano dati SIGMORPHON.
- L’algoritmo comune di ricerca in ampiezza dei nodi genitori è adattato da [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) di Avinash Bhojanapalli. L’implementazione include la [nota di licenza MIT](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern normalizza Unicode, associa i fasci di tratti e scarta categorie incompatibili e coppie opache. Integra alcune alternanze grafiche e forme irregolari e raggruppa per lemma le riscritture reversibili. Le frequenze quantizzate dei trigrammi di caratteri dei dizionari stabiliscono l’ordine di consultazione locale. La graduatoria è indicativa. Le letture dedotte o concorrenti possono richiedere correzioni.

Le seguenti fonti grammaticali sono alla base di singole regole. Non sono incluse tabelle o registrazioni aggiuntive.

- L’accordo dei participi italiani segue la [descrizione di Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Per le forme degli ausiliari e i pronomi combinati si consultano [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) e [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- L’accentazione delle forme spagnole con pronomi enclitici segue la [guida ortografica della RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Le forme irregolari portoghesi sono confrontate con [la voce morrer di Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) e le voci [repor](https://dicionario.priberam.org/conjugar/reposto) ed [eleger](https://www.dicionario.priberam.org/conjugar/eleger) di Priberam.
- La grafia e gli enclitici portoghesi seguono le spiegazioni di Ciberdúvidas sulla [desinenza del passato -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), sul [legame dei pronomi con il verbo](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) e sulle [forme -lo e -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Riprodurre la compilazione {#reproduction}

Usa gli URL e i valori SHA-256 indicati in `scripts/morphology-romance-sources.json`. Salva i 12 file necessari in un’unica cartella locale con i nomi indicati nel manifesto. Includi entrambe le parti dei dati sulla flessione dello spagnolo, il file portoghese `pt.inflectional.v1.tsv` e i file UniMorph senza estensione `ita`, `spa` e `por`. I 4 file di sviluppo e test sono facoltativi e non vengono compilati.

Esegui i comandi seguenti dalla radice del repository nell’ambiente Node.js del progetto. Per rigenerare gli indici, togli `--check` dal comando di compilazione. La verifica usa in locale dati pubblici e casi sintetici di regressione.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Per le lettere minuscole supportate, i controlli facoltativi SIGMORPHON verificano la corrispondenza esatta della sequenza dei nodi foglia. Alcuni dati di origine compaiono anche in altri dizionari. Questi confronti non verificano l’ordine dei nodi genitori, la categoria o i tratti grammaticali.
