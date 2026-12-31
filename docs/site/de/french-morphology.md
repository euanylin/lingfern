---
title: "Aufbau und Auswertung des französischen Morphologieindex"
description: "Sieh nach, wie französische Daten aus MorphyNet und weiteren Quellen ausgewählt und umgewandelt werden und wie sich der Index neu aufbauen und prüfen lässt."
---

## Quellen und Nutzungsbedingungen {#sources-and-terms}

Lingfern stellt den angepassten französischen Index in `content/morphology-fr.json` unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) bereit. Der [vollständige Lizenztext](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Nenne die Quellprojekte und die Mitwirkenden von Wiktionary und Lingfern. Gib Änderungen an und beachte bei Bearbeitungen dieser Daten die geltende Klausel „Weitergabe unter gleichen Bedingungen“.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [französische Daten](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). Die [Quelllizenz](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) gilt für Wortpaare, Kategorien, Flexionsformen und Segmentierungen aus Wiktionary.
- Khuyagbaatar Batsuren, [Team der Gemeinschaftsaufgabe SIGMORPHON 2022](https://aclanthology.org/2022.sigmorphon-1.11/), [französische Trainingsdaten zur Wortsegmentierung](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Die Daten stammen aus Wiktionary, MorphyNet, UniMorph und Universal Dependencies. Lingfern erkennt darin die Grenzen zwischen den Bestandteilen von Komposita, ganze Wörter und wiederkehrende Wortstämme.
- [Französische Flexionsparadigmen der UniMorph-Mitwirkenden](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern ergänzt fehlende Formen nur bei Verben, die bereits im Flexionslexikon stehen.
- Die französische Analyse verwendet wie der [englische Analysator](../../../public/licenses/english-morphology/README.md) eine Breitensuche über die Verweise auf übergeordnete Knoten. Die Anpassung von Avinash Bhojanapallis [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) unterliegt dem [MIT-Lizenzhinweis](../../../public/licenses/english-morphology/Crosstem-MIT.txt).

Lingfern normalisiert Unicode, ordnet grammatische Merkmale zu und filtert widersprüchliche Einträge sowie undurchsichtige Analysen heraus. Es ergänzt unregelmäßige Formen, erfasst Änderungen der Schreibweise und gruppiert zulässige Umschreibungen nach Paradigma. Der Analysator rekonstruiert die Bäume auf dem Gerät und ordnet die Alternativen. Erschlossene Beziehungen und mehrdeutige Lesarten erfordern eine Prüfung. Die Abdeckung hängt von Lemma, Schreibweise, Register und Analyse ab.

## Build reproduzieren {#reproduction}

Lege diese vier Dateien zusammen in einem Verzeichnis außerhalb des Repositorys ab. Vor der Verwendung prüft der Compiler den SHA-256-Hash jeder Datei.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Führe im Projektverzeichnis `node scripts/morphology-french.mjs /path/to/files --check` aus, um den Index Byte für Byte zu vergleichen. Lass `--check` weg, um den Index neu zu erstellen. Die Anwendung und reguläre Builds verwenden die kompilierten Daten, ohne die Quellen zu kontaktieren.

## Evaluierung {#evaluation}

Starte `node scripts/morphology-french-benchmark.mjs` für den lokalen Regressionstest. Ergänze `--index` für Struktur- und Rechtschreibprüfungen des gesamten Index. Für eine separate Segmentierungsdiagnose übergib den Pfad zu den originalen [französischen Testannotationen](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Der Compiler liest diese Datei nie. Segmentierungstags umfassen ausschließlich Blattsequenzen. Sie teilen die zugrunde liegenden Quellen mit dem Index und bewerten weder die Anhängungsreihenfolge noch die Wahl der Lesart.
