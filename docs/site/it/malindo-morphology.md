---
title: "Morfologia del malese e dell’indonesiano"
description: "Esamina i dati condivisi dal malese e dall’indonesiano e i limiti specifici di ciascuna lingua."
---

I contribuenti di Lingfern hanno adattato il dizionario condiviso in `content/morphology-malindo.json` dalle fonti seguenti. I dati adattati sono forniti in [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) con i [termini integrali](../../../public/licenses/lingfern/CC-BY-4.0.txt) e la notifica dei diritti d'autore e del permesso di Wordnet Bahasa. Preservare questi crediti, identificare le modifiche e includere le avvisi pertinenti quando viene ridistribuito.

## Fonti e modifiche {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentazione e dichiarazione di licenza · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) da Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond e i contribuenti. Il [messaggio originale MIT](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) elenca tutti i titolari dei diritti d'autore. I campi lemma in Indonesia e Standard Malay forniscono prove separate per l'appartenenza linguistica e i generi grammaticali. Le definizioni sono escluse.
- Lingfern seleziona le righe verificate di MALINDO (`cc` e `ec`) da Kamus, Leipzig, Frogstory-David e Melayu-Standard-Lisan. F filtra l'ortografia e analisi non supportate, confronta forme e famiglie con i due lessici, applica regole di ortografia e categoria, verifica ogni percorso ricostruendo la sua forma superficiale, fonde percorsi identici e compressa il risultato. Gli ID di origine identificano l'evidenza per un percorso. Un ID può riferirsi alla forma attiva o all'host sottostante di una forma generata.
- Un stem transitivo può autorizzare una forma priva di morfologia e una passiva. Alcuni ending produttivi vengono mantenuti con un livello di fiducia inferiore nei due linguaggi. Ripetizioni regolari di nomi noti e pronomi o particelle aggiunti vengono verificate contro un host autorizzato al momento della query. Lingfern fornisce gli alberi risultanti, l'ordine, le variazioni ortografiche, le preferenze linguistiche e le interpretazioni. Superposizioni ortografiche, forme lexicalizzate, linguaggio colloquiale, dizionari incompleti e attacchi incerti possono richiedere una scelta manuale.

## Ricompilazione offline {#offline-rebuild}

Usa la versione Node del progetto. Salva esattamente i byte di `malindo_dic_2024.tsv`, `wn-data-ind.tab` e `wn-data-zsm.tab` dai URL fissati in `scripts/morphology-malindo-sources.json` con quei nomi dei file. Esegui `node scripts/morphology-malindo.mjs /path/to/files --check` alla radice del repository per verificare i hash e riprodurre i byte salvati. Omitti `--check` per rigenerare il pacchetto. Non viene utilizzato nessun network durante la compilazione o l'analisi.

Dati annotati per la valutazione esterna facoltativa · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. I dati sono esclusi dalla compilazione e dal dizionario distribuito.
