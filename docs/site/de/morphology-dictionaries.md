---
title: "Quellen und Umfang der Morphologiewörterbücher"
description: "Prüfe die Wortschatzdaten für 13 Sprachen, darunter Japanisch und modernes Hocharabisch, die Filterkriterien, Analysegrenzen und Schritte zum Neuaufbau."
---

Lingfern stellt die kompilierten Daten der dreizehn Sprachen unter [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) bereit. Der [Lizenztext](../../../public/ipa/CC-BY-SA-4.0.txt) ist offline verfügbar. Für die unten genannten Komponenten gelten die jeweiligen Originalbedingungen. Datenpakete, Anwendungscode und Evaluationsmaterialien sind getrennt.

## Englischsprachiges Wiktionary {#english-wiktionary}

© [English Wiktionary-Beiträge](https://en.wiktionary.org/wiki/Wiktionary:Copyrights), unter CC BY-SA 4.0. Für die Attribution durch Eintrag verwenden Sie das Hauptwort auf [English Wiktionary](https://en.wiktionary.org/wiki/Special:Search), der Sprachabschnitt und die **Historie**-Option. Die Adresse ist `https://en.wiktionary.org/wiki/HEADWORD#LANGUAGE` mit URL-kodiertem Hauptwort und Leerzeichen durch Unterstriche ersetzt. Für inflierte und alternative Schreibweisen wenden Sie sich an das verknüpfte Lemma sowie an den Eintrag für die vollständige Schreibweise. [Beispiel-Eintrag](https://en.wiktionary.org/wiki/学校#Japanese) und [Edit-Geschichte](https://en.wiktionary.org/w/index.php?title=学校&action=history).

Die Sprachdateien wurden nach [kaikki.org](https://kaikki.org/dictionary/) extrahiert aus dem 2026-10-01 English Wiktionary-Dump, extrahiert am 2026-10-30 mit [Wiktextract](https://github.com/tatuylonen/wiktextract/tree/19f9a3006a405fb7bfb40193dca41c7117a009a5) und [wikitextprocessor](https://github.com/tatuylonen/wikitextprocessor/tree/6f96ddf5f3466707f1869fe6618390fd77dfd109). Danks an Tatu Ylonen und den Beitragern des Extraktionswerkzeugs. Die unten stehenden Quell-URLs können eine neuere Schnappschuss darstellen.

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

Lingfern filtert Einträge nach Sprache, Schrift und nutzbarer Lexikklasse, normalisiert die Rechtschreibung, wählt Inflectionen sowie strukturierte Komposita, Affix- und Reduplikationselemente aus, fügt doppelte Einträge zusammen und komprimiert die Daten. Der chinesische Paket enthält auch Zählungen der Zeichenpositionen sowie Variantenkorrespondenzen. Das urdu-ähnliche Paket integriert explizite urdu-ähnliche Schreibweisen aus hindi-ähnlichen Wörtern. Das arabisch-ähnliche Paket verwendet ergänzende Funktionswort-Lesungen. Die Indexe enthalten keine Definitionen und Beispiele. Vorgeschlagene Strukturen und Rangfolgen werden von Lingfern erzeugt.

## Japanisch {#japanese}

Diese Anwendung verwendet [JMdict](https://www.edrdg.org/dokuwiki/doku.php?id=wiki_index.php_jmdict-edict_dictionary_project), urheberrechtlich James William Breen und das Electronic Dictionary Research and Development Group, unter [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Weitere Informationen finden Sie in der [EDRDG Lizenzbestimmung](https://www.edrdg.org/edrdg/licence.html), der [lokalen Kopie im HTML-Quellformat](../../../public/licenses/multilingual-morphology/EDRDG-licence.txt) sowie der [lokalen Projekt-Dokumentation im Wiki-Format](../../../public/licenses/multilingual-morphology/JMdict-documentation.txt).

Die englische Version wurde durch [scriptin/jmdict-simplified](https://github.com/scriptin/jmdict-simplified) in JSON umgewandelt [Release 3.6.2+20261215195728](https://github.com/scriptin/jmdict-simplified/releases/download/3.6.2%2B20261215195728/jmdict-eng-3.6.2%2B20261215195728.json.zip). Lingfern wählt schreibende Formen, Lesarten, Wortklassen, häufige Formen sowie Verb- und Adjektivklassen aus und kombiniert diese mit den Daten des japanischen Wiktionary. Es verteilt keine JMdict-Glossen.

## Modernes Hocharabisch {#modern-standard-arabic}

[Camel Morph MSA v1.0](https://github.com/CAMeL-Lab/camel_morph) © 2024 von [New York University Abu Dhabi](https://nyuad.nyu.edu) unter der Lizenz [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Lokale Lizenztext](../../../public/licenses/lingfern/CC-BY-4.0.txt).

Christian Khairallah, Salam Khalifa, Reham Marzouk, Mayar Mohamadein Nassar and Nizar Habash (2024). [Camel Morph MSA. A Large-Scale Open-Source Morphological Analyzer for Modern Standard Arabic](https://aclanthology.org/2024.lrec-main.240/). LREC-COLING 2024.

Lingfern wählt und komprimiert Stämme, Lemma-Schreibweisen, Wurzeln, validierte Muster, grammatische Eigenschaften, Klitik-Einträge, Kompatibilitätslisten und lexikalische Gewichte aus der [offiziellen Datenbank](https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/aaa39653c2a53ebacf087f0b98e7f7cfb55cca81/official_releases/lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db). Es überspringt Klassen für Eigennamen, Backoff-Einträge und Glossen. Die Anwendung enthält ihre eigenen Matching-, Realisierungs- und Rangiercodes. Der kombinierte Datensatz umfasst die zusätzlichen Wiktionary-Lesarten, die oben genannt wurden.

## Build reproduzieren {#reproduction}

Die ursprünglichen Dateinamen, Quelladressen und SHA-256-Digests finden sich in `scripts/morphology-dictionaries-sources.json` im Lingfern-Quellverteilung. Halten Sie die Originaldateien außerhalb der Anwendung. Entpacken Sie die angespitzte JMdict-Englisch-Datei als `jmdict-eng.json`. Aus dem Repository-Root kann Node 24 die gepackten Daten offline erneuern und überprüfen.

```sh
node scripts/morphology-dictionaries.mjs /path/to/sources --check
```

Die normale Anwendungsbau und die lokalen Analysatoren stellen keine Anfragen an die Quelldienste.
