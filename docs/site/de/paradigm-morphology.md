---
title: "Wortformen mit Flexionsparadigmen analysieren"
description: "Finde die Flexionstabellen für Deutsch, Russisch, Polnisch, Ungarisch und Finnisch und prüfe die Grenzen der Bestimmung von Wortstämmen."
---

Lingfern stellt die angepassten Wörterbücher in `content/morphology-{de,ru,pl,hu,fi}.json`, die Zeichenhäufigkeiten in `content/morphology-paradigm-profiles.json` und die aus den Quellen abgeleiteten Testeinträge unter [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/) bereit. Der [vollständige Lizenztext](../../../public/ipa/CC-BY-SA-3.0.txt) ist offline verfügbar. Nenne die unten aufgeführten Projekte und Mitwirkenden sowie die Mitwirkenden von Lingfern. Gib Änderungen an und beachte bei Bearbeitungen dieser Daten die geltende Klausel „Weitergabe unter gleichen Bedingungen“.

## Quellen {#sources}

- Khuyagbaatar Batsuren, Gábor Bella and Fausto Giunchiglia, [MorphyNet](https://aclanthology.org/2021.sigmorphon-1.5/). Lingfern nutzt [diese Dateien](https://github.com/kbatsuren/MorphyNet/tree/378144f64df58c78db5245af19d16a511ccecf3a) für die Ableitung im Deutschen, Russischen, Polnischen, Ungarischen und Finnischen sowie für die Flexion im Russischen, Ungarischen und Finnischen. Nenne die beteiligten Wiktionary-Autoren.
- Khuyagbaatar Batsuren · [SIGMORPHON 2022 shared task team](https://aclanthology.org/2022.sigmorphon-1.11/). Die [russischen und ungarischen Trainingsdaten auf Wortebene](https://github.com/sigmorphon/2022SegmentationST/tree/ac161e1107e423577e922b05f8c43c6ebad6722a/data) liefern Belege für die Segmentierung und die genauen Bestandteile zweiteiliger Komposita. Entwicklungs- und Testannotationen werden ausschließlich vom optionalen Vergleichsbefehl verwendet.
- [UniMorph](https://unimorph.github.io/) und seine Mitwirkenden. Die Daten für [Deutsch](https://github.com/unimorph/deu/tree/d226d2112d3490d8f04ece10d4538123d4297a39) und [Ungarisch](https://github.com/unimorph/hun/tree/20d5e04211bbab3dd689c99637356a8eab7c5fd7) nennen das englische Wiktionary als Quelle. Christo Kirov, Ryan Cotterell und Khuyagbaatar Batsuren konvertierten die ungarischen Daten. Judit Ács und Gábor Bella prüften sie. Die Datensätze für [Russisch](https://github.com/unimorph/rus/tree/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec) und [Finnisch](https://github.com/unimorph/fin/tree/fe0a2707244ed2ce2fe5d92a4a57c92271b32e1f) nennen die Mitwirkenden der Wikipedia.
- [UniMorph Polish](https://github.com/unimorph/pol/tree/021f30fde6529be8433ec2f0e41b062f1c694c4c) · `pol.xz` · [Słownik gramatyczny języka polskiego (SGJP)](https://sgjp.pl/). Urheber · Marcin Woliński, Zygmunt Saloni, Robert Wołosz, Włodzimierz Gruszczyński, Danuta Skowrońska & Zbigniew Bronk. Umwandlung in das UniMorph-Format · Witold Kieraś. Saloni et al., *Słownik gramatyczny języka polskiego*, 3. Auflage (2015). Woliński & Kieraś, *The On-Line Version of Grammatical Dictionary of Polish* (LREC 2016). Die separate Wiktionary-Datei `pol` dient nur zum Vergleich.
- Die Graphensuche basiert auf Avinash Bhojanapallis [Crosstem](https://github.com/droidmaximus/crosstem/blob/f3be13059b6460dbfbb3debdb129b78ca3a1761d/rust/src/lib.rs). Der ursprüngliche [MIT-Lizenzhinweis](../../../public/licenses/english-morphology/Crosstem-MIT.txt) begleitet die Umsetzung.

## Änderungen und Grenzen {#modifications-and-limits}

Lingfern normalisiert Schreibweisen nach NFC und übernimmt Einzelwörter, typisierte Ableitungen, Merkmalsbündel und belegte Änderungen je Lemma. Der Compiler entfernt doppelte Zeilen sowie nicht unterstützte Mehrwort- und Negationsparadigmen, bündelt gleiche Änderungen und komprimiert jedes Wörterbuch einzeln. Zeichenhäufigkeiten bestimmen nur die Suchreihenfolge bei lateinischer Schrift. Vermutete Komposita, produktive Erweiterungen und konkurrierende Lesarten gelten als unsicher.

- Die deutsche Suche ignoriert Groß- und Kleinschreibung. Der Compiler rekonstruiert trennbare Verbpartikeln anhand von Infinitiven, schließt abgeschnittene Komposita aus und ergänzt die noch gebräuchlichen Dativformen auf -e um heutige endungslose Formen. Die Analyse unterscheidet Fugenelemente von Kasussuffixen und erkennt auch zweiteilige Partizipmarker.
- Bei der russischen Suche kann е ersatzweise für ё stehen. Der Compiler passt das harte Zeichen am Wortende der heutigen Schreibung an, gleicht Lücken zwischen den Quellen aus und entfernt verkürzte Tempusangaben, die Vergangenheitspartizipien duplizieren. Auf eine eigenständig belegte finite Form kann ein Reflexivpostfix folgen. Zusammengesetzte Nomen behalten ihre Vollformen und die sichtbaren Stämme beiderseits von о oder е. Geprüfte Suppletivformen stehen gesondert.
- Polnische Formen der zweiten Person auf -sz und -cie erhalten die Merkmale Singular bzw. Plural. Synthetische Nichtvergangenheitsformen perfektiver Verben gelten als Futur. Affirmative Partizipien und Verbalnomen behalten ihre Deklination. Negierte Aktivpartizipien ohne abschließendes NEG entfallen.
- Für Ungarisch werden belegte Possessivformen mit nachgestellten Kasusmarkern einschließlich assimilierter Suffixe verwendet. Im Finnischen kann der Kasus vor dem Possessivsuffix stehen. Klitika können in begrenzten Folgen auftreten. Der Compiler entfernt Einträge, die possessiv markierte oder deklinierte Wörter als eigene Lemmata führen. Ausgewählte finnische Flexionsklassen gelten auch für käsi, vuosi, kieli, päivä und sade. Finnische Nomina agentis auf -aja/-äjä und -ija/-ijä gehören zu getrennten Klassen.
- `scripts/morphology-supplements.mjs` enthält zusätzliche Paradigmen, nach Typ geordnete Korrekturen und nachrangige Beziehungen. Die Analyse erfasst ausgewählte Lesarten isolierter Wörter. Lexikalisierte Bedeutungen, Dialekte, Namen, seltene Komposita und sehr produktive Formen können eine manuelle Analyse erfordern.

Im Deutschen kann -en als Ableitungssuffix erscheinen, wenn beide Substantive und ihre Ableitungsbeziehung belegt sind. Nach untrennbaren Präfixen entfällt das Partizipzeichen ge-. Bei Adjektiven auf -er oder -em kann ein nachfolgendes großgeschriebenes Substantiv die Wahl der passenden Flexionsform bestimmen. Der Editor zeigt bis zu sechs Lesarten nach Priorität an. Sind für eine Lesart mehrere Wortstrukturen möglich, können am Ende der Liste bis zu zwei weitere Bäume zur Auswahl stehen.

Im Ungarischen helfen mit + markierte Grenzen, belegte Stammwechsel und Ableitungen auf -ik zu erkennen. Hat ein Substantiv ein eigenes Paradigma und wechselt ein kurzer Bestandteil im Plural den Stamm, kann das ganze Wort an erster Stelle stehen. Die Zusammensetzung bleibt wählbar. Ist auch eine Ableitung vom verbalen Kopf belegt, steht die vollständige Zusammensetzung vor der mit MorphyNet gekennzeichneten Lesart. Beide behalten das Bestimmungswort bei.

## Build reproduzieren {#reproduction}

Verwende die Node.js-Umgebung und die Abhängigkeiten des Projekts sowie `xz`. In `scripts/morphology-paradigms-sources.json` stehen die Quelladressen und SHA-256-Prüfsummen. Speichere die Dateien unter ihren ursprünglichen Namen und prüfe sie anhand dieser Angaben. Der Compiler liest 16 Dateien. MorphyNet liefert je eine Ableitungstabelle für alle fünf Sprachen und je eine Flexionstabelle für Russisch, Ungarisch und Finnisch. Hinzu kommen zwei Trainingsdateien von SIGMORPHON und sechs Dateien von UniMorph (`deu`, `rus`, `pol.xz`, `hun`, `fin.1`, `fin.2`). Belasse die russische ZIP-Datei und die polnische XZ-Datei unverändert.

```sh
node --max-old-space-size=4500 scripts/morphology-paradigms.mjs /path/to/files --check
node scripts/morphology-paradigms-benchmark.mjs --check
node scripts/morphology-paradigms-benchmark.mjs --review --check
node scripts/morphology-paradigms-benchmark.mjs --evaluation --check
node scripts/morphology-paradigms-benchmark.mjs --index
node scripts/morphology-paradigms-benchmark.mjs --projections
node scripts/morphology-paradigms-benchmark.mjs ru /path/to/files/rus.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs hu /path/to/files/hun.word.test.gold.tsv
node scripts/morphology-paradigms-benchmark.mjs de /path/to/files/deu.inflectional.v1.tsv
node scripts/morphology-paradigms-benchmark.mjs pl /path/to/files/pol
```

Lass `--check` weg, um Wörterbücher und Suchprofil neu zu erzeugen. Reguläre Builds und lokale Analysen benötigen keinen Zugriff auf die Quellrepositorys.

Mit `--check` gelten für jeden Testsatz jeder Sprache dieselben Grenzen. Bei mindestens 170 von 200 Wörtern muss die erste Lesart passen. Höchstens 3 von 100 Kontrollwörtern dürfen fälschlich zerlegt werden.

Die annotierten Wortlisten der drei Stichproben für Regression, Prüfung und Diagnose überschneiden sich innerhalb einer Sprache nicht. Die Prüfstichprobe schließt Formen mit mehrdeutigem Kasus und Komposita ohne markierte Wortgrenzen aus. Die ungefilterte Stichprobe behält sie zur Diagnose bei. Der Vergleich mit SIGMORPHON prüft nur die Abfolge der Blätter. Er belegt weder die interne Struktur noch Wortart oder Flexion. Die separaten deutschen MorphyNet- und polnischen UniMorph-Dateien messen die Übereinstimmung der Substantive nach Lemma, Schreibweise, Kasus und Numerus. Die Quellen überschneiden sich.
