---
title: "Morphologiewörterbücher für Malaiisch und Indonesisch"
description: "Prüfe die Zusammenführung von MALINDO Morph und Wordnet Bahasa und die Grenzen bei Affixen, Reduplikation und mehrdeutigen Wortformen."
---

Die Mitwirkenden von Lingfern haben das gemeinsame Wörterbuch in `content/morphology-malindo.json` aus den unten genannten Quellen abgeleitet. Die bearbeiteten Daten stehen unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Der [vollständige Lizenztext](../../../public/licenses/lingfern/CC-BY-4.0.txt) sowie der Urheberrechts- und Erlaubnisvermerk von Wordnet Bahasa liegen bei. Behalte bei der Weitergabe die Urheberangaben bei, kennzeichne Änderungen und füge die einschlägigen Hinweise bei.

## Quellen und Änderungen {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Projektdokumentation und Lizenzhinweis · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) aus Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond und Mitwirkende. Der [ursprüngliche MIT-Lizenzhinweis](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) nennt alle Rechteinhaber. Die Felder für Lemmata in Indonesisch und Standard-Malaiisch liefern separate Hinweise auf die Sprachzugehörigkeit und die Wortklassen. Definitionen werden ausgeschlossen.
- Lingfern wählt geprüfte MALINDO-Zeilen (`cc` und `ec`) aus Kamus, Leipzig, Frogstory-David und Melayu-Standard-Lisan aus. Es filtert nach Schreibweise und unterstützter Analyse, gleicht Formen und Wortfamilien mit beiden Lexika ab und wendet Rechtschreib- und Wortartregeln an. Jeder Pfad wird durch Rekonstruktion der sichtbaren Form geprüft. Gleiche Pfade werden zusammengeführt und komprimiert. Die Quellenkennung kann auf die Aktivform oder die Basis einer erzeugten Form verweisen.
- Ein transitiver Stamm kann eine bloße Form und ein Passiv zulassen. Einige produktive Endungen beider Sprachen bleiben mit geringerer Sicherheit erhalten. Bei der Suche werden regelmäßige Reduplikationen bekannter Nomen und angehängte Pronomen oder Partikeln anhand einer zulässigen Basis geprüft. Lingfern liefert Bäume, Reihenfolge, Schreibänderungen, Sprachpräferenzen und Deutungen. Gleiche Schreibweisen, lexikalisierte Formen, Umgangssprache, Lücken und unklare Zuordnungen können eine manuelle Wahl erfordern.

## Erneuter Offline-Build {#offline-rebuild}

Verwende die für das Projekt festgelegte Node.js-Version. Lade `malindo_dic_2024.tsv`, `wn-data-ind.tab` und `wn-data-zsm.tab` von den in `scripts/morphology-malindo-sources.json` angegebenen URLs herunter. Speichere alle drei Dateien unverändert unter ihren ursprünglichen Namen im selben Ordner. Führe im Stammverzeichnis des Repositorys `node scripts/morphology-malindo.mjs /path/to/files --check` mit diesem Ordnerpfad aus. So werden die Prüfsummen kontrolliert und die neu erzeugten Daten byteweise mit der gespeicherten Fassung verglichen. Lass `--check` weg, um das Paket neu zu erstellen. Kompilierung und Analyse erfolgen offline.

Annotierte Daten für den optionalen externen Vergleich · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Diese Daten fließen weder in den Build noch in das ausgelieferte Wörterbuch ein.
