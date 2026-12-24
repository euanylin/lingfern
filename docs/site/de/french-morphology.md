---
title: "Aufbau und Auswertung des französischen Morphologieindex"
description: "Sieh nach, wie französische Daten aus MorphyNet und weiteren Quellen ausgewählt und umgewandelt werden und wie sich der Index neu aufbauen und prüfen lässt."
---

## Quellen und Nutzungsbedingungen {#sources-and-terms}

Lingfern verteilt seinen angepassten französischen Index unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) in `content/morphology-fr.json`. Der [Lizenztext](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Benennen Sie die Quellprojekte, die Wiktionary-Beiträger und die Lingfern-Beiträger, identifizieren Sie Änderungen und behalten Sie die entsprechenden Share-Alike-Bedingungen für die angepassten Daten.

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/), [Französisch v1](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/fra). Die [Quelllizenz](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license) umfasst Wiktionary-abgeleitete Paare, Kategorien, Inflectionen und Segmentierung.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/), [Französischer Worttrainingsaufteilung](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv), [CC BY-SA 3.0](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Die Aufgabe basiert auf Wiktionary, MorphyNet, UniMorph und Universal Dependencies. Lingfern verwendet diese Aufteilung für Komposita, ganze Wörter und Hinweise auf wiederkehrende Stämme.
- [UniMorph-Beiträge, französische Paradigmen](https://github.com/unimorph/fra/tree/f672f8cceb2d5f5a1e2241b5622c8845f8274635), [CC BY-SA 3.0](https://github.com/unimorph/fra/blob/f672f8cceb2d5f5a1e2241b5622c8845f8274635/README.md). Lingfern behält leere Zellen für Verben, die im Infektionswörterbuch nachgewiesen sind.
- Lingfern teilt eine breitenspezifische Durchlaufung von Elternverbindungen mit dem [English Analyzer](../../../public/licenses/english-morphology/README.md), adaptiert von [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) von Avinash Bhojanapalli. Der [MIT-Nachweis](../../../public/licenses/english-morphology/Crosstem-MIT.txt) gilt für diese Anpassung.

Lingfern normalisiert Unicode, kartiert grammatische Eigenschaften, filtert widersprüchliche Einträge und unscharfe Analysen, ergänzt unregelmäßige Formen, protokolliert Änderungen der Oberflächenorthographie und gruppiert lizenzfreie Umformungen nach Paradigma. Der Analyzer rekonstruiert Bäume und bewertet Alternativen an der Geräteoberfläche. Abgeleitete Relationen und ambige Lesarten erfordern eine Prüfung. Die Abdeckung variiert je nach Lemma, Schreibweise, Register und Analyse.

## Build reproduzieren {#reproduction}

Legen Sie diese vier Dateien außerhalb des Repositorys zusammen. Der Compiler überprüft vor der Verwendung jeder SHA-256.

- [fra.derivational.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.derivational.v1.tsv)
- [fra.inflectional.v1.tsv](https://raw.githubusercontent.com/kbatsuren/MorphyNet/378144f64df58c78db5245af19d16a511ccecf3a/fra/fra.inflectional.v1.tsv)
- [fra.word.train.tsv](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.train.tsv)
- [fra](https://raw.githubusercontent.com/unimorph/fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra)

Starte vom Projektroot mit `node scripts/morphology-french.mjs /path/to/files --check`, um den Index byte für byte zu vergleichen. Omit `--check`, um ihn neu zu generieren. Die Anwendung und die normale Build-Variante verwenden die kompilierten Daten ohne Kontakt zu den Quellen.

## Evaluierung {#evaluation}

Starte `node scripts/morphology-french-benchmark.mjs` für den lokalen Regressionstest. Ergänze `--index` für Struktur- und Rechtschreibprüfungen des gesamten Index. Für eine separate Segmentierungsdiagnose übergib den Pfad zu den originalen [französischen Testannotationen](https://raw.githubusercontent.com/sigmorphon/2022SegmentationST/ac161e1107e423577e922b05f8c43c6ebad6722a/data/fra.word.test.gold.tsv). Der Compiler liest diese Datei nie. Segmentierungstags umfassen ausschließlich Blattsequenzen. Sie teilen die zugrunde liegenden Quellen mit dem Index und bewerten weder die Anhängungsreihenfolge noch die Wahl der Lesart.
