---
title: "Türkische Wortstämme und Suffixe"
description: "Erfahre, welche Stammklassen, Wurzeln und Lautwechsel TRmorph und Turkish Morphology Lexicon liefern und wie sich der lokale Index neu erstellen lässt."
---

Lingfern erstellt den lokalen türkischen Index aus zwei lexikalischen Quellen.

- [TRmorph](https://github.com/coltekin/TRmorph/tree/fbceb1133fbdc51bd63693d448b7cb75672e2256) von Çağrı Çöltekin liefert Stammklassen, besondere Lautwechsel, Verbklassen, Zeitangaben, Pronomen und Namen. [Ursprünglicher MIT-Lizenzhinweis](../../../public/licenses/turkish-morphology/TRmorph-LICENSE.txt)
- Das [Turkish Morphology Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) von turkish-nlp-suite liefert Wurzeln von Nomen, Verben, Adjektiven und Pronomen, Einträge für einwortige Adverbien, Possessivkomposita und Eigennamen. [Ursprünglicher MIT-Lizenzhinweis](../../../public/licenses/turkish-morphology/TMorph-LICENSE.txt)

Der Compiler wählt Einzelwörter unterstützter Wortarten aus, vereinheitlicht die Groß- und Kleinschreibung nach türkischen Regeln, bewahrt Zirkumflexe und kennzeichnet annotierte Stammwechsel. Er führt identische Paare aus Lemma und Wortart zusammen und bewahrt die Herkunft. Der Namensindex erkennt Eigennamenstämme vor einem Apostroph und kann ein gesondert erfasstes vollständiges Nomen bestätigen. Lingfern erzeugt und gewichtet Suffixfolgen lokal. Ein Wörterbucheintrag stützt eine Lesart, belegt aber nicht jede erzeugte Zwischenform oder Deutung.

## Offline neu erstellen {#rebuilding-offline}

Lege die in `scripts/morphology-tr-sources.json` genannten Dateien unter den angegebenen Namen außerhalb der Anwendung ab. Führe im Stammverzeichnis des Repositorys in der Node.js-Umgebung des Projekts `node scripts/morphology-tr.mjs /path/to/files` aus, um das Paket neu zu erstellen. Mit `--check` prüfst du die Quellprüfsummen, beide Lizenzhinweise und das mitgelieferte Paket. Reguläre Builds verwenden das vorhandene Paket. Evaluationskorpora und externe Analysatoren bleiben getrennt.
