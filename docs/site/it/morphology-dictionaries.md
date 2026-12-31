---
title: "Fonti e copertura dei dizionari morfologici"
description: "Verifica i dati lessicali di 13 lingue, tra cui giapponese e arabo standard moderno, i criteri di selezione, i limiti e la ricostruzione degli indici."
---

Lingfern distribuisce i dati compilati delle tredici lingue con licenza [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Il [testo della licenza](../../../public/ipa/CC-BY-SA-4.0.txt) è disponibile offline. Ogni componente citato di seguito conserva le condizioni originali. I pacchetti di dati sono separati dal codice e dai materiali di valutazione.

## Wikizionario inglese {#english-wiktionary}

© [collaboratori di Wiktionary in inglese](https://en.wiktionary.org/wiki/Wiktionary:Copyrights). Dati utilizzati con licenza CC BY-SA 4.0. Per l’attribuzione di ogni voce, consulta il lemma su [Wiktionary in inglese](https://en.wiktionary.org/wiki/Special:Search), la sezione della lingua pertinente e la scheda **View history**. L’indirizzo è `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`. Sostituisci gli spazi con trattini bassi e codifica il lemma per l’URL. Per le forme flesse e le varianti ortografiche consulta anche il lemma collegato e la voce corrispondente alla grafia completa. [Voce di esempio](https://en.wiktionary.org/wiki/学校#Japanese) e [cronologia delle modifiche](https://en.wiktionary.org/w/index.php?title=学校&action=history).

I file di ciascuna lingua derivano dalle estrazioni post-elaborate di [kaikki.org](https://kaikki.org/dictionary/). I dati del dump di Wiktionary in inglese del 2026-10-01 sono stati estratti il 2026-10-30 con [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) e [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Crediti a Tatu Ylonen e ai collaboratori degli strumenti di estrazione. Gli URL di origine seguenti possono rimandare a una versione più recente.

- [tagalog](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [swahili](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [vietnamita](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [thailandese](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [persiano](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Hindi](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [urdu](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [tamil](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [ebraico](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Coreano](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Giapponese](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [cinese](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Arabo](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern filtra le voci per lingua, scrittura e categoria, normalizza la grafia e seleziona le forme flesse e le informazioni strutturate su composizione, affissi e reduplicazione. Unisce i duplicati e comprime i dati. Il pacchetto cinese include anche frequenze per posizione e varianti dei caratteri. Quello urdu riprende le grafie urdu esplicite delle voci hindi. Quello arabo integra letture di parole funzionali. Gli indici omettono definizioni ed esempi. Lingfern genera e ordina le strutture.

## Giapponese {#japanese}

Questo applicativo utilizza [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), copyright James William Breen e l’Electronic Dictionary Research and Development Group, sotto [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Vedi il [testo della licenza EDRDG](https://www.edrdg.org/edrdg/licence.html), la [copia locale formattata in HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) e la [documentazione locale nel formato wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Lingfern usa i [dati JSON in inglese di JMdict](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) forniti da [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Integra grafie, letture, categorie, forme frequenti e classi di verbi e aggettivi con i dati giapponesi di Wikizionario. Le glosse di JMdict sono escluse.

## Arabo standard moderno {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 di [New York University Abu Dhabi](https://nyuad.nyu.edu) è licenziato secondo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Testo della licenza locale](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern seleziona e comprime temi, grafie dei lemmi, radici, schemi verificati, tratti grammaticali, clitici, tabelle di compatibilità e pesi lessicali dalla [banca dati ufficiale](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Esclude le classi dei nomi propri, le voci di ripiego e le glosse. L’applicazione gestisce il confronto, la realizzazione delle forme e l’ordinamento. Il pacchetto comprende anche le letture aggiuntive di Wikizionario citate sopra.

## Riprodurre la compilazione {#reproduction}

`scripts/morphology-dictionaries-sources.json` elenca i nomi originali dei file, gli indirizzi delle fonti e gli hash SHA-256. Conserva gli originali fuori dall’applicazione. Estrai il file inglese di JMdict indicato con il nome `jmdict-eng.json`. Dalla radice del repository, esegui il comando seguente nell’ambiente Node.js del progetto per ricostruire e verificare i pacchetti offline.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

La compilazione ordinaria dell’applicazione e gli analizzatori locali non inviano richieste ai servizi di origine.
