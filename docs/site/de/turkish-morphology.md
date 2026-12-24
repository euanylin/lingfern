---
title: "Türkische Wortstämme und Suffixe"
description: "Erfahre, welche Stammklassen, Wurzeln und Lautwechsel TRmorph und Turkish Morphology Lexicon liefern und wie sich der lokale Index neu erstellen lässt."
---

Lingfern erstellt den lokalen türkischen Index aus zwei lexikalischen Ressourcen.

- [TRmorph bei fbceb11](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) von Çağrı Çöltekin bietet Stammklassen, außergewöhnliche Lautwechsel, Verbklassen, Zeitangaben, Pronomen und Namen. [Original MIT-Hinweis](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- [Morphologisches Lexikon für Türkisch bei 680cbe5](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) von turkish-nlp-suite enthält Nomen, Verben, Adjektive und Pronomen, Einträge für einstellige Adverbien, possessive Kompositionen und Eigennamen. [Originaler MIT-Hinweis](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Der Compiler wählt Einzelwörter aus den unterstützten Lexikalklassen, faltet Groß-/Kleinschreibung gemäß der türkischen Schreibweise, behält Akute bei und wandelt annotierte Stammalternativen in Flags um. Er fügt identische Lemma- und Kategoriepaare zusammen und speichert die Quelle jedes Eintrags. Der Name-Index weist einen Eigennamen-Stamm vor einem Apostroph aus. Er kann außerdem einen vollständigen Nomen, der separat aufgeführt ist, bestätigen. Lingfern erzeugt und rankt suffix-Listen lokal. Ein Wörterbuch-Eintrag unterstützt eine lexikalische Analyse und zertifiziert nicht jedes erzeugte Zwischenergebnis oder die Interpretation.

## Offline neu erstellen {#rebuilding-offline}

Die Dateien in `scripts/morphology-tr-sources.json` mit ihren genauen Dateinamen abrufen. Die Originaldateien außerhalb der Anwendung belassen. Aus dem Repository-Root mit Node 24, führen Sie `node scripts/morphology-tr.mjs /path/to/files` aus, um zu erneuern oder hinzuzufügen `--check`, um die Quellhashes zu überprüfen, sowohl die Hinweise als auch das gelieferte Paket. Normale Builds verwenden das im Quellcode enthaltene Paket. Bewertungskorpora und externe Analyzer sind von der Anwendung getrennt.
