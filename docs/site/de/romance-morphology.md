---
title: "Morphologie in Italienisch, Spanisch und Portugiesisch"
description: "Vergleiche Quellen zur Ableitung und Flexion in den drei Sprachen und den Umgang mit Schreibvarianten, unregelmäßigen Formen und Klitika."
---

Lingfern verteilt die angepassten Wörterbücher `content/morphology-{it,es,pt}.json` sowie die Zeichenzahlen in `content/morphology-profiles.json` unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Die [vollständige Lizenz](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Quellenprojekte, ihre Mitwirkenden, Wiktionary- und Wikipedia-Mitwirkende sowie Lingfern-Mitwirkende zu nennen, Änderungen zu identifizieren und die entsprechenden Share-Alike-Lizenzen für die angepassten Daten zu beibehalten.

## Quellen und Änderungen {#sources-and-changes}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Die Abgeleitungs- und Infektionsdateien der Version 1 für [Italienisch](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/ita), [Spanisch](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/spa) und [Portugiesisch](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a/por) enthalten Wiktionary-abgeleitete Elternpaare, Kategorien, Affixes und infinierte Formen. [Quellenlizenz](https://github.com/kbatsuren/MorphyNet/blob/378144f64df58c78db5245af19d16a511ccecf3a/README.md#license).
- [UniMorph](https://unimorph.github.io/) Autoren. Lingfern füllt fehlende Verbzellen aus den Paradigmen für [Italienisch](https://github.com/unimorph/ita/blob/fa2cc6ce173643e748bd8f4162709365bdc98805/README.md), [Spanisch](https://github.com/unimorph/spa/blob/b9655efb0e5ce0f99809badaa7f4e93017ab8430/README.md) und [Portugiesisch](https://github.com/unimorph/por/blob/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/README.md). Jede veröffentlichte Version enthält die Angabe der Autoren und die Lizenzbedingungen CC BY-SA 3.0.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/). Die [Italienisch](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/ita.word.train.tsv) und [Spanisch](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/data/spa.word.train.tsv) Word-Trainingspiele liefern ganze Wörter und Grenzzeichen, einschließlich italienischer Komposita. [Quelllizenz und obere Attribution](https://github.com/sigmorphon/2022SegmentationST/blob/ac161e1107e423577e922b05f8c43c6ebad6722a/README.md#license). Portugiesisch verwendet keine SIGMORPHON-Unterteilung.
- Der gemeinsame breitenspektrum-Elternsuchalgorithmus basiert auf [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs) von Avinash Bhojanapalli. Die [MIT-Lizenz](../../../public/licenses/english-morphology/Crosstem-MIT.txt) begleitet die Umsetzung.

Lingfern normalisiert Unicode, kartiert Feature-Bündel, filtert konfliktschärende Kategorien und unscharfe Paare, fügt ausgewählte Schreibvarianter und irreguläre Formen hinzu und erstellt umkehrbare Umformungen, gruppiert nach Lemma. Es erzeugt quantisierte Trigramm-Zähle aus diesen Wörterbüchern, um lokale Abfragen zu ordnen. Inferierte oder konkurrierende Lesarten können korrigiert werden. Die Leserfolge ist ein Heuristik.

Die folgenden Grammatikreferenzen beziehen sich auf individuelle Regeln. Keine zusätzlichen Tabellen oder Aufnahmen sind enthalten.

- Italienische Partizipien folgen der [Treccani-Beschreibung der Übereinstimmung](https://www.treccani.it/enciclopedia/participio_%28La-grammatica-italiana%29/). Hilfsformen und kombinierte Pronomen folgen [Zanichelli](https://staticmy.zanichelli.it/catalogo/assets/a03.9788808128300.pdf#page=24), [Collins](https://www.collinsdictionary.com/it/coniugazione/italiano/avere) und [Treccani](https://www.treccani.it/enciclopedia/pronomi-personali_%28La-grammatica-italiana%29/).
- Der spanische Enklitikstress folgt dem [RAE-Sprachleitfaden](https://www.rae.es/diccionario-estudiante/docs/ortografia.pdf#page=16).
- Die irregulären Formen des Portugiesischen wurden mit [Infopédia für morrer](https://www.infopedia.pt/dicionarios/verbos-portugueses/morrer) und Priberam für [repor](https://dicionario.priberam.org/conjugar/reposto) und [eleger](https://www.dicionario.priberam.org/conjugar/eleger) verglichen.
- Das Portugiesische Schreibregeln und Enclitische sind basierend auf Diskussionen von Ciberdúvidas zu [dem vergangenen Endung -ámos](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-norma-e-as-terminacoes--amos-e--amos/27730), [Präpositionserweiterung](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/pronomes-pessoais/6149) und [den Formen -lo und -no](https://ciberduvidas.iscte-iul.pt/consultorio/perguntas/a-origem-de--lo-e--no-pronome-pessoal--o/34400).

## Build reproduzieren {#reproduction}

Nutzen Sie die gepinnten URLs und die SHA-256-Werte in `scripts/morphology-romance-sources.json`. Legen Sie die zwölf Build-Eingaben unter ihren Manifest-Namen in einem einzigen lokalen Verzeichnis ab. Füge sowohl die Inflectionsteile des Spanischen als auch die portugiesische Datei mit dem Namen `pt.inflectional.v1.tsv` sowie die ohne Erweiterung spezifizierten UniMorph-Dateien `ita`, `spa` und `por` ein. Die vier Entwicklungs- und Testdateien sind optional und werden der Kompilierung ausgeschlossen.

Aus dem Repository-Root mit Node 24, führen Sie die folgenden Befehle aus. Setzen Sie `--check` beim Compilierungsbefehl aus, um die Indizes erneuert zu bekommen. Die Validierung liest die öffentlichen Daten und synthetischen Regressionsfälle lokal ein.

```sh
node scripts/morphology-romance.mjs /path/to/files --check
node scripts/morphology-romance-benchmark.mjs --check
node scripts/morphology-romance-benchmark.mjs --evaluation --check
node scripts/morphology-romance-benchmark.mjs --index
node scripts/morphology-romance-benchmark.mjs it /path/to/files/ita.word.test.gold.tsv
node scripts/morphology-romance-benchmark.mjs es /path/to/files/spa.word.test.gold.tsv
```

Die optionalen SIGMORPHON-Prüfungen messen die exakte Sequenz der Blätter für das unterstützte kleinschreibende Alphabet. Quelldaten weisen mit anderen Wörterbüchern auf. Diese Vergleiche können die Reihenfolge der Eltern, die Kategorie oder die grammatikalischen Eigenschaften nicht validieren.
