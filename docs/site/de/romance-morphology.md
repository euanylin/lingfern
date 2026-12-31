---
title: "Morphologie in Italienisch, Spanisch und Portugiesisch"
description: "Vergleiche Quellen zur Ableitung und Flexion in den drei Sprachen und den Umgang mit Schreibvarianten, unregelmäßigen Formen und Klitika."
---

Lingfern stellt die angepassten Wörterbücher in `content/morphology-{it,es,pt}.json` und die Zeichenhäufigkeiten in `content/morphology-profiles.json` unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) bereit. Der [vollständige Lizenztext](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Nenne die Quellprojekte, deren Mitwirkende sowie die Mitwirkenden von Wiktionary, Wikipedia und Lingfern. Gib Änderungen an und beachte bei Bearbeitungen dieser Daten die geltende Klausel „Weitergabe unter gleichen Bedingungen“.

## Quellen und Änderungen {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Die Ableitungs- und Flexionsdateien für [Italienisch](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Spanisch](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) und [Portugiesisch](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) liefern aus Wiktionary abgeleitete Wortpaare aus Basis und Ableitung, Kategorien, Affixe und Flexionsformen. [Quelllizenz](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- Mitwirkende von [UniMorph](https://unimorph.github.io/). Lingfern ergänzt fehlende Verbformen anhand der Paradigmen für [Italienisch](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Spanisch](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) und [Portugiesisch](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Jede verlinkte Version nennt die Urheber und die Bedingungen von CC BY-SA 3.0.
- Khuyagbaatar Batsuren und das [Team der gemeinsamen Aufgabe SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/). Die Trainingsdaten für [Italienisch](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) und [Spanisch](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) liefern Belege für ganze Wörter und Morphemgrenzen, darunter mögliche italienische Komposita. [Quelllizenz und Urheberangaben](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Für Portugiesisch werden keine SIGMORPHON-Daten verwendet.
- Die gemeinsame Breitensuche nach übergeordneten Knoten basiert auf [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) von Avinash Bhojanapalli. Der [MIT-Lizenzhinweis](../../../public/licenses/english-morphology/Crosstem-MIT.txt) liegt der Implementierung bei.

Lingfern normalisiert Unicode, ordnet Merkmalsbündel zu und entfernt widersprüchliche Kategorien und undurchsichtige Wortpaare. Es ergänzt ausgewählte Schreibvarianten und unregelmäßige Formen und bündelt umkehrbare Regeln nach Lemma. Die quantisierten Häufigkeiten von Zeichenfolgen der Länge drei bestimmen die lokale Suchreihenfolge. Die Rangfolge ist eine Schätzung. Erschlossene oder konkurrierende Lesarten können eine Korrektur erfordern.

Die folgenden Grammatiken dienen als Grundlage für einzelne Regeln. Keine zusätzlichen Tabellen oder Aufnahmen sind enthalten.

- Die Kongruenz italienischer Partizipien folgt der [Beschreibung von Treccani](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Für Hilfsverbformen und kombinierte Pronomen dienen [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) und [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/) als Quellen.
- Die Akzentsetzung bei angehängten spanischen Pronomen folgt dem [Rechtschreibleitfaden der RAE](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Für unregelmäßige portugiesische Formen dienen [morrer bei Infopédia](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) sowie [repor](https://dicionario.priberam.org/conjugar/reposto) und [eleger](https://www.dicionario.priberam.org/conjugar/eleger) bei Priberam als Vergleich.
- Portugiesische Schreibweisen und Enklitika folgen den Erläuterungen von Ciberdúvidas zur [Vergangenheitsendung -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), zur [Anfügung von Pronomen](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) und zu [den Formen -lo und -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Build reproduzieren {#reproduction}

Verwende die in `scripts/morphology-romance-sources.json` festgelegten URLs und SHA-256-Werte. Lege die 12 benötigten Dateien unter den dort angegebenen Namen in einem lokalen Verzeichnis ab. Dazu gehören beide Teile der spanischen Flexionsdaten, die portugiesische Datei `pt.inflectional.v1.tsv` und die UniMorph-Dateien `ita`, `spa` und `por` ohne Dateiendung. Die 4 Entwicklungs- und Testdateien sind optional und werden nicht mitkompiliert.

Führe die folgenden Befehle im Stammverzeichnis des Repositorys in der vorgesehenen Node.js-Umgebung aus. Lass im Compilerbefehl `--check` weg, um die Indizes neu zu erzeugen. Die Prüfung verwendet lokal vorliegende öffentliche Daten und synthetische Regressionstests.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Die optionalen SIGMORPHON-Tests prüfen bei unterstützten Kleinbuchstaben, ob die Abfolge der Blattknoten exakt übereinstimmt. Die Quelldaten überschneiden sich mit anderen Wörterbüchern. Die Reihenfolge der übergeordneten Knoten, die Kategorie und die grammatischen Merkmale lassen sich damit nicht überprüfen.
