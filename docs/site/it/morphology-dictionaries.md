---
title: "Fonti e copertura dei dizionari morfologici"
description: "Verifica i dati lessicali di 13 lingue, tra cui giapponese e arabo standard moderno, i criteri di selezione, i limiti e la ricostruzione degli indici."
---

Lingfern distribuisce i dati compilati delle tredici lingue con licenza [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Il [testo della licenza](../../../public/ipa/CC-BY-SA-4.0.txt) è disponibile offline. Ogni componente citato di seguito conserva le condizioni originali. I pacchetti di dati sono separati dal codice e dai materiali di valutazione.

## Wikizionario inglese {#english-wiktionary}

© [contributori di Wiktionary in inglese](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), utilizzati in base a CC BY-SA 4.0. Per l'attribuzione per voce usare il termine principale su [Wiktionary in inglese](https://en.wiktionary.org/wiki/Special:Search), la sezione relativa al linguaggio e il suo **pannello Storia**. L'indirizzo è `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` con il termine principale URL-encoded e i spazi sostituiti da underscore. Per le forme inflesse e le varianti ortografiche consulta il lemma collegato e l'entrata relativa alla grafia completa. [Esempio di entrata](https://en.wiktionary.org/wiki/学校#Japanese) e [storia delle modifiche](https://en.wiktionary.org/w/index.php?title=学校&action=history).

I file linguistici sono stati post-elaborati [kaikki.org](https://kaikki.org/dictionary/) estrazioni dal dump del Wiktionary inglese 2026-10-01, estratti il 2026-10-30 utilizzando [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) e [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Crediti a Tatu Ylonen e ai contribuenti dell'utile strumento di estrazione. Gli URL dei siti originali riportati qui sotto potrebbero riferirsi a una versione più recente.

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

Lingfern filtra le voci per lingua, scripto e classi lessicali utilizzabili, normalizza la grafia, seleziona le inflessioni e informazioni strutturate relative a composti, affixi e riduplicazioni, fuse registrazioni duplicate e compressa i dati. Il pacchetto cinese include anche i conteggi delle posizioni dei caratteri e le corrispondenze delle varianti. Il pacchetto urdù integra spellings urdù espliciti tratti da parole chiave in hindi. Il pacchetto arabo utilizza letture supplementari di parole funzionali. Gli indici omettono le definizioni e gli esempi. Le strutture e i ranking proposti sono generati da Lingfern.

## Giapponese {#japanese}

Questo applicativo utilizza [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), copyright James William Breen e il gruppo di ricerca e sviluppo del dizionario elettronico, sotto [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Vedi il [testo della licenza EDRDG](https://www.edrdg.org/edrdg/licence.html), la [copia locale formattata in HTML](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) e la [documentazione locale nel formato wiki](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

L'edizione in inglese è stata convertita in JSON dal [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) nella versione [3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). Lingfern seleziona le forme scritte, le pronunce, le classi di parole, le forme comuni e le classi dei verbi e degli aggettivi, poi le combina con i dati del Wiktionary giapponese. Non distribuisce le definizioni di JMdict.

## Arabo standard moderno {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 di [New York University Abu Dhabi](https://nyuad.nyu.edu) è licenziato secondo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Testo della licenza locale](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern seleziona e compressa stem, spellificazioni del lemma, radici, pattern validati, caratteristiche grammaticali, registri di clitici, tabelle di compatibilità e pesi lessicali dal database [ufficiale](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Omette le classi dei nomi propri, le voci di backoff e i glossi. L'applicazione fornisce il proprio codice di matching, realizzazione e ranking. Il pacchetto combinato include le letture aggiuntive di Wiktionary citate sopra.

## Riprodurre la compilazione {#reproduction}

I nomi originali dei file, gli indirizzi di origine e i digest SHA-256 sono presenti in `scripts/morphology-dictionaries-sources.json` nella distribuzione di origine di Lingfern. Conserva i file originali al di fuori dell'applicazione. Svuota il file JMdict inglese bloccato come `jmdict-eng.json`. Dal root del repository, Node 24 può riprodurre e verificare i dati compressi in modalità offline.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

L'aggiornamento normale dell'applicazione e i controlli locali degli analizzatori non inviano richieste ai servizi di origine.
