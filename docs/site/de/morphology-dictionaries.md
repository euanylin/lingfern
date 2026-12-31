---
title: "Quellen und Umfang der Morphologiewörterbücher"
description: "Prüfe die Wortschatzdaten für 13 Sprachen, darunter Japanisch und modernes Hocharabisch, die Filterkriterien, Analysegrenzen und Schritte zum Neuaufbau."
---

Lingfern stellt die kompilierten Daten der dreizehn Sprachen unter [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) bereit. Der [Lizenztext](../../../public/ipa/CC-BY-SA-4.0.txt) ist offline verfügbar. Für die unten genannten Komponenten gelten die jeweiligen Originalbedingungen. Datenpakete, Anwendungscode und Evaluationsmaterialien sind getrennt.

## Englischsprachiges Wiktionary {#english-wiktionary}

© [Mitwirkende des englischen Wiktionary](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), verwendet unter CC BY-SA 4.0. Gib für jeden Eintrag das Stichwort im [englischen Wiktionary](https://en.wiktionary.org/wiki/Special:Search), den Sprachabschnitt und die Registerkarte **View history** an. Die Adresse lautet `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE`. Ersetze Leerzeichen im Stichwort durch Unterstriche und kodiere das Stichwort für die URL. Bei Flexionsformen und Schreibvarianten prüfe auch das verlinkte Lemma und den Eintrag zur vollständigen Schreibweise. [Beispieleintrag](https://en.wiktionary.org/wiki/学校#Japanese) und [Versionsgeschichte](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Die Sprachdateien stammen aus den nachbearbeiteten Daten von [kaikki.org](https://kaikki.org/dictionary/). Grundlage ist der Auszug des englischen Wiktionary vom 2026-10-01. Die Daten wurden am 2026-10-30 mit [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) und [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109) extrahiert. Dank an Tatu Ylonen und die Mitwirkenden der Extraktionswerkzeuge. Die folgenden Links können inzwischen auf neuere Daten verweisen.

- [Tagalog](https://kaikki.org/dictionary/Tagalog/kaikki.org-dictionary-Tagalog.jsonl.gz) · `tl`
- [Suaheli](https://kaikki.org/dictionary/Swahili/kaikki.org-dictionary-Swahili.jsonl.gz) · `sw`
- [Vietnamesisch](https://kaikki.org/dictionary/Vietnamese/kaikki.org-dictionary-Vietnamese.jsonl.gz) · `vi`
- [Thailändisch](https://kaikki.org/dictionary/Thai/kaikki.org-dictionary-Thai.jsonl.gz) · `th`
- [Persisch](https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz) · `fa`
- [Hindi](https://kaikki.org/dictionary/Hindi/kaikki.org-dictionary-Hindi.jsonl.gz) · `hi`
- [Urdu](https://kaikki.org/dictionary/Urdu/kaikki.org-dictionary-Urdu.jsonl.gz) · `ur`
- [Tamil](https://kaikki.org/dictionary/Tamil/kaikki.org-dictionary-Tamil.jsonl.gz) · `ta`
- [Hebräisch](https://kaikki.org/dictionary/Hebrew/kaikki.org-dictionary-Hebrew.jsonl.gz) · `he`
- [Koreanisch](https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl.gz) · `ko`
- [Japanisch](https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl.gz) · `ja`
- [Chinesisch](https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz) · `zh`
- [Arabisch](https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl.gz) · `ar`

Lingfern filtert nach Sprache, Schrift und verwendbaren Wortarten, normalisiert Schreibweisen und übernimmt Flexionsformen sowie strukturierte Angaben zu Komposition, Affixen und Reduplikation. Doppelte Einträge werden zusammengeführt und die Daten komprimiert. Das chinesische Paket enthält auch Positionshäufigkeiten und Zeichenvarianten, das Urdu-Paket explizite Urdu-Schreibweisen aus Hindi-Einträgen und das arabische Paket weitere Lesarten von Funktionswörtern. Die Indizes enthalten keine Definitionen oder Beispiele. Lingfern erzeugt die Strukturen und ihre Rangfolge.

## Japanisch {#japanese}

Diese Anwendung verwendet [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), © James William Breen und Electronic Dictionary Research and Development Group, unter [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Weitere Informationen findest du in der [EDRDG Lizenzbestimmung](https://www.edrdg.org/edrdg/licence.html), der [lokalen Kopie im HTML-Quellformat](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) sowie der [lokalen Projekt-Dokumentation im Wiki-Format](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Lingfern bezieht die [englischen JMdict-Daten im JSON-Format](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip) von [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified). Schreibweisen, Lesungen, Wortarten, häufige Formen sowie Verb- und Adjektivklassen werden mit japanischen Daten aus Wiktionary zusammengeführt. Erläuterungen aus JMdict entfallen.

## Modernes Hocharabisch {#modern-standard-arabic}

[Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) © 2024 von [New York University Abu Dhabi](https://nyuad.nyu.edu) unter der Lizenz [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Lokale Kopie des Lizenztexts](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Aus der [offiziellen Datenbank](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db) übernimmt und komprimiert Lingfern Stämme, Lemmaschreibungen, Wurzeln, geprüfte Muster, grammatische Merkmale, Klitika, Kompatibilitätstabellen und lexikalische Gewichte. Eigennamenklassen, Ausweicheinträge und Glossen entfallen. Abgleich, Formbildung und Rangfolge erfolgen in der Anwendung. Das Paket enthält auch die oben genannten zusätzlichen Lesarten aus Wiktionary.

## Build reproduzieren {#reproduction}

`scripts/morphology-dictionaries-sources.json` enthält die ursprünglichen Dateinamen, Quelladressen und SHA-256-Prüfsummen. Bewahre die Originale außerhalb der Anwendung auf. Entpacke die angegebene englische JMdict-Datei als `jmdict-eng.json`. Mit dem folgenden Befehl kannst du die Pakete im Stammverzeichnis des Repositorys in der Node.js-Umgebung des Projekts offline neu erstellen und prüfen.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

Weder der reguläre Build der Anwendung noch die lokalen Analysatoren senden Anfragen an die Dienste der Datenquellen.
