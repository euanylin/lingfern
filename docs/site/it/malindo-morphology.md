---
title: "Dizionari morfologici del malese e dell’indonesiano"
description: "Scopri come si integrano MALINDO Morph e Wordnet Bahasa e quali limiti presenta l’analisi di affissi, reduplicazioni e forme ambigue."
---

I collaboratori di Lingfern hanno adattato il dizionario condiviso in `content/morphology-malindo.json` a partire dalle fonti seguenti. I dati adattati sono distribuiti con licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), insieme al [testo integrale della licenza](../../../public/licenses/lingfern/CC-BY-4.0.txt) e all’avviso sul copyright e sulle autorizzazioni di Wordnet Bahasa. In caso di ridistribuzione, conserva questi crediti, indica le modifiche e includi gli avvisi pertinenti.

## Fonti e modifiche {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Documentazione e dichiarazione di licenza · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) di Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond e collaboratori. L’[avviso originale della licenza MIT](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) elenca tutti i titolari dei diritti d’autore. I campi dei lemmi in indonesiano e in malese standard forniscono indicazioni distinte sulla lingua di appartenenza e sulle categorie grammaticali delle parole. Le definizioni sono escluse.
- Lingfern seleziona le righe verificate di MALINDO (`cc` e `ec`) da Kamus, Leipzig, Frogstory-David e Melayu-Standard-Lisan. Filtra grafie e analisi non supportate, confronta forme e famiglie con i due lessici e applica regole ortografiche e di categoria. Verifica ogni percorso ricostruendo la forma superficiale, unisce i percorsi identici e comprime i dati. L’identificativo della fonte può riferirsi alla forma attiva o alla base di una forma generata.
- Un tema transitivo può ammettere una forma senza affissi e una passiva. Alcune terminazioni produttive delle due lingue sono mantenute con minore certezza. La ricerca verifica la reduplicazione regolare di nomi noti e l’unione di pronomi o particelle con una base ammessa. Lingfern determina alberi, ordine, cambiamenti grafici, preferenze linguistiche e interpretazioni. Omografia, lessicalizzazione, usi colloquiali, lacune lessicali e legami ambigui possono richiedere una scelta manuale.

## Ricompilazione offline {#offline-rebuild}

Usa la versione di Node.js prevista dal progetto. Scarica `malindo_dic_2024.tsv`, `wn-data-ind.tab` e `wn-data-zsm.tab` dagli indirizzi indicati in `scripts/morphology-malindo-sources.json`. Salvali nella stessa cartella senza modificarne il nome o il contenuto. Dalla radice del repository, esegui `node scripts/morphology-malindo.mjs /path/to/files --check` specificando il percorso della cartella per verificare gli hash e confrontare il risultato byte per byte con la versione del repository. Ometti `--check` per rigenerare il pacchetto. La compilazione e l’analisi avvengono offline.

Dati annotati per la valutazione esterna facoltativa · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. I dati sono esclusi dalla compilazione e dal dizionario distribuito.
