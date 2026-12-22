---
title: "Malaiische und indonesische Morphologie"
description: "Vergleiche die gemeinsame Datengrundlage für Malaiisch und Indonesisch und die Grenzen der Analyse je Sprache."
---

Die Lingfern-Beiträge haben das gemeinsame Wörterbuch in `content/morphology-malindo.json` aus den Quellen unten angepasst. Die angepassten Daten sind unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) verfügbar, wobei die [vollständigen Bedingungen](../../../public/licenses/lingfern/CC-BY-4.0.txt) sowie die Copyright- und Genehmigungsnachricht von Wordnet Bahasa beigefügt sind. Diese Credits behalten, erkennen Sie Änderungen und setzen Sie die entsprechenden Hinweise bei der Weiterverteilung ein.

## Quellen und Änderungen {#sources-and-changes}

- [MALINDO Morph · 2024](https://github.com/matbahasa/MALINDO_Morph/tree/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3), Hiroki Nomoto, Hannah Choi, David Moeljadi & Francis Bond. [Projektdokumentation und Lizenzhinweis · CC BY 4.0](https://github.com/matbahasa/MALINDO_Morph/blob/e3ab07c435343d39d6ab3cb87cd9ba57c27f49d3/readme.md). Nomoto et al. (2018), *MALINDO Morph*. Nomoto (2020), [Towards genuine stemming and lemmatization in Malay/Indonesian](https://www.anlp.jp/proceedings/annual_meeting/2020/pdf_dir/F4-3.pdf).
- [Wordnet Bahasa](https://github.com/omwn/omw-data/tree/406bf83b3c507a3d1f26e88252d5d66893fd36bf/wns/msa) aus Open Multilingual Wordnet. Copyright 2011–2015 Francis Bond und Mitwirkende. Die [originale MIT-Nachricht](../../../public/licenses/malindo-morphology/Wordnet-Bahasa-MIT.txt) listet alle Copyright-Halter auf. Die Felder für Lemmata in Indonesisch und Standard-Malaiisch liefern separate Hinweise auf die Sprachzugehörigkeit und die Wortklassen. Definitionen werden ausgeschlossen.
- Lingfern wählt die markierten MALINDO-Zeilen (`cc` und `ec`) aus Kamus, Leipzig, Frogstory-David und Melayu-Standard-Lisan. Es filtert Orthographie und nicht unterstützte Analysen, vergleicht Formen und Familien mit den beiden Lexika, wendet Schreib- und Kategorieregeln an, überprüft jeder Pfad durch Wiederherstellung seiner Oberfläche, fügt identische Pfade zusammen und komprimiert das Ergebnis. Quell-IDs identifizieren die Beweise für einen Pfad. Eine ID kann auf die aktive Form oder den unterliegenden Host einer erzeugten Form verweisen.
- Ein transitiver Stamm kann eine unveränderte Form sowie eine Passivform erlauben. Einige produktiven Endungen werden bei der Übersetzung zwischen den beiden Sprachen mit geringerer Sicherheit erhalten. Regelmäßige Wiederholungen bekannter Nomen und beigefügter Pronomen oder Partikeln werden im Abfrageschluss an einem erlaubten Host überprüft. Lingfern liefert die resultierenden Bäume, die Reihenfolge, Schreibungsänderungen, Sprachpräferenzen und Interpretationen. Überschneidende Schreibweisen, lexikalisierte Formen, kollektive Sprache, unvollständige Wörterbücher und unsichere Bindungen können eine manuelle Entscheidung erfordern.

## Erneuter Offline-Build {#offline-rebuild}

Nutzen Sie die Node-Version des Projekts. Speichern Sie die genauen Bytes von `malindo_dic_2024.tsv`, `wn-data-ind.tab` und `wn-data-zsm.tab` aus den festgelegten URLs in `scripts/morphology-malindo-sources.json` unter diesen Dateinamen. Führen Sie `node scripts/morphology-malindo.mjs /path/to/files --check` im Repository-Root aus, um die Hash-Werte zu überprüfen und die im Quellcode gespeicherten Bytes zu reproduzieren. `--check` auslassen, um das Paket neu zu generieren. Kein Netzwerk wird während der Kompile oder Analyse verwendet.

Annotierte Daten für den optionalen externen Vergleich · [UniMorph Indonesian](https://github.com/unimorph/ind) · Clara Vania, Totok Suhardijanto & Zahroh Nuriah. Diese Daten fließen weder in den Build noch in das ausgelieferte Wörterbuch ein.
